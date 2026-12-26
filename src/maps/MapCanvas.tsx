/**
 * Рендер боевой карты на Canvas 2D. Слои: картинки → рельеф и сетка →
 * зоны → предметы → стены и двери → жетоны → свет и туман → наведение и
 * эффекты. Перерисовка по requestAnimationFrame, только пока что-то
 * меняется или идёт анимация.
 *
 * Свет и тени — на клиенте: многоугольник видимости от каждого источника,
 * стены с blocks.light его режут. Для игрока вне обзора его жетонов
 * темнота; в радиусе тёмного зрения темнота становится серо-синей. Без
 * честного тумана (fog.honest) это только вид: данные приходят все.
 *
 * Здесь — состояние холста (ссылки), живая сцена и биом, цикл кадров. Сам кадр —
 * canvas/frame.ts, ручка (MapCanvasHandle) — canvas/handle.ts, ввод — canvas/input.ts,
 * вид общего состояния — canvas/state.ts.
 */
import { VfxEngine } from './vfx'
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, type PointerEvent as RPointerEvent, type WheelEvent as RWheelEvent } from 'react'
import { stepMs } from './sounds/surface'
import type { BattleMap, MapToken, Pt } from './types'
import { getDeviceSettings, subscribeSettings } from '../settings/settings'
import { createFrameCap } from '../lib/frame'
import { WeatherGL } from './render/weatherGL'
import type { SceneRenderer } from '../scene/SceneRenderer'
import { loadBiome, type BiomeSet } from '../scene/biome'
import type { FloatText, MapCanvasHandle, MapOverlays, MapViewer, Ping } from './render/types'
import { useAsync } from '../hooks/useAsync'
import { drawMapFrame } from './canvas/frame'
import { makeMapHandle } from './canvas/handle'
import { canvasInput } from './canvas/input'
import type { CanvasState } from './canvas/state'

export type { MapCanvasHandle, MapOverlays, MapViewer } from './render/types'

type Props = {
  map: BattleMap
  viewer: MapViewer
  overlays?: MapOverlays
  /** картинка жетона: портрет героя, существо, ассет */
  artOf: (t: MapToken) => string | null
  onPointer?: (kind: 'down' | 'move' | 'up', p: Pt, e: RPointerEvent) => boolean | void
  /** колёсико: true — съедено инструментом (поворот), камера не масштабируется */
  onWheelTool?: (e: RWheelEvent) => boolean
  onToken?: (t: MapToken, e: RPointerEvent) => void
  onDoor?: (wallId: string) => void
  className?: string
}

export const MapCanvas = forwardRef<MapCanvasHandle, Props>(function MapCanvas(
  { map, viewer, overlays, artOf, onPointer, onWheelTool, onToken, onDoor, className },
  ref,
) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const dark = useRef<HTMLCanvasElement | null>(null)
  // fitted — карта и размер холста, под которые вписана; touched — человек двигал камеру сам
  const cam = useRef({ x: 0, y: 0, k: 1, fitted: '', touched: false })
  const images = useRef(new Map<string, HTMLImageElement>())
  const dirty = useRef(true)
  const anim = useRef(new Map<string, { path: Pt[]; t0: number }>())
  const pings = useRef<Ping[]>([])
  // плавный перелёт камеры к пингу «сюда»
  const flight = useRef<{ from: { x: number; y: number; k: number }; to: Pt; k: number; t0: number } | null>(null)
  const fx = useRef<VfxEngine>(null as unknown as VfxEngine)
  fx.current ??= new VfxEngine()
  useEffect(() => () => fx.current.dispose(), [])
  const weather = useRef<WeatherGL | null>(null)
  weather.current ??= new WeatherGL()
  const floats = useRef<FloatText[]>([])
  // живая сцена (map.scene): WebGL-рендер, его кадр рисуется сюда под сеткой и жетонами
  const scene = useRef<SceneRenderer | null>(null)
  const sceneOff = useRef(false)
  const biome = useRef<BiomeSet | null>(null)
  const biomeId = map.scene?.biome ?? null
  const hasScene = !!map.scene
  useEffect(() => {
    if (!hasScene) return
    // PixiJS грузится только для карт со сценой
    let r: SceneRenderer | null = null
    let live = true
    const off = () => {
      if (!live) return
      scene.current = null
      sceneOff.current = true
      dirty.current = true
    }
    sceneOff.current = false
    void import('../scene/SceneRenderer').then(({ SceneRenderer }) => {
      if (!live) return
      const sr = new SceneRenderer()
      r = sr
      sr.onChange = () => {
        sr.invalidate()
        dirty.current = true
      }
      sr.onShadow = () => (dirty.current = true)
      scene.current = sr
      void sr.init().then(
        () => (dirty.current = true),
        off,
      )
    }, off)
    return () => {
      live = false
      scene.current = null
      r?.destroy()
    }
  }, [hasScene])
  useAsync(
    [biomeId],
    () => {
      biome.current = null
      if (!biomeId) return
      return loadBiome(biomeId)
    },
    (b) => {
      biome.current = b
      dirty.current = true
    },
  )
  const props = useRef({ map, viewer, overlays, artOf })
  props.current = { map, viewer, overlays, artOf }
  const drag = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean; pan: boolean } | null>(null)
  const pinch = useRef(new Map<number, Pt>())
  // где жетоны нарисованы в последнем кадре — по ним попадание курсором
  const drawnPos = useRef(new Map<string, Pt>())
  const unseen = useRef<ReadonlySet<string> | null>(null)

  useEffect(() => {
    dirty.current = true
  }, [map, viewer, overlays])
  // настройки (производительность, щадящий режим) поменялись — перерисовать
  useEffect(() => subscribeSettings(() => (dirty.current = true)), [])

  const img = useCallback((url: string | null | undefined) => {
    if (!url) return null
    let im = images.current.get(url)
    if (!im) {
      im = new Image()
      im.onload = () => (dirty.current = true)
      im.src = url
      images.current.set(url, im)
    }
    return im.complete && im.naturalWidth ? im : null
  }, [])

  /** где жетон сейчас: с учётом анимации шага и чужого перетаскивания */
  const posOf = useCallback((t: MapToken, now: number): Pt => {
    const dr = props.current.overlays?.drags?.[t.id]
    if (dr) return dr
    const a = anim.current.get(t.id)
    if (a) {
      const per = stepMs(a.path.length - 1)
      const i = (now - a.t0) / per
      if (i >= a.path.length - 1) {
        anim.current.delete(t.id)
        return { x: t.x, y: t.y }
      }
      const k = Math.floor(i)
      const f = i - k
      const p0 = a.path[k]
      const p1 = a.path[k + 1]
      return { x: p0.x + (p1.x - p0.x) * f, y: p0.y + (p1.y - p0.y) * f - Math.sin(f * Math.PI) * 4 }
    }
    return { x: t.x, y: t.y }
  }, [])

  const st: CanvasState = { canvas, dark, cam, dirty, anim, pings, flight, fx, weather, floats, scene, sceneOff, biome, props, drag, pinch, drawnPos, unseen, img, posOf }

  useImperativeHandle(ref, () => makeMapHandle(st))

  // рисование
  useEffect(() => {
    let raf = 0
    let last = performance.now()
    // предел кадров из настроек устройства: лишние кадры пропускаем, dt копится
    const cap = createFrameCap()
    const draw = () => {
      raf = requestAnimationFrame(draw)
      const now = performance.now()
      const { maxFps, performance: perf } = getDeviceSettings()
      if (!cap(now, maxFps)) return
      const dt = now - last
      last = now
      const c = canvas.current
      if (!c) return
      drawMapFrame(st, c, now, dt, perf)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
    // st — те же ссылки и те же img, posOf: цикл кадров заводится заново только вместе с ними
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, posOf])

  // колёсико двигает только карту: React вешает wheel пассивно, и страница уезжала бы вместе с ней
  useEffect(() => {
    const c = canvas.current
    const hold = (e: WheelEvent) => e.preventDefault()
    c?.addEventListener('wheel', hold, { passive: false })
    return () => c?.removeEventListener('wheel', hold)
  }, [])

  const input = canvasInput(st, { onPointer, onWheelTool, onToken, onDoor })
  return <canvas ref={canvas} className={`mp-canvas${className ? ` ${className}` : ''}`} {...input} />
})
