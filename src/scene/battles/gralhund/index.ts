/**
 * Вилла Гралхунд («Драконий Куш», акт 3): два этажа по 20 футов, двор, казарма и каретный сарай.
 * Клетки плана: угол дома (0, 6), x вправо, y вниз. Бойцы и тела — как в сцене: бой в доме уже идёт.
 */
import sheets from '../../../tools/quests/official/heist.sheets.json'
import { roofEdge, type BattlePlan, type Fighter, type RoomRow, type WallRow } from '../plan'
import { GROUND, UPPER } from './furniture'

export const DOWN = 'ground'
export const UP = 'upper'

const OUTER = 'I:walls/bricks1e'
const INNER = 'I:walls/wallint2a'
const YARD = 'I:walls/stones1c'

const BARRACKS = '17,11 23,11 23,21 17,21'
const BARN = '28,17 36,17 36,28 28,28'

const WALLS: WallRow[] = [
  roofEdge(UP, BARRACKS),
  roofEdge(UP, BARN),
  // первый этаж
  {
    on: DOWN,
    tex: INNER,
    pts: '0,12 6,12 6,16',
    holes: [[6, 14.5, 1, 'wood']],
  },
  {
    on: DOWN,
    tex: INNER,
    pts: '0,16 8,16',
    holes: [[7, 16, 1, 'wood', true]],
  },
  {
    on: DOWN,
    tex: INNER,
    pts: '0,18 6,18 6,27',
    holes: [
      [6, 19.5, 1, 'wood'],
      [6, 22.5, 1, 'wood', true],
    ],
  },
  {
    on: DOWN,
    tex: INNER,
    pts: '0,21 6,21',
    holes: [[1.7, 21, 1, 'wood']],
  },
  {
    on: DOWN,
    tex: INNER,
    pts: '12,16 12,27',
    holes: [
      [12, 16.6, 0.9, 'wood'],
      [12, 25.5, 1, 'wood', true],
    ],
  },
  {
    on: DOWN,
    tex: INNER,
    pts: '13,17.2 13,21 12,21',
  },
  {
    on: DOWN,
    tex: INNER,
    pts: '13,20 17,20',
    holes: [[15.5, 20, 1, 'wood', true]],
  },
  {
    on: DOWN,
    tex: INNER,
    pts: '12,24 17,24',
    holes: [[14.7, 24, 1, 'wood']],
  },
  {
    on: DOWN,
    tex: OUTER,
    w: 26,
    closed: true,
    pts: '0,6 8,4 8,16 17,16 17,27 0,27',
    holes: [
      [9.1, 16, 1.6, 'double'],
      [17, 21.5, 1, 'wood'],
      [17, 26.4, 0.9, 'iron'],
      [0, 8.5, 1, 'glass'],
      [0, 24, 1.4, 'glass'],
      [9, 27, 1.6, 'glass'],
      [2.5, 27, 1.2, 'glass'],
    ],
  },
  {
    on: DOWN,
    tex: INNER,
    pts: '19,11 19,16 17,16',
    holes: [[19, 14.4, 1, 'wood']],
  },
  {
    on: DOWN,
    tex: OUTER,
    w: 26,
    closed: true,
    pts: '17,11 23,11 23,21 17,21',
    holes: [
      [20.5, 11, 1, 'wood'],
      [19.5, 21, 1, 'wood', true],
      [23, 16, 1, 'glass'],
    ],
  },
  {
    on: DOWN,
    tex: INNER,
    pts: '28,21 36,21',
    holes: [[32.5, 21, 1, 'wood']],
  },
  {
    on: DOWN,
    tex: INNER,
    pts: '31,17 31,21',
    holes: [[31, 19.5, 1, 'wood']],
  },
  {
    on: DOWN,
    tex: OUTER,
    w: 26,
    closed: true,
    pts: '28,17 36,17 36,28 28,28',
    holes: [
      [28, 23.5, 1, 'wood'],
      [30.6, 28, 3, 'double'],
    ],
  },
  ...[22, 23.2, 24.4, 25.6, 26.8].map((y): WallRow => ({
    on: DOWN,
    tex: null,
    tint: '#6b4a2c',
    w: 8,
    ft: 4,
    see: true,
    pts: `33,${y} 36,${y}`,
  })),
  // второй этаж
  {
    on: UP,
    tex: INNER,
    pts: '0,16 8,16',
    holes: [[1.4, 16, 1, 'double']],
  },
  {
    on: UP,
    tex: INNER,
    pts: '2,18 5,18',
  },
  {
    on: UP,
    tex: INNER,
    pts: '5,16 5,27',
    holes: [[5, 19.5, 1.4, 'double', true]],
  },
  {
    on: UP,
    tex: INNER,
    pts: '0,21 5,21',
    holes: [[1.5, 21, 1, 'wood']],
  },
  {
    on: UP,
    tex: INNER,
    pts: '0,23 5,23',
    holes: [[1.5, 23, 1, 'wood']],
  },
  {
    on: UP,
    tex: INNER,
    pts: '5,24 13,24',
    holes: [
      [8.5, 24, 1, 'wood'],
      [12.5, 24, 0.8, 'wood'],
    ],
  },
  {
    on: UP,
    tex: INNER,
    pts: '12,19 12,24',
  },
  {
    on: UP,
    tex: INNER,
    pts: '13,19 13,21 17,21',
    holes: [[14.5, 21, 1, 'wood']],
  },
  {
    on: UP,
    tex: INNER,
    pts: '17,22 13,22 13,27',
    holes: [[15.5, 22, 1, 'wood']],
  },
  {
    on: UP,
    tex: INNER,
    pts: '10,24 10,27',
  },
  {
    on: UP,
    tex: null,
    tint: '#2c2b2e',
    w: 9,
    ft: 3,
    see: true,
    pts: '8,16 17,16 17,19',
  },
  {
    on: UP,
    tex: OUTER,
    w: 26,
    closed: true,
    pts: '0,6 8,4 8,19 17,19 17,27 0,27',
    holes: [
      [10.4, 19, 1.7, 'double'],
      [0, 9, 1.4, 'glass'],
      [0, 12.5, 1.4, 'glass'],
      [0, 19.5, 1, 'glass'],
      [0, 25.4, 1.2, 'glass'],
      [8, 8, 1.4, 'glass'],
      [8, 12, 1.4, 'glass'],
      [7.5, 27, 1.2, 'glass'],
      [15, 27, 1.2, 'glass'],
    ],
  },
  // ограда — на обоих этажах: с балкона двор виден
  {
    on: null,
    tex: YARD,
    w: 46,
    ft: 12,
    pts: '8,4 35.5,-3.2 35.5,17',
    holes: [[11.3, 3.1, 2, 'bars']],
  },
  {
    on: null,
    tex: YARD,
    w: 46,
    ft: 12,
    pts: '17,25.5 28,25.5',
  },
]

const F = {
  parquet: 'I:patterns/normal/wood_2a',
  planks: 'I:patterns/normal/wood_1b',
  dark: 'I:patterns/normal/wood_1c',
  squares: 'I:patterns/normal/wood_5a',
  marble: 'I:patterns/normal/tiles_lineless_1a',
  tiles: 'I:patterns/normal/tiles_1a',
  stone: 'I:patterns/normal/stone_tiles_1b',
  red: 'I:patterns/normal/carpet_1b',
  roof: 'D:patterns/normal/roof_blue',
  street: 'I:patterns/normal/cobbles_1c',
}

const ROOMS: RoomRow[] = [
  // улица вокруг усадьбы — двумя кусками, чтобы контур не пересекал сам себя
  ['Улица у ворот', null, '-2,-6 38,-6 35.5,-3.2 8,4 0,6 0,27 -2,30', F.street, 1, false],
  ['Улица за домом', null, '-2,30 0,27 17,27 17,25.5 28,25.5 28,28 36,28 36,17 35.5,17 35.5,-3.2 38,-6 38,30', F.street, 1, false],
  ['Библиотека', DOWN, '0,6 8,4 8,16 6,16 6,12 0,12', F.squares, 0.2],
  ['Кабинет Оронда', DOWN, '0,12 6,12 6,16 0,16', F.dark, 0.15],
  ['Главный зал', DOWN, '0,16 12,16 12,27 6,27 6,18 0,18', F.parquet, 0.25],
  ['Комната трофеев', DOWN, '0,18 6,18 6,21 0,21', F.dark, 0.15],
  ['Гостиная', DOWN, '0,21 6,21 6,27 0,27', F.squares, 0.2],
  ['Лестница слуг', DOWN, '12,16 13,16 13,21 12,21', F.planks, 0.12],
  ['Прачечная', DOWN, '13,16 17,16 17,20 13,20', F.stone, 0.15],
  ['Кухня', DOWN, '13,20 17,20 17,24 12,24 12,21 13,21', F.stone, 0.2],
  ['Кладовая', DOWN, '12,24 17,24 17,27 12,27', F.stone, 0.12],
  ['Казарма', DOWN, '17,11 23,11 23,21 17,21', F.planks, 0.15],
  ['Каретный сарай', DOWN, '28,17 36,17 36,28 28,28', F.stone, 0.15],
  ['Танцевальный зал', UP, '0,6 8,4 8,16 0,16', F.marble, 0.3],
  ['Верхний холл', UP, '0,16 5,16 5,21 0,21', F.parquet, 0.25],
  ['Ванная', UP, '0,21 5,21 5,23 0,23', F.tiles, 0.2],
  ['Гостевая спальня', UP, '0,23 5,23 5,27 0,27', F.dark, 0.2],
  ['Спальня хозяев', UP, '5,16 8,16 8,19 12,19 12,24 5,24', F.squares, 0.25],
  ['Детская', UP, '5,24 10,24 10,27 5,27', F.planks, 0.25],
  ['Комнаты слуг', UP, '12,19 17,19 17,27 10,27 10,24 12,24', F.planks, 0.2],
  ['Балкон', UP, '8,16 17,16 17,19 8,19', F.stone, 1, false],
  ['Крыша казармы', UP, BARRACKS, F.roof, 1, false],
  ['Крыша сарая', UP, BARN, F.roof, 1, false],
]

const FIGHTERS: Fighter[] = [
  ['Воин', 11.4, 5.6, 'party'],
  ['Плут', 12.6, 5.8, 'party'],
  ['Жрица', 11, 6.8, 'party'],
  ['Волшебник', 12.4, 7, 'party'],
  ['Харв Талдред', 15.5, 12.5, 'enemies', { sheet: 'Фанатик культа' }],
  ['Мастиф', 14.4, 11.4, 'enemies', { sheet: 'Мастиф' }],
  ['Мастиф', 24.6, 14, 'enemies', { sheet: 'Мастиф' }],
  ['Громила 1', 8.5, 17.6, 'enemies', { sheet: 'Головорез' }],
  ['Громила 2', 10.6, 19.8, 'enemies', { sheet: 'Головорез' }],
  // площадка: ветераны дома держат дверь спальни, громилы Жентарима наступают
  ['Ветеран 1', 4.4, 19, 'neutral', { on: UP, sheet: 'Ветеран' }],
  ['Ветеран 2', 4.4, 20, 'neutral', { on: UP, sheet: 'Ветеран' }],
  ['Ветеран 3', 3.5, 18.6, 'neutral', { on: UP, sheet: 'Ветеран' }],
  ['Ветеран 4', 3.4, 20.5, 'neutral', { on: UP, sheet: 'Ветеран' }],
  ['Громила 3', 2.5, 19.2, 'enemies', { on: UP, sheet: 'Головорез' }],
  ['Громила 4', 2.4, 20.3, 'enemies', { on: UP, sheet: 'Головорез' }],
  ['Громила 5', 1.4, 18.5, 'enemies', { on: UP, sheet: 'Головорез' }],
  ['Урстул', 1.5, 22.3, 'enemies', { on: UP, sheet: 'Урстул Флоксин' }],
  ['Оронд', 4.5, 26.4, 'neutral', { on: UP, sheet: 'Оронд Гролхунд' }],
  ['Яла', 7.4, 19.9, 'neutral', { on: UP, sheet: 'Яла Гролхунд' }],
  ['Храббаз', 6.2, 19.6, 'neutral', { on: UP, sheet: 'Храббоз' }],
  ['Зартан', 7.6, 25.4, 'neutral', { on: UP, sheet: 'Обыватель' }],
  ['Грет', 7, 26.2, 'neutral', { on: UP, sheet: 'Обыватель', size: 0.8 }],
]

const plan: BattlePlan = {
  title: 'Вилла Гралхунд',
  scene: { campaign: 'heist', act: 3 },
  cols: 40,
  rows: 36,
  offset: [2, 6],
  levels: [
    { id: DOWN, name: 'Первый', bottom_ft: 0, top_ft: 20 },
    { id: UP, name: 'Второй', bottom_ft: 20, top_ft: 40 },
  ],
  darkness: 0.7,
  seed: 1492,
  walls: WALLS,
  rooms: ROOMS,
  paths: [
    ['11.3,3.2 11.2,5 10.6,9 9.4,13 9.1,16', 1.6],
    ['10.8,8.4 14,10 19,9.7 24,10 25.2,14 25.4,20 26,23 28.2,23.5', 1.3],
    ['25.6,21.8 22,23.2 17,21.6', 1],
  ],
  trees: '9.6,7.6 13.3,13.6 15,5.6 17.3,6.8 19.6,4.4 21.8,7 24,3.4 25,6.4 19.4,8.3 30,1 32.6,7.5',
  bushes: '27,0.6 28,0.3 34,3 34,4.2 34,10 34,11.1 34,12.3 26.8,24.3 25.6,24.4 12,15.2 13,15.3 14.2,15.2 31,4.6 16.2,10',
  items: { [DOWN]: GROUND, [UP]: UPPER },
  fighters: FIGHTERS,
  sheets,
  stairs: [
    ['Наверх, в холл', '2,16.1 3,16.1 3,17.9 2,17.9', DOWN, UP],
    ['Вниз, в главный зал', '4,16.1 5,16.1 5,17.9 4,17.9', UP, DOWN],
    ['Наверх, к слугам', '12.1,20 12.9,20 12.9,20.9 12.1,20.9', DOWN, UP],
    ['Вниз, в прачечную', '12.1,19.1 12.9,19.1 12.9,20 12.1,20', UP, DOWN],
  ],
  // метки внутри, у дверей: за закрытой дверью и воротами игрок их не увидит
  exits: [
    { on: DOWN, at: '11.3,4.1', label: 'Улица', dir: 0 },
    { on: DOWN, at: '16.3,26.4', label: 'Улица', dir: 90 },
    { on: DOWN, at: '30.6,27.2', label: 'Улица', dir: 180 },
  ],
}
export default plan
