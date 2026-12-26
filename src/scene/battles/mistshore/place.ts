/**
 * Туманный Берег («Драконий Куш», акт 4): выгоревшие причалы, дома из старых кораблей и «Глупость Кракена» на мели.
 * Место одно на три сезона; погода, бойцы и лишние вещи — в index.ts (весна), autumn.ts и winter.ts.
 * На плане книги север слева. Здесь план не повёрнут: (0, 0) — левый край дома у северного причала, x вправо, y вниз.
 */
import sheets from '../../../tools/quests/official/heist.sheets.json'
import type { BattlePlan, Fighter, Hole, Item, RoomRow, WallRow } from '../plan'
import { PLACE_ITEMS, WATER_ITEMS } from './furniture'

export const SHORE = 'shore'

/** стена дома: старая обшивка */
const house = (pts: string, holes: Hole[] = [], closed = false): WallRow => ({ on: SHORE, tex: 'I:walls/wood2d', w: 20, closed, pts, holes })
/** остов корабля: по пояс, сквозь него видно */
const hull = (pts: string): WallRow => ({ on: SHORE, tex: 'I:walls/woodlog1c', w: 20, ft: 3, see: true, pts })
const inner = (pts: string, holes: Hole[] = []): WallRow => ({ on: SHORE, tex: 'I:walls/wallint2a', pts, holes })

const SHIP =
  '-2.7,20 0,18.1 1.4,16.9 3.6,15.1 6.4,13.8 9.2,12.9 12,12.1 15.5,11.3 19.6,10.4 23.2,10.1 24.6,14.4 23,15.3 20.5,16.55 18,17.6 13.6,19.4 8.9,20.5 4.5,21.1 0,21'

const WALLS: WallRow[] = [
  // дом Гринды: жильё и сарай с бассейном; ворота в гавань под водой
  house(
    '25,3 29,3 29,10 25,10',
    [
      [25, 8.8, 0.8, 'wood'],
      [28.4, 10, 0.8, 'wood'],
      [29, 5.5, 1.6, 'iron'],
      [29, 9, 0.7, 'glass'],
    ],
    true,
  ),
  inner('25,8 29,8', [[26.6, 8, 0.8, 'wood']]),

  // «Глупость Кракена»: борт с тремя сходнями
  {
    on: SHORE,
    tex: 'I:walls/woodlog1c',
    w: 24,
    ft: 3,
    see: true,
    closed: true,
    pts: SHIP,
    holes: [
      [20.8, 10.3, 1.2, 'gap'],
      [4.4, 14.7, 1.1, 'gap'],
      [21.4, 16.1, 1.2, 'gap'],
    ],
  },
  // перепад между палубами, ступени у бортов
  { on: SHORE, tex: 'I:walls/wood2a', w: 10, ft: 3, see: true, pts: '16.5,12.6 17.5,16.4' },
  { on: SHORE, tex: 'I:walls/wood2a', w: 10, ft: 3, see: true, pts: '3.3,16.9 4.1,19.6' },

  // дома из лодок на берегу
  house('2.4,0.9 -2.7,0.9 -2.7,5.1 4.4,5.1 4.3,3 3.9,1.8 3.3,0.4', [
    [-2.7, 4, 0.9, 'wood'],
    [4.35, 4.3, 0.8, 'wood'],
  ]),
  inner('2.4,0.9 2.4,5.1'),
  house(
    '6.1,2 10.3,2 10.3,5 6.1,5',
    [
      [6.1, 3.4, 0.9, 'wood'],
      [10.3, 2.6, 0.8, 'wood'],
    ],
    true,
  ),
  inner('8.2,2 8.2,5', [[8.2, 3, 0.8, 'gap']]),
  house('5.2,5 5.2,7.1 9.5,7.1 9.5,5', [[5.2, 6.5, 0.8, 'wood']]),
  house(
    '12.1,1 14.2,1 14.2,6.1 12.1,6.1',
    [
      [12.1, 2.6, 0.8, 'wood'],
      [14.2, 1.7, 0.8, 'gap'],
      [14.2, 5.4, 0.8, 'gap'],
    ],
    true,
  ),
  hull('14.2,1 16.2,1.2 17.6,1.7 18.9,2.7'),
  hull('14.2,6.1 16.2,6 17.7,5.5 18.9,4.7'),
  house('13.1,9 13.1,7 16.3,7 16.3,11.1', [
    [13.1, 8.3, 0.9, 'gap'],
    [16.3, 10.3, 0.9, 'gap'],
  ]),
  house('12.2,11 9.2,11 9.2,9 14.3,9 14.3,11.5', [
    [10.7, 9, 0.8, 'wood'],
    [10.7, 11, 0.8, 'wood'],
  ]),
  inner('12.2,9 12.2,12', [[12.2, 10.2, 0.8, 'wood']]),
  house('6.3,13.8 6.3,11.9 4.3,9.9 2.6,12.1 4.8,14.3', [
    [6.3, 13.1, 0.8, 'wood'],
    [3.6, 13.1, 0.9, 'wood'],
  ]),
  house('6.3,12 9.3,12 9.3,12.8', [[7.8, 12, 0.7, 'wood']]),
  house('1.5,6.9 -2.9,6.9 -2.9,11 -1,11 0,10', [[-2.9, 9.5, 0.9, 'wood']]),
  house('0,10 0.9,8.7 1.5,6.9', [[0.9, 8.7, 0.8, 'wood']]),
  // хижина за кормой и обломок у края карты
  house('23.1,14.9 26.2,14.9 26.2,18 23.1,18', [[23.1, 16.3, 0.9, 'wood']], true),
  hull('26.2,14.9 27.6,14.9 28.5,15.4'),
  hull('26.2,18 27.5,17.6 28.5,16.8'),
  house('26.3,-1 27.1,1.2 29.3,1.2 29.3,-1'),
  // лодка у восточного причала
  {
    on: SHORE,
    tex: 'I:walls/wood2a',
    w: 14,
    ft: 3,
    see: true,
    closed: true,
    pts: '29.2,10.9 32.1,11 34.9,11.9 32.6,12.8 29.2,12.9',
    holes: [[30.6, 10.95, 1, 'gap']],
  },
]

export interface Season {
  title: string
  darkness: number
  /** море: цвет дна и вода поверх; ice — гавань замёрзла, лодок нет */
  sea: [tint: string, water: string]
  ice?: boolean
  land: string
  fighters: Fighter[]
  items: Item[]
  exits?: BattlePlan['exits']
}

const rooms = ({ sea, land }: Season): RoomRow[] => [
  ['Гавань', SHORE, '-4,-1 36,-1 36,22 -4,22', sea[1], 1, false],
  [
    'Набережная',
    SHORE,
    '-4,-1 2.4,-1 3.5,0.3 6.1,3 9.5,5 10.2,6 12.1,6 18.3,6 18.9,6.7 19.6,7.2 20.4,7.6 21.4,8.2 22.4,7.9 23.4,8.3 25,8.1 29,8 29,13.9 24.4,13.9 12,14 4.8,14.3 2.6,12.1 4,10 1.3,7.9 0,10 -1,11 -2.7,10.9 -4,12.2',
    land,
    1,
    false,
  ],
  ['Берег у носа', SHORE, '-4,16.6 1.6,16.6 0,18.1 -2.7,20 -2.7,22 -4,22', land, 1, false],
  // причалы и мостки
  ['Северный причал', SHORE, '23,-1 25,-1 25,8.2 23.9,7.9 23,8.4', F.walk, 1, false],
  ['Мостки у дома Гринды', SHORE, '29,10 32.2,10 32.2,10.85 29,10.85', F.dark, 1, false],
  ['Мостки у лодки', SHORE, '29,13 33,13 33,13.9 29,13.9', F.dark, 1, false],
  ['Мостки', SHORE, '10.3,2 12.1,2 12.1,3.1 10.3,3.1', F.dark, 1, false],
  ['Мостки у косого дома', SHORE, '3,9.6 4,10.2 2.5,12.1 4.8,14.4 4.3,14.9 1.2,11.8', F.dark, 1, false],
  ['Мостки за кормой', SHORE, '20.6,16.4 23.1,15.2 23.1,16.8 20.2,16.8', F.dark, 1, false],
  ['Лодка', SHORE, '29.2,10.9 32.1,11 34.9,11.9 32.6,12.8 29.2,12.9', F.pale, 1, false],
  // «Глупость Кракена»
  ['«Глупость Кракена»', SHORE, SHIP, F.walk, 1, false],
  ['Корма', SHORE, '16.1,11.2 19.6,10.4 23.2,10.1 24.6,14.4 23,15.3 20.5,16.55 18,17.6', F.pale, 1, false],
  ['Нос', SHORE, '-2.7,20 0,18.1 1.4,16.9 2.9,15.7 4.5,21.1 0,21', F.pale, 1, false],
  // дома
  ['Дом Гринды', SHORE, '25,8 29,8 29,10 25,10', F.pale, 0.4],
  ['Сарай с аппаратом', SHORE, '25,3 29,3 29,8 25,8', F.dark, 0.35],
  ['Бассейн', SHORE, '26.2,4 28.9,4 28.9,7.1 26.2,7.1', 'B:patterns/normal/Stones_Cellar', 0.35],
  ['Вода в бассейне', SHORE, '26.2,4 28.9,4 28.9,7.1 26.2,7.1', 'B:terrain/ch_greenwater', 0.35],
  ['Дом у северного причала', SHORE, '-2.7,0.9 2.4,0.9 2.4,5.1 -2.7,5.1', F.dark, 0.3],
  ['Половина корпуса', SHORE, '2.4,0.9 3.3,0.4 3.9,1.8 4.3,3 4.4,5.1 2.4,5.1', F.walk, 0.3],
  ['Дом на сваях', SHORE, '6.1,2 10.3,2 10.3,5 6.1,5', F.dark, 0.3],
  ['Пристройка', SHORE, '5.2,5 9.5,5 9.5,7.1 5.2,7.1', F.dark, 0.3],
  ['Каюта без носа', SHORE, '12.1,1 14.2,1 14.2,6.1 12.1,6.1', F.walk, 0.3],
  ['Выгоревший двор', SHORE, '13.1,7 16.3,7 16.3,11.1 14.3,11.5 14.3,9 13.1,9', F.ash, 1, false],
  ['Две комнаты у борта', SHORE, '9.2,9 14.3,9 14.3,11.5 12.2,12 12.2,11 9.2,11', F.dark, 0.35],
  ['Косой дом', SHORE, '4.3,9.9 6.3,11.9 6.3,13.8 4.8,14.3 2.6,12.1', F.dark, 0.3],
  ['Чулан', SHORE, '6.3,12 9.3,12 9.3,12.8 6.3,13.8', F.dark, 0.25],
  ['Дом-нос', SHORE, '-2.9,6.9 1.5,6.9 0.9,8.7 0,10 -1,11 -2.9,11', F.walk, 0.3],
  ['Хижина за кормой', SHORE, '23.1,14.9 26.2,14.9 26.2,18 23.1,18', F.dark, 0.3],
  ['Чужой корабль', SHORE, '26.3,-1 29.3,-1 29.3,1.2 27.1,1.2', F.walk, 0.3],
]

const F = {
  walk: 'B:patterns/normal/Wood_Walkway',
  dark: 'D:patterns/normal/planks_1d',
  pale: 'D:patterns/normal/planks_1b',
  ash: 'I:patterns/normal/concrete_1d',
}

export const mistshore = (s: Season): BattlePlan => ({
  title: s.title,
  scene: { campaign: 'heist', act: 4 },
  cols: 40,
  rows: 23,
  offset: [4, 1],
  levels: [{ id: SHORE, name: 'Берег', bottom_ft: 0, top_ft: 20 }],
  darkness: s.darkness,
  ground: [s.ice ? 'I:patterns/normal/carpet_1a' : 'I:patterns/normal/concrete_1d', s.sea[0]],
  seed: 1492,
  walls: WALLS,
  rooms: rooms(s),
  paths: [],
  trees: '',
  bushes: '',
  items: { [SHORE]: [...PLACE_ITEMS, ...(s.ice ? [] : WATER_ITEMS), ...s.items] },
  fighters: s.fighters,
  sheets,
  exits: [
    { on: SHORE, at: '-3,6', label: 'Портовый округ', dir: 270 },
    { on: SHORE, at: '24,-0.4', label: 'К лодкам', dir: 0 },
    ...(s.exits ?? [{ on: SHORE, at: '34.8,15', label: 'Гавань', dir: 90 }]),
  ],
  stairs: [],
})

/** герои выходят на набережную между домами */
export const PARTY: Fighter[] = [
  ['Воин', 4.5, 7.5, 'party'],
  ['Плут', 4.5, 6.5, 'party'],
  ['Жрица', 3.5, 7.5, 'party'],
  ['Волшебник', 3.5, 6.5, 'party'],
]
export const row = (label: string, sheet: string, side: Fighter[3], at: string, from = 1): Fighter[] =>
  at.split(' ').map((p, i) => {
    const [x, y] = p.split(',').map(Number)
    return [`${label} ${i + from}`, x, y, side, { sheet }]
  })
