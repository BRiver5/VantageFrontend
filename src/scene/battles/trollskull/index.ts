/**
 * Особняк Черепа Тролля («Драконий Куш», акт 2): заброшенная таверна с духом Лифа. Подвал, три этажа, чердак и башня.
 * Клетки плана: (0, 0) — северо-западный угол пивной без башни, x вправо, y вниз. На первом этаже лестницы внутри нет:
 * наверх ведёт только наружная, у северо-восточного угла. Верх башни сдвинут на полклетки, чтобы встать на сетку.
 */
import sheets from '../../../tools/quests/official/heist.sheets.json'
import { roofEdge, type BattlePlan, type Fighter, type Hole, type RoomRow, type WallRow } from '../plan'
import { ATTIC_ITEMS, CELLAR_ITEMS, FIRST_ITEMS, SECOND_ITEMS, THIRD_ITEMS } from './furniture'

const CELLAR = 'cellar'
const FIRST = 'first'
const SECOND = 'second'
const THIRD = 'third'
const ATTIC = 'attic'

const outer = (on: string | null, pts: string, holes: Hole[] = [], closed = true): WallRow => ({ on, tex: 'I:walls/bricks1e', w: 26, closed, pts, holes })
const inner = (on: string, pts: string, holes: Hole[] = []): WallRow => ({ on, tex: 'I:walls/wallint2a', pts, holes })
const stone = (pts: string, closed = false): WallRow => ({ on: CELLAR, tex: 'I:walls/stones1c', w: closed ? 22 : 16, closed, pts })
/** перила: движению мешают, обзору нет */
const rail = (on: string, pts: string): WallRow => ({ on, tex: null, tint: '#3a2a1d', w: 8, ft: 3, see: true, pts })

/** верх башни: третий этаж и пик */
const TURRET = '-1.5,0 -0.5,0 0,0.5 0,1.5 -0.5,2 -1.5,2 -2,1.5 -2,0.5'
const turret = (on: string, holes: Hole[]) => outer(on, TURRET, [[-1, 0, 0.6, 'glass'], [-2, 1, 0.6, 'glass'], [-1, 2, 0.6, 'glass'], ...holes])

const KITCHEN_TOP = '0,10 6,10 6,12 0,12'
const HOUSE_TOP = '0,0 1,0 1,6 5,6 5,0 6,0 6,2 7,2 7,7 6,7 6,10 0,10'
const UNDER_TURRET = '-1,-1 0,-1 1,0 0,0 0,0.5 -0.5,0 -1.5,0 -2,0.5 -2,0'

const WALLS: WallRow[] = [
  // крыши: край рисуется под стенами
  ...[SECOND, THIRD, ATTIC].map((on) => roofEdge(on, KITCHEN_TOP)),
  ...[THIRD, ATTIC].map((on) => roofEdge(on, UNDER_TURRET)),
  roofEdge(ATTIC, HOUSE_TOP),
  // подвал
  stone('1,3 2,3 2,4 3,4 3,3 6,3 6,5 7,5 7,7 1,7', true),
  stone('3,4 3,5'),
  stone('3,6 3,7'),
  stone('5,6 6,6 6,7'),

  // первый этаж
  outer(FIRST, '-1,-1 0,-1 1,0 6,0 6,2 7,2 7,7 6,7 6,12 0,12 0,10 1,10 1,7 0,7 0,2 -1,2 -2,1 -2,0', [
    [-0.5, -1, 0.7, 'glass'],
    [-2, 0.5, 0.8, 'wood'],
    [-0.5, 2, 0.8, 'wood'],
    [0, 2.7, 0.7, 'glass'],
    [0, 4.5, 0.8, 'glass'],
    [0, 6.4, 0.7, 'glass'],
    [1, 8.5, 0.95, 'wood'],
    [6, 7.6, 0.75, 'wood'],
    [4.7, 12, 0.8, 'wood'],
  ]),
  inner(FIRST, '4.4,7 4,7 4,10'),
  inner(FIRST, '1,10 6,10', [[4.7, 10, 0.9, 'gap']]),

  rail(FIRST, '7,0 7,2'),

  // второй этаж
  outer(SECOND, '-1,-1 0,-1 1,0 6,0 6,2 7,2 7,7 6,7 6,10 0,10 0,2 -1,2 -2,1 -2,0', [
    [-0.5, -1, 0.8, 'glass'],
    [0.5, -0.5, 0.8, 'glass'],
    [-1.5, -0.5, 0.8, 'glass'],
    [-2, 0.5, 0.7, 'glass'],
    [-1.5, 1.5, 0.8, 'glass'],
    [-0.5, 2, 0.75, 'wood'],
    [1.6, 0, 0.8, 'glass'],
    [3.6, 0, 0.9, 'wood'],
    [5.3, 0, 0.8, 'glass'],
    [6.5, 2, 0.75, 'wood'],
    [7, 3.6, 1, 'glass'],
    [7, 6, 0.9, 'glass'],
    [0, 2.6, 0.75, 'wood'],
    [0, 7.8, 0.8, 'glass'],
    [0, 9.1, 0.8, 'glass'],
    [1.4, 10, 0.8, 'glass'],
    [3.2, 10, 0.7, 'glass'],
    [5, 10, 0.9, 'glass'],
    [6, 7.8, 0.75, 'wood'],
    [6, 9.1, 0.7, 'glass'],
  ]),
  inner(SECOND, '0,2 6,2', [
    [0.5, 2, 0.7, 'wood'],
    [4.6, 2, 0.8, 'wood'],
  ]),
  inner(SECOND, '1,2 1,7'),
  inner(SECOND, '1,5 7,5', [[4.6, 5, 0.8, 'wood']]),
  inner(SECOND, '0,7 6,7', [
    [0.5, 7, 0.7, 'wood'],
    [5.4, 7, 0.8, 'wood'],
  ]),
  inner(SECOND, '4,7 4,10'),
  rail(SECOND, '0,-1 6,-1 6,0 7,0 7,2'),
  rail(SECOND, '-1,2 -1,7 0,7'),
  rail(SECOND, '6,10 7,10 7,7'),
  rail(SECOND, '2,5 2,6 3,6'),

  // третий этаж
  outer(
    THIRD,
    '0,0.5 0,0 6,0 6,2 7,2 7,7 6,7 6,10 0,10 0,1.5',
    [
      [1.65, 0, 0.7, 'glass'],
      [3.3, 0, 0.8, 'glass'],
      [5.2, 0, 0.7, 'glass'],
      [6, 0.95, 0.9, 'glass'],
      [7, 3, 0.8, 'glass'],
      [7, 4.6, 0.9, 'glass'],
      [6, 8.3, 0.9, 'glass'],
      [3.1, 10, 1, 'glass'],
      [0, 8.4, 0.9, 'glass'],
      [0, 6.4, 0.6, 'glass'],
      [0, 5.4, 0.4, 'glass'],
      [0, 4.5, 0.7, 'glass'],
      [0, 3.2, 0.5, 'glass'],
      [0, 2.3, 0.6, 'glass'],
    ],
    false,
  ),
  turret(THIRD, [[0, 1, 0.8, 'wood']]),
  inner(THIRD, '1,4 1,2 6,2'),
  inner(THIRD, '4,0 4,2', [[4, 0.7, 0.8, 'wood']]),
  inner(THIRD, '0,4 1,4', [[0.5, 4, 0.7, 'wood']]),
  inner(THIRD, '2,4 2,3 4,3', [[3.5, 3, 0.7, 'wood']]),
  inner(THIRD, '3,2 3,3'),
  inner(THIRD, '4,2 4,6 7,6', [[4, 4.5, 0.8, 'wood']]),
  inner(THIRD, '6,6 6,7', [[6, 6.5, 0.7, 'wood']]),
  inner(THIRD, '1,5 1,7'),
  inner(THIRD, '0,7 6,7', [
    [0.5, 7, 0.7, 'wood'],
    [5.5, 7, 0.7, 'wood'],
  ]),
  inner(THIRD, '4,7 4,10', [[4, 9.1, 0.8, 'wood']]),
  rail(THIRD, '2,5 2,6 3,6 3,7'),

  // чердак
  outer(ATTIC, '1,0 5,0 5,6 1,6', [
    [2.2, 0, 0.9, 'glass'],
    [4, 0, 0.9, 'glass'],
    [1, 4.3, 0.9, 'glass'],
    [5, 4.6, 1.2, 'glass'],
    [2.2, 6, 0.9, 'glass'],
    [3.9, 6, 0.9, 'glass'],
  ]),
  turret(ATTIC, [[0, 1, 0.6, 'glass']]),
  inner(ATTIC, '1,2 5,2', [[3.9, 2, 0.8, 'wood']]),
  inner(ATTIC, '1,3 5,3', [[4.2, 3, 0.8, 'wood']]),

  // соседний дом стоит почти вплотную
  ...[FIRST, SECOND, THIRD, ATTIC].map((on) => outer(on, '9,1 11,1 11,10 9,10')),
]

const F = {
  planks: 'I:patterns/normal/wood_1b',
  dark: 'I:patterns/normal/wood_1c',
  squares: 'I:patterns/normal/wood_5a',
  tiles: 'I:patterns/normal/tiles_1a',
  stone: 'I:patterns/normal/stone_tiles_1b',
  cellar: 'I:patterns/normal/stone_tiles_1c',
  roof: 'D:patterns/normal/roof_blue',
  street: 'I:patterns/normal/cobbles_1c',
}

/** улица вокруг дома видна со всех этажей, кроме подвала; под балконами она же */
const around = (on: string): RoomRow[] => [
  ['Улица', on, '-1,-4 11,-4 11,1 9,1 9,10 11,10 11,15 6,15 6,10 7,10 7,0 6,0 6,-1 -1,-1', F.street, 1, false],
  ['Въезд в аллею', on, '-5,-4 -1,-4 -1,-1 -2,0 -2,1 -1,2 -1,7 0,7 0,12 6,12 6,15 -5,15', F.street, 1, false],
  ['Соседний дом', on, '9,1 11,1 11,10 9,10', F.roof, 1, false],
]
const balconies = (on: string): RoomRow[] => [
  ['Северный балкон', on, '0,-1 6,-1 6,0 1,0', F.planks, 1, false],
  ['Западный балкон', on, '-1,2 0,2 0,7 -1,7', F.planks, 1, false],
  ['Восточный балкон', on, '6,7 7,7 7,10 6,10', F.planks, 1, false],
  ['Наружная лестница', on, '6,0 7,0 7,2 6,2', F.planks, 1, false],
  ['Крыша кухни', on, KITCHEN_TOP, F.roof, 1, false],
]

const ROOMS: RoomRow[] = [
  ['Винный погреб', CELLAR, '1,3 2,3 2,4 3,4 3,7 1,7', F.cellar, 0.2],
  ['Погреб с элем', CELLAR, '3,3 6,3 6,5 7,5 7,7 3,7', F.cellar, 0.2],

  ...around(FIRST),
  ['Под северным балконом', FIRST, '0,-1 6,-1 6,0 1,0', F.street, 1, false],
  ['У наружной лестницы', FIRST, '6,0 7,0 7,2 6,2', F.street, 1, false],
  ['Под восточным балконом', FIRST, '6,7 7,7 7,10 6,10', F.street, 1, false],
  ['Крыльцо', FIRST, '0,7 1,7 1,10 0,10', F.street, 1, false],
  ['Веранда', FIRST, '-1,2 0,2 0,7 -1,7', F.planks, 1, false],
  ['Пивная', FIRST, '-1,-1 0,-1 1,0 6,0 6,2 7,2 7,7 4,7 4,10 1,10 1,7 0,7 0,2 -1,2 -2,1 -2,0', F.planks, 0.4],
  ['Буфетная', FIRST, '4,7 6,7 6,10 4,10', F.dark, 0.3],
  ['Кухня', FIRST, '0,10 6,10 6,12 0,12', F.stone, 0.3],

  ...around(SECOND),
  ...balconies(SECOND),
  ['Рабочий кабинет', SECOND, '-1,-1 0,-1 1,0 6,0 6,2 -1,2 -2,1 -2,0', F.squares, 0.45],
  ['Коридор', SECOND, '0,2 1,2 1,7 0,7', F.dark, 0.25],
  ['Общий зал', SECOND, '1,2 7,2 7,5 1,5', F.planks, 0.4],
  ['Холл', SECOND, '1,5 7,5 7,7 1,7', F.dark, 0.35],
  ['Спальня', SECOND, '0,7 4,7 4,10 0,10', F.squares, 0.4],
  ['Запасная комната', SECOND, '4,7 6,7 6,10 4,10', F.planks, 0.4],

  ...around(THIRD),
  ...balconies(THIRD),
  ['Крыша под башней', THIRD, UNDER_TURRET, F.roof, 1, false],
  ['Башня', THIRD, TURRET, F.dark, 0.35],
  ['Северная спальня', THIRD, '0,0 4,0 4,2 1,2 1,4 0,4 0,1.5 0,0.5', F.squares, 0.4],
  ['Личная ванна', THIRD, '4,0 6,0 6,2 4,2', F.tiles, 0.35],
  ['Лестница на чердак', THIRD, '1,2 3,2 3,3 2,3 2,4 1,4', F.dark, 0.25],
  ['Уборная', THIRD, '3,2 4,2 4,3 3,3', F.tiles, 0.25],
  ['Холл третьего этажа', THIRD, '0,4 2,4 2,3 4,3 4,6 6,6 6,7 0,7', F.dark, 0.35],
  ['Библиотека и кабинет', THIRD, '4,2 7,2 7,6 4,6', F.planks, 0.4],
  ['Уборная у холла', THIRD, '6,6 7,6 7,7 6,7', F.tiles, 0.25],
  ['Главная спальня', THIRD, '0,7 4,7 4,10 0,10', F.squares, 0.4],
  ['Ванна хозяев', THIRD, '4,7 6,7 6,10 4,10', F.tiles, 0.35],

  ...around(ATTIC),
  ...balconies(ATTIC),
  ['Крыша под башней', ATTIC, UNDER_TURRET, F.roof, 1, false],
  ['Крыша дома', ATTIC, HOUSE_TOP, F.roof, 1, false],
  ['Пик башни', ATTIC, TURRET, F.dark, 0.4],
  ['Спальня на чердаке', ATTIC, '1,0 5,0 5,2 1,2', F.planks, 0.35],
  ['Площадка чердака', ATTIC, '1,2 5,2 5,3 1,3', F.dark, 0.25],
  ['Склад на чердаке', ATTIC, '1,3 5,3 5,6 1,6', F.planks, 0.35],
]

const FIGHTERS: Fighter[] = [
  ['Воин', 0.5, 8.5, 'party'],
  ['Плут', 0.5, 9.5, 'party'],
  ['Жрица', -0.5, 8.5, 'party'],
  ['Волшебник', -0.5, 9.5, 'party'],
  // за стойкой, как при жизни; раненый уходит в пик башни
  ['Лиф', 6.5, 5.5, 'enemies', { sheet: 'Спектр', hidden: true }],
]

const plan: BattlePlan = {
  title: 'Особняк Черепа Тролля',
  scene: { campaign: 'heist', act: 2 },
  cols: 16,
  rows: 19,
  offset: [5, 4],
  levels: [
    { id: CELLAR, name: 'Подвал', bottom_ft: -10, top_ft: 0 },
    { id: FIRST, name: 'Первый', bottom_ft: 0, top_ft: 10 },
    { id: SECOND, name: 'Второй', bottom_ft: 10, top_ft: 20 },
    { id: THIRD, name: 'Третий', bottom_ft: 20, top_ft: 30 },
    { id: ATTIC, name: 'Чердак', bottom_ft: 30, top_ft: 40 },
  ],
  darkness: 0.35,
  ground: ['I:patterns/normal/rock_3a', '#5b5560'],
  seed: 1492,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [CELLAR]: CELLAR_ITEMS, [FIRST]: FIRST_ITEMS, [SECOND]: SECOND_ITEMS, [THIRD]: THIRD_ITEMS, [ATTIC]: ATTIC_ITEMS },
  fighters: FIGHTERS,
  sheets,
  exits: [
    { on: FIRST, at: '-3,-2', label: 'Улица', dir: 0 },
    { on: FIRST, at: '-2.5,14', label: 'Аллея', dir: 180 },
  ],
  // переносит дальний конец: вверх — последняя ступень, вниз — первая
  stairs: [
    ['В подвал', '5.1,6.1 5.9,6.1 5.9,6.9 5.1,6.9', FIRST, CELLAR],
    ['Наверх, в пивную', '5.1,6.1 5.9,6.1 5.9,6.9 5.1,6.9', CELLAR, FIRST],
    ['Наверх, к общему залу', '6.05,1.05 6.95,1.05 6.95,1.95 6.05,1.95', FIRST, SECOND],
    ['Вниз, на улицу', '6.05,0.05 6.95,0.05 6.95,0.95 6.05,0.95', SECOND, FIRST],
    ['Наверх, на третий этаж', '1.05,5.05 1.95,5.05 1.95,5.95 1.05,5.95', SECOND, THIRD],
    ['Вниз, на второй этаж', '2.05,6.05 2.95,6.05 2.95,6.95 2.05,6.95', THIRD, SECOND],
    ['Наверх, на чердак', '2.05,2.05 2.95,2.05 2.95,2.95 2.05,2.95', THIRD, ATTIC],
    ['Вниз, на третий этаж', '1.05,2.05 1.95,2.05 1.95,2.95 1.05,2.95', ATTIC, THIRD],
    ['Наверх, в пик башни', '-1.9,1.1 -1.1,1.1 -1.1,1.9 -1.9,1.9', THIRD, ATTIC],
    ['Вниз, в башню', '-1.9,1.1 -1.1,1.1 -1.1,1.9 -1.9,1.9', ATTIC, THIRD],
  ],
}
export default plan
