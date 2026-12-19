/** Воркер генератора мира: мир целиком, климат заново, реки заново — всё секунды счёта, не в главном потоке */
import { generateWorld, reclimate, rerivers, type Preset } from './worldgen'
import type { ClimateOpts } from './climate'
import { traceRiver } from './hydrology'
import { fillBasin } from './basin'
import { settle, type SettleOpts } from './settle'
import { routeLegs, type RouteInput } from './travel'

export type GenMsg =
  | { t: 'gen'; id: number; w: number; h: number; seed: number; preset: Preset; climate: ClimateOpts }
  | { t: 'climate'; id: number; w: number; h: number; seed: number; heights: Float32Array; A: Uint8ClampedArray; B: Uint8ClampedArray; climate: ClimateOpts }
  | { t: 'rivers'; id: number; w: number; h: number; heights: Float32Array; climate: ClimateOpts }
  | { t: 'trace'; id: number; w: number; h: number; heights: Float32Array; x: number; y: number }
  | { t: 'basin'; id: number; w: number; h: number; heights: Float32Array; x: number; y: number }
  | { t: 'route'; id: number; w: number; h: number; heights: Float32Array; A: Uint8ClampedArray; B: Uint8ClampedArray; route: RouteInput }
  | { t: 'settle'; id: number; w: number; h: number; heights: Float32Array; A: Uint8ClampedArray; B: Uint8ClampedArray; opts: SettleOpts }

const post = (msg: unknown, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(msg, transfer)

self.onmessage = (e: MessageEvent<GenMsg>) => {
  const m = e.data
  try {
    if (m.t === 'gen') {
      const world = generateWorld(m.w, m.h, m.seed, m.preset, { climate: m.climate })
      post({ id: m.id, world }, [world.heights.buffer, world.A.buffer, world.B.buffer])
    } else if (m.t === 'climate') {
      const r = reclimate(m.heights, m.A, m.B, m.w, m.h, m.seed, m.climate)
      post({ id: m.id, ...r }, [r.A.buffer, r.B.buffer])
    } else if (m.t === 'route') {
      post({ id: m.id, legs: routeLegs(m.heights, m.A, m.B, m.w, m.h, m.route) })
    } else if (m.t === 'settle') {
      post({ id: m.id, ...settle(m.heights, m.A, m.B, m.w, m.h, m.opts) })
    } else if (m.t === 'trace') {
      post({ id: m.id, ...traceRiver(m.heights, m.w, m.h, m.x, m.y) })
    } else if (m.t === 'basin') {
      post({ id: m.id, ...fillBasin(m.heights, m.w, m.h, m.x, m.y) })
    } else {
      post({ id: m.id, rivers: rerivers(m.heights, m.w, m.h, m.climate) })
    }
  } catch (err) {
    post({ id: m.id, error: err instanceof Error ? err.message : String(err) })
  }
}
