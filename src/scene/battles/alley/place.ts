/**
 * Переулок Торгового округа («Драконий Куш», акт 4): дом без окон, лавка, тупик с решёткой и крыши вокруг.
 * Место одно на четыре сезона, меняются погода, бойцы и товар лавки: index.ts (весна), summer.ts, autumn.ts, winter.ts.
 * Клетки плана: (0, 0) — левый верхний угол рисунка книги, x вправо, y вниз. Второй этаж — крыши на высоте 30 футов.
 */
import sheets from '../../../tools/quests/official/heist.sheets.json'
import type { BattlePlan, Fighter, Item, Pts, RoomRow } from '../plan'
import { LADDERS, PLACE, STREET } from './furniture'
import { BOTH, GROUND, houseRooms, houseWalls, middleRoofs, ROOFS, SKYLINE, SNOWY, TILED, TOPS } from './houses'

export { GROUND, ROOFS, SNOWY, TILED }

export interface Season {
  title: string
  darkness: number
  /** мостовая снизу вверх */
  street: string[]
  /** чем притушить её при взгляде с крыш */
  far?: string
  /** крыши: синяя, красная, тёмная, плоская и шиферная у дома L1 */
  roofs: string[][]
  /** дверь дома L1 открыта */
  open?: boolean
  rooms?: RoomRow[]
  items: Item[]
  /** что лежит на крышах */
  above?: Item[]
  fighters: Fighter[]
  exits?: BattlePlan['exits']
}

const F = {
  stone: 'I:patterns/normal/stone_tiles_1b',
  planks: 'D:patterns/normal/planks_1d',
  pale: 'D:patterns/normal/planks_1b',
}
const MAP: Pts = '-1,-1 35,-1 35,25 -1,25'
const BREAST: Pts = '15,7 15.7,7 15.7,9.1 15,9.1'

const rooms = (s: Season): RoomRow[] => [
  ...BOTH.flatMap((on) => s.street.map((f): RoomRow => ['Переулок', on, MAP, f, 1, false])),
  // с крыш мостовая темнее: она на 30 футов ниже
  ['Переулок', ROOFS, MAP, s.far ?? 'S:terrain/ch_dirtdark_detail', 1, false],
  ...(s.rooms ?? []),
  ...houseRooms(s.roofs),
  ['Спальня', GROUND, '13.2,7.15 15.25,7.15 15.25,10.95 13.2,10.95', F.planks, 0.35],
  ['Кухня', GROUND, '15.25,7.15 17.9,7.15 17.9,10.95 15.25,10.95', F.stone, 0.4],
  ['Печная труба', GROUND, BREAST, 'I:patterns/normal/stone_tiles_1c', 0.4],
  ['Склад', GROUND, '18.15,-0.85 22.9,-0.85 22.9,4.2 18.15,4.2', F.planks, 0.35],
  ['Лавка', GROUND, '18.15,4.2 22.9,4.2 22.9,7.9 18.15,7.9', F.pale, 0.55],
  ['Прихожая', GROUND, '18.15,7.9 20.95,7.9 20.95,9.95 18.15,9.95', F.stone, 0.5],
  ...middleRoofs(s.roofs),
  // доски у верха каждой лестницы: с них шагают на крышу
  ...LADDERS.map(({ deck }): RoomRow => ['Мостик', ROOFS, deck, F.planks, 1, false]),
]

const OUTER = { on: GROUND, tex: 'I:walls/bricks1e', w: 26 }
const INNER = { on: GROUND, tex: 'I:walls/bricks1e', w: 20 }

export const alley = (s: Season): BattlePlan => ({
  title: s.title,
  scene: { campaign: 'heist', act: 4 },
  cols: 36,
  rows: 26,
  offset: [1, 1],
  levels: [
    { id: GROUND, name: 'Переулок', bottom_ft: 0, top_ft: 30 },
    { id: ROOFS, name: 'Крыши', bottom_ft: 30, top_ft: 45 },
  ],
  darkness: s.darkness,
  ground: ['I:patterns/normal/cobbles_1c', '#8d8880'],
  seed: 1492,
  walls: [
    ...houseWalls,
    // L1: дом без окон
    { ...OUTER, closed: true, pts: '13.2,7.15 17.9,7.15 17.9,10.92 13.2,10.92', holes: [[17.1, 7.15, 0.9, 'wood', s.open]] },
    { ...INNER, closed: true, pts: BREAST },
    { ...INNER, pts: '15.25,9.1 15.25,10.92', holes: [[15.25, 9.9, 0.9, 'wood', s.open]] },
    // L2: склад, лавка и прихожая
    {
      ...OUTER,
      closed: true,
      pts: '18.15,-0.85 22.9,-0.85 22.9,7.9 20.95,7.9 20.95,9.95 18.15,9.95',
      holes: [
        [20.95, 9.2, 0.8, 'wood'],
        [18.15, 2.65, 0.8, 'wood'],
      ],
    },
    { ...INNER, pts: '18.15,7.9 20.95,7.9', holes: [[19.5, 7.9, 0.9, 'wood', true]] },
    { ...INNER, pts: '18.15,4.2 22.9,4.2', holes: [[21.8, 4.2, 0.85, 'wood']] },
  ],
  rooms: rooms(s),
  paths: [],
  trees: '',
  bushes: '',
  items: { [GROUND]: [...SKYLINE, ...STREET, ...PLACE, ...s.items], [ROOFS]: [...SKYLINE, ...TOPS, ...(s.above ?? [])] },
  fighters: s.fighters,
  sheets,
  exits: [
    { on: GROUND, at: '-0.4,10.4', label: 'Улица', dir: 270 },
    { on: GROUND, at: '33.2,6.1', label: 'Улица', dir: 90 },
    { on: GROUND, at: '7,24.2', label: 'Улица', dir: 180 },
    { on: GROUND, at: '17.1,-0.4', label: 'Задворки', dir: 0 },
    { on: GROUND, at: '11.4,19.45', label: 'Стоки', dir: 180 },
    ...(s.exits ?? []),
  ],
  stairs: LADDERS.flatMap(({ zone }): BattlePlan['stairs'] => [
    ['Наверх, на крыши', zone, GROUND, ROOFS],
    ['Вниз, в переулок', zone, ROOFS, GROUND],
  ]),
  // с крыш видно мостовую, снизу — тех, кто на крышах; дома, лавка и двор за ней закрыты
  open: [
    '-1,-1 1,-1 1,9 7,9 7,10 13,10 13,11.1 18.1,11.1 18.1,10.1 21.1,10.1 21.1,8 23.05,8 30.15,3.3 33,6 28,9 29.2,10.4 26,12 26,13 21.1,13 21.1,18 14.95,15 12.2,20 10.35,20 13,15 9,13 6,13 6,12 1,12 1,25 -1,25',
    '12,5 16.05,5 16.05,-1 18.1,-1 18.1,7 13,7 13,10 12,10',
  ].map((hole, i) => ({ lower: GROUND, upper: ROOFS, hole, gallery: i ? '0,0 0,0 0,0' : MAP })),
})

/** ряд бойцов с одним листом */
export const row = (label: string, sheet: string, side: Fighter[3], at: string): Fighter[] =>
  at.split(' ').map((p, i) => {
    const [x, y] = p.split(',').map(Number)
    return [`${label} ${i + 1}`, x, y, side, { sheet }]
  })
const NAMES = ['Воин', 'Плут', 'Жрица', 'Волшебник']
const party = (at: string): Fighter[] =>
  at.split(' ').map((p, i) => {
    const [x, y] = p.split(',').map(Number)
    return [NAMES[i], x, y, 'party']
  })
/** герои вошли с запада, с востока или уже на полпути */
export const WEST = party('3.5,10.5 2.5,10.5 3.5,9.5 2.5,9.5')
export const EAST = party('27.5,6.5 28.5,6.5 28.5,5.5 29.5,5.5')
export const MIDDLE = party('10.5,11.5 9.5,11.5 10.5,12.5 9.5,12.5')
