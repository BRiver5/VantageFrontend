/**
 * Лавка гробовщика (Валлаки, N6) по плану книги: склад гробов и мастерская внизу, жильё и гнездо вампиров наверху.
 * Клетка плана – 5 футов. (0, 0) – северо-западный угол дома, оба этажа в одних координатах.
 */
import { ribbon } from '../frost-dougan/place'
import type { Pts, RoomRow, WallRow } from '../plan'
import { box, door, inner, outer } from '../strahd-village/kit'

export const GROUND = 'ground'
export const UPPER = 'upper'
const MAP: Pts = box(-4, -4, 15, 18)
const HOUSE: Pts = box(0, 0, 7, 11)

const DARK = 'S:terrain/ch_dirtdark_base'
const SHADE = 'S:terrain/ch_dirtdark_detail'
const DIRT = 'N:terrain/ch_dirty'
const PLANKS = 'I:patterns/normal/wood_1b'
const ROOM = 'I:patterns/normal/wood_1d'
const DUSTY = 'D:patterns/normal/wood'

const yard = (on: string): RoomRow[] => [
  ...[DARK, 'B:terrain/grassmix_dark'].map((f): RoomRow => ['Заросший двор', on, MAP, f, 1, false]),
  ['Дорожка к складу', on, ribbon('6.9,1.5 8.2,1.55 9.4,1.45 11,1.5', 0.55, 0.06), DIRT, 1, false],
  ['Дорожка к мастерской', on, ribbon('1.45,10.9 1.4,11.8 1.5,12.9 1.45,14', 0.45, 0.05), DIRT, 1, false],
  ...(on === GROUND ? [] : [['Двор внизу', on, MAP, SHADE, 1, false] as RoomRow]),
]
export const ROOMS: RoomRow[] = [
  ...yard(GROUND),
  ...yard(UPPER),
  ['N6a. Склад гробов', GROUND, '0,0 7,0 7,7 3,7 3,4 0,4', DUSTY, 0.45],
  ['N6b. Хлам', GROUND, '4,7 7,7 7,11 3,11 3,10 4,10', DUSTY, 0.45],
  ['N6c. Мастерская', GROUND, box(0, 4, 3, 7), PLANKS, 0.45],
  ['Лестница', GROUND, box(3, 7, 1, 3), PLANKS, 0.45],
  ['Лестница', UPPER, box(3, 7, 1, 4), PLANKS, 0.45],
  ['N6d. Кухня', UPPER, box(0, 8, 3, 3), ROOM, 0.45],
  ['N6e. Спальня Хенрика', UPPER, box(0, 4, 3, 4), ROOM, 0.45],
  ['N6f. Гнездо вампиров', UPPER, '0,0 7,0 7,11 4,11 4,7 3,7 3,4 0,4', DUSTY, 0.8],
]

/** закрытые ставни: окно видно, но сквозь него нет ни света, ни взгляда */
const shut = (on: string, x: number, y: number, across = false): WallRow => ({
  on,
  tex: null,
  tint: '#7f93a8',
  w: 11,
  pts: across ? `${x - 0.35},${y} ${x + 0.35},${y}` : `${x},${y - 0.35} ${x},${y + 0.35}`,
})
export const WALLS: WallRow[] = [
  outer(GROUND, HOUSE, [door(7, 1.5), door(1.45, 11)]),
  shut(GROUND, 1.5, 0, true),
  shut(GROUND, 5.45, 0, true),
  shut(GROUND, 4.45, 11, true),
  ...[1.5, 3.55].map((y) => shut(GROUND, 0, y)),
  ...[3.55, 5.55, 9.55].map((y) => shut(GROUND, 7, y)),
  inner(GROUND, '0,4 3,4 3,11', [door(3, 6.45), door(3, 10.5)]),
  inner(GROUND, '3,7 7,7', [door(3.5, 7), door(4.55, 7)]),
  inner(GROUND, '4,7 4,10 3,10'),
  outer(UPPER, HOUSE, []),
  shut(UPPER, 5.45, 0, true),
  shut(UPPER, 5.5, 11, true),
  ...[4.55, 6.55, 9.55].map((y) => shut(UPPER, 0, y)),
  ...[1.5, 3.55, 9.55].map((y) => shut(UPPER, 7, y)),
  inner(UPPER, '0,4 3,4 3,11', [door(3, 10.5)]),
  inner(UPPER, '3,7 4,7 4,11', [door(4, 10.5)]),
  inner(UPPER, '0,8 3,8', [door(0.6, 8)]),
]
