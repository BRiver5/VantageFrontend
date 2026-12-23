/** Редактор карты мира: инструменты (кисти, линии, подписи, значки), их настройки по умолчанию и типы отмены. */
import type { ClimateOpts } from './climate'
import type { SculptLimit, SculptMode } from './sculpt'
import {
  Blend,
  Droplet,
  Earth,
  Fence,
  Footprints,
  Lasso,
  Leaf,
  MapPin,
  MapPinPlus,
  Mountain,
  MousePointer2,
  PaintBucket,
  Paintbrush,
  Pencil,
  Route,
  Ruler,
  Slice,
  Snowflake,
  Spline,
  Sprout,
  Sun,
  Trees,
  Type,
  UnfoldVertical,
  Waves,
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

/** Все инструменты редактора: подпись, значок, клавиша, подсказка при наведении */
export const TOOLS: ToolInfo[] = [
  {
    id: 'select',
    label: 'Выбор',
    icon: MousePointer2,
    key: 'V',
    hint: 'Щёлкните по месту, подписи или линии, чтобы изменить. Тяните пустое место — карта сдвинется',
  },
  { id: 'land', label: 'Суша', icon: Paintbrush, key: 'B', hint: 'Берег сам станет неровным. Правая кнопка — вода' },
  // вода — та же кисть суши в режиме «Стереть»: своей кнопки у неё нет
  { id: 'sea', label: 'Суша', icon: Paintbrush, key: 'W', hint: 'Стирает сушу: заливы, озёра, проливы' },
  { id: 'mountain', label: 'Горы', icon: Mountain, key: 'M', hint: 'Горы встают сами по мазку' },
  { id: 'relief', label: 'Высоты', icon: UnfoldVertical, key: 'H', hint: 'Поднять, опустить, выровнять, размыть дождём' },
  { id: 'canyon', label: 'Ущелье', icon: Slice, key: 'C', hint: 'Ведите мышью — разлом врежется в рельеф' },
  { id: 'smooth', label: 'Смягчить края', icon: Blend, key: 'S', hint: 'Сглаживает берега и края лесов, гор, пустынь' },
  { id: 'forest', label: 'Лес', icon: Trees, key: 'F', hint: 'В снегу деревья станут елями' },
  { id: 'desert', label: 'Пустыня', icon: Sun, key: 'D', hint: 'Пески и дюны' },
  { id: 'snow', label: 'Снег', icon: Snowflake, key: 'N', hint: 'Снега и ледники; горы под снегом белеют' },
  { id: 'swamp', label: 'Болото', icon: Sprout, key: 'J', hint: 'Топи и кочки' },
  { id: 'spring', label: 'От истока', icon: Droplet, key: 'I', hint: 'Щёлкните, где бьёт родник, — река сама найдёт путь к морю' },
  { id: 'river', label: 'Вручную', icon: Spline, key: 'R', hint: 'Ведите от истока к устью — река расширяется к концу' },
  { id: 'lake', label: 'Озеро', icon: PaintBucket, key: 'Q', hint: 'Щёлкните в ложбине — вода заполнит её до краёв' },
  { id: 'pin', label: 'Место', icon: MapPinPlus, key: 'P', hint: 'Город, храм, подземелье. Место можно связать со статьёй' },
  { id: 'road', label: 'Дорога', icon: Route, key: 'O', hint: 'Ведите мышью от города к городу; мосты встанут сами' },
  { id: 'border', label: 'Граница', icon: Fence, key: 'G', hint: 'Граница королевства — пунктир с каймой' },
  { id: 'label', label: 'Подпись', icon: Type, key: 'T', hint: 'Щёлкните по карте и выберите, что подписать' },
  { id: 'area', label: 'Область', icon: Lasso, key: 'A', hint: 'Закрасьте, где создавать' },
  { id: 'measure', label: 'Линейка', icon: Ruler, key: 'U', hint: 'Щёлкайте по карте — длина пути. Щелчок по первой точке посчитает площадь' },
  { id: 'sketch', label: 'Набросок', icon: Pencil, key: 'K', hint: 'Карандаш для заметок: его видите только вы' },
  { id: 'travel', label: 'Путешествие', icon: Footprints, key: 'L', hint: 'Маршрут по правилам 5e: дни, ночлеги, припасы' },
]

export type ToolGroupId = 'select' | 'land' | 'nature' | 'rivers' | 'places' | 'label'
/** Левая колонка: группа → инструменты в правой панели. «Область» живёт в «Создать само», линейка, набросок и путешествие — в «Ещё» */
export const TOOL_GROUPS: { id: ToolGroupId; label: string; icon: LucideIcon; tools: Tool[] }[] = [
  { id: 'select', label: 'Выбор', icon: MousePointer2, tools: ['select'] },
  { id: 'land', label: 'Земля', icon: Earth, tools: ['land', 'mountain', 'relief', 'canyon', 'smooth'] },
  { id: 'nature', label: 'Природа', icon: Leaf, tools: ['forest', 'desert', 'snow', 'swamp'] },
  { id: 'rivers', label: 'Реки', icon: Waves, tools: ['spring', 'river', 'lake'] },
  { id: 'places', label: 'Места', icon: MapPin, tools: ['pin', 'road', 'border'] },
  { id: 'label', label: 'Подпись', icon: Type, tools: ['label'] },
]
/** Группа инструмента; вода — та же «Суша» */
export const groupOf = (t: Tool) => TOOL_GROUPS.find((g) => g.tools.includes(t === 'sea' ? 'land' : t))
/** Кисти с режимом «Рисовать | Стереть» */
export const canErase = (t: Tool) => t === 'area' || (isBrush(t) && t !== 'smooth' && t !== 'relief')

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
  sea: { size: 120, strength: 0.7, noise: 0.6 },
  mountain: { size: 60, strength: 0.6, noise: 0.5 },
  forest: { size: 70, strength: 0.6, noise: 0.6 },
  desert: { size: 110, strength: 0.5, noise: 0.5 },
  snow: { size: 110, strength: 0.5, noise: 0.5 },
  swamp: { size: 60, strength: 0.6, noise: 0.6 },
  smooth: { size: 90, strength: 0.7, noise: 0 },
  relief: { size: 80, strength: 0.5, noise: 0 },
}

/** Новый размер кисти; у «Суши» он один на «Рисовать» и «Стереть» */
export const patchBrush = (all: Record<BrushTool, BrushSet>, t: BrushTool, p: Partial<BrushSet>): Record<BrushTool, BrushSet> => ({
  ...all,
  ...(t === 'land' || t === 'sea' ? { land: { ...all.land, ...p }, sea: { ...all.sea, ...p } } : { [t]: { ...all[t], ...p } }),
})
export const resizeBrush = (all: Record<BrushTool, BrushSet>, t: BrushTool, size: number) =>
  patchBrush(all, t, { size: Math.round(Math.min(400, Math.max(8, size))) })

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
