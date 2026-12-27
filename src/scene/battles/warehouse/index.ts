/**
 * Склад Жентарима («Драконий Куш», акт 1): зал с балконом по трём сторонам, тайная комната в склоне и кабинеты.
 * Клетки плана: угол дома (0, 0), x вправо, y вниз. Дом стоит на склоне: первый этаж выходит во двор,
 * второй — на улицу с севера. Бойцы — как в сцене: кенку обыскивают зал, герои у двери.
 */
import sheets from '../../../tools/quests/official/heist.sheets.json'
import type { BattlePlan, Fighter, RoomRow, WallRow } from '../plan'
import { GROUND, UPPER } from './furniture'

const DOWN = 'ground'
const UP = 'upper'

const OUTER = 'I:walls/bricks1e'
const INNER = 'I:walls/wallint2a'
const EARTH = 'I:walls/stones1c'
const FENCE = 'I:walls/palisades1a'

const rail = (on: string, pts: string): WallRow => ({ on, tex: null, tint: '#5a3f27', w: 8, ft: 3, see: true, pts })

/** край балкона над залом, с выступом под кран */
const EDGE = '11,2 11,4.3 10.4,4.5 10.1,5 10.4,5.5 11,5.7 11,17'

const WALLS: WallRow[] = [
  // нижний этаж
  { on: DOWN, tex: INNER, pts: '5,0 5,2 6,2 6,0', holes: [[6, 1.45, 0.8, 'wood']] },
  { on: DOWN, tex: EARTH, w: 24, pts: '4,0 4,-1.1 3,-1.1 3,-2.1 5,-2.1 5,0' },
  rail(DOWN, '5,2 5,5'),
  rail(DOWN, '6,2 6,5'),
  {
    on: DOWN,
    tex: OUTER,
    w: 26,
    closed: true,
    pts: '0,0 13,0 13,17 5,17 5,7 0,7',
    holes: [
      // потайная дверь: полка перед ней — в furniture.ts
      [4.5, 0, 0.8, 'wood'],
      // окно закрашено: сквозь него не видно, поэтому створка, а не стекло
      [2, 7, 1.1, 'wood'],
      [5, 13, 3.9, 'double'],
      [5, 15.6, 0.9, 'wood'],
    ],
  },
  // верхний этаж
  { on: UP, tex: INNER, pts: '5,-2 7,-2' },
  {
    on: UP,
    tex: INNER,
    pts: '7,-4 7,0',
    holes: [
      [7, -2.55, 0.7, 'wood'],
      [7, -1.45, 0.7, 'wood'],
    ],
  },
  { on: UP, tex: INNER, pts: '5,0 10,0' },
  { on: UP, tex: INNER, pts: '10,-4 10,0', holes: [[10, -2.55, 0.7, 'wood']] },
  { on: UP, tex: INNER, pts: '10,-1 13,-1', holes: [[11.5, -1, 0.9, 'wood']] },
  rail(UP, '5,2 5,7'),
  rail(UP, `6,5 6,2 ${EDGE}`),
  {
    on: UP,
    tex: OUTER,
    w: 26,
    closed: true,
    pts: '0,0 5,0 5,-4 13,-4 13,17 5,17 5,7 0,7',
    holes: [
      [5.95, -4, 0.9, 'glass'],
      [8.4, -4, 1.1, 'glass'],
      [11.4, -4, 0.9, 'wood'],
    ],
  },
  // забор двора виден с обоих этажей
  { on: null, tex: FENCE, w: 30, ft: 8, pts: '0,7 0,17 5,17', holes: [[0, 13.5, 2.9, 'double']] },
]

const F = {
  planks: 'I:patterns/normal/wood_1b',
  dark: 'I:patterns/normal/wood_1c',
  office: 'I:patterns/normal/wood_5a',
  earth: 'I:patterns/normal/stones_1c',
  slope: 'D:patterns/normal/rocks_1c',
  yard: 'D:patterns/normal/pebbles_1b',
  street: 'I:patterns/normal/cobbles_1c',
}

/** зал под балконом, видимый сверху, и сам балкон */
const HOLE = `5,2 ${EDGE} 5,17`
const GALLERY = `0,0 10,0 10,-1 13,-1 13,17 ${EDGE.split(' ').reverse().join(' ')} 5,2 5,7 0,7`

const ROOMS: RoomRow[] = [
  ['Переулок', null, '-3,0 0,0 0,17 13,17 13,0 17,0 17,20 -3,20', F.street, 1, false],
  ['Двор', null, '0,7 5,7 5,17 0,17', F.yard, 1, false],
  ['Склон', DOWN, '-3,-7 17,-7 17,0 5,0 5,-2.1 3,-2.1 3,-1.1 4,-1.1 4,0 -3,0', F.slope, 1, false],
  ['Главный зал', DOWN, '0,0 5,0 5,2 6,2 6,0 13,0 13,17 5,17 5,7 0,7', F.planks, 0.25],
  ['Чулан', DOWN, '5,0 6,0 6,2 5,2', F.dark, 0.1],
  ['Тайная комната', DOWN, '3,-2.1 5,-2.1 5,0 4,0 4,-1.1 3,-1.1', F.earth, 0.05],
  ['Верхняя улица', UP, '-3,-7 17,-7 17,0 13,0 13,-4 5,-4 5,0 -3,0', F.street, 1, false],
  ['Балкон', UP, GALLERY, F.planks, 0.25],
  ['Зал внизу', UP, HOLE, F.dark, 0.32],
  ['Северный кабинет', UP, '5,-4 7,-4 7,-2 5,-2', F.office, 0.25],
  ['Южный кабинет', UP, '5,-2 7,-2 7,0 5,0', F.office, 0.12],
  ['Большой кабинет', UP, '7,-4 10,-4 10,0 7,0', F.office, 0.25],
  ['Контора у входа', UP, '10,-4 13,-4 13,-1 10,-1', F.office, 0.2],
]

const FIGHTERS: Fighter[] = [
  ['Воин', 4.2, 15.6, 'party'],
  ['Плут', 3.1, 14.6, 'party'],
  ['Жрица', 3, 16, 'party'],
  ['Волшебник', 1.7, 15.2, 'party'],
  ['Кенку 1', 7.4, 12.6, 'enemies', { sheet: 'Кенку', hidden: true }],
  ['Кенку 2', 8.6, 11.9, 'enemies', { sheet: 'Кенку', hidden: true }],
  ['Кенку 3', 8.6, 13.6, 'enemies', { sheet: 'Кенку', hidden: true }],
  ['Кенку 4', 9.5, 10.6, 'enemies', { sheet: 'Кенку', hidden: true }],
  ['Ренаэр', 5.5, 0.55, 'neutral', { sheet: 'Ренейр Неверембер', size: 0.8 }],
]

const plan: BattlePlan = {
  title: 'Склад Жентарима',
  scene: { campaign: 'heist', act: 1 },
  cols: 20,
  rows: 27,
  offset: [3, 7],
  levels: [
    { id: DOWN, name: 'Зал', bottom_ft: 0, top_ft: 15 },
    { id: UP, name: 'Балкон', bottom_ft: 15, top_ft: 30 },
  ],
  darkness: 0.35,
  seed: 1492,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [DOWN]: GROUND, [UP]: UPPER },
  fighters: FIGHTERS,
  sheets,
  // вверх переносит последняя ступень (север, выход на балкон), вниз — первая (юг, выход в зал)
  stairs: [
    ['Наверх, на балкон', '5.1,2.05 5.9,2.05 5.9,3 5.1,3', DOWN, UP],
    ['Вниз, в зал', '5.1,4 5.9,4 5.9,4.95 5.1,4.95', UP, DOWN],
  ],
  // ступени по бокам склада поднимаются из переулков на верхнюю улицу
  exits: [
    { on: DOWN, at: '0.9,13.5', label: 'Переулок', dir: 270 },
    { on: DOWN, at: '-1.2,2.2', label: 'Верхняя улица', dir: 0 },
    { on: DOWN, at: '14.4,1.5', label: 'Верхняя улица', dir: 0 },
    { on: UP, at: '11.4,-3.1', label: 'Верхняя улица', dir: 0 },
    { on: UP, at: '-1.2,8.4', label: 'Переулок', dir: 180 },
    { on: UP, at: '14.4,6.9', label: 'Переулок', dir: 180 },
  ],
  open: [{ lower: DOWN, upper: UP, hole: HOLE, gallery: GALLERY }],
}
export default plan
