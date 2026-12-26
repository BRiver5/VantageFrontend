/**
 * Театр («Драконий Куш», акт 4): фойе с кассами, зал на семь рядов, сцена и гримёрные.
 * Одно здание на три сезона под разными именами: index.ts (весна), autumn.ts, winter.ts. Летом герои сюда не попадают.
 * Клетки плана: (0, 0) — северо-западный угол театра, x вправо, y вниз.
 */
import sheets from '../../../tools/quests/official/heist.sheets.json'
import { SNOWY, TILED } from '../alley/houses'
import type { BattlePlan, Fighter, Item, RoomRow } from '../plan'
import { PLACE } from './furniture'
import { HALL, HOUSES, houseWalls, masonry, walls } from './walls'

export { HALL }
export const TUNNEL = 'tunnel'

export interface Season {
  title: string
  darkness: number
  street: string[]
  snow?: boolean
  /** декорации и мелочи сезона */
  items: Item[]
  fighters: Fighter[]
  /** люк под гримёркой и ход к Хранилищу */
  tunnel?: Item[]
}

const F = {
  carpet: 'I:patterns/normal/carpet_1b',
  stone: 'I:patterns/normal/stone_tiles_1b',
  dark: 'D:patterns/normal/planks_1d',
  pale: 'D:patterns/normal/planks_1b',
  green: 'I:patterns/normal/carpet_1d',
}
const MAP = '-2,-4 31,-4 31,22 -2,22'
/** ход 20 футов шириной и 100 длиной, к нему спускается шахта из гримёрной */
const PASSAGE = '3,7 23,7 23,8.4 25,8.4 25,9.6 23,9.6 23,11 3,11'
const HATCH = '24.05,8.65 24.75,8.65 24.75,9.35 24.05,9.35'

const rooms = (s: Season): RoomRow[] => [
  ...s.street.map((f): RoomRow => ['Улица', HALL, MAP, f, 1, false]),
  ...HOUSES.flatMap(([pts, k]) => (s.snow ? SNOWY : TILED)[k].map((f): RoomRow => ['Соседний дом', HALL, pts, f, 1, false])),
  ['Театр', HALL, '0.5,0.1 25.9,0.1 25.9,20.9 17.4,20.9 17.4,18.4 15,18.4 15,19.9 0.5,19.9', F.dark, 0.35],
  ['Фойе', HALL, '1,1 3.95,1 3.95,12 4,16 3,17 14,17 14.4,17 14.4,18 14,19 1,19', F.carpet, 0.5],
  ['Фойе', HALL, '3.9,4.9 5.9,4.9 5.9,3 8,3 8.2,4 7,4 7,6 6.5,6 6.5,11 7,11 7,13 8,13 8,14 5.9,14 5.9,12.1 3.9,12.1', F.carpet, 0.5],
  ['Комната за кассой', HALL, '4,1 8,1 8,3 4,3', F.pale, 0.4],
  ['Касса', HALL, '3.95,3 5.9,3 5.9,4.9 3.95,4.9', F.pale, 0.4],
  ['Касса', HALL, '3.95,12.1 5.9,12.1 5.9,14 3.95,14', F.pale, 0.4],
  ['Комната за кассой', HALL, '4,14 8,14 8,16 4,16', F.pale, 0.4],
  ['Сцена', HALL, '17.9,1 21,1 21,16.15 17.9,16.15', F.pale, 0.4],
  ['Закулисье', HALL, '17.9,16.15 21,16.15 21,18.1 17.9,18.1', 'D:patterns/normal/planks_1c', 0.3],
  ['Кабинет импресарио', HALL, '17.4,19 18,18.1 21,18.1 21,20 17.4,20', F.dark, 0.35],
  ['Комната отдыха', HALL, '22,17 25,17 25,20 22,20', F.green, 0.4],
  ['Гримёрные', HALL, '23.05,1 25,1 25,16 23.05,16', F.pale, 0.4],
  ...masonry,
  ...(s.tunnel ? [['Ход к Хранилищу', TUNNEL, PASSAGE, F.stone, 0.15] as RoomRow] : []),
]

export const theatre = (s: Season): BattlePlan => ({
  title: s.title,
  scene: { campaign: 'heist', act: 4 },
  cols: 33,
  rows: 26,
  offset: [2, 4],
  levels: [...(s.tunnel ? [{ id: TUNNEL, name: 'Ход', bottom_ft: -30, top_ft: -10 }] : []), { id: HALL, name: 'Театр', bottom_ft: 0, top_ft: 25 }],
  darkness: s.darkness,
  ground: ['I:patterns/normal/rock_3a', '#5b5560'],
  seed: 1492,
  walls: [
    ...walls,
    ...houseWalls,
    ...(s.tunnel
      ? [{ on: TUNNEL, tex: 'I:walls/bricks1e', w: 20, closed: true, pts: PASSAGE, holes: [[3, 9, 1.8, 'double']] } as BattlePlan['walls'][number]]
      : []),
  ],
  rooms: rooms(s),
  paths: [],
  trees: '',
  bushes: '',
  items: { [HALL]: [...PLACE, ...s.items], ...(s.tunnel && { [TUNNEL]: s.tunnel }) },
  fighters: s.fighters,
  sheets,
  exits: [
    { on: HALL, at: '-1.4,8.5', label: 'Улица', dir: 270 },
    { on: HALL, at: '12.9,-3.2', label: 'Переулок', dir: 0 },
    { on: HALL, at: '30.2,-0.5', label: 'Переулок', dir: 90 },
    { on: HALL, at: '7.85,21.2', label: 'Двор', dir: 180 },
    { on: HALL, at: '27,21.2', label: 'Переулок', dir: 180 },
    ...(s.tunnel ? [{ on: TUNNEL, at: '4.2,9', label: 'Хранилище', dir: 270 }] : []),
  ],
  // о люке никто не знает: стрелку видит только мастер
  stairs: s.tunnel
    ? [
        ['Вниз, в ход', HATCH, HALL, TUNNEL, true],
        ['Наверх, в гримёрную', HATCH, TUNNEL, HALL],
      ]
    : [],
})

const NAMES = ['Воин', 'Плут', 'Жрица', 'Волшебник']
export const party = (at: string): Fighter[] =>
  at.split(' ').map((p, i) => {
    const [x, y] = p.split(',').map(Number)
    return [NAMES[i], x, y, 'party']
  })
/** люди без своего листа */
export const folk = (label: string, x: number, y: number, sheet = 'Обыватель'): Fighter => [label, x, y, 'neutral', { sheet }]
