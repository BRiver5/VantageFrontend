/**
 * Редактор сцены: общие типы — инструменты, режимы стен, кисти правил местности, состояние сохранения,
 * правка со стеком отмены, настройки инструмента «Объекты».
 */
import type { BattleMap, EditKind } from '../maps/types'

/** Инструменты редактора сцены. object — ассеты и россыпь, wall — стены-сплайны и игровые стены, path — дороги с мостами
 * и лестницами, world — биом, земля и мировой свет, rules — кисть правил местности (высота пола, сложная, вода, лазание) */
export type Tool =
  | 'select'
  | 'object'
  | 'wall'
  | 'path'
  | 'relief'
  | 'water'
  | 'room'
  | 'door'
  | 'window'
  | 'light'
  | 'token'
  | 'zone'
  | 'item'
  | 'note'
  | 'sound'
  | 'rules'
  | 'world'

/** Режим рисования стены: сплайн сцены (free/line/rect/circle) или голая игровая стена без картинки */
export type WallMode = 'free' | 'line' | 'rect' | 'circle' | 'game'

export type Brush = 'up' | 'down' | 'difficult' | 'water' | 'climbable'

export const KINDS: EditKind[] = ['walls', 'objects', 'lights', 'layers', 'tokens', 'items', 'zones', 'triggers', 'spawns']

export type SaveState = 'saved' | 'dirty' | 'saving' | 'error'

/** Правка карты со стеком отмены */
export type Change = (fn: (m: BattleMap) => BattleMap) => void

/** Свойства карты — PATCH */
export type PatchProps = (body: Partial<BattleMap>) => Promise<void>

/** Что ставит инструмент «Жетон» */
export type Stamp = { creature_id?: string; character_id?: string; label: string }

/** Инструмент «Объекты»: scatter — кистью; preset — id пресета (роща, лес…), null — свой набор; density — множитель плотности пресета */
/** room — пресет «помещение» (таверна…): щелчок по помещению обставляет его целиком */
export type ObjectSettings = { snap: boolean; scatter: boolean; radius: number; count: number; preset: string | null; density: number; room?: string | null }
