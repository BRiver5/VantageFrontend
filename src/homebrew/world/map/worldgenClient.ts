/** Генератор мира из главного потока: задания в воркер, ответы — обещаниями; без воркеров считает на месте */
import { generateWorld, reclimate, rerivers, type Preset, type World } from './worldgen'
import type { ClimateOpts } from './climate'
import { traceRiver, type River } from './hydrology'
import type { GenMsg } from './worldgen.worker'
import { fillBasin, type Basin } from './basin'
import { settle, type SettleOpts, type Settled } from './settle'
import { routeLegs, type Leg, type RouteInput } from './travel'

type Pending = { resolve: (v: never) => void; reject: (e: Error) => void }

/** Распределяет тип ответа по виду задания */
type Distribute<T> = T extends GenMsg ? Omit<T, 'id'> : never

export class WorldGenClient {
  private worker: Worker | null | undefined
  private id = 0
  private pending = new Map<number, Pending>()

  private ensure(): Worker | null {
    if (this.worker !== undefined) return this.worker
    try {
      const w = new Worker(new URL('./worldgen.worker.ts', import.meta.url), { type: 'module' })
      w.onmessage = (e: MessageEvent<{ id: number; error?: string }>) => {
        const p = this.pending.get(e.data.id)
        if (!p) return
        this.pending.delete(e.data.id)
        if (e.data.error) p.reject(new Error(e.data.error))
        else p.resolve(e.data as never)
      }
      this.worker = w
    } catch {
      this.worker = null
    }
    return this.worker
  }

  private run<R>(msg: Distribute<GenMsg>, local: () => R): Promise<R> {
    const w = this.ensure()
    if (!w) return Promise.resolve().then(local)
    const id = ++this.id
    return new Promise<R>((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (v: never) => void, reject })
      w.postMessage({ ...msg, id })
    })
  }

  world(w: number, h: number, seed: number, preset: Preset, climate: ClimateOpts): Promise<World> {
    return this.run<{ world: World }>({ t: 'gen', w, h, seed, preset, climate }, () => ({ world: generateWorld(w, h, seed, preset, { climate }) })).then(
      (r) => r.world,
    )
  }

  climate(heights: Float32Array, A: Uint8ClampedArray, B: Uint8ClampedArray, w: number, h: number, seed: number, climate: ClimateOpts) {
    return this.run<{ A: Uint8ClampedArray; B: Uint8ClampedArray }>({ t: 'climate', w, h, seed, heights, A, B, climate }, () =>
      reclimate(heights, A, B, w, h, seed, climate),
    )
  }

  rivers(heights: Float32Array, w: number, h: number, climate: ClimateOpts): Promise<River[]> {
    return this.run<{ rivers: River[] }>({ t: 'rivers', w, h, heights, climate }, () => ({ rivers: rerivers(heights, w, h, climate) })).then((r) => r.rivers)
  }

  /** Река от истока (клетка высот x, y): точки в долях карты или причина, почему не вышло */
  async trace(heights: Float32Array, w: number, h: number, x: number, y: number): Promise<[number, number][]> {
    const r = await this.run<{ points?: [number, number][]; error?: string }>({ t: 'trace', w, h, heights, x, y }, () => traceRiver(heights, w, h, x, y))
    if (!r.points) throw new Error(r.error ?? 'Реки не вышло')
    return r.points
  }

  /** Низина с точкой (клетка высот x, y), залитая до порога, или причина, почему не вышло */
  async basin(heights: Float32Array, w: number, h: number, x: number, y: number): Promise<Basin> {
    const r = await this.run<Partial<Basin> & { error?: string }>({ t: 'basin', w, h, heights, x, y }, () => fillBasin(heights, w, h, x, y))
    if (!r.cells || r.level === undefined || !r.center) throw new Error(r.error ?? 'Воды не вышло')
    return { cells: r.cells, level: r.level, center: r.center }
  }

  /** Города, дороги и подписи по рельефу и маскам */
  settle(heights: Float32Array, A: Uint8ClampedArray, B: Uint8ClampedArray, w: number, h: number, opts: SettleOpts): Promise<Settled> {
    return this.run<Settled>({ t: 'settle', w, h, heights, A, B, opts }, () => settle(heights, A, B, w, h, opts))
  }

  /** Пути маршрута между остановками по местности */
  route(heights: Float32Array, A: Uint8ClampedArray, B: Uint8ClampedArray, w: number, h: number, route: RouteInput): Promise<(Leg | null)[]> {
    return this.run<{ legs: (Leg | null)[] }>({ t: 'route', w, h, heights, A, B, route }, () => ({ legs: routeLegs(heights, A, B, w, h, route) })).then(
      (r) => r.legs,
    )
  }

  dispose() {
    this.worker?.terminate()
    this.worker = undefined
    for (const p of this.pending.values()) p.reject(new Error('Генератор остановлен'))
    this.pending.clear()
  }
}
