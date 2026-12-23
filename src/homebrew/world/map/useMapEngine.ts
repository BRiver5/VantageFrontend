/** Редактор карты мира: движок — маски, WebGL-рельеф, значки, перерисовка по кадрам. */
import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from 'react'

import type { HomebrewWorldMap } from '../../../api'
import { MaskSet, emptyRect, grow, type Rect } from './masks'
import { TerrainGL, type Biomes, type MapStyle } from './terrainGL'
import { drawGlyphs } from './glyphs'
import { MAP_FONTS } from './vectors'
import { HeightModel, inputFromBiomes, loadHeights } from './height'
import type { HeightMsg } from './height.worker'
import type { Live } from './painterTools'

/** Движок карты: маски, WebGL-рельеф и значки. Перерисовка копится и выполняется раз в кадр (flush). */
export function useMapEngine({
  W,
  H,
  initial,
  live,
  style,
  seed,
  roughness,
  snowLine,
  contour,
  ready,
  setReady,
  setGlError,
  setBlank,
  setIntro,
}: {
  W: number
  H: number
  initial: HomebrewWorldMap | null
  live: RefObject<Live>
  style: MapStyle
  seed: number
  roughness: number
  /** снеговая линия, м */
  snowLine: number
  /** шаг горизонталей, м; 0 — без них */
  contour: number
  ready: boolean
  setReady: Dispatch<SetStateAction<boolean>>
  setGlError: Dispatch<SetStateAction<string | null>>
  setBlank: Dispatch<SetStateAction<boolean>>
  setIntro: Dispatch<SetStateAction<boolean>>
}) {
  const glCanvas = useRef<HTMLCanvasElement>(null)
  const glyphCanvas = useRef<HTMLCanvasElement>(null)
  const masks = useRef<MaskSet | null>(null)
  const terrain = useRef<TerrainGL | null>(null)
  const biomes = useRef<Biomes | null>(null)
  const frame = useRef({
    terrain: false,
    upload: null as Rect | null,
    glyphs: null as Rect | null,
    glyphsAt: 0,
    raf: 0,
  })
  // высоты: пересчёт в воркере после мазка; ответ старого задания отбрасывается.
  // base/dbase — копия основы рельефа из воркера (для отмены генерации и сохранения)
  const hjob = useRef({
    id: 0,
    timer: 0,
    worker: undefined as Worker | null | undefined,
    local: null as HeightModel | null,
    z: null as Float32Array | null,
    base: null as Float32Array | null,
    dbase: null as Float32Array | null,
    /** идёт мазок кисти рельефа: высоты правятся прямо здесь, пересчёт по маскам ждёт */
    hold: false,
    waiters: new Map<number, (z: Float32Array) => void>(),
  })

  const gotHeights = useCallback((id: number, z: Float32Array, dbase?: Float32Array) => {
    const j = hjob.current
    if (dbase) j.dbase = dbase
    const wait = j.waiters.get(id)
    if (wait) {
      j.waiters.delete(id)
      wait(z)
    }
    const gl = terrain.current
    if (id !== j.id || !gl) return
    j.z = z
    gl.setHeights(z)
    const f = frame.current
    f.terrain = true
    if (!f.raf) f.raf = requestAnimationFrame(() => flushRef.current())
  }, [])

  const worker = useCallback((): Worker | null => {
    const j = hjob.current
    if (j.worker !== undefined) return j.worker
    try {
      j.worker = new Worker(new URL('./height.worker.ts', import.meta.url), { type: 'module' })
      j.worker.onmessage = (e: MessageEvent<{ id: number; z: Float32Array; dbase?: Float32Array }>) => gotHeights(e.data.id, e.data.z, e.data.dbase)
    } catch {
      j.worker = null
      j.local = new HeightModel()
    }
    return j.worker
  }, [gotHeights])

  const runHeights = useCallback(
    (b: Biomes, seed: number): number => {
      const j = hjob.current
      const inp = inputFromBiomes(b)
      const id = ++j.id
      const w = worker()
      if (w) {
        const msg: HeightMsg = { t: 'job', id, seed, ...inp }
        w.postMessage(msg, [inp.land.buffer, inp.mountain.buffer])
      } else {
        const r = j.local!.compute(inp, seed)
        queueMicrotask(() => gotHeights(id, r.z, r.dbase))
      }
      return id
    },
    [worker, gotHeights],
  )

  /** Пересчитать высоты по суше и горам, как их нарисовал шейдер — не чаще, чем раз в паузу кисти */
  const requestHeights = useCallback(
    (b: Biomes, seed: number) => {
      const j = hjob.current
      window.clearTimeout(j.timer)
      if (j.hold) return
      j.timer = window.setTimeout(() => runHeights(b, seed), 250)
    },
    [runHeights],
  )

  /** Новая основа рельефа (мир из генератора, сохранённые высоты или откат); null — высоты только из масок */
  const setBase = useCallback(
    (base: Float32Array | null, dbase: Float32Array | null = null) => {
      const j = hjob.current
      j.base = base
      j.dbase = base ? dbase : null
      const w = worker()
      const msg: HeightMsg = { t: 'base', base: base && Float32Array.from(base), dbase: base && dbase && Float32Array.from(dbase) }
      if (w) w.postMessage(msg)
      else j.local!.setBase(msg.base, msg.dbase)
      // точку отсчёта берём с масок после того, как кадр зальёт их в видеокарту
      const f = frame.current
      f.glyphs = { x0: -1, y0: -1, x1: -1, y1: -1 }
      if (!f.raf) f.raf = requestAnimationFrame(() => flushRef.current())
    },
    [worker],
  )

  /** Мазок закончен: его высоты — новая основа рельефа (кисти масок дальше прибавляются к ней) */
  const endSculpt = useCallback(
    (z: Float32Array | null) => {
      const j = hjob.current
      j.hold = false
      if (z) setBase(z)
    },
    [setBase],
  )

  /** Основа рельефа сейчас — чтобы вернуть её отменой */
  const getBase = useCallback(() => ({ base: hjob.current.base, dbase: hjob.current.dbase }), [])

  /** Свежие высоты прямо сейчас (для сохранения, рек и климата): без паузы кисти */
  const heightsNow = useCallback((): Promise<Float32Array> => {
    const gl = terrain.current
    if (!gl) return Promise.reject(new Error('Карта ещё не готова'))
    const j = hjob.current
    window.clearTimeout(j.timer)
    const { seed: sd, roughness: rg } = live.current
    biomes.current = gl.classify(sd, rg)
    const id = runHeights(biomes.current, sd)
    return new Promise((resolve) => j.waiters.set(id, resolve))
  }, [runHeights, live])
  const flushRef = useRef<() => void>(() => {})

  /** Начать мазок кисти рельефа: копия нынешних высот (null — их ещё нет); ответы старых расчётов отбрасываются */
  const beginSculpt = useCallback((): Float32Array | null => {
    const j = hjob.current
    if (!j.z) return null
    window.clearTimeout(j.timer)
    j.hold = true
    j.id++
    return Float32Array.from(j.z)
  }, [])

  /** Показать высоты мазка сразу, без воркера */
  const showSculpt = useCallback((z: Float32Array) => {
    const gl = terrain.current
    if (!gl) return
    hjob.current.z = z
    gl.setHeights(z)
    const f = frame.current
    f.terrain = true
    if (!f.raf) f.raf = requestAnimationFrame(() => flushRef.current())
  }, [])

  /** кому сказать о перерисовке (глобус) */
  const watchers = useRef(new Set<() => void>())

  /** Перерисовать то, что накопилось: маски → текстуры → картинка → значки */
  const flush = useCallback(() => {
    const f = frame.current
    f.raf = 0
    const gl = terrain.current
    if (!gl) return
    const { style: st, seed: sd, roughness: rg } = live.current
    if (f.upload) {
      gl.upload(f.upload)
      f.upload = null
      f.terrain = true
    }
    if (f.terrain) {
      gl.render(st, sd, rg)
      f.terrain = false
    }
    if (f.glyphs) {
      const now = performance.now()
      if (now - f.glyphsAt < 90) {
        f.raf = requestAnimationFrame(flush)
        return
      }
      f.glyphsAt = now
      biomes.current = gl.classify(sd, rg)
      requestHeights(biomes.current, sd)
      const ctx = glyphCanvas.current!.getContext('2d')!
      const r = f.glyphs
      drawGlyphs(ctx, biomes.current, st, sd, r.x0 === -1 ? undefined : r)
      f.glyphs = null
    }
    for (const fn of watchers.current) fn()
  }, [live, requestHeights])
  flushRef.current = flush

  /** картина карты (рельеф и значки) для глобуса; слушатели — после каждой перерисовки */
  const picture = useMemo(
    () => ({
      draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => {
        for (const c of [glCanvas.current, glyphCanvas.current]) if (c) ctx.drawImage(c, 0, 0, w, h)
      },
      subscribe: (fn: () => void) => {
        watchers.current.add(fn)
        return () => void watchers.current.delete(fn)
      },
    }),
    [],
  )

  /** Доля суши в точке карты — такой, какой её нарисовал шейдер (до первого кадра — везде) */
  const landAt = useCallback((x: number, y: number) => biomes.current?.at('land', x, y) ?? 1, [])

  const schedule = useCallback(
    (what: { upload?: Rect; terrain?: boolean; glyphs?: Rect | 'all' }) => {
      const f = frame.current
      if (what.upload) {
        f.upload ??= emptyRect()
        grow(f.upload, what.upload.x0, what.upload.y0, what.upload.x1, what.upload.y1)
      }
      if (what.terrain) f.terrain = true
      if (what.glyphs === 'all') f.glyphs = { x0: -1, y0: -1, x1: -1, y1: -1 }
      else if (what.glyphs && f.glyphs?.x0 !== -1) {
        f.glyphs ??= emptyRect()
        grow(f.glyphs, what.glyphs.x0, what.glyphs.y0, what.glyphs.x1, what.glyphs.y1)
      }
      if (!f.raf) f.raf = requestAnimationFrame(flush)
    },
    [flush],
  )

  // слои не загрузились: редактор не открываем — иначе «Сохранить» запишет пустую карту поверх настоящей.
  // fresh — человек сам решил начать без них
  const [load, setLoad] = useState({ failed: false, attempt: 0, fresh: false })
  const { attempt, fresh } = load
  const reload = useCallback((startFresh: boolean) => setLoad((l) => ({ failed: false, attempt: l.attempt + 1, fresh: startFresh })), [])

  // запуск: маски, WebGL, шрифты подписей
  useEffect(() => {
    let alive = true
    const f = frame.current
    const j = hjob.current
    const m = new MaskSet(W, H)
    masks.current = m
    ;(async () => {
      try {
        if (initial?.layers.length && !fresh) await m.load(initial.layers)
      } catch {
        if (alive) setLoad((l) => ({ ...l, failed: true }))
        return
      }
      await Promise.all(MAP_FONTS.map((f) => document.fonts.load(f).catch(() => null)))
      if (!alive) return
      try {
        terrain.current = new TerrainGL(glCanvas.current!, m)
      } catch (e) {
        setGlError(e instanceof Error ? e.message : 'WebGL недоступен')
        return
      }
      const isBlank = m.isBlank()
      setBlank(isBlank)
      setIntro(isBlank && !(initial?.lines.length || initial?.labels.length || initial?.pins.length))
      schedule({ terrain: true, glyphs: 'all' })
      setReady(true)
      // сохранённые высоты — основа рельефа: в них долины и хребты генератора, которых нет в масках
      if (initial?.heightmap && !fresh && (initial.version ?? 1) >= 2) {
        try {
          const hm = await loadHeights(initial.heightmap, initial.height_min, initial.height_max)
          if (alive && hm.w === m.w && hm.h === m.h) setBase(hm.z)
        } catch {
          // нет высот — выведем из масок, как у старых карт
        }
      }
    })()
    return () => {
      alive = false
      cancelAnimationFrame(f.raf)
      f.raf = 0
      terrain.current?.dispose()
      terrain.current = null
      window.clearTimeout(j.timer)
      j.worker?.terminate()
      j.worker = undefined
      j.local = null
      j.id++
      j.waiters.clear()
    }
  }, [W, H, initial, attempt, fresh, schedule, setBlank, setReady, setGlError, setIntro, setBase])

  // снеговая линия и горизонтали — только перерисовка, высоты те же
  useEffect(() => {
    terrain.current?.setLook({ snowLine, contour })
    if (ready) schedule({ terrain: true })
  }, [snowLine, contour, ready, schedule])

  // стиль, узор шума и изрезанность берегов меняют всю картинку
  useEffect(() => {
    if (ready) schedule({ terrain: true, glyphs: 'all' })
  }, [style, seed, roughness, ready, schedule])

  return { glCanvas, glyphCanvas, masks, terrain, flush, schedule, setBase, getBase, heightsNow, beginSculpt, showSculpt, endSculpt, loadFailed: load.failed, reload, picture, landAt }
}
