/**
 * Живая сцена карты (BattleMap.scene) — контракт vantageserver schemas/battle_map.py (MapScene).
 * Ссылки на картинки (texture, base, asset у декора) — ключ биома («objects/trees_14d») или id ассета.
 */
import type { Pt } from '../maps/types'

export interface ScenePoint {
  x: number
  y: number
  /** касательные — смещения от точки; нет — угол */
  h_in?: Pt | null
  h_out?: Pt | null
}

export interface PathSegment {
  id: string
  from_t: number
  to_t: number
  kind: 'bridge' | 'stairs'
  style_key?: string | null
}

export interface ScenePath {
  id: string
  points: ScenePoint[]
  closed: boolean
  width: number
  texture?: string | null
  edge_soft: number
  opacity: number
  z: number
  segments: PathSegment[]
  level_id?: string | null
}

export interface WallDecor {
  asset: string
  spacing: number
  height_offset: number
  scale: number
}

export interface DoorSlot {
  id: string
  from_t: number
  to_t: number
  kind: 'door' | 'window' | 'gap'
  /** вид: дверь — wood, iron, double, bars; окно — glass, shutters, bars, slit (см. scene/openings.ts) */
  style?: string | null
  /** открыта (дверь — и для игры: сервер ставит так игровую дверь; окно — створки/ставни) */
  open?: boolean
  /** в какую сторону открывается: 1 — влево от направления стены, −1 — вправо */
  swing?: 1 | -1
  /** картинка из библиотеки (портал пака: id ассета); нет — рисуется сама по style */
  asset?: string | null
}

export type WallShape = 'free' | 'line' | 'rect' | 'circle'

export interface SceneWall {
  id: string
  shape: WallShape
  points: ScenePoint[]
  closed: boolean
  texture?: string | null
  width: number
  tint?: string | null
  decor: WallDecor[]
  blocks: { move: boolean; sight: boolean; light: boolean; sound: boolean }
  height_ft: number
  doors: DoorSlot[]
  z: number
  level_id?: string | null
  /** замкнутая стена — помещение: внутри можно положить пол */
  room?: boolean
  /** пол помещения: тайлящаяся текстура (id ассета или ключ биома); пусто — без пола */
  floor?: string | null
  floor_tile_px?: number
}

export interface SceneWorld {
  light_color: string
  light_intensity: number
  indirect: number
  sky_intensity: number
  wind_strength: number
  /** куда дует ветер, градусы (как shadow_angle: 0 — вправо, 90 — вниз); нет — DEFAULT_WIND_ANGLE */
  wind_angle?: number
  shadow_angle: number
  shadow_length: number
}

export interface SceneGround {
  base?: string | null
  tile_px: number
  tint?: string | null
}

export interface MapScene {
  biome: string
  season?: string | null
  ground: SceneGround
  paths: ScenePath[]
  walls_art: SceneWall[]
  world: SceneWorld
  height_map_url?: string | null
  /** вода: мазки кисти (озёра, реки, болота) с волнами; на сервере — свободный словарь */
  water?: SceneWater | null
  /** рельеф: мазки кисти высот, утёсы и склоны */
  relief?: SceneRelief | null
  /** помещения под крышей: солнце и небо туда не светят, погоды нет — только свои источники света */
  interiors?: SceneInterior[]
}

/** Помещение: контур пространства внутри стен (заливка по клику), до осей стен. */
/**
 * Пространство внутри стен (заливка по клику): пол и крыша. Под крышей (roof не false) солнце, небо
 * и погода внутрь не попадают; без крыши — двор, только пол.
 */
export interface SceneInterior {
  id: string
  points: Pt[]
  /** сколько света снаружи попадает внутрь (окна, щели): 0 — темнота, 1 — как снаружи */
  light: number
  level_id?: string | null
  /** под крышей; нет поля — да (помещения, сделанные до пола) */
  roof?: boolean
  /** пол: id ассета или ключ биома тайлящейся текстуры; пусто — без пола */
  floor?: string | null
  floor_tile_px?: number
  /** прозрачность пола: площадка над головой, под которой видно улицу; нет поля — сплошной */
  floor_alpha?: number | null
  name?: string | null
}

/** Мазок кисти воды: круг radius вдоль точек; erase — стереть воду (суша). */
export interface WaterStroke {
  id: string
  points: ScenePoint[]
  radius: number
  erase?: boolean
}

export type WaterStyle = 'lake' | 'sea' | 'swamp' | 'river'

export interface SceneWater {
  strokes: WaterStroke[]
  style?: WaterStyle
  /** сила волн 0..1 */
  waves?: number
  /** камни в воде: плотность 0..1 (нет — по умолчанию, 0 — без камней) */
  rocks?: number
}

/**
 * Мазок кисти высот: круглая кисть радиуса radius вдоль точек.
 * set — пол становится height_ft; raise — не ниже; lower — не выше; add — плюс height_ft к тому, что под кистью (новый ярус).
 */
export interface ReliefStroke {
  id: string
  points: ScenePoint[]
  radius: number
  height_ft: number
  mode: 'set' | 'raise' | 'lower' | 'add'
  level_id?: string | null
}

export interface SceneRelief {
  strokes: ReliefStroke[]
  /** камень обрывов: палитра `ink:*` (scene/relief INK_CLIFFS); старые id полос рисуются палитрой по умолчанию */
  cliff?: string | null
  /** ширина уступа у края: доля px на фут на фут перепада (см. ledgePx) */
  face?: number
  /** стиль мостов и лестниц через рельеф: id ассета (полоса или цельная картинка); пусто — по умолчанию */
  bridge?: string | null
  stairs?: string | null
}

export const DEFAULT_WORLD: SceneWorld = {
  light_color: '#ffffff',
  light_intensity: 1,
  indirect: 0.5,
  sky_intensity: 1,
  wind_strength: 0.3,
  shadow_angle: 135,
  shadow_length: 0.5,
}

export function emptyScene(biome = 'summer'): MapScene {
  return { biome, season: null, ground: { base: null, tile_px: 512, tint: null }, paths: [], walls_art: [], world: { ...DEFAULT_WORLD } }
}
