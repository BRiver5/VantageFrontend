/**
 * Особняк бургомистра (Валлаки, N3) по плану книги: первый этаж, верхняя галерея и чердак Виктора.
 * Клетка плана – 5 футов. (0, 0) – северо-западный угол дома, все три этажа в одних координатах.
 */
import { roofEdge, type Hole, type Pts, type RoomRow, type WallRow } from '../plan'
import { box, rail } from '../strahd-village/kit'

export const GROUND = 'ground'
export const UPPER = 'upper'
export const ATTIC = 'attic'
const MAP: Pts = box(-5, -4, 29, 18)
const HOUSE: Pts = box(0, 0, 17, 10)
const EAVES: Pts = box(-0.5, -0.4, 18.5, 10.8)
const LOFT: Pts = box(0, 2, 17, 6)
/** проём над прихожей и галерея вокруг него */
export const VOID: Pts = box(13, 4, 2, 3)
export const GALLERY: Pts = '15,2 17,2 17,10 4,10 4,8 13,8 13,7 15,7'

const DARK = 'S:terrain/ch_dirtdark_base'
const SHADE = 'S:terrain/ch_dirtdark_detail'
const PLANKS = 'I:patterns/normal/wood_1b'
const ROOM = 'I:patterns/normal/wood_1d'
const DUSTY = 'D:patterns/normal/wood'
const DIRT = 'N:terrain/ch_dirty'
const PEBBLES = 'D:patterns/normal/pebbles_1b'

/** грядки к западу от дома, как на плане книги: [x, y, длина, вниз ли идёт ряд] */
export const BEDS: [x: number, y: number, long: number, down?: boolean][] = [
  ...[0.1, 0.8, 1.5, 2.9, 3.6, 4.3].map((y): [number, number, number] => [-4.8, y, 2.1]),
  ...[-4.55, -3.85, -3.15].map((x): [number, number, number, boolean] => [x, 5.9, 3.2, true]),
]
const garden = (on: string): RoomRow[] => [
  ...[DARK, 'B:terrain/grassmix_dark'].map((f): RoomRow => ['Сад', on, MAP, f, 1, false]),
  [
    'Тропа к кухне',
    on,
    '-2.3,-4 -1.4,-4 -1.3,-2 -1.45,0.5 -1.35,3 -1.5,5.4 -1.35,6.5 -1,7.05 -0.1,7.15 -0.1,8.05 -0.9,8.15 -1.3,8.7 -1.4,10 -1.25,12 -1.35,14 -2.4,14 -2.3,12 -2.45,9.5 -2.35,7 -2.5,4 -2.3,1 -2.45,-2',
    DIRT,
    1,
    false,
  ],
  ...BEDS.map(([x, y, long, down]): RoomRow => ['Грядка', on, down ? box(x - 0.24, y, 0.48, long) : box(x, y - 0.24, long, 0.48), DIRT, 1, false]),
  ['Дорожка к парадной', on, '17,4 20,3.9 24,3.6 24,6.6 20,6.2 17,6.1', PEBBLES, 1, false],
  ...(on === GROUND ? [] : [['Сад внизу', on, MAP, SHADE, 1, false] as RoomRow]),
]
export const ROOMS: RoomRow[] = [
  ...[GROUND, UPPER, ATTIC].flatMap(garden),
  ['N3h. Кладовая', GROUND, box(0, 0, 3, 3), DUSTY, 0.35],
  ['N3g. Кухня', GROUND, box(0, 3, 3, 7), 'I:patterns/normal/stone_tiles_1b', 0.4],
  ['N3f. Комната слуг', GROUND, box(3, 0, 5, 4), DUSTY, 0.45],
  ['N3e. Гостиная', GROUND, box(8, 0, 5, 4), ROOM, 0.4],
  ['N3a. Длинный холл', GROUND, box(3, 4, 10, 2), PLANKS, 0.4],
  ['N3a. Прихожая', GROUND, '13,2 17,2 17,7 13,7', PLANKS, 0.45],
  // галерея над головой
  ['N3a. Прихожая под галереей', GROUND, box(15, 2, 2, 5), DUSTY, 0.45, undefined, 0.35],
  ['N3a. Гардероб', GROUND, box(15, 0, 2, 2), DUSTY, 0.7],
  ['Кладка под лестницей', GROUND, box(13, 0, 2, 2), 'I:patterns/normal/stones_1a', 0.35],
  ['N3d. Комната подготовки', GROUND, box(3, 6, 4, 4), DUSTY, 0.45],
  ['N3c. Столовая', GROUND, box(7, 6, 6, 4), PLANKS, 0.4],
  ['N3b. Приёмная', GROUND, box(13, 7, 4, 3), ROOM, 0.45],
  // верх
  ['N3i. Верхняя галерея', UPPER, HOUSE, PLANKS, 0.45],
  ['Прихожая внизу', UPPER, VOID, SHADE, 0.3],
  ['N3o. Спальня хозяев', UPPER, box(0, 0, 5, 4), ROOM, 0.45],
  ['N3p. Зеркало духов', UPPER, '0,4 0,3 1,3 1,4 4,4 4,7 0,7', ROOM, 0.35],
  ['N3q. Ванная', UPPER, box(0, 7, 4, 2), 'I:patterns/normal/stone_tiles_1b', 0.4],
  ['N3n. Гардероб хозяев', UPPER, box(5, 0, 2, 2), DUSTY, 0.7],
  ['N3m. Запертый чулан', UPPER, box(7, 0, 2, 2), DUSTY, 0.7],
  ['N3l. Библиотека', UPPER, box(5, 2, 4, 6), ROOM, 0.35],
  ['N3k. Комната Виктора', UPPER, box(10, 0, 3, 4), ROOM, 0.45],
  ['N3j. Комната Айзека', UPPER, box(10, 4, 3, 4), DUSTY, 0.4],
  // чердак
  ['Крыша', ATTIC, EAVES, 'D:patterns/normal/roof_red', 1, false],
  ['N3s. Старый хлам', ATTIC, box(0, 2, 13, 6), DUSTY, 0.95],
  ['N3r. Пустой чердак', ATTIC, box(0, 2, 4, 3), DUSTY, 0.6],
  ['N3t. Мастерская Виктора', ATTIC, box(13, 2, 4, 6), ROOM, 0.45],
]

const inner = (on: string, pts: Pts, holes: Hole[] = []): WallRow => ({ on, tex: 'I:walls/wallint2a', pts, holes })
const outer = (on: string, pts: Pts, holes: Hole[]): WallRow => ({ on, tex: 'I:walls/bricks1e', w: 20, closed: true, pts, holes })
const glass = (at: [number, number][], w = 0.8): Hole[] => at.map(([x, y]) => [x, y, w, 'glass'])
const door = (x: number, y: number): Hole => [x, y, 0.85, 'wood']

export const WALLS: WallRow[] = [
  roofEdge(ATTIC, EAVES),
  outer(GROUND, HOUSE, [
    ...glass([
      [5.5, 0],
      [10.5, 0],
      [0, 4.5],
      [5.5, 10],
      [8.5, 10],
      [11.5, 10],
      [14.5, 10],
      [17, 8.6],
    ]),
    door(0, 7.6),
    [17, 5, 1.4, 'double'],
  ]),
  inner(GROUND, '0,3 3,3', [door(1.45, 3)]),
  inner(GROUND, '3,0 3,10', [door(3, 4.6), door(3, 7.6)]),
  inner(GROUND, '3,4 13,4', [door(5.5, 4), door(10.5, 4)]),
  inner(GROUND, '8,0 8,4'),
  inner(GROUND, '13,0 13,4'),
  inner(GROUND, '3,6 13,6', [door(5.5, 6), door(10.5, 6)]),
  inner(GROUND, '7,6 7,10', [door(7, 8.6)]),
  inner(GROUND, '13,6 13,10'),
  inner(GROUND, '13,7 17,7', [door(15.55, 7)]),
  inner(GROUND, '13,2 17,2', [door(16.4, 2)]),
  inner(GROUND, '15,0 15,2'),
  rail(GROUND, '15,2 15,4'),
  rail(GROUND, '1,9 3,9'),
  // верх
  outer(UPPER, HOUSE, [
    ...glass([
      [11.5, 0],
      [0, 1.55],
      [5.5, 10],
      [8.5, 10],
      [11.5, 10],
      [14.5, 10],
    ]),
    [17, 5, 1.3, 'glass'],
  ]),
  inner(UPPER, '5,0 5,8 9,8 9,0', [door(5, 0.6), door(9, 0.6), door(9, 5.5)]),
  inner(UPPER, '7,0 7,2'),
  inner(UPPER, '5,2 9,2'),
  inner(UPPER, '0,4 5,4', [door(0.5, 4), door(2.45, 4), door(4.45, 4)]),
  inner(UPPER, '0,3 1,3 1,4'),
  inner(UPPER, '4,4 4,9 0,9', [door(4, 5.5), door(4, 7.7)]),
  inner(UPPER, '0,7 4,7', [door(3.35, 7)]),
  inner(UPPER, '10,0 10,8 13,8 13,0', [door(10, 2.5), door(10, 5.5)]),
  inner(UPPER, '10,4 13,4'),
  rail(UPPER, '15,2 15,7 13,7'),
  rail(UPPER, '13,4 15,4'),
  // чердак
  outer(
    ATTIC,
    LOFT,
    glass(
      [
        [0, 3.5],
        [17, 3.5],
        [17, 6.6],
      ],
      0.7,
    ),
  ),
  inner(ATTIC, '0,5 4,5 4,2', [door(1.45, 5)]),
  inner(ATTIC, '13,2 13,8', [door(13, 5.5)]),
]
