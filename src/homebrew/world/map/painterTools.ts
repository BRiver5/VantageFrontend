/** Редактор карты мира: инструменты (кисти, линии, подписи, значки), их настройки по умолчанию и типы отмены. */
import type { ClimateOpts } from './climate'
import type { SculptLimit, SculptMode } from './sculpt'
import {
  Blend,
  Droplet,
  Droplets,
  Footprints,
  MountainSnow,
  Pencil,
  Ruler,
  Mountain,
  MousePointer2,
  Paintbrush,
  Route,
  Snowflake,
  Spline,
  Sun,
  Trees,
  Type,
  Lasso,
  Waves,
  Fence,
  Zap,
  MapPin,
  PaintBucket,
  type LucideIcon,
} from 'lucide-react'

import type { HomebrewMapLabel, HomebrewMapLine, HomebrewMapPin, HomebrewMapRealm, HomebrewMapSketch, MapLabelStyle, MapPinIcon } from '../../../api'
import type { Channel, Rect } from './masks'
import type { MapStyle } from './terrainGL'
import type { Selection } from './vectors'
import type { Layers } from './layers'

export type BrushTool = Channel | 'sea' | 'smooth' | 'relief'
export type LineTool = HomebrewMapLine['kind']
/** spring — исток реки, measure — линейка, sketch — карандаш */
export type Tool = 'select' | BrushTool | LineTool | 'spring' | 'lake' | 'label' | 'pin' | 'area' | 'measure' | 'sketch' | 'travel'
export type SketchColor = HomebrewMapSketch['color']

export interface Vec {
  pins: HomebrewMapPin[]
  labels: HomebrewMapLabel[]
  lines: HomebrewMapLine[]
  sketch: HomebrewMapSketch[]
  /** убранные мосты (доли карты) */
  fords: [number, number][]
  realms: HomebrewMapRealm[]
}

export interface ToolInfo {
  id: Tool
  label: string
  icon: LucideIcon
  key: string
  hint: string
}

export const TOOL_GROUPS: ToolInfo[][] = [
  [
    {
      id: 'select',
      label: 'Выбор',
      icon: MousePointer2,
      key: 'V',
      hint: 'Щёлкните по метке, подписи или линии, чтобы изменить. Тяните пустое место — карта сдвинется.',
    },
  ],
  [
    {
      id: 'land',
      label: 'Суша',
      icon: Paintbrush,
      key: 'B',
      hint: 'Рисуйте сушу — берег сам станет неровным. Правая кнопка — вода.',
    },
    {
      id: 'sea',
      label: 'Вода',
      icon: Waves,
      key: 'W',
      hint: 'Стирает сушу: заливы, озёра, проливы.',
    },
    {
      id: 'mountain',
      label: 'Горы',
      icon: Mountain,
      key: 'M',
      hint: 'Горы встают сами по мазку. Правая кнопка — стереть.',
    },
    {
      id: 'forest',
      label: 'Лес',
      icon: Trees,
      key: 'F',
      hint: 'Лес. В снегу деревья станут елями. Правая кнопка — стереть.',
    },
    {
      id: 'desert',
      label: 'Пустыня',
      icon: Sun,
      key: 'D',
      hint: 'Пески и дюны. Правая кнопка — стереть.',
    },
    {
      id: 'snow',
      label: 'Снег',
      icon: Snowflake,
      key: 'N',
      hint: 'Снега и ледники; горы под снегом белеют. Правая кнопка — стереть.',
    },
    {
      id: 'swamp',
      label: 'Болото',
      icon: Droplets,
      key: 'J',
      hint: 'Топи и кочки. Правая кнопка — стереть.',
    },
    {
      id: 'smooth',
      label: 'Сгладить',
      icon: Blend,
      key: 'S',
      hint: 'Смягчает берега и края лесов, гор, пустынь — убирает кляксы.',
    },
    {
      id: 'relief',
      label: 'Рельеф',
      icon: MountainSnow,
      key: 'H',
      hint: 'Лепите высоты: поднять, опустить, сгладить, выровнять, размыть дождём.',
    },
  ],
  [
    {
      id: 'river',
      label: 'Река',
      icon: Spline,
      key: 'R',
      hint: 'Ведите от истока к устью — река расширяется к концу.',
    },
    {
      id: 'spring',
      label: 'Исток',
      icon: Droplet,
      key: 'I',
      hint: 'Щёлкните, где бьёт родник, — река сама найдёт путь вниз, к морю или озеру.',
    },
    {
      id: 'lake',
      label: 'Залить низину',
      icon: PaintBucket,
      key: 'Q',
      hint: 'Щёлкните в ложбине между холмами — вода заполнит её до краёв, не опуская рельеф, и озеро получит название.',
    },
    {
      id: 'road',
      label: 'Дорога',
      icon: Route,
      key: 'O',
      hint: 'Ведите мышью от города к городу.',
    },
    {
      id: 'border',
      label: 'Граница',
      icon: Fence,
      key: 'G',
      hint: 'Граница королевства — пунктир с каймой.',
    },
    {
      id: 'canyon',
      label: 'Ущелье',
      icon: Zap,
      key: 'C',
      hint: 'Ведите мышью — разлом врезается в рельеф, со стенами в тени и на свету, к концам сужается. Реку можно пустить по дну.',
    },
  ],
  [
    {
      id: 'label',
      label: 'Подпись',
      icon: Type,
      key: 'T',
      hint: 'Щёлкните по карте и выберите, что подписать. Ручки рамки: углы — размер, кружок — поворот, ромб — дуга; двойной щелчок или Enter — править текст.',
    },
    {
      id: 'pin',
      label: 'Метка',
      icon: MapPin,
      key: 'P',
      hint: 'Город, храм, подземелье. Метку можно связать со статьёй — на странице мира она будет открывать её.',
    },
    {
      id: 'area',
      label: 'Область заселения',
      icon: Lasso,
      key: 'A',
      hint: 'Закрасьте, где заселять, — «Заселить» поставит города и названия только там. Правая кнопка стирает.',
    },
  ],
  [
    {
      id: 'measure',
      label: 'Линейка',
      icon: Ruler,
      key: 'U',
      hint: 'Щёлкайте по карте — длина пути в км. Щелчок по первой точке замыкает и считает площадь. Esc или правая кнопка — заново.',
    },
    {
      id: 'sketch',
      label: 'Набросок',
      icon: Pencil,
      key: 'K',
      hint: 'Карандаш для заметок — его видите только вы, в редакторе. Правая кнопка стирает штрих.',
    },
    {
      id: 'travel',
      label: 'Путешествие',
      icon: Footprints,
      key: 'L',
      hint: 'Маршрут по правилам 5e: щёлкайте остановки — путь пройдёт по местности, справа — дни, ночлеги и припасы.',
    },
  ],
]
export const TOOLS = TOOL_GROUPS.flat()
export const TOOL = Object.fromEntries(TOOLS.map((t) => [t.id, t])) as Record<Tool, ToolInfo>
export const isBrush = (t: Tool): t is BrushTool => ['land', 'sea', 'mountain', 'forest', 'desert', 'snow', 'swamp', 'smooth', 'relief'].includes(t)
export const isLine = (t: Tool): t is LineTool => t === 'river' || t === 'road' || t === 'border' || t === 'canyon'

export interface BrushSet {
  size: number
  strength: number
  noise: number
}
export const DEFAULT_BRUSH: Record<BrushTool, BrushSet> = {
  land: { size: 120, strength: 0.7, noise: 0.6 },
  sea: { size: 90, strength: 0.7, noise: 0.6 },
  mountain: { size: 60, strength: 0.6, noise: 0.5 },
  forest: { size: 70, strength: 0.6, noise: 0.6 },
  desert: { size: 110, strength: 0.5, noise: 0.5 },
  snow: { size: 110, strength: 0.5, noise: 0.5 },
  swamp: { size: 60, strength: 0.6, noise: 0.6 },
  smooth: { size: 90, strength: 0.7, noise: 0 },
  relief: { size: 80, strength: 0.5, noise: 0 },
}

export const LABEL_DEFAULT: Record<MapLabelStyle, string> = {
  realm: 'Королевство',
  region: 'Область',
  sea: 'Море',
  mountains: 'Горы',
  forest: 'Лес',
  city: 'Город',
}

export type Undo =
  | { t: 'mask'; rect: Rect; parts: [Uint8ClampedArray, Uint8ClampedArray] }
  | { t: 'vec'; vec: Vec }
  /** новый мир из генератора: маски целиком, слой векторов (реки) и основа рельефа — одним шагом */
  | { t: 'gen'; rect: Rect; parts: [Uint8ClampedArray, Uint8ClampedArray]; vec: Vec; base: HeightBase }
  /** мазок кисти рельефа: кусок масок и прежняя основа высот */
  | { t: 'relief'; rect: Rect; parts: [Uint8ClampedArray, Uint8ClampedArray]; base: HeightBase }

/** Основа рельефа для отмены: высоты и их точка отсчёта (см. HeightModel) */
export type HeightBase = { base: Float32Array | null; dbase: Float32Array | null }

export type SaveState = 'clean' | 'dirty' | 'saving' | 'saved' | 'error'

export const MIN_Z = 0.15
export const MAX_Z = 6
export const round4 = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 10000) / 10000

/** Свежие значения состояния для обработчиков мыши и клавиатуры (live.current) */
export interface Live {
  tool: Tool
  brushes: Record<BrushTool, BrushSet>
  lineWidth: Record<LineTool, number>
  labelStyle: MapLabelStyle
  pinIcon: MapPinIcon
  style: MapStyle
  seed: number
  roughness: number
  vec: Vec
  sel: Selection
  erase: boolean
  /** климат генератора */
  climate: ClimateOpts
  sculptMode: SculptMode
  /** где работает кисть рельефа: везде, выше или ниже порога */
  sculptLimit: SculptLimit
  sketchColor: SketchColor
  /** слои редактора: скрытые и запертые не выбираются и не рисуются */
  layers: Layers
  /** размер кисти области заселения, px карты */
  areaSize: number
  /** следующий щелчок по карте — сюда (совмещение подложки); null — обычная работа инструмента */
  pick: ((p: [number, number]) => void) | null
}

/** Отложить перерисовку до кадра: залить кусок масок, перестроить рельеф, расставить значки */
export type Schedule = (what: { upload?: Rect; terrain?: boolean; glyphs?: Rect | 'all' }) => void
