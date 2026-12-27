/**
 * Дом Вахтеров (Валлаки, N4) по плану книги: первый этаж, верх под скатами крыши и подвал с залом культа.
 * Клетка плана – 5 футов. (0, 0) – северо-западный угол дома, все три этажа в одних координатах.
 */
import { ribbon, smooth } from '../frost-dougan/place'
import { roofEdge, type Pts, type RoomRow, type WallRow } from '../plan'
import { box, door, inner, mark, outer, panes, rail } from '../strahd-village/kit'

export const CELLAR = 'cellar'
export const GROUND = 'ground'
export const UPPER = 'upper'
const MAP: Pts = box(-9, -3, 27, 14)
const BAY = '0,5 -1,5 -2,4 -2,3 -1,2 0,2'
const HOUSE: Pts = `0,0 10,0 10,8 7,8 7,7 6,7 6,8 0,8 ${BAY}`
/** верх уже низа: по краям скаты крыши, из них торчат мансардные окна */
const LOFT: Pts = `0,1 1,1 1,0 2,0 2,1 3,1 3,0 4,0 4,1 6,1 6,0 7,0 7,1 8,1 8,0 9,0 9,1 10,1 10,7 7,7 7,8 6,8 6,7 4,7 4,8 3,8 3,7 0,7 ${BAY}`
/** скаты обведены вокруг стен верхнего этажа: под его полы контур не заходит */
const SLOPES: Pts[] = [
  '-0.4,-0.3 10.3,-0.3 10.3,1.35 10,1.35 10,1 9,1 9,0 8,0 8,1 7,1 7,0 6,0 6,1 4,1 4,0 3,0 3,1 2,1 2,0 1,0 1,1 0,1 0,1.35 -0.4,1.35',
  '-0.4,6.8 0,6.8 0,7 3,7 3,8 4,8 4,7 6,7 6,8 7,8 7,7 10,7 10,6.8 10.3,6.8 10.3,8.5 -0.4,8.5',
]
const VAULT: Pts = '6,0 10,0 10,1 11,1 11,2 10,2 10,8 5,8 5,2 6,2'

const DARK = 'S:terrain/ch_dirtdark_base'
const SHADE = 'S:terrain/ch_dirtdark_detail'
const PLANKS = 'I:patterns/normal/wood_1b'
const ROOM = 'I:patterns/normal/wood_1d'
const DUSTY = 'D:patterns/normal/wood'
const DIRT = 'N:terrain/ch_dirty'
const TILES = 'I:patterns/normal/stone_tiles_1b'
const STONES = 'I:patterns/normal/stones_1a'

/** грядки к западу от дома: [y, правый край ряда] */
export const BEDS: [y: number, to: number][] = [
  [0.2, -2],
  [0.75, -2],
  [1.3, -2],
  [1.85, -2.2],
  [2.4, -2.9],
  [2.95, -3.1],
  [4.2, -3.1],
  [4.75, -2.8],
  [5.3, -2.3],
  [5.85, -2],
  [6.4, -2],
  [6.95, -2],
  [7.5, -2],
  [8.05, -2],
]
/** улица у западного края, дорожка вдоль фасада и тропа вокруг дома к задней двери */
const STREET: Pts = `-9,-3 ${smooth('-8.2,-3 -8.4,-1.2 -8.15,1 -8.05,3.5 -7.9,6 -8,8 -8.2,9.6 -8.1,11')} -9,11`
const LANES: Pts[] = [
  ribbon(
    '-8.6,9.6 -6,9.55 -2,9.6 2,9.6 6,9.55 9,9.5 10.8,9.1 11.45,7.9 11.5,6 11.75,4.6 11.95,3.6 11.6,2.4 11.55,1.2 11.4,0 10.6,-1 9,-1.35 7.6,-1.3 6.7,-0.95 6.5,-0.1',
    0.42,
    0.05,
  ),
  ribbon('-8.6,9.65 -4,9.6 1,9.6 6.5,9.6 8.6,9.5', 0.58, 0.05),
  ribbon('-1.4,9.6 -1.45,8.6 -1.5,7.6 -1.8,6.9 -2.2,6.4', 0.3, 0.04),
]
const garden = (on: string): RoomRow[] => [
  ...[DARK, 'B:terrain/grassmix_dark'].map((f): RoomRow => ['Увядший сад', on, MAP, f, 1, false]),
  ...BEDS.map(([y, to]): RoomRow => ['Грядка', on, box(-6, y - 0.19, to + 6, 0.38), DIRT, 1, false]),
  ['Улица', on, STREET, DIRT, 1, false],
  ...LANES.map((pts): RoomRow => ['Тропа', on, pts, DIRT, 1, false]),
  ...(on === GROUND ? [] : [['Сад внизу', on, MAP, SHADE, 1, false] as RoomRow]),
]
const chimney = (on: string): RoomRow => ['Дымоход', on, box(10, 4.45, 0.42, 1.1), STONES, 1, false]

export const ROOMS: RoomRow[] = [
  ...garden(GROUND),
  ...garden(UPPER),
  // первый этаж
  ['Крыльцо', GROUND, box(6, 7, 1, 1.05), STONES, 1, false],
  ['N4a. Вестибюль', GROUND, box(5, 6, 3, 1), PLANKS, 0.45],
  ['N4a. Гардероб леди', GROUND, box(5, 7, 1, 1), DUSTY, 0.6],
  ['N4a. Гардероб детей', GROUND, box(7, 7, 1, 1), DUSTY, 0.6],
  ['N4b. Лестница', GROUND, box(6, 2, 1, 4), PLANKS, 0.45],
  ['N4c. Кухня', GROUND, '8,3 10,3 10,8 8,8 8,6 7,6 7,5 8,5', TILES, 0.45],
  ['N4c. Кладовка кухни', GROUND, box(7, 3, 1, 2), DUSTY, 0.6],
  ['N4d. Кладовая', GROUND, box(7, 0, 3, 3), DUSTY, 0.45],
  ['N4e. Задний вестибюль', GROUND, box(5, 0, 2, 1), DUSTY, 0.45],
  ['N4f. Чулан слуг', GROUND, box(5, 1, 2, 1), DUSTY, 0.6],
  ['N4g. Тайная лестница', GROUND, box(5, 2, 1, 3), STONES, 0.5],
  ['N4h. Комната слуг', GROUND, box(0, 0, 5, 2), DUSTY, 0.45],
  ['N4i, N4j. Приёмная и столовая', GROUND, '2,2 5,2 5,5 6,5 6,6 5,6 5,8 0,8 0,5 2,5', ROOM, 0.4],
  ['N4k. Гостиная', GROUND, `0,2 2,2 2,5 ${BAY}`, PLANKS, 0.4],
  ['N4r. Вход в подвал', GROUND, box(10, 1, 1, 1), STONES, 0.6],
  chimney(GROUND),
  // верх
  ...SLOPES.map((pts): RoomRow => ['Крыша', UPPER, pts, 'D:patterns/normal/roof_red', 1, false]),
  ['N4l. Верхний холл', UPPER, '5,1 6,1 6,0 7,0 7,8 6,8 6,6 5,6', PLANKS, 0.4],
  ['N4l. Бельевая', UPPER, box(5, 6, 1, 1), DUSTY, 0.6],
  ['N4m. Комната Николая', UPPER, '7,1 8,1 8,0 9,0 9,1 10,1 10,3 7,3', ROOM, 0.45],
  ['N4m. Комната Карла', UPPER, '2,5 5,5 5,7 4,7 4,8 3,8 3,7 2,7', ROOM, 0.45],
  ['N4n. Комната Стеллы', UPPER, box(2, 3, 3, 2), DUSTY, 0.3],
  ['N4o. Спальня леди', UPPER, '7,3 10,3 10,6 9.5,6 9,6.5 9,7 7,7', ROOM, 0.35],
  ['N4o. Стенной шкаф', UPPER, '9,7 9,6.5 9.5,6 10,6 10,7', DUSTY, 0.6],
  ['N4p. Библиотека', UPPER, '0,1 1,1 1,0 2,0 2,1 3,1 3,0 4,0 4,1 5,1 5,3 2,3 2,5 -1,5 -2,4 -2,3 -1,2 0,2', PLANKS, 0.4],
  ['N4q. Тайная кладовая', UPPER, box(0, 5, 2, 2), DUSTY, 0.45],
  chimney(UPPER),
  // подвал
  ['N4s. Подвал', CELLAR, VAULT, DIRT, 0.4],
  ['N4g. Площадка', CELLAR, '5,2 6,2 6,3 7,3 7,5 5,5', STONES, 0.45],
  ['N4r. Площадка', CELLAR, '9,1 11,1 11,2 10,2 10,4 9,4', STONES, 0.45],
  ['N4t. Зал культа', CELLAR, box(0, 3, 5, 5), TILES, 0.35],
]

/** пятый угол звезды смотрит на юг, как на плане */
const at = (i: number, r: number) => [2.5 + r * Math.sin((i * 2 * Math.PI) / 5), 5.55 + r * Math.cos((i * 2 * Math.PI) / 5)] as const
const show = (all: (readonly [number, number])[]): Pts => all.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')
export const CHAIRS = [0, 1, 2, 3, 4].map((i) => at(i, 1.85))
const STAR: Pts = show([0, 2, 4, 1, 3].map((i) => at(i, 1.5)))
const RING: Pts = show(Array.from({ length: 40 }, (_, i) => at(i / 8, 1.5)))
const stack = (on: string): WallRow => ({ on, tex: 'I:walls/bricks1e', w: 12, pts: '10,4.45 10.42,4.45 10.42,5.55 10,5.55' })

export const WALLS: WallRow[] = [
  ...SLOPES.map((pts) => roofEdge(UPPER, pts)),
  outer(GROUND, HOUSE, [
    ...panes([
      [1.45, 0],
      [3.45, 0],
      [-0.55, 2],
      [-0.55, 5],
      [0, 6.6],
      [1.45, 8],
      [3.45, 8],
      [10, 3.55],
      [10, 6.6],
    ]),
    [6.5, 0, 0.8, 'double'],
    [6.5, 7, 0.8, 'double'],
  ]),
  { on: GROUND, tex: 'I:walls/bricks1e', w: 14, ft: 6, pts: '10,1 11,1 11,2 10,2', holes: [door(11, 1.5)] },
  stack(GROUND),
  inner(GROUND, '0,2 5,2', [door(4.4, 2)]),
  inner(GROUND, '5,0 5,5 6,5', [door(5, 0.52)]),
  inner(GROUND, '7,0 7,6', [door(7, 0.52), door(7, 5.52)]),
  inner(GROUND, '5,1 7,1', [door(6.5, 1)]),
  inner(GROUND, '5,2 7,2', [door(5.5, 2)]),
  inner(GROUND, '6,2 6,6', [door(6, 5.52)]),
  inner(GROUND, '2,2 2,5'),
  inner(GROUND, '0,5 2,5', [door(0.55, 5)]),
  inner(GROUND, '5,6 8,6', [door(6.5, 6)]),
  inner(GROUND, '5,6 5,8'),
  inner(GROUND, '8,6 8,8'),
  inner(GROUND, '5,7 6,7', [door(5.45, 7, 0.7)]),
  inner(GROUND, '7,7 8,7', [door(7.55, 7, 0.7)]),
  inner(GROUND, '7,3 10,3', [door(8.5, 3)]),
  inner(GROUND, '8,3 8,5 7,5', [door(8, 3.65)]),
  // верх
  outer(
    UPPER,
    LOFT,
    panes([
      [1.5, 0],
      [3.5, 0],
      [6.5, 0],
      [8.5, 0],
      [-0.55, 2],
      [-0.55, 5],
      [1.5, 7],
      [3.5, 8],
      [6.5, 8],
      [8.45, 7],
    ]),
  ),
  stack(UPPER),
  inner(UPPER, '5,1 5,7', [[5, 2.1, 1, 'double'], door(5, 4.55), door(5, 5.55)]),
  inner(UPPER, '7,1 7,7', [door(7, 1.6), door(7, 5.6)]),
  inner(UPPER, '2,3 5,3'),
  inner(UPPER, '2,3 2,7'),
  inner(UPPER, '0,5 5,5', [door(1.45, 5)]),
  inner(UPPER, '5,6 6,6 6,7', [door(6, 6.55, 0.7)]),
  inner(UPPER, '7,3 10,3'),
  inner(UPPER, '9,7 9,6.5 9.5,6 10,6', [door(9.25, 6.25, 0.55)]),
  rail(UPPER, '6,2 6,5 7,5'),
  // подвал
  { on: CELLAR, tex: 'I:walls/stones1c', w: 22, closed: true, pts: VAULT, holes: [[5, 6.5, 1, 'iron']] },
  { on: CELLAR, tex: 'I:walls/stones1c', w: 22, pts: '5,3 0,3 0,8 5,8' },
  { on: CELLAR, tex: 'I:walls/stones1c', w: 14, pts: '6,2 6,4.1' },
  rail(CELLAR, '7,3 7,5 5,5'),
  rail(CELLAR, '10,1 9,1 9,4'),
  mark(CELLAR, STAR, '#000000', 7),
  mark(CELLAR, RING, '#000000', 5),
]
