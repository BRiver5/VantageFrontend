/** Редактор карты мира: движок — маски, WebGL-рельеф, значки, перерисовка по кадрам. */
import { useCallback, useEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from 'react'

import type { HomebrewWorldMap } from '../../../api'
import { MaskSet, emptyRect, grow, type Rect } from './masks'
import { TerrainGL, type Biomes, type MapStyle } from './terrainGL'
import { drawGlyphs } from './glyphs'
import { MAP_FONTS } from './vectors'
import { deriveHeights, inputFromBiomes } from './height'
import type { HeightJob } from './height.worker'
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
  // высоты: пересчёт в воркере после мазка; ответ старого задания отбрасывается
  const hjob = useRef({ id: 0, timer: 0, worker: null as Worker | null })

  const gotHeights = useCallback((id: number, z: Float32Array) => {
    const gl = terrain.current
    if (id !== hjob.current.id || !gl) return
    gl.setHeights(z)
    const f = frame.current
    f.terrain = true
    if (!f.raf) f.raf = requestAnimationFrame(() => flushRef.current())
  }, [])

  /** Пересчитать высоты по суше и горам, как их нарисовал шейдер — не чаще, чем раз в паузу кисти */
  const requestHeights = useCallback(
    (b: Biomes, seed: number) => {
      const j = hjob.current
      window.clearTimeout(j.timer)
      j.timer = window.setTimeout(() => {
        const inp = inputFromBiomes(b)
        const id = ++j.id
        if (!j.worker) {
          try {
            j.worker = new Worker(new URL('./height.worker.ts', import.meta.url), { type: 'module' })
            j.worker.onmessage = (e: MessageEvent<{ id: number; z: Float32Array }>) => gotHeights(e.data.id, e.data.z)
          } catch {
            j.worker = null
          }
        }
        if (j.worker) {
          const job: HeightJob = { id, seed, ...inp }
          j.worker.postMessage(job, [inp.land.buffer, inp.mountain.buffer])
        } else gotHeights(id, deriveHeights(inp, seed))
      }, 250)
    },
    [gotHeights],
  )
  const flushRef = useRef<() => void>(() => {})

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
  }, [live, requestHeights])
  flushRef.current = flush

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

  // запуск: маски, WebGL, шрифты подписей
  useEffect(() => {
    let alive = true
    const f = frame.current
    const j = hjob.current
    const m = new MaskSet(W, H)
    masks.current = m
    ;(async () => {
      try {
        if (initial?.layers.length) await m.load(initial.layers)
      } catch {
        setGlError('Не удалось загрузить нарисованные слои карты — начните заново или обновите страницу')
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
    })()
    return () => {
      alive = false
      cancelAnimationFrame(f.raf)
      f.raf = 0
      terrain.current?.dispose()
      terrain.current = null
      window.clearTimeout(j.timer)
      j.worker?.terminate()
      j.worker = null
      j.id++
    }
  }, [W, H, initial, schedule, setBlank, setReady, setGlError, setIntro])

  // снеговая линия и горизонтали — только перерисовка, высоты те же
  useEffect(() => {
    terrain.current?.setLook({ snowLine, contour })
    if (ready) schedule({ terrain: true })
  }, [snowLine, contour, ready, schedule])

  // стиль, узор шума и изрезанность берегов меняют всю картинку
  useEffect(() => {
    if (ready) schedule({ terrain: true, glyphs: 'all' })
  }, [style, seed, roughness, ready, schedule])

  return { glCanvas, glyphCanvas, masks, terrain, flush, schedule }
}
