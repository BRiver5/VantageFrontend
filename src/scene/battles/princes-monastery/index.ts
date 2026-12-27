/**
 * Монастырь Священного Камня («Принцы Апокалипсиса», акт 4), M1–M24: здание в скальной чаше и шахты под ним.
 * Оба яруса лежат друг над другом, как на плане книги.
 */
import sheets from '../../../tools/quests/official/princes.sheets.json'
import type { BattlePlan, Fighter, Pts, RoomRow } from '../plan'
import { AT_ABBEY, AT_MINES } from './furniture'
import * as G from './shape'
import { ABBEY, MINES, box, floorOf, ribbon } from './shape'
import { GARDEN, WALLS } from './walls'

const F = {
  rock: 'N:terrain/ch_stone_base',
  gravel: 'N:terrain/ch_stone_detail',
  ground: 'N:terrain/ch_grass_to_stone',
  dust: 'N:terrain/ch_dirt_to_stone',
  path: 'N:terrain/ch_dirty',
  grass: 'N:terrain/ch_dirt_to_grass',
  masonry: 'S:patterns/normal/stones_blocks2',
  slab: 'D:patterns/normal/tiles_4a',
  tiles: 'B:patterns/normal/Stone_Tiles',
  basalt: 'B:patterns/normal/Stone_Sidewalk_Dark',
  red: 'I:patterns/normal/rocks_alpha_1c',
  cellar: 'B:patterns/normal/Stones_Cellar',
  planks: 'D:patterns/normal/planks_1d',
  tunnel: 'D:patterns/normal/rocks_1c',
  ancient: 'S:patterns/normal/Stone_Tiled_Dark',
  earth: 'K:terrain/ch_redrock_detail',
}
const sky = (name: string, on: string, pts: Pts, ...floors: string[]): RoomRow[] => floors.map((floor) => [name, on, pts, floor, 1, false])
const room = (name: string, pts: Pts, floor: string, light = 0.8): RoomRow => [name, ABBEY, pts, floor, light]
const cut = (name: string, cuts: typeof G.TUNNELS, floor: string, light = 0.42): RoomRow[] => cuts.map((c) => [name, MINES, floorOf(c), floor, light])

const ROOMS: RoomRow[] = [
  ...sky('Скальная чаша', ABBEY, `${G.CANYON} 27.6,46.2 20.4,46.2`, F.rock, F.dust),
  ...(
    [
      ['24,46 24,43 24.4,39.6', 4],
      ['24,41 32,40.6 42,40.6 45.6,36.6 45,35.2 45,34', 2],
      ['45.6,36 52,35.4 56.8,31 58.6,25 57,16 53.4,11 50.4,11.4 48,11.4', 2],
      ['23,41 14,40.4 6,38.6 4,33 4,26.5 3.4,24.2 0.9,23.4 0.9,19 0.9,15.2 3,14.2 4.2,12.6 7,12.9 10.4,13', 1.7],
    ] as [Pts, number][]
  ).flatMap(([pts, w]) => sky('Тропа', ABBEY, ribbon(pts, w), F.path)),
  ...sky('Сад', ABBEY, GARDEN, F.rock, F.path),
  ...G.BEDS.flatMap((pts) => sky('Клумба', ABBEY, pts, F.grass, F.grass)),
  ...sky('Двор', ABBEY, box(12, 28, 36, 32), F.slab, F.earth, F.earth, F.red),
  ...G.MASONRY.flatMap((pts) => sky('Кладка', ABBEY, pts, F.masonry)),

  room('Святилище', '18,10 30,10 30,16 32,16 32,18 30,18 30,26 26,26 26,28 22,28 22,26 18,26 18,18 16,18 16,16 18,16', F.slab),
  room('Окно', box(20.7, 8, 21.3, 10), F.slab),
  room('Окно', box(26.5, 8, 27.1, 10), F.slab),
  room('Кухня', G.KITCHEN, F.cellar),
  room('Прачечная', box(2, 16, 6, 22), F.cellar),
  room('Проход', box(14, 16, 16, 20), F.tiles),
  room('Трапезная', box(6, 20, 16, 28), F.tiles),
  room('Западная спальня', box(6, 28, 10, 34), F.planks, 0.5),
  room('Западный коридор', '10,28 12,28 12,32 20,32 20,34 10,34', F.tiles),
  room('Гостевые покои', box(8, 34, 14, 38), F.planks),
  room('Спальня монахов', box(14, 34, 20, 38), F.planks),
  room('Прихожая', box(20, 32, 28, 38), F.basalt),
  room('Скрипторий', box(28, 34, 40, 38), F.tiles),
  room('Восточный коридор', '36,24 38,24 38,18 40,18 40,26 46,26 46,32 44,32 44,28 38,28 38,34 28,34 28,32 36,32', F.tiles),
  room('Лестница в шахты', box(32, 24, 36, 28), F.cellar, 0.6),
  room('Покои Хеленрей', box(32, 18, 38, 24), F.planks),
  room('Кладовая', box(40, 18, 44, 26), F.cellar),
  room('Додзё', box(38, 28, 44, 34), F.planks),
  room('Башня Ренвика', '44,18 48,18 48,14 50,14 50,18 54,18 54,26 44,26', F.slab, 0.35),
  room('Покои лича', box(46, 26, 52, 32), F.planks, 0.35),

  ...cut('Шахты', G.TUNNELS, F.tunnel),
  ...cut('Скрытый туннель', G.HIDDEN, F.tunnel),
  ...cut('Загон для рабов', G.PENS, F.tunnel),
  ...cut('Караулка', G.GUARD, F.cellar, 0.5),
  ...cut('Склеп', G.CRYPT, F.slab),
  ...cut('Зал жаждущего камня', G.HALL, F.slab),
  ['Красная земля', MINES, G.RED_EARTH, F.earth, 0.42],
  ['Красная земля', MINES, G.RED_EARTH, F.earth, 0.42],
  ...cut('Древняя лестница', G.ANCIENT, F.ancient),
  ...cut('Лестница', G.WELLS, F.cellar),
]

type Spot = [x: number, y: number]
type Side = Fighter[3]
const crew = (label: string, sheet: string, on: string, spots: Spot[], from = 1, more: { hidden?: boolean; side?: Side } = {}): Fighter[] =>
  spots.map(([x, y], i) => [`${label} ${i + from}`, x, y, more.side ?? 'enemies', { on, sheet, hidden: more.hidden }])
const one = (label: string, sheet: string, on: string, x: number, y: number, side: Side = 'enemies', size?: number): Fighter => [
  label,
  x,
  y,
  side,
  { on, sheet, size },
]
const MONK = 'Монах Священного Камня'

const FIGHTERS: Fighter[] = [
  ['Воин', 23.4, 42.6, 'party'],
  ['Плут', 24.8, 42.6, 'party'],
  ['Жрица', 23.4, 44, 'party'],
  ['Волшебник', 24.8, 44, 'party'],

  // ─── монастырь ───
  ...crew('Монах', MONK, ABBEY, [
    // прихожая
    [23, 36.2],
    [25, 36.2],
    // спальня
    [15.2, 37],
    [16.6, 37],
    [18, 37],
    [19.3, 37],
    // кухня
    [10, 15],
    [12, 18.2],
    [7.4, 16.4],
    [14.4, 14.4],
    // скрипторий
    [32.5, 35.5],
    [35, 35.5],
    [31.3, 36.5],
    [37.2, 36.5],
    // кладовая
    [42.3, 19.6],
    [42.3, 22.4],
    // додзё
    [40.2, 30.3],
    [41.8, 30.3],
    [40.2, 32],
    [41.8, 32],
  ]),
  ...crew('Дуэргар', 'Дуэргар', ABBEY, [
    [7, 29.9],
    [7, 31.5],
    [7, 32.4],
    [9, 29.9],
    [9, 30.8],
    [7.9, 33.4],
  ]),
  one('Карбо', 'Жрец Чёрной Земли', ABBEY, 24, 11.3),
  ...crew('Страж Чёрной Земли', 'Страж Чёрной Земли', ABBEY, [
    [22.4, 12.4],
    [25.6, 12.4],
  ]),
  one('Хеленрей', 'Хеленрей', ABBEY, 41, 29.2),
  one('Ренвик Карадун', 'Маг', ABBEY, 51, 20.7, 'neutral'),
  // статуи, которые не статуи
  ...crew(
    'Горгулья',
    'Горгулья',
    ABBEY,
    [
      [20.5, 28.8],
      [27.3, 28.8],
      [37.4, 13.2],
      [41.6, 13.2],
    ],
    1,
    { hidden: true },
  ),

  // ─── шахты ───
  one('Джурт', 'Орог', MINES, 44.2, 24.4),
  ...crew('Орог', 'Орог', MINES, [
    [46.6, 24.2],
    [43, 28.6],
  ]),
  one('Друл', 'Огр', MINES, 42.6, 26.2, 'enemies', 2),
  one('Брулдентар', 'Обыватель', MINES, 51.6, 30.4, 'neutral'),
  ...crew(
    'Пленник',
    'Обыватель',
    MINES,
    [
      [48.9, 29.2],
      [50.6, 29.1],
      [53.1, 30.3],
      [49.4, 30.9],
      [56.9, 31.2],
      [59.1, 31.2],
      [57.3, 33.2],
      [58.4, 32.2],
      [58.9, 34.7],
      [57.4, 35],
      [50.9, 39.2],
      [55.9, 39.2],
      [57.2, 39.4],
      [53.1, 40.9],
      [54.6, 40.4],
      [56.8, 41],
    ],
    1,
    { side: 'neutral' },
  ),
  ...crew(
    'Зомби',
    'Зомби',
    MINES,
    [
      [48.7, 6.6],
      [50.4, 6.6],
      [52.3, 6.6],
      [42.6, 11.4],
      [51.3, 11.4],
      [53.1, 11.4],
    ],
    1,
    { hidden: true },
  ),
  one('Бурый увалень', 'Бурый увалень', MINES, 18, 10, 'enemies', 2),
]

const plan: BattlePlan = {
  title: 'Монастырь Священного Камня',
  scene: { campaign: 'princes', act: 4 },
  cols: 69,
  rows: 48,
  offset: [2, 2],
  levels: [
    { id: MINES, name: 'Шахты', bottom_ft: -20, top_ft: 0 },
    { id: ABBEY, name: 'Монастырь', bottom_ft: 0, top_ft: 20 },
  ],
  darkness: 0.1,
  underground: true,
  ground: [F.gravel, '#8f8473'],
  seed: 65,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [ABBEY]: AT_ABBEY, [MINES]: AT_MINES },
  fighters: FIGHTERS,
  sheets,
  stairs: [
    ['Вниз, в зал жаждущего камня', box(22.1, 14.1, 25.9, 14.9), ABBEY, MINES],
    ['Наверх, в святилище', box(22.1, 15.1, 25.9, 15.95), MINES, ABBEY],
    ['Вниз, в шахты', box(35, 26.15, 35.9, 27.9), ABBEY, MINES],
    ['Наверх, в монастырь', box(35, 24.1, 35.9, 25.85), MINES, ABBEY],
    ['Вниз, в склеп', box(48.1, 14.1, 49.9, 14.95), ABBEY, MINES],
    ['Наверх, в башню Ренвика', box(48.1, 15.05, 49.9, 15.95), MINES, ABBEY],
  ],
  exits: [
    { on: ABBEY, at: '24,45.4', label: 'Ущелье', dir: 180 },
    { on: MINES, at: '-1.2,23', label: 'Скрытый ход', dir: 270 },
    { on: MINES, at: '9,10.6', label: 'К храму Земли', dir: 0 },
  ],
}
export default plan
