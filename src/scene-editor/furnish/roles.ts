/**
 * Роли обстановки (что ставится: стойка, стул, факел…), набор ассетов по ролям, помещение и
 * результат расстановки. Z — слой роли: ковёр внизу, на столах — посуда, на стенах — навесное.
 */
import type { Pt } from '../../maps/types'

export type Role =
  | 'bar'
  | 'barCorner'
  | 'shelf'
  | 'cabinet'
  | 'stool'
  | 'chair'
  | 'armchair'
  | 'bench'
  | 'brokenChair'
  | 'table'
  | 'tableRound'
  | 'barrel'
  | 'crate'
  | 'sack'
  | 'chest'
  | 'basket'
  | 'plant'
  | 'rug'
  | 'food'
  | 'plate'
  | 'drink'
  | 'bottle'
  | 'candle'
  | 'candelabra'
  | 'fireplace'
  | 'stage'
  | 'instrument'
  | 'banner'
  | 'wallLight'
  | 'wallDecor'
  | 'weaponRack'
  | 'board'
  | 'game'
  | 'debris'

/** ассет роли: размер на карте при масштабе 1, px; style — пак (вещи одного пака смотрятся вместе) */
export type KitItem = { id: string; w: number; h: number; title: string; style?: string }
export type Kit = Partial<Record<Role, KitItem[]>>

export type Opening = { a: Pt; b: Pt; kind: 'door' | 'window' | 'gap' }
/** blocked — то, что уже стоит в помещении (центр, размер, угол): туда не ставим */
export type RoomShape = { poly: Pt[]; openings: Opening[]; blocked?: { x: number; y: number; w: number; h: number; rot: number }[] }

export type Placed = {
  role: Role
  item: KitItem
  x: number
  y: number
  /** градусы */
  rotation: number
  scale: number
  flip: boolean
  z: number
  /** свет объекта: огонь (дрожит) и радиусы, фт */
  light?: { flame: boolean; bright: number; dim: number } | null
}

/** слои: ковёр и сцена — внизу, стулья под столами, на столах — посуда и свечи, на стенах и под потолком — выше всех */
export const Z: Record<Role, number> = {
  rug: 1,
  stage: 1,
  debris: 2,
  chair: 3,
  armchair: 3,
  stool: 3,
  bench: 3,
  brokenChair: 3,
  barrel: 4,
  crate: 4,
  sack: 4,
  chest: 4,
  basket: 4,
  plant: 4,
  shelf: 4,
  cabinet: 4,
  weaponRack: 4,
  fireplace: 4,
  instrument: 4,
  bar: 5,
  barCorner: 5,
  table: 5,
  tableRound: 5,
  plate: 7,
  food: 8,
  drink: 8,
  bottle: 8,
  game: 8,
  candle: 9,
  candelabra: 9,
  banner: 10,
  wallLight: 10,
  wallDecor: 10,
  board: 10,
}

// ---------------------------------------------------------------- случайность

export type FurnishOpts = { rnd: () => number; cell: number }
