/**
 * Общее состояние холста карты (MapCanvas): ссылки, которые читают и меняют кадр (frame.ts),
 * ручка (handle.ts) и ввод (input.ts). Сами ссылки заводит MapCanvas — здесь только их вид.
 */
import type { RefObject } from 'react'
import type { BattleMap, MapToken, Pt } from '../types'
import type { FloatText, ImgFn, MapOverlays, MapViewer, Ping } from '../render/types'
import type { VfxEngine } from '../vfx'
import type { WeatherGL } from '../render/weatherGL'
import type { SceneRenderer } from '../../scene/SceneRenderer'
import type { BiomeSet } from '../../scene/biome'

/** камера; fitted — карта и размер холста, под которые вписана; touched — человек двигал камеру сам */
export type CanvasCam = { x: number; y: number; k: number; fitted: string; touched: boolean }

/** плавный перелёт камеры к пингу «сюда» */
export type CanvasFlight = { from: { x: number; y: number; k: number }; to: Pt; k: number; t0: number }

/** пропсы последнего рендера: кадр и обработчики берут их отсюда */
export type CanvasProps = { map: BattleMap; viewer: MapViewer; overlays: MapOverlays | undefined; artOf: (t: MapToken) => string | null }

export interface CanvasState {
  canvas: RefObject<HTMLCanvasElement | null>
  /** холст карты освещённости (drawLighting) */
  dark: RefObject<HTMLCanvasElement | null>
  cam: RefObject<CanvasCam>
  /** надо перерисовать в следующем кадре */
  dirty: RefObject<boolean>
  /** шаги жетонов: путь и начало */
  anim: RefObject<Map<string, { path: Pt[]; t0: number }>>
  pings: RefObject<Ping[]>
  flight: RefObject<CanvasFlight | null>
  fx: RefObject<VfxEngine>
  weather: RefObject<WeatherGL | null>
  floats: RefObject<FloatText[]>
  /** живая сцена (map.scene): WebGL-рендер, его кадр рисуется под сеткой и жетонами */
  scene: RefObject<SceneRenderer | null>
  /** WebGL сцены не запустился: вещи рисует обычный холст */
  sceneOff: RefObject<boolean>
  biome: RefObject<BiomeSet | null>
  props: RefObject<CanvasProps>
  drag: RefObject<{ x: number; y: number; cx: number; cy: number; moved: boolean; pan: boolean } | null>
  /** пальцы на холсте: pointerId → точка экрана */
  pinch: RefObject<Map<number, Pt>>
  /** где жетоны нарисованы в последнем кадре — по ним попадание курсором */
  drawnPos: RefObject<Map<string, Pt>>
  /** жетоны, которых смотрящий не видит: их нет ни под курсором, ни на слух */
  unseen: RefObject<ReadonlySet<string> | null>
  img: ImgFn
  /** где жетон сейчас: с учётом анимации шага и чужого перетаскивания */
  posOf: (t: MapToken, now: number) => Pt
}
