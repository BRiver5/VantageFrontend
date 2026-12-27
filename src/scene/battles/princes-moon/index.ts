/**
 * Чертоги Алой Луны («Принцы Апокалипсиса», акт 4): склон с семью лагерями Hc1–Hc7, руины и башня H1–H9.
 * Низ башни стоит на вершине холма, остальные четыре этажа – отдельными ярусами, со склоном далеко внизу.
 */
import sheets from '../../../tools/quests/official/princes.sheets.json'
import type { BattlePlan, Fighter, Pts, RoomRow } from '../plan'
import { AT_ATTIC, AT_BUNKS, AT_GATE, AT_HILL, AT_STUDY } from './furniture'
import * as G from './shape'
import { ATTIC, BUNKS, GATE, HILL, STUDY, box, ribbon, round } from './shape'
import { WALLS } from './walls'

const F = {
  rock: 'N:terrain/ch_stone_base',
  field: 'N:terrain/ch_grass_to_stone',
  path: 'N:terrain/ch_dirty',
  dust: 'N:terrain/ch_dirt_to_stone',
  steep: 'S:terrain/ch_dirtdark_detail',
  dim: 'S:terrain/ch_dirtdark_detail',
  cellar: 'B:patterns/normal/Stones_Cellar',
  planks: 'D:patterns/normal/planks_1b',
  old: 'D:patterns/normal/planks_1d',
  deck: 'B:patterns/normal/Wood_Walkway',
  roof: 'D:patterns/normal/roof_wood_1b',
}
const sky = (name: string, on: string, pts: Pts, ...floors: string[]): RoomRow[] => floors.map((floor) => [name, on, pts, floor, 1, false])
const room = (name: string, on: string, pts: Pts, floor: string, light = 0.7): RoomRow => [name, on, pts, floor, light]

const slope = (on: string, dims: string[] = []): RoomRow[] => [
  ...sky('Склон холма', on, G.WORLD, F.rock, F.field),
  // выше входа склон уже тонет в тумане
  ...(dims.length > 1 ? [] : G.FOLDS.flatMap((pts) => sky('Круча', on, pts, F.steep))),
  ...G.FIRES.flatMap(([x, y]) => sky('Лагерь', on, round(x, y).ring(3.1), F.dust, F.path)),
  ...sky('Внутренний двор', on, G.YARD, F.rock, F.dust, F.path),
  ...G.TRAILS.flatMap(([pts, w]) => sky('Тропа', on, ribbon(pts, w), F.path)),
  ...sky('Псарня', on, G.PIT, F.rock, F.path, F.dim, F.dim),
  ...(dims.length ? sky('Склон далеко внизу', on, G.WORLD, ...dims) : []),
]
const decks = (on: string, ...floors: string[]) => G.DECKS.flatMap((pts) => sky('Строительные леса', on, pts, ...floors))

const ROOMS: RoomRow[] = [
  ...slope(HILL),
  room('Путь вниз', HILL, G.TOWER, F.cellar, 0.35),
  ...[F.dim, F.dim, F.dim].map((f) => room('Туннель вниз', HILL, G.TUNNEL, f, 0.35)),

  ...slope(GATE, [F.dim]),
  ...decks(GATE, F.deck),
  room('Верхняя комната', GATE, G.TOWER, F.planks),
  room('Дыра в полу', GATE, G.HOLE, F.cellar, 0.5),
  ...[F.dim, F.dim].map((f) => room('Дыра в полу', GATE, G.HOLE, f, 0.5)),

  ...slope(BUNKS, [F.dim, F.dim]),
  ...decks(BUNKS, F.deck, F.dim),
  room('Казарма культистов', BUNKS, G.TOWER, F.planks),
  room('Хрупкий пол', BUNKS, G.ROTTEN, F.dim),

  ...slope(STUDY, [F.dim, F.dim]),
  ...decks(STUDY, F.deck, F.dim, F.dim),
  room('Покои Элизара', STUDY, G.TOWER, F.planks),

  ...slope(ATTIC, [F.dim, F.dim, F.dim]),
  ...decks(ATTIC, F.deck, F.dim, F.dim),
  ...sky('Площадка кровельщиков', ATTIC, G.PERCH, F.deck),
  room('Чердак', ATTIC, G.TOWER, F.old, 0.5),
  room('Хрупкий пол', ATTIC, G.ROTTEN, F.dim, 0.5),
]

type More = NonNullable<Fighter[4]>
const one = (label: string, sheet: string, on: string, x: number, y: number, side: Fighter[3] = 'enemies', more: More = {}): Fighter => [
  label,
  x,
  y,
  side,
  { on, sheet, ...more },
]
const PRIEST = 'Жрец Вечного Пламени'
const KEEPER = 'Хранитель Вечного Пламени'
const keeper = (n: number, on: string, x: number, y: number) => one(`Хранитель ${n}`, KEEPER, on, x, y)

const FIGHTERS: Fighter[] = [
  ['Воин', 25.2, 58.6, 'party'],
  ['Плут', 26.6, 58.6, 'party'],
  ['Жрица', 25.2, 60, 'party'],
  ['Волшебник', 26.6, 60, 'party'],

  // Hc1: друиды поют у костра
  one('Вариго', 'Друид', HILL, 18.4, 57.3, 'neutral'),
  one('Махун', 'Друид', HILL, 20, 60, 'neutral'),
  one('Инири', 'Друид', HILL, 20.4, 56.6, 'neutral'),
  one('Фария', 'Друид', HILL, 18.6, 59.6, 'neutral'),
  one('Лось 1', 'Гигантский лось', HILL, 16.4, 55, 'neutral', { size: 3 }),
  one('Лось 2', 'Гигантский лось', HILL, 18, 52, 'neutral', { size: 3 }),
  // Hc2
  one('Эйлбрит', PRIEST, HILL, 38, 53.2),
  one('Ингульф', PRIEST, HILL, 39.8, 53.1),
  one('Бурый медведь', 'Бурый медведь', HILL, 39.6, 57.3, 'neutral', { size: 2 }),
  // Hc3
  one('Сторол', 'Вервольф', HILL, 21.5, 38.6),
  one('Виглаф', 'Вервольф', HILL, 24.3, 40.6),
  // Hc4
  one('Лайтин', PRIEST, HILL, 8.7, 32.8),
  one('Биарт', KEEPER, HILL, 7, 33.7),
  one('Орм', KEEPER, HILL, 5.3, 31.4),
  one('Малин', KEEPER, HILL, 8.2, 30.3),
  // Hc5
  one('Гариена', 'Друид', HILL, 10.8, 19.4, 'neutral'),
  one('Фликс', 'Спрайт', HILL, 8, 18, 'neutral', { size: 0.5 }),
  one('Эфид', 'Спрайт', HILL, 9.9, 17.9, 'neutral', { size: 0.5 }),
  // Hc6: трое спят, четвёртый – шпион воды
  one('Комналл', 'Друид', HILL, 35.1, 44.4, 'neutral'),
  one('Мыркад', 'Друид', HILL, 37.2, 45.1, 'neutral'),
  one('Рагнад', 'Друид', HILL, 39, 44.3, 'neutral'),
  one('Сауруки', 'Жрец Сокрушительной Волны', HILL, 36.6, 41.5),
  // Hc7
  one('Багбир 1', 'Багбир', HILL, 48.4, 35.4),
  one('Багбир 2', 'Багбир', HILL, 50.2, 34.1),
  one('Багбир 3', 'Багбир', HILL, 51.7, 35.3),
  one('Ворг 1', 'Ворг', HILL, 48.4, 37.2, 'enemies', { size: 2 }),
  one('Ворг 2', 'Ворг', HILL, 52.3, 37.1, 'enemies', { size: 2 }),

  // двор: двое молятся у ног гиганта, внутри заперт элементаль
  one('Жрица огня', PRIEST, HILL, 31.6, 21.6),
  one('Жрец огня', PRIEST, HILL, 35.5, 21.6),
  one('Огненный элементаль', 'Огненный элементаль', HILL, 33.5, 21.2, 'enemies', { size: 2, hidden: true }),
  one('Псарь', KEEPER, HILL, 36.7, 14.6),
  one('Адская гончая 1', 'Адская гончая', HILL, 38, 12.4),
  one('Адская гончая 2', 'Адская гончая', HILL, 39.6, 14.6),
  // H6
  ...(
    [
      [26.2, 10.9],
      [31, 11],
      [26.2, 14.4],
      [31, 15],
      [28.6, 11.7],
    ] as const
  ).map(([x, y], i) => one(`Магмин ${i + 1}`, 'Магмин', HILL, x, y)),

  keeper(1, GATE, 24, 16.4),
  keeper(2, GATE, 30.6, 16.9),
  keeper(3, GATE, 26.6, 13.9),
  keeper(4, GATE, 30.8, 14.2),
  one('Эйзер', 'Эйзер', GATE, 30.6, 11.8),
  // спят, пока не разбудят
  one('Жрец в казарме', PRIEST, BUNKS, 26.2, 12.5),
  keeper(5, BUNKS, 28.75, 14.95),
  keeper(6, BUNKS, 30.85, 13.5),
  one('Элизар Драйфлагон', 'Элизар Драйфлагон', STUDY, 28.8, 12.6),
  ...(
    [
      [28.6, 10.6],
      [30.6, 12.6],
      [30.4, 14.7],
      [27.2, 14.7],
    ] as const
  ).map(([x, y], i) => one(`Летучая мышь ${i + 1}`, 'Гигантская летучая мышь', ATTIC, x, y, 'enemies', { size: 2 })),
]

/** весь склон вокруг башни: два куска, чтобы башня осталась снаружи */
const AROUND = ['0,1 58,1 58,62 32,62 32,9 25,9 25,16 0,16', box(0, 16, 32, 62)]
const NONE = '0,0 0,0 0,0'

const plan: BattlePlan = {
  title: 'Чертоги Алой Луны',
  scene: { campaign: 'princes', act: 4 },
  cols: 58,
  rows: 61,
  offset: [0, -1],
  levels: [
    { id: HILL, name: 'Холм', bottom_ft: 0, top_ft: 30 },
    { id: GATE, name: 'Леса и вход', bottom_ft: 30, top_ft: 45 },
    { id: BUNKS, name: 'Казарма', bottom_ft: 45, top_ft: 60 },
    { id: STUDY, name: 'Покои Элизара', bottom_ft: 60, top_ft: 75 },
    { id: ATTIC, name: 'Чердак', bottom_ft: 75, top_ft: 95 },
  ],
  darkness: 0.25,
  underground: true,
  ground: [F.rock, '#8f8473'],
  seed: 73,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [HILL]: AT_HILL, [GATE]: AT_GATE, [BUNKS]: AT_BUNKS, [STUDY]: AT_STUDY, [ATTIC]: AT_ATTIC },
  fighters: FIGHTERS,
  sheets,
  stairs: [
    ['На леса', box(23.2, 12.4, 24.8, 13.4), HILL, GATE],
    ['Вниз, во двор', box(23.2, 11, 24.8, 12), GATE, HILL],
    ['На леса', box(32.2, 12.4, 33.8, 13.4), HILL, GATE],
    ['Вниз, во двор', box(32.2, 11, 33.8, 12), GATE, HILL],
    ['Вниз, в дыру: 20 футов', box(27.8, 13, 29.6, 14.2), GATE, HILL],
    ['Вверх, к дыре', box(29.7, 11.2, 30.7, 12.1), HILL, GATE],
    ['Наверх, в казарму', box(27.4, 9.4, 28.4, 10.8), GATE, BUNKS],
    ['Вниз, к выходу', box(25.5, 9.4, 26.5, 10.8), BUNKS, GATE],
    ['Наверх, к Элизару', box(30.6, 9.4, 31.6, 10.8), BUNKS, STUDY],
    ['Вниз, в казарму', box(28.7, 9.4, 29.7, 10.8), STUDY, BUNKS],
    ['На чердак', box(25.5, 10.5, 26.7, 11.3), STUDY, ATTIC],
    ['Вниз, к Элизару', box(25.5, 9.5, 26.7, 10.3), ATTIC, STUDY],
    ['Пол рухнул: 15 футов', box(27.6, 12.2, 29.8, 13.6), BUNKS, GATE, true],
    ['Пол рухнул: 15 футов', box(27.6, 12.2, 29.8, 13.6), ATTIC, STUDY, true],
  ],
  exits: [
    { on: HILL, at: '25.6,61.7', label: 'Тропа', dir: 180 },
    { on: HILL, at: '45,2', label: 'Северный склон', dir: 0 },
    { on: HILL, at: '28.6,10.1', label: 'К храму Огня', dir: 0 },
  ],
  open: [
    ...AROUND.flatMap((hole, i) => [
      { lower: HILL, upper: GATE, hole, gallery: i ? NONE : G.DECK },
      { lower: HILL, upper: ATTIC, hole, gallery: i ? NONE : G.PERCH },
    ]),
    { lower: HILL, upper: GATE, hole: G.HOLE, gallery: G.HOLE },
  ],
}
export default plan
