/**
 * Ривергард («Принцы Апокалипсиса», акт 3): весь форт, K1–K22. Двор – ноль, гавань и подземная река на 20 футов ниже,
 * стены и вторые этажи – на 10 выше. С каждого яруса видно нижний.
 */
import sheets from '../../../tools/quests/official/princes.sheets.json'
import type { BattlePlan, Fighter, Pts, RoomRow } from '../plan'
import { AT_RIVER, IN_YARD, ON_WALLS } from './furniture'
import * as G from './shape'
import { GATE, K, NORTH, RIVER, TOP, WET, YARD, back, box, ribbon } from './shape'
import { WALLS } from './walls'

const F = {
  field: 'N:terrain/ch_grass_to_stone',
  grass: 'N:terrain/ch_dirt_to_grass',
  mud: 'N:terrain/ch_dirty',
  rock: 'N:terrain/ch_stone_base',
  gravel: 'N:terrain/ch_stone_detail',
  shore: 'N:terrain/ch_dirt_to_stone',
  water: 'B:terrain/ch_greenwater',
  deep: 'B:terrain/ch_greenwater_dark',
  dim: 'S:terrain/ch_dirtdark_detail',
  under: 'S:terrain/ch_dirtdark_base',
  masonry: 'D:patterns/normal/stones_blocks4',
  slab: 'D:patterns/normal/tiles_4a',
  walk: 'B:patterns/normal/Stone_Sidewalk_Dark',
  cellar: 'B:patterns/normal/Stones_Cellar',
  planks: 'D:patterns/normal/planks_1b',
  dock: 'D:patterns/normal/planks_1d',
  deck: 'A:patterns/normal/ch_shipwood2',
  tiles: 'D:patterns/normal/roof_tiles_2c',
  shingle: 'D:patterns/normal/roof_wood_1b',
}
const sky = (name: string, on: string, pts: Pts, ...floors: string[]): RoomRow[] => floors.map((floor) => [name, on, pts, floor, 1, false])
const room = (name: string, on: string, pts: Pts, floor: string, light = 0.85): RoomRow => [name, on, pts, floor, light]
const WORLD = box(-3, 3, 58, 54)

/** гавань и берег; depth – сколько ярусов до них сверху */
const harbour = (on: string, depth: number): RoomRow[] => {
  const dims = Array.from({ length: depth }, () => F.dim)
  return [
    ...(depth ? sky('Обрыв', on, G.BELOW_RIM, F.rock, F.gravel, ...dims) : []),
    ...sky('Берег', on, G.LOWLAND, F.shore, ...dims),
    ...sky('Дессарин', on, G.WATER, F.deep, F.water, ...dims),
    ...sky('Причал', on, box(37.7, 30, 39.8, 37.9), F.dock, ...dims),
    ...sky('Каменная кромка', on, '37.7,37.9 39.8,37.9 39.8,40.4 37.7,41', F.walk, ...dims),
    ...sky('Восточная стена', on, G.PIER, F.walk, ...dims),
    ...sky('Южная стена', on, G.LOW_WALK, F.walk, ...dims),
    ...sky('Южная стена', on, box(26, 44, 30, 46), F.walk, ...dims),
    ...sky('Палуба «Речной девы»', on, G.HULL, F.deck, ...dims),
    ...(depth ? sky('Кровля рубки', on, G.CABIN, F.under, F.shingle, ...dims) : []),
  ]
}
/** двор и земля вокруг замка */
const ground = (on: string, dims: string[]): RoomRow[] => [
  ...sky('Земля', on, WORLD, F.rock, F.field),
  ...sky(
    'Двор',
    on,
    `14,20 26,20 26,12 41.9,12 41.9,14 46,16.5 46.9,18.3 45,18.7 43,20 40,20.6 37,22 35,24 34,26 33,28 30.7,30.6 30,32 28.5,35 27.2,38 26.4,41 26,44 14,44`,
    F.grass,
  ),
  ...sky('Дорога', on, ribbon('-3,39.6 2,39.3 6,38.6 10,39', 3.4), F.mud),
  ...[
    ['15.6,39 18,38.4 18.8,33 17.4,28 19,22.6 24,21.6 28,16 26,14', 2],
    ['18.6,33.4 20,33 22,33.2', 1.8],
    ['17.4,28.6 20,28.8', 1.6],
    ['23,22 23.1,24', 1.5],
    ['26.4,20 26.5,24', 1.5],
    ['27.6,18 32,20.4 38,19.4 40,15 42,13', 1.8],
    ['31.4,20.4 31,25 31.8,29.6', 1.8],
    ['37.9,15 40,15', 1.6],
    ['39.6,17 44,17', 1.6],
    ['16,43.3 18,42.6 18.4,38.6', 1.6],
    ['18.4,41.6 20,42.6 22,42.6', 1.6],
  ].map(([pts, w]): RoomRow => ['Тропа', on, ribbon(pts as Pts, w as number), F.mud, 1, false]),
  ...(dims.length ? sky('Земля', on, WORLD, ...dims) : []),
]
const masonry = (on: string): RoomRow[] => G.PIERS[on].map((pts): RoomRow => ['Кладка', on, pts, F.masonry, 1, false])
const wetRoof = (on: string): RoomRow[] => sky('Крыша башни у воды', on, G.WET_TOWER, F.masonry, F.walk)

/** круглая комната башни с нишами бойниц */
const chamber = (name: string, on: string, at: typeof GATE, floor: string, ...niches: Pts[]): RoomRow[] =>
  [at.ring(3.2), ...niches].map((pts) => room(name, on, pts, floor))

const ROOMS: RoomRow[] = [
  // ─── гавань и подземная река ───
  ...harbour(RIVER, 0),
  room('Подземная река', RIVER, G.TUNNEL, F.gravel, 0.35),
  room('Подземная река', RIVER, G.TUNNEL, F.deep, 0.35),
  room('Подземная река', RIVER, G.TUNNEL, F.water, 0.35),
  room('Скрытый причал', RIVER, box(6, 13.4, 14, 17.3), F.cellar, 0.35),
  room('Настил причала', RIVER, box(6, 17.2, 14, 18.7), F.dock, 0.35),
  room('Лестница к причалу', RIVER, box(14, 14, 16, 16), F.cellar, 0.35),
  ...chamber('Башня у воды', RIVER, WET, F.slab, box(38, 41.9, 41, 45), box(43, 44.1, 45, 45.9), box(40, 47, 41.9, 48.9)),
  ...sky('Труба цепи', RIVER, '42.3,41.9 44.55,39.35 44.75,39.55 42.5,42.1', F.dim, F.dim),
  ...masonry(RIVER),
  room('Рубка', RIVER, G.CABIN, F.planks, 0.8),

  // ─── двор и первые этажи ───
  ...ground(YARD, []),
  ...harbour(YARD, 1),
  ...sky('Площадка', YARD, G.LANDING, F.walk),
  ...wetRoof(YARD),
  room('Главная башня', YARD, G.KEEP, F.slab),
  room('Кухня', YARD, `${K.arc(4.1, 180, 270)} 15.95,9.9 15.95,14`, F.cellar),
  room('Комната слуг', YARD, `${K.arc(4.1, 90, 180)} 13.9,14 13.9,16.05 15.95,16.05 15.95,18.1`, F.planks),
  room('Проход ворот', YARD, box(9.8, 37.8, 15.8, 40.1), F.cellar),
  ...chamber('Сторожка', YARD, GATE, F.planks, box(12, 41, 13.8, 43), box(9, 44.1, 11, 45.9), box(12, 47, 13.8, 48.9), box(12.9, 41.9, 15.75, 45.9)),
  ...chamber('Северная башня', YARD, NORTH, F.slab, box(44, 7.1, 45.8, 9), box(47, 10.1, 48.8, 11.8), box(42, 12, 45, 14)),
  ...masonry(YARD),
  ...[G.WEST_WALK, G.NORTH_WALK, box(17.8, 44, 26, 46)].flatMap((pts) => sky('Крепостная стена', YARD, pts, F.masonry)),
  room('Часовня', YARD, G.CHAPEL, F.slab),
  room('Баня', YARD, box(19.9, 24, 23.9, 28), F.cellar),
  room('Арсенал', YARD, box(19.9, 28, 23.9, 32), F.slab),
  room('Казармы', YARD, box(23.9, 24, 29.9, 32), F.planks),
  ...sky('Руины конюшни', YARD, G.STABLE, F.rock, F.mud),

  // ─── стены и вторые этажи ───
  ...ground(TOP, [F.dim]),
  ...harbour(TOP, 2),
  ...sky('Площадка', TOP, G.LANDING, F.walk, F.dim),
  ...wetRoof(TOP),
  ...[G.WEST_WALK, G.NORTH_WALK, box(17.8, 44, 26, 46)].flatMap((pts) => sky('Крепостная стена', TOP, pts, F.walk)),
  room('Второй этаж', TOP, G.KEEP, F.planks),
  room('Большой зал внизу', TOP, box(18.2, 10, 25.6, 18), F.slab),
  room('Большой зал внизу', TOP, box(18.2, 10, 25.6, 18), F.dim),
  room('Верхняя сторожка', TOP, G.GATEHOUSE, F.planks),
  ...masonry(TOP),
  ...sky('Крыша северной башни', TOP, G.NORTH_TOWER, F.masonry, F.walk),
  ...sky('Крыша часовни', TOP, G.CHAPEL, F.under, F.tiles),
  ...sky('Крыша казарм', TOP, G.BARRACKS, F.under, F.tiles),
  ...sky('Крыша конюшни', TOP, G.STABLE, F.under, F.shingle),
  ...sky('Провал', TOP, '22.9,36 24.6,35.9 24.7,38.4 22.8,38.5', F.dim, F.dim, F.dim),
  ...sky('Провал', TOP, '23.3,39.8 24.9,39.7 25,41.4 23.4,41.5', F.dim, F.dim, F.dim),
]

const WAVE = 'Разбойник Сокрушительной Волны'
const BANDIT = 'Разбойник'
type Spot = [x: number, y: number]
const crew = (label: string, sheet: string, on: string, spots: Spot[], from = 1, hidden = false): Fighter[] =>
  spots.map(([x, y], i) => [`${label} ${i + from}`, x, y, 'enemies', { on, sheet, hidden }])
const one = (label: string, sheet: string, on: string, x: number, y: number): Fighter => [label, x, y, 'enemies', { on, sheet }]
const servant = (label: string, x: number, y: number, side: Fighter[3] = 'neutral'): Fighter => [label, x, y, side, { on: YARD, sheet: 'Обыватель' }]

const FIGHTERS: Fighter[] = [
  ['Воин', 5.4, 38, 'party'],
  ['Плут', 5.4, 39.4, 'party'],
  ['Жрица', 4, 38.4, 'party'],
  ['Волшебник', 4, 39.8, 'party'],

  // ворота и сторожка
  one('Хольгер', 'Головорез', TOP, 12, 37.2),
  ...crew('Стражник ворот', BANDIT, YARD, [
    [12.9, 42.2],
    [13.2, 44.4],
    [11.4, 45],
    [13.4, 46.4],
  ]),
  ...crew(
    'Стражник ворот',
    BANDIT,
    TOP,
    [
      [13.6, 38.2],
      [13, 44.4],
      [12.9, 46.6],
    ],
    5,
  ),
  // по одному на каждой стене
  one('Часовой у ворот', BANDIT, TOP, 13, 33.6),
  one('Часовой на севере', BANDIT, TOP, 33.4, 11.2),
  one('Часовой на юге', BANDIT, TOP, 22.4, 44.9),
  one('Часовой пирса', BANDIT, RIVER, 48.7, 31.6),
  // казармы
  ...crew('Разбойник', BANDIT, YARD, [
    [27.6, 26],
    [27.8, 27.9],
    [26.3, 28.3],
    [27.5, 24.8],
    [25.4, 28.9],
    [28.4, 28.7],
    [26.8, 30.2],
    [24.9, 24.9],
  ]),
  ...crew('Боец Волны', WAVE, YARD, [
    [27, 29.2],
    [26.3, 25],
  ]),
  // башня у воды и гавань
  one('Риш', 'Глубинник', RIVER, 42.9, 45),
  ...crew(
    'Боец Волны',
    WAVE,
    RIVER,
    [
      [39.2, 43.1],
      [40.6, 45],
      [41, 47.4],
    ],
    3,
  ),
  one('Шоалар Куандерил', 'Шоалар Куандерил', RIVER, 45.8, 27.5),
  one('Пайк', 'Головорез', RIVER, 44.7, 27.6),
  ...crew('Матрос', BANDIT, RIVER, [
    [45.6, 25.2],
    [45.6, 30],
  ]),
  // северная башня и часовня
  ...crew('Багбир', 'Багбир', YARD, [
    [44.7, 11],
    [47, 11],
    [44.6, 12.4],
  ]),
  one('Дроснин', 'Жрец Сокрушительной Волны', YARD, 31.7, 15),
  ...crew(
    'Боец Волны',
    WAVE,
    YARD,
    [
      [31.6, 13.2],
      [31.6, 16.8],
    ],
    6,
  ),
  // большой зал
  one('Джолливер Гримджоу', 'Вервепрь', YARD, 16.9, 14),
  one('Уршнора', 'Глубинник', YARD, 17.2, 12.4),
  ...crew(
    'Боец Волны',
    WAVE,
    YARD,
    [
      [18.8, 12.2],
      [18.8, 15.8],
    ],
    8,
  ),
  servant('Аня', 11, 16.3),
  servant('Берд', 13.2, 16.9),
  servant('Найрин', 12.8, 15.4),
  servant('Латна', 13.2, 11.7),
  servant('Орик', 11.2, 11.7),
  servant('Горм', 15.1, 11.2, 'enemies'),
  servant('Херек', 13.4, 12.8, 'enemies'),
  servant('Шандил', 10.2, 12.3, 'enemies'),
  // караулка наверху
  ...crew(
    'Боец Волны',
    WAVE,
    TOP,
    [
      [13.4, 15.4],
      [13.9, 17],
      [12.8, 17.8],
      [14.3, 18.2],
    ],
    10,
  ),
  // упыри в воде за причалом
  ...crew(
    'Упырь',
    'Упырь',
    RIVER,
    [
      [6.8, 20.2],
      [10, 19.6],
      [9.9, 21.4],
      [13.1, 20.2],
      [7.2, 22.2],
      [12.6, 22.4],
    ],
    1,
    true,
  ),
]

/** двор под стенами: три куска вокруг построек */
const COURT =
  '14,20 26,20 26,12 29.9,12 29.9,18 37.9,18 37.9,12 42,12 42,14 46,16.5 46.9,18.3 43,20 37,22 34,26 32.9,28.9 30.7,30.6 30,32 30,24 19.9,24 19.9,32 21.9,32 21.9,43.9 16,43.9 16,36 14,36'
const OUTSIDE = `-3,3 40,3 40,10 26,10 26,8 ${back(K.arc(6, 90, 270))} 12,36 9.7,36 9.7,41 ${back(GATE.arc(5, 80, 230))} 18,46 26,46 25,54 -3,54`
const HALL = box(18.2, 10, 25.6, 18)
const BALCONY = box(16.2, 9, 18.2, 19)
const PORT = `${G.FOOT_NORTH} ${G.SHORE_WALL.slice(G.SHORE_WALL.indexOf('37,27'))} 38.6,54 36,46 ${WET.arc(5, 168, 360)} 49.7,34.4 49.7,21.6`

const plan: BattlePlan = {
  title: 'Форт Ривергард',
  scene: { campaign: 'princes', act: 3 },
  cols: 61,
  rows: 51,
  offset: [3, -3],
  levels: [
    { id: RIVER, name: 'Гавань', bottom_ft: -20, top_ft: 0 },
    { id: YARD, name: 'Двор', bottom_ft: 0, top_ft: 10 },
    { id: TOP, name: 'Стены', bottom_ft: 10, top_ft: 25 },
  ],
  darkness: 0.1,
  underground: true,
  ground: [F.rock, '#57504a'],
  seed: 58,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [RIVER]: AT_RIVER, [YARD]: IN_YARD, [TOP]: ON_WALLS },
  fighters: FIGHTERS,
  sheets,
  stairs: [
    ['Вниз, к причалу', '34.5,30.9 35.4,31.9 33.4,33.7 32.4,32.6', YARD, RIVER],
    ['Наверх, во двор', '32.9,28.9 34,30.2 31.9,32 30.8,30.6', RIVER, YARD],
    ['Вниз, на пирс', '47.6,20.4 49.5,20.4 49.6,21.8 47.8,21.8', YARD, RIVER],
    ['Наверх, к северной башне', '47.3,18.1 49.5,18.1 49.5,19.3 47.4,19.3', RIVER, YARD],
    ['Вниз, к гавани', box(28.8, 44.1, 30, 45.7), TOP, RIVER],
    ['Наверх, на южную стену', box(26.1, 44.1, 27.3, 45.7), RIVER, TOP],
    ['На западную стену', box(14.1, 20.1, 15, 21.9), YARD, TOP],
    ['Вниз, во двор', box(15.1, 20.1, 16, 21.9), TOP, YARD],
    ['На северную стену', box(28, 12.1, 29.4, 13), YARD, TOP],
    ['Вниз, во двор', box(28, 13.1, 29.4, 14), TOP, YARD],
    ['На балкон', box(18.2, 10.1, 19, 11.1), YARD, TOP],
    ['Вниз, в зал', box(19.1, 10.1, 20, 11.1), TOP, YARD],
    ['На балкон', box(18.2, 16.9, 19, 17.9), YARD, TOP],
    ['Вниз, в зал', box(19.1, 16.9, 20, 17.9), TOP, YARD],
    ['В верхнюю сторожку', `${GATE.arc(2.85, 18, 40)} ${GATE.arc(1.5, 40, 18)}`, YARD, TOP],
    ['Вниз, в сторожку', `${GATE.arc(2.85, 50, 72)} ${GATE.arc(1.5, 72, 50)}`, TOP, YARD],
    ['К скрытому причалу', box(14.05, 14.15, 14.9, 15.9), YARD, RIVER, true],
    ['Наверх, в большой зал', box(15, 14.15, 15.85, 15.9), RIVER, YARD],
  ],
  exits: [
    { on: YARD, at: '-2.2,39.4', label: 'Дорога', dir: 270 },
    { on: YARD, at: '30,3.9', label: 'Холмы', dir: 0 },
    { on: RIVER, at: '55.6,4', label: 'Вверх по реке', dir: 0 },
    { on: RIVER, at: '53,53', label: 'Вниз по реке', dir: 180 },
    { on: RIVER, at: '-2.2,20.8', label: 'К храму Волны', dir: 270 },
  ],
  open: [
    { lower: RIVER, upper: YARD, hole: PORT, gallery: G.LANDING },
    { lower: RIVER, upper: TOP, hole: PORT, gallery: '0,0 0,0 0,0' },
    { lower: YARD, upper: TOP, hole: COURT, gallery: G.NORTH_WALK },
    { lower: YARD, upper: TOP, hole: OUTSIDE, gallery: G.WEST_WALK },
    { lower: YARD, upper: TOP, hole: HALL, gallery: BALCONY },
    { lower: YARD, upper: TOP, hole: '0,0 0,0 0,0', gallery: box(17.8, 44, 26, 46) },
  ],
}
export default plan
