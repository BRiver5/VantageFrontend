/** Обстановка Крезка по тексту книги. 0° – спинка вверх, 90 – вправо, 180 – вниз, 270 – влево. */
import { chimney } from '../alley/houses'
import type { XY } from '../frost-dougan/place'
import type { Item } from '../plan'
import {
  barrel, bed, candle, chest, cloaks, crate, flat, lamp, lantern, mist, seat, shelf, small, steps, symbol, tall, tree, waist,
} from '../strahd-village/kit' // prettier-ignore
import { CELLAR, clear, CLOSED, HUTS, LADDERS, PENS, POSTS, SHRINE, STREET, WALL } from './place'

const pine = (x: number, y: number, d: number, i: number): Item => [
  i % 3 ? `S:bush_${['07', '10', '09'][i % 3]}a` : `S:tree_snow_0${(i % 8) + 1}`,
  x,
  y,
  (i * 67) % 360,
  { name: 'Сосна в снегу', ft: 25, z: 5, size: [d, d], move: true, tint: i % 3 ? '#b8a878' : '#dfe6e2' },
]
/** сосны: внутри стен, вокруг деревни и на утёсе */
const PINES: [number, number, number][] = [
  // деревня
  [8, 20.6, 2.4], [8.4, 23, 1.9], [13.4, 22.6, 2], [12.8, 13.4, 2.3], [15.8, 13.8, 1.9], [15.6, 18, 1.9], [20.8, 21.4, 2.1],
  [22.9, 24.4, 2.4], [26.8, 25.8, 2.6], [29.8, 28.8, 2.3], [29.6, 23.8, 2.2], [27.4, 16.6, 2.4], [30.2, 18.6, 2], [28.6, 12.8, 2.2], [25.6, 12.6, 1.9],
  [30.9, 14.6, 1.8], [33.6, 27, 2.4], [36.4, 29.6, 2.2], [31.2, 32, 1.7], [12.6, 40.4, 1.9], [9.6, 38, 1.9],
  [26.8, 36.2, 1.9], [19.6, 35.8, 1.7], [46.2, 43, 1.9], [41.4, 39.4, 1.9], [40.4, 36.6, 1.6], [44.2, 34, 1.8],
  [38.8, 32.4, 1.8], [24.9, 28.4, 1.6], [10.6, 22, 1.8],
  // снаружи
  [1.8, 4.4, 3.4], [5.6, 3, 3], [9.6, 2.4, 2.8], [2.2, 9.6, 3], [1.4, 15, 2.6], [2, 24, 2.4], [1.6, 34, 2.6], [2, 44, 3], [5.4, 47.4, 2.8], [2.4, 51.4, 3.2],
  [9.4, 51.6, 2.6], [5.8, 56.8, 2.8], [12.6, 56.8, 2.4], [52.6, 35, 2.8], [56.6, 33.4, 3.2], [58, 38.4, 3], [53.6, 40.6, 2.6], [57.4, 44.6, 3.2],
  [53, 47.4, 3], [57.8, 50.4, 2.8], [48.4, 50.6, 2.8], [52.4, 56.4, 3], [57.2, 56, 3.2], [46.6, 56, 2.6], [41, 56.8, 2.4], [20, 1.8, 2.6], [26, 1.6, 2.4],
  // утёс
  [34.2, 2.8, 2.8], [38.6, 2.2, 2.4], [43.4, 2.6, 2.6], [54.6, 10, 2.8], [58, 14, 3.2], [54, 17.8, 3], [57.6, 21.8, 2.8], [52.8, 24.6, 2.8], [57, 26.6, 2.4],
  [47.2, 27.2, 2.2],
] // prettier-ignore
const FOREST = PINES.filter(([x, y, d]) => clear(x, y, d / 2)).map(([x, y, d], i) => pine(x, y, d, i))

const rock = (n: number, x: number, y: number, rot: number, scale = 1): Item => [
  `S:rock_stone_${n}`,
  x,
  y,
  rot,
  { ...waist('Скала'), move: false, z: 2, scale, tint: '#c8d0d8' },
]
const ROCKS: Item[] = [
  rock(40, 35.8, 21.6, 20),
  rock(38, 38.6, 26.8, 70, 0.8),
  rock(41, 41.4, 13.8, 10, 0.7),
  rock(37, 45.6, 12.4, 0, 0.8),
  rock(38, 45.4, 25.8, 150),
  rock(40, 52, 13.4, 80),
  rock(37, 52.6, 20.6, 200),
  rock(41, 33.4, 5.4, 100),
  rock(38, 46.4, 2.2, 0),
  rock(40, 26.2, 56.2, 30, 0.8),
  rock(38, 36.6, 56.2, 90, 0.7),
]

// ─── кладбища: у каждого дома своё ───
const KINDS = ['1a', '2a', '3a', '4a']
const grave = (x: number, y: number, i: number, name = 'Могила', fresh = false): Item[] => [
  [`D:gravemarker_${KINDS[i % 4]}`, x, y, ((i * 7) % 11) - 5, { name, ft: 2, z: 3, scale: 0.85 }],
  ['D:grave_1b', x, y + 0.72, ((i * 5) % 9) - 4, { ...flat(fresh ? 'Свежая могила' : 'Просевший холмик'), scale: 0.6, tint: fresh ? '#8a7258' : '#a7a49c' }],
]
const plot = (x: number, y: number, n: number, step = 0.8): Item[] => Array.from({ length: n }, (_, i) => grave(x + i * step, y, i + Math.round(x))).flat()
const GRAVES: Item[] = [
  // Крезковы: предки, трое детей и свежая могила Ильи
  ...[14.2, 15.1, 16, 16.9].flatMap((x, i) => grave(x, 41.4, i, 'Предки Крезковых')),
  ...[14.2, 15.1, 16].flatMap((x, i) => grave(x, 43.05, i + 2, 'Могила ребёнка Крезковых')),
  ...grave(17.4, 43.05, 1, 'Илья Крезков, 14 лет', true),
  ...plot(41.9, 46.4, 3),
  ...plot(40.4, 40.6, 3, 0.75),
  ...plot(34, 35.7, 3),
  ...plot(15.4, 28.9, 3),
  ...plot(21.4, 36, 3),
  ...plot(10.9, 20.3, 3),
  ...plot(24.6, 23.5, 3),
  ...plot(21.4, 18.5, 3),
]

// ─── скотина и двор ───
const pig = (x: number, y: number, rot: number, n = 1): Item => [`S:animals_pig_0${n}`, x, y, rot, { name: 'Свинья', z: 2, scale: 0.5, move: false }]
const hen = (x: number, y: number, rot: number, n = 1): Item => [`S:animals_chicken_0${n}`, x, y, rot, { name: 'Курица', z: 2, scale: 0.55 }]
const cow = (x: number, y: number, rot: number, n = 2): Item => [
  `S:animals_cow_0${n}`,
  x,
  y,
  rot,
  { name: 'Корова', ft: 4, z: 3, scale: 1.05, tint: '#b99a80', move: true },
]
const wood = (x: number, y: number, rot: number): Item => ['I:woodpile_1a', x, y, rot, { ...waist('Поленница'), move: false, scale: 0.7 }]
const block = (x: number, y: number, rot: number): Item => ['D:logs_axe', x, y, rot, { ...waist('Колода с топором'), move: false, scale: 0.8 }]
const FARM: Item[] = [
  pig(15.5, 45.7, 20),
  pig(16.3, 46.3, 140, 2),
  pig(15.6, 46.6, 80, 3),
  hen(17.5, 45.5, 0),
  hen(18.3, 45.8, 40, 2),
  hen(17.8, 46.4, 0, 3),
  hen(18.5, 46.7, 80, 4),
  ...PENS.map(([x, y]): Item => ['B:Trough_Base', x + 1, y + 0.25, 90, { ...waist('Кормушка', [0.3, 0.9]), move: false }]),
  cow(34.4, 29.8, 40),
  cow(12.4, 30.4, 200, 3),
  hen(38.2, 38.9, 0, 2),
  hen(38.9, 38.6, 30, 5),
  hen(20.2, 31.2, 0, 3),
  pig(19.6, 16.4, 30, 2),
  pig(43, 41.5, 100),
  wood(27, 40.5, 0),
  wood(37.6, 43.5, 0),
  wood(25.7, 33.6, 90),
  wood(25.5, 16.4, 90),
  wood(16.8, 30.3, 0),
  wood(35.4, 31.7, 0),
  block(29.6, 40.6, 0),
  block(26.4, 34.9, 50),
  block(18.2, 26.2, 100),
  ['D:tree_stump_1a', 24.9, 36.8, 0, { ...waist('Пень'), move: false, scale: 0.9 }],
  ['D:tree_stump_1a', 16.3, 23.8, 60, { ...waist('Пень'), move: false, scale: 0.8 }],
  ['A:cart_01', 34.6, 42.6, 5, { ...waist('Пустая телега'), size: [1, 2.3] }],
  barrel(28.95, 41.6, 'Пустая винная бочка'),
  barrel(28.95, 42.25, 'Пустая винная бочка'),
]

const CHIMNEYS: Item[] = CLOSED.map(([x, y, w, h], i) => chimney(x + (i % 2 ? 0.8 : w - 0.8), y + h * 0.28))
const FOG: Item[] = [mist(6, 60.6, 20, 7), mist(44, 60.4, 200, 7), mist(20, 57, 100, 5), mist(56, 47, 60, 5), mist(12, 34.4, 10, 4), mist(50, 9, 150, 5)]

/** S4: статуя раскинула руки навстречу рассвету */
const SHRINE_ITEMS: Item[] = [
  ...POSTS.map(([x, y]): Item => ['B:pillar_wood_04', x, y, 0, { name: 'Облезлый столб беседки', ft: 8, z: 3, size: [0.28, 0.28], move: true }]),
  ['D:statue_43a', ...SHRINE, 270, { ...tall('Деревянный Утренний Бог, раскинул руки'), z: 4, scale: 0.75, tint: '#c79a6a' }],
  candle(SHRINE[0] + 1, SHRINE[1] - 0.8, 10),
  candle(SHRINE[0] + 1, SHRINE[1] + 0.8, 10),
  rock(37, 26.8, 11.6, 20, 0.6),
  rock(38, 17.6, 6.7, 60, 0.5),
  ['D:bucket_2a', 20.9, 11.2, 0, small('Ведро для воды', 0.8)],
]

// ─── дом бургомистра ───
const HOME: Item[] = [
  // большая комната
  ['D:stove_4a', 24.6, 46.05, 180, { ...tall('Каменная печь', [1.5, 0.85]), light: 16, steady: true }],
  ['D:table_10a', 26, 43.4, 0, waist('Стол Крезковых', [1.9, 0.85])],
  ...[25.5, 26.4].flatMap((x) => [seat(x, 42.72, 0), seat(x, 44.08, 180)]),
  seat(24.7, 43.4, 270),
  lantern(26, 43.4, 16),
  shelf('Посуда на троих', 27.4, 41.3, 0, 1.4, 0.35),
  cloaks(24.2, 41.2, 0, 'Меховые шапки и тулупы', 1),
  ['D:hatch_2b', 27.8, 45.9, 0, { ...flat('Люк в винный погреб', [0.9, 0.9]), z: 2 }],
  crate(25.9, 46.2, 5, 'Репа и свёкла', 0.55),
  symbol(28.2, 44.9, 90),
  // спальня Крезковых
  bed('D:bigbed_3a', 20.6, 41.95, 0, [1.35, 1.5], 'Кровать Дмитрия и Анны'),
  chest(22.3, 41.4, 0, 'Сундук с дворянским платьем'),
  ['D:armoire_1a', 21.9, 43.52, 180, { ...tall('Шкаф'), scale: 0.55 }],
  candle(19.8, 42.9, 10),
  // комната Ильи
  bed('D:bed_5a', 20.05, 45.7, 180, [0.8, 1.35], 'Кровать Ильи, застелена'),
  ['D:table_10a', 22.4, 46.2, 180, waist('Стол Ильи', [0.9, 0.45])],
  seat(22.4, 45.75, 0),
  chest(19.95, 44.3, 270, 'Вещи Ильи'),
  candle(22.6, 46.2, 10),
  steps(28.95, 43.8, 270, [0.95, 0.35], 'Крыльцо'),
]
/** дом в одну комнату: печь в углу, кровати, стол */
const hut = ([x, y, w, h]: (typeof HUTS)[number], south: boolean): Item[] => [
  ['D:stove_2aa', x + w - 0.62, y + h - 0.45, 180, { ...waist('Каменная печь', [0.9, 0.58]), light: 14, steady: true }],
  bed('D:bed_5a', x + w - 0.5, y + 0.78, 0, [0.72, 1.25], 'Кровать'),
  bed('D:bed_5a', x + (south ? 0.5 : 0.78), y + h - (south ? 0.78 : 0.48), south ? 180 : 270, [0.72, 1.25], 'Кровать'),
  ['D:table_10a', x + 1.85, y + 1.35, 0, waist('Стол', [0.95, 0.6])],
  seat(x + 1.85, y + 1.95, 180),
  seat(x + 1.85, y + 0.75, 0),
  chest(x + (south ? 0.4 : 0.9), y + 0.35, 0, 'Сундук'),
  ['D:crate_1b', x + 2.1, y + h - 0.42, 0, { ...waist('Клетка с кроликами', [0.5, 0.42]), move: false }],
]

/** деревянные лестницы, спущенные со стены */
const RUNGS: Item[] = LADDERS.map(([x, y], i): Item => [
  'D:ladder_2aa',
  ...((i < 2 ? [x + 0.5, y - 0.05] : [x + 1.55, y + 0.5]) as XY),
  i < 2 ? 0 : 90,
  { ...flat('Лестница на стену', [0.6, 1]), z: 3 },
])
/** контрфорсы каждые 50 футов */
const BUTTRESS: Item[] = (
  [
    [17.4, 50.3, 0], [22.4, 50.3, 0], [9, 45.3, 45], [3.7, 37, 90], [3.7, 28, 90], [3.7, 19, 90], [8.8, 9.8, 130], [17, 3.7, 0], [22, 3.7, 0], [40.4, 50.3, 0], [46.8, 47.7, 135], [49.3, 40, 90],
  ] as const
).map(([x, y, rot]): Item => ['B:pillar_stone_15', x, y, rot, { name: 'Контрфорс', ft: 18, z: 3, size: [1, 0.7], move: true }]) // prettier-ignore

const LAND: Item[] = [...FOREST, ...ROCKS, ...CHIMNEYS, tree('09', 13.6, 60, 40, 2.8), tree('08', 38.4, 60.8, 200, 2.6)]
const brazier = (x: number, y: number): Item => ['D:braziers_1a', x, y, 0, { name: 'Жаровня стражи', ft: 3, scale: 0.6, light: 20, steady: true }]

export const ITEMS: Record<string, Item[]> = {
  [CELLAR]: [
    shelf('Пустая винная стойка', 25.2, 43.05, 0, 2.6, 0.4),
    shelf('Пустая винная стойка', 23.76, 44.8, 270, 2.2, 0.4),
    ...[26, 26.7].map((x) => barrel(x, 46.1, 'Пустая бочка «Винный Волшебник»', 0.62)),
    barrel(24.2, 46.2, 'Пустая бочка «Винный Волшебник»', 0.62),
    ['B:Bottle_Side_02', 25.6, 44.9, 40, small('Пустая бутылка', 0.6)],
    ['D:ladder_2aa', 27.8, 45.9, 0, { ...flat('Лестница в дом', [0.6, 0.9]), z: 2 }],
    lamp(28.35, 44, 90, 12),
  ],
  [STREET]: [
    ...LAND,
    ...GRAVES,
    ...FARM,
    ...SHRINE_ITEMS,
    ...HOME,
    ...hut(HUTS[0], true),
    ...hut(HUTS[1], false),
    ...hut(HUTS[2], true),
    ...RUNGS,
    ...BUTTRESS,
    ...FOG,
    lamp(30.45, 47.9, 0, 18),
    lamp(33.55, 47.9, 0, 18),
    lamp(30.75, 51.9, 180, 16),
    lamp(33.25, 51.9, 180, 16),
    lantern(29.3, 38, 14, 'Фонарь на столбе'),
  ],
  [WALL]: [
    ...LAND,
    chimney(24.6, 45.4),
    ...HUTS.map(([x, y, w, h]) => chimney(x + w - 0.7, y + h - 0.7)),
    ...LADDERS.map(([x, y], i): Item => [
      'D:ladder_2aa',
      ...((i < 2 ? [x + 1.5, y + 0.4] : [x + 1, y + 1.5]) as XY),
      i < 2 ? 0 : 90,
      { ...flat('Лестница вниз', [0.6, 0.8]), z: 2 },
    ]),
    brazier(28, 48.95),
    brazier(36, 48.95),
    crate(30, 51, 5, 'Стрелы', 0.6),
    crate(34, 51, 350, 'Стрелы', 0.6),
    lamp(30.1, 9.75, 180, 14),
    lamp(46.85, 32.6, 270, 14),
    ['B:Bucket_Water_01', 30, 48.9, 0, small('Ведро')],
  ],
}
