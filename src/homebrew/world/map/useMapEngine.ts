/** Редактор карты мира: движок — маски, WebGL-рельеф, значки, перерисовка по кадрам. */
import { useCallback, useEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from 'react'

import type { HomebrewWorldMap } from '../../../api'
import { MaskSet, emptyRect, grow, type Rect } from './masks'
import { TerrainGL, type Biomes, type MapStyle } from './terrainGL'
import { drawGlyphs } from './glyphs'
import { MAP_FONTS } from './vectors'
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
      const ctx = glyphCanvas.current!.getContext('2d')!
      const r = f.glyphs
      drawGlyphs(ctx, biomes.current, st, sd, r.x0 === -1 ? undefined : r)
      f.glyphs = null
    }
  }, [live])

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
    }
  }, [W, H, initial, schedule, setBlank, setReady, setGlError, setIntro])

  // стиль, узор шума и изрезанность берегов меняют всю картинку
  useEffect(() => {
    if (ready) schedule({ terrain: true, glyphs: 'all' })
  }, [style, seed, roughness, ready, schedule])

  return { glCanvas, glyphCanvas, masks, terrain, flush, schedule }
}
