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
}

export interface SceneWorld {
  light_color: string
  light_intensity: number
  indirect: number
  sky_intensity: number
  wind_strength: number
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
  water?: Record<string, unknown> | null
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
