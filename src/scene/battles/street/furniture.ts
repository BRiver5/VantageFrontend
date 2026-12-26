/** Обстановка аллеи, особняка, пивной и стоков. 0° — спинка вверх, 90 — вправо, 180 — вниз, 270 — влево. */
import { flat, junk, lamp, small, tall, waist } from '../alley/furniture'
import { chimney } from '../alley/houses'
import type { Item } from '../plan'
import { ridges } from './houses'

const lantern = (x: number, y: number, light = 15): Item => ['D:lantern_1c', x, y, 0, { name: 'Лампа', z: 5, light, steady: true }]
const tree = (kind: string, x: number, y: number, size: number): Item => [
  `D:tree_${kind}`,
  x,
  y,
  (x * 47) % 360,
  { name: 'Дерево', ft: 25, z: 7, size: [size, size] },
]
const pot = (x: number, y: number): Item => ['D:flower_pot_1a', x, y, 0, { name: 'Цветы в кадке', z: 3 }]
const table = (x: number, y: number): Item => ['D:table_round_1a', x, y, 0, { ...waist('Стол'), size: [0.95, 0.95] }]
const stools = (x: number, y: number, at: number[]): Item[] =>
  at.map((deg): Item => [
    'D:stool_1a',
    x + 0.75 * Math.sin((deg * Math.PI) / 180),
    y - 0.75 * Math.cos((deg * Math.PI) / 180),
    0,
    { name: 'Табурет', z: 2, size: [0.45, 0.45] },
  ])
const mug = (x: number, y: number, rot: number): Item => ['B:Mug_05', x, y, rot, small('Кружка')]
const barrel = (x: number, y: number, size: number, name = 'Бочка'): Item => ['I:barrel_4d', x, y, 0, { ...waist(name), size: [size, size] }]
const rat = (x: number, y: number, rot: number, kind = 1): Item => [`B:Rat_0${kind}`, x, y, rot, { name: 'Крыса', z: 3, scale: 0.7 }]
const sign = (x: number, y: number, name: string, scale = 0.8, rot = 0): Item => ['B:Shop_Sign', x, y, rot, { name, z: 5, scale }]
const litter = (x: number, y: number, rot: number): Item => ['B:Debris_Wood_Pile_10', x, y, rot, { ...flat('Мусор'), scale: 0.6 }]

/** особняк уже отремонтирован; крысы погрызли бочки в буфетной. Клетки с карты особняка плюс (51, 17) */
const HOUSE: Item[] = [
  ['D:chimney_5aa', 53.6, 18.35, 0, { ...tall('Труба'), size: [1.2, 0.95], sight: true }],
  ['D:fireplace_4b', 53.6, 19.15, 0, { ...tall('Камин'), size: [1.3, 0.75], light: 15, steady: true }],
  ['D:table_bar_2a', 55.25, 23, 0, { ...waist('Стойка'), size: [0.5, 2] }],
  ['D:table_bar_2a', 56, 22.25, 90, { ...waist('Стойка'), size: [0.5, 2] }],
  ['D:shelf_4a', 57.7, 21, 90, tall('Полка')],
  ['M:bottle_rack_a_1a', 57.7, 23.5, 90, { ...tall('Полка с бутылками'), scale: 0.8 }],
  ['B:Hatch_02', 56.5, 23.5, 0, { ...flat('Люк в подвал'), size: [0.85, 0.85] }],
  ['D:stairs_1ca', 57.5, 18, 180, { ...flat('Наружная лестница на второй этаж'), size: [0.9, 1.9] }],
  lantern(54.5, 27.7, 10),
  table(51.8, 20.5),
  ...stools(51.8, 20.5, [90, 180]),
  table(51.9, 23),
  ...stools(51.9, 23, [60, 150]),
  table(55.7, 18.3),
  ...stools(55.7, 18.3, [120, 200, 270]),
  table(53.4, 25.4),
  ...stools(53.4, 25.4, [40, 130, 300]),
  mug(51.9, 20.4, 20),
  mug(55.6, 18.2, 110),
  lantern(56.2, 22.2),
  lantern(53.5, 25.3, 10),
  barrel(56.6, 26.4, 0.7, 'Погрызенная бочка'),
  ['B:Barrel_Broken_01', 56.5, 25.5, 40, { ...waist('Погрызенная бочка'), scale: 0.7 }],
  rat(55.8, 25.9, 120),
  ['B:Stone_Stove', 56.35, 28, 90, { ...tall('Плита'), light: 10, steady: true }],
  ['B:Stone_Sink', 52.6, 27.4, 0, { ...waist('Мойка'), scale: 0.75 }],
  ['D:table_2a', 53.8, 28.4, 0, { ...waist('Кухонный стол'), size: [0.9, 0.7] }],
]

/** «Варево Фруна»: показная роскошь в зале, экономия за дверью */
const BREWERY: Item[] = [
  sign(59.6, 32, '«Варево Фруна»: позолота ещё не высохла', 1.7),
  pot(57.9, 31.9),
  pot(61.3, 32.1),
  lamp(58.7, 31.9, 0),
  ['B:Carpet_Cloth_Square_02', 59.5, 36, 3, { ...flat('Безвкусный ковёр'), z: 0, size: [2.6, 4] }],
  ['D:table_bar_2a', 59, 39.2, 90, { ...waist('Стойка с позолотой'), size: [0.6, 3], tint: '#ffd977' }],
  ['D:shelf_4a', 60.1, 40.4, 180, { ...tall('Полка с кружками'), scale: 0.8 }],
  table(57.9, 34.3),
  ...stools(57.9, 34.3, [120, 200]),
  table(57.6, 36.9),
  ...stools(57.6, 36.9, [30, 150]),
  table(61, 35.2),
  ...stools(61, 35.2, [210, 320]),
  mug(59.4, 39.2, 40),
  mug(58.2, 39.1, 200),
  mug(61, 35.1, 90),
  lantern(59.9, 39.2),
  lantern(57.6, 36.9, 10),
  ['M:cauldron_1a', 56.2, 43.6, 0, { ...waist('Сусловарный котёл'), light: 10, steady: true }],
  barrel(55.4, 41.6, 0.8, 'Бочка с кислым пивом'),
  barrel(56.4, 41.5, 0.7, 'Бочка с кислым пивом'),
  barrel(60.3, 41.6, 0.8, 'Бочка с кислым пивом'),
  ['D:sack_4b', 55.4, 45.4, 0, { name: 'Мешок ячменя', z: 3 }],
  ['D:sack_4b', 56, 45.6, 60, { name: 'Мешок ячменя', z: 3 }],
  ['B:Crate_02', 59.4, 45.9, 8, { ...waist('Ящик'), size: [0.8, 0.8] }],
  ['D:bucket_2b', 58.4, 42.6, 0, small('Ведро: крыша течёт')],
]

/** задворки между особняком и «Погнутым гвоздём»: здесь идёт бой */
const YARD: Item[] = [
  tree('11a', 60.6, 27.2, 3.2),
  tree('31a', 51.6, 31.1, 2.6),
  junk('I:barrel_4d', 58.6, 26.3, 0, 0.8, 'Бочка'),
  junk('B:Crate_02', 59.5, 25.6, 8, 0.8),
  junk('B:Crate_Mid_04', 57.6, 28.2, 15, 0.65),
  junk('B:Crate_Large_01', 63.9, 29.4, 4, 0.9),
  junk('B:Crate_Mid_01', 64.8, 29.3, 20, 0.6),
  junk('B:Broken_Crate_05', 66.2, 33.2, 0, 0.75, 'Разбитый ящик'),
  junk('B:Crate_Cloth_Covered_01', 69.9, 34.8, 12, 0.9, 'Укрытые ящики'),
  junk('I:barrel_4d', 70, 36.1, 0, 0.7, 'Бочка'),
  ['D:cart_2a', 67.6, 35.4, 70, { ...waist('Тележка пивовара'), scale: 0.8 }],
  ['B:Sack_Pile_01', 62.9, 34.1, 20, { name: 'Объедки: приманка для крыс', z: 2, scale: 0.7 }],
  litter(61.4, 29.6, 30),
  litter(67.9, 33.4, 110),
  rat(63.2, 34.6, 40),
  rat(60.7, 29.2, 200, 3),
  rat(68.6, 36.6, 300),
  lamp(57.4, 29.1, 180),
  lamp(68.7, 33.1, 0),
]

/** восток: лавки соседей, тупик с решёткой */
const EAST: Item[] = [
  ['M:grate_r_2d', 83.45, 40.1, 0, { ...flat('Решётка в канализацию'), size: [0.95, 0.95] }],
  junk('B:Crate_Mid_02', 82.3, 41.2, 10, 0.6),
  junk('I:barrel_4d', 84.7, 41.2, 0, 0.7, 'Бочка'),
  ['B:Sack_Pile_01', 84.6, 38.2, 60, { name: 'Мешки с мусором', z: 2, scale: 0.7 }],
  litter(81.6, 37.7, 60),
  rat(82.6, 38.9, 130),
  lamp(79.2, 36.6, 0),
  sign(75.8, 36.7, '«Погнутый гвоздь»'),
  ['D:bench_1b', 73.4, 36.7, 0, { ...waist('Резная скамья на продажу'), scale: 0.8 }],
  ['D:chair_2a', 77.6, 36.8, 20, { name: 'Резной стул на продажу', scale: 0.8 }],
  lamp(77, 36.5, 0),
  sign(72.4, 40.8, '«Пар и Сталь»', 0.8, 10),
  ['B:Crate_Closed', 69.9, 40.3, 10, { ...waist('Уголь для кузницы'), size: [0.8, 0.8], tint: '#6d6a68' }],
  lamp(71, 40.6, 10),
  tree('1a', 84, 30.6, 3),
  pot(81.3, 33),
  ['D:cart_1b', 86, 32.4, 10, { ...waist('Тачка'), scale: 0.8 }],
  lamp(76.3, 28.2, 0),
]

/** площадь и запад квартала: обстановка редкая, бой сюда почти не доходит */
const REST: Item[] = [
  ['D:fountain_1a', 45.4, 33.6, 0, { ...waist('Колодец-фонтан'), size: [2.4, 2.4] }],
  tree('12a', 40.6, 34.2, 3),
  ['D:bench_1b', 41.4, 36.9, 180, { ...waist('Скамья'), scale: 0.8 }],
  sign(51.4, 35.7, '«Корона Кореллона»'),
  pot(49.6, 35.6),
  pot(53.4, 35.6),
  lamp(49, 35.3, 0),
  lamp(46, 31.9, 0),
  lamp(37.6, 36.4, 90),
  lamp(38.6, 48.6, 0),
  lamp(49, 18, 90),
  lamp(72.6, 18.4, 0),
  lamp(29.2, 16, 0),
  lamp(12, 16.9, 0),
  lamp(20.6, 50.6, 0),
  lamp(62, 48.6, 0),
  lamp(70.4, 12.3, 0),
  lamp(41, 12.6, 0),
  sign(30.6, 30.3, '«Глаз Тигра»'),
  sign(9, 30.8, '«Сокровище Книжного Червя»'),
  lamp(10.6, 31, 0),
  lamp(29, 30.6, 0),
  tree('2a', 15.6, 33.4, 3.4),
  tree('31a', 22.4, 38, 2.4),
  tree('11a', 34.4, 33, 2.8),
  ['D:bench_1b', 18.6, 33.6, 0, { ...waist('Скамья'), scale: 0.8 }],
  pot(8.4, 31.1),
  pot(13.3, 30.4),
  junk('I:barrel_4d', 16.4, 27.2, 0, 0.7, 'Бочка'),
  junk('B:Crate_02', 21.6, 37.2, 8, 0.8),
  junk('B:Crate_Mid_04', 26, 34.4, 20, 0.6),
  ['D:cart_2a', 33.6, 14.4, 95, { ...waist('Оставленная телега'), scale: 0.9 }],
  ['D:cart_1b', 66, 53.4, 80, { ...waist('Тачка'), scale: 0.9 }],
  litter(38.6, 42.4, 30),
  rat(37.8, 45, 20),
]

const CHIMNEYS: Item[] = (
  [
    [7.6, 5.4],
    [15.6, 3.6],
    [25, 4.8],
    [41.9, 6.1],
    [58.5, 2.1],
    [65.2, 5.6],
    [8.4, 20.3],
    [21.7, 20.1],
    [30, 23],
    [35.7, 23.4],
    [14.5, 41.8],
    [21, 43.7],
    [26.8, 40],
    [59.4, 21.2],
    [64.6, 23],
    [68.4, 25],
    [78.8, 23.8],
    [88.4, 24.4],
    [45.2, 40],
    [51.9, 43.5],
    [64.6, 41.5],
    [69, 44.6],
    [24, 60.7],
  ] as const
).map(([x, y]) => chimney(x, y))

export const STREET_ITEMS: Item[] = [...ridges, ...CHIMNEYS, ...HOUSE, ...BREWERY, ...YARD, ...EAST, ...REST]

export const SEWER_ITEMS: Item[] = [
  ['I:ladder_1b', 83.45, 40.1, 0, { ...flat('Лестница к решётке'), size: [0.75, 0.95] }],
  ['D:lantern_1c', 84.6, 40, 0, { name: 'Краденый фонарь', z: 5, light: 15, steady: true }],
  ['B:Bed_Cot_01', 81, 44.9, 0, { name: 'Лежанка веркрысы', flat: true, z: 1, size: [0.7, 1.35], tint: '#b3a37c' }],
  ['B:Bed_Cot_01', 82.2, 45, 6, { name: 'Лежанка веркрысы', flat: true, z: 1, size: [0.7, 1.35], tint: '#b3a37c' }],
  ['D:chest_7a', 86.3, 45.4, 180, { ...waist('Сундук с задатком Эммека'), scale: 0.8 }],
  ['B:Crate_02', 86.4, 44.4, 8, { ...waist('Ящик'), size: [0.8, 0.8] }],
  barrel(84.6, 45.4, 0.7, 'Бочка из погреба героев'),
  ['D:candle_3a', 83.4, 45.2, 0, { name: 'Огарок', z: 5, light: 10, steady: true, scale: 0.7 }],
  ['D:sack_1c', 83.6, 44.6, 40, { name: 'Мешок с объедками', z: 3 }],
  ['I:rubble_bricks_12a', 72.9, 40.4, 90, { ...waist('Завал'), scale: 1 }],
  ['I:rubble_bricks_2a', 73.4, 42.9, 0, { ...waist('Завал'), scale: 1 }],
  ['B:Debris_Stone_Pile_03', 73.2, 41.8, 40, { ...waist('Завал'), scale: 1 }],
  ['D:sewer_2a', 78, 39.95, 0, { name: 'Сточная труба', z: 3, ft: 2, scale: 0.8 }],
  rat(76.4, 43.1, 80),
  rat(81.8, 43.7, 200, 3),
  rat(88.6, 40.3, 300),
]
