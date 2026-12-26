/**
 * Холст карты: типы рисования — наложения (досягаемость, путь, прицел, выделение,
 * линейка, здоровье, заметки и рисунки слоёв), наложение редактора
 * сцены, ручка MapCanvasHandle,
 * всплывающий текст, пинги, вид камеры.
 */
import type { HealthView } from '../../rooms/health'
import type { MapToken, MapVfx, Pt } from '../types'
import type { PingKind } from '../pings'
import type { RulerOverlay } from './ruler'
import type { TokenLook } from '../tokenLooks'
import type { MapDrawing, MapNote, MapSound } from '../layers/types'

/** Стрелка лестницы: середина, ведёт ли вверх, название этажа */
export interface StairMark {
  at: Pt
  up: boolean
  label: string
  /** выход за край карты: только подпись, никуда не переносит; число — куда смотрит стрелка, градусы от севера по часовой */
  exit?: number
}

export interface MapOverlays {
  /** лестницы этого этажа */
  stairs?: readonly StairMark[]
  /** бойцы других этажей, которых видно через проём: только показ, с подписью высоты */
  others?: readonly MapToken[]
  /** досягаемые клетки и их стоимость */
  reach?: Map<string, number> | null
  /** путь под курсором: центры клеток */
  path?: Pt[] | null
  /** подпись у конца пути: дистанция; over — не хватает движения */
  pathLabel?: { text: string; over?: boolean } | null
  /** фигура наведения (от сервера или своя до ответа) */
  /** cells — клетки под шаблоном (квадраты или шестиугольники), подсветка до ответа сервера */
  aim?: { polygon: Pt[]; color: string; origin?: Pt; ok: boolean; cells?: [number, number][] } | null
  /** объёмная область заклинания вместо плоской фигуры aim: пятно, кубики, контуры задетых (areaVolume) */
  volume?: AreaVolume | null
  /** имена под жетонами: hover — только под курсором и выбранным (hovered) */
  labels?: 'all' | 'hover'
  hovered?: string | null
  /** кого заденет область: token_id → кем приходится наводящему */
  struck?: Record<string, string>
  /** досягаемость одним контуром, а не клетками */
  reachOutline?: boolean
  /** кроны деревьев поверх жетонов; fade — точки карты, над которыми крона просвечивает */
  crowns?: { fade: readonly Pt[] } | null
  /** значки состояний у жетона: token_id → картинки */
  badges?: Record<string, string[]>
  /** отношение токенов под фигурой */
  relations?: Record<string, 'enemy' | 'ally' | 'self' | 'neutral'>
  /** шанс над целью */
  chances?: Record<string, number>
  selected?: string | null
  picked?: string[]
  /** чужие перетаскивания: token_id → точка */
  drags?: Record<string, Pt>
  /** конструктор: показывать стены, свет, сетку ярче */
  editor?: boolean
  /** черновик стены в конструкторе */
  draft?: Pt[] | null
  /** конструктор: высоты пола числами и цветом */
  heights?: boolean
  /** черновик — замкнутый контур (зона) */
  closeDraft?: boolean
  /** предметы, до которых можно дотянуться: пульсируют */
  reachItems?: string[]
  /** чужие шаблоны наведения: бледно */
  ghosts?: { polygon: Pt[]; color: string; volume?: AreaVolume | null }[]
  /** линейка или маршрут перетаскивания с ценой и атаками по возможности */
  ruler?: RulerOverlay | null
  /** p1/hud: мои цели (id жетонов) — прицел на жетоне */
  targets?: readonly string[]
  /** p1/hud: рамка выделения целей */
  targetBox?: { a: Pt; b: Pt } | null
  /** здоровье под жетонами: token_id → вид для зрителя (игроку о врагах — только состояние) */
  health?: Record<string, HealthView>
  /** жетон того, чей сейчас ход */
  turn?: string | null
  /** p2/editor: выбрано несколько объектов (id) */
  multi?: readonly string[]
  /** p2/editor: рамка выбора в конструкторе */
  selectBox?: { a: Pt; b: Pt } | null
  /** состояния на жетонах: token_id → признаки вида (tokenLooks) */
  looks?: Record<string, TokenLook>
  /** среди состояний есть движущиеся — перерисовывать каждый кадр */
  looksLive?: boolean
  /** p2/layers: метки, рисунки, значки звуков (мастеру), выбранное в слоях */
  notes?: readonly MapNote[]
  drawings?: readonly MapDrawing[]
  drawingDraft?: { drawing: MapDrawing; open: boolean; cursor?: Pt | null } | null
  sounds?: readonly MapSound[] | null
  layerSelected?: string | null
  /** откуда слушает мастер («слушать отсюда») */
  listener?: Pt | null
  /** редактор сцены: выбранные сплайны, их точки и касательные, рамки объектов */
  sceneEdit?: SceneEditOverlay | null
}

/** Область заклинания в пикселях карты */
export interface AreaVolume {
  shape: string
  polygon: Pt[]
  cells: [number, number][]
  origin: Pt
  /** градусы, куда направлена */
  angle: number
  size: number
  width?: number
  /** стихия — ключ палитры ELEMENT */
  element: string
  /** в пределах дальности */
  ok: boolean
  /** когда появилась (performance.now) — от неё область вырастает */
  t0: number
}

export interface SceneEditOverlay {
  lines: { poly: Pt[]; width: number; closed?: boolean; hot?: boolean }[]
  points: { p: Pt; hot?: boolean }[]
  handles: { from: Pt; to: Pt }[]
  /** рамки выбранных объектов (повёрнутые): центр, размер, угол в градусах */
  frames: { x: number; y: number; w: number; h: number; rotation: number; rotate?: { handle: Pt; base: Pt }; corners?: Pt[] }[]
  /** куда встанет кисть / объект под курсором */
  cursor?: { p: Pt; r: number } | null
  /** точки пересечения стен (ромбики) */
  crossings?: Pt[]
  /** кусок стены под курсором, который уберётся по клику */
  danger?: { polys: Pt[][]; width: number } | null
  /** вырезанные куски: пунктир и плюс «вернуть» */
  cuts?: { polys: Pt[][]; plus: Pt; hot?: boolean }[]
  /** помещения: штриховка и контур; hot — выбранное или под курсором */
  areas?: { poly: Pt[]; hot?: boolean }[]
  /** режим «Рельеф»: белые контуры уровней (отрезки x0,y0,x1,y1) и метки с высотой в футах */
  relief?: { segs: Float32Array; labels: { x: number; y: number; h: number }[] } | null
  /** призрак ставимого объекта под курсором: картинка, центр, размер, угол в градусах */
  ghost?: { url: string; x: number; y: number; w: number; h: number; rotation: number } | null
  /** белый контур по силуэту объекта (открыто его колесо) */
  outline?: { url: string; x: number; y: number; w: number; h: number; rotation: number; flip?: boolean } | null
  /** помещение под пресетом «помещение» (белый контур); pending — обставлено, ждёт «принять / убрать» */
  room?: { poly: Pt[]; pending?: boolean } | null
}

export interface MapViewer {
  isDm: boolean
  /** жетоны, чьими глазами смотрим (игрок — свои) */
  eyes: string[]
  /** мастер «глазами игрока» */
  asPlayer?: boolean
}

export interface MapCanvasHandle {
  /** экран → карта */
  toMap: (clientX: number, clientY: number) => Pt
  /** карта → экран (clientX/clientY) */
  toClient: (p: Pt) => Pt
  centerOn: (p: Pt) => void
  ping: (p: Pt, color?: string, kind?: PingKind) => void
  /** плавно перевести камеру в точку; zoom — масштаб камеры (как у мастера) */
  panTo: (p: Pt, zoom?: number | null) => void
  /** подвинуть камеру, если точка ушла за край или под панели */
  reveal: (p: Pt) => void
  /** текущий масштаб камеры */
  zoom: () => number
  /** точка карты в центре экрана */
  center: () => Pt
  /** радиус видимого вокруг центра, px карты */
  seen: () => number
  vfx: (v: MapVfx, at: (combatantId: string) => Pt | null) => void
  /** разовый пресет в точке (зона легла, предмет упал) */
  effect: (presetId: string, p: Pt, size?: number) => void
  /** анимация атаки без map.vfx (attackFx): жест или полёт, удар, числа */
  attack: (
    plan: { gesture: string; travel: string | null; impact: string | null; melee: boolean },
    from: Pt | null,
    targets: { at: Pt; miss: Pt | null; text: string; color: string }[],
    palette: string[],
  ) => void
  /** анимировать ход по клеткам */
  /** видит ли смотрящий этот жетон (туман, тьма, стены) */
  sees: (tokenId: string) => boolean
  walk: (tokenId: string, path: Pt[]) => void
}

export interface FloatText {
  x: number
  y: number
  text: string
  color: string
  life: number
}

export interface Ping {
  p: Pt
  t0: number
  color: string
  /** вид пинга; нет — обычный */
  kind?: PingKind
}

/** камера: сдвиг и масштаб */
export interface View {
  x: number
  y: number
  k: number
}

/** загруженная картинка или null, пока грузится */
export type ImgFn = (url: string | null | undefined) => HTMLImageElement | null
