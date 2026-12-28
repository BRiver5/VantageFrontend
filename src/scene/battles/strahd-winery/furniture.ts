/** Обстановка винодельни по областям W1–W20. 0° – спинка вверх, 90 – вправо, 180 – вниз, 270 – влево. */
import type { XY } from '../frost-dougan/place'
import type { Item, Look } from '../plan'
import {
  barrel, bed, bush, candle, chest, cloaks, crate, flat, lamp, lantern, litter, mist, rug, seat, shelf, shoes, small, steps, tall, tree, waist, wooden,
} from '../strahd-village/kit' // prettier-ignore
import { around, CELLAR, GROUND, RAMP, SPIRAL, TUBS, UPPER, VATS } from './place'

const post = (x: number, y: number, size = 0.3, name = 'Деревянный столб'): Item => [
  'B:pillar_wood_04',
  x,
  y,
  0,
  { name, ft: 10, z: 3, size: [size, size], move: true },
]
const lying = (x: number, y: number, rot: number, name: string, size: [number, number] = [0.52, 0.6]): Item => [
  'D:barrel_side_3a',
  x,
  y,
  rot,
  { ...waist(name), size },
]
const bottle = (x: number, y: number, rot: number, name: string): Item => ['B:Bottle_Side_02', x, y, rot, small(name, 0.55)]
const hay = (x: number, y: number, rot: number, scale = 0.5): Item => ['S:hay_stack_01', x, y, rot, { ...waist('Сено'), move: false, scale }]
const cupboard = (x: number, y: number, rot: number, name: string): Item => ['D:armoire_1b', x, y, rot, { ...tall(name), scale: 0.55 }]
const bench = (x: number, y: number, rot: number, name: string, size: [number, number]): Item => ['B:Table_Workbench', x, y, rot, { ...waist(name), size }]

// ─── лестницы ───
const tone = (v: number) => `#${Math.round(v).toString(16).repeat(3)}`
/** ступени вокруг столба: от первой к последней меняется яркость, тёмное – глубже */
const coil = (from: number, to: number, dark: number, light: number): Item[] => {
  const n = Math.round(Math.abs(to - from) / 22)
  return Array.from({ length: n }, (_, i) => {
    const deg = from + ((i + 0.5) * (to - from)) / n
    return [
      'B:pillar_stone_15',
      ...around(SPIRAL, 0.57, deg),
      deg,
      { ...flat('Каменная ступень', [0.78, 0.27]), tint: tone(dark + ((light - dark) * i) / (n - 1)) },
    ]
  })
}
/** гладкий пандус: доски веером, без ступеней */
const slide = (from: number, to: number, dark: number, light: number): Item[] => {
  const n = Math.round(Math.abs(to - from) / 18)
  return Array.from({ length: n }, (_, i) => {
    const deg = from + ((i + 0.5) * (to - from)) / n
    return [
      'B:Bed_Floor_02',
      ...around(RAMP, 0.57, deg),
      deg,
      { ...flat('Гладкий пандус, исцарапан бочками', [0.82, 0.36]), tint: tone(dark + ((light - dark) * i) / (n - 1)) },
    ]
  })
}
const pole = ([x, y]: XY): Item => ['B:pillar_stone_16', x, y, 45, { name: 'Каменный столб', ft: 10, z: 3, size: [0.28, 0.28] }]
const poles = [pole(SPIRAL), pole(RAMP)]
const nook = (dark: boolean): Item[] =>
  Array.from({ length: 9 }, (_, i): Item => {
    const deg = 180 + ((dark ? 8 - i : i) * 300) / 9
    const a = (deg * Math.PI) / 180
    return [
      'B:pillar_stone_15',
      7.5 + 0.25 * Math.cos(a),
      3.5 + 0.25 * Math.sin(a),
      deg,
      { ...flat('Узкая винтовая лестница', [0.4, 0.2]), tint: tone(dark ? 80 + i * 14 : 150 + i * 11) },
    ]
  })

// ─── двор ───
/** зелень спокойнее: пасмурно */
const shrub = (...a: Parameters<typeof bush>): Item => {
  const [ref, x, y, rot, look] = bush(...a)
  return [ref, x, y, rot, { ...look, tint: '#c9b48c' }]
}
const YARD: Item[] = [
  ['S:well_hole_01', -2.5, 1.5, 0, { ...flat('Вода, сорок футов вниз', [0.8, 0.75]), z: 2 }],
  ['S:well_stone_01', -2.5, 1.5, 0, { ...waist('Замшелый колодец'), size: [1.15, 1.15], tint: '#b9c4a6' }],
  shrub(-1.4, -2.3, 0.9),
  shrub(-3.9, 3, 1, '10'),
  shrub(8.4, -0.9, 0.9),
  shrub(9.4, -0.85, 0.8, '10'),
  shrub(11.6, -0.9, 0.8),
  shrub(16.7, -0.95, 0.8, '10'),
  shrub(3, 9.1, 1),
  shrub(14.8, 6.1, 1, '10'),
  shrub(20.9, 4.2, 1.1),
  tree('05', 17.8, -9, 60, 3),
  tree('08', 19.2, -5.6, 200, 2.6),
  ['D:tub_water_1a', 9.4, -3.6, 0, { ...waist('Кадка с верёвками для винограда'), move: false, scale: 0.6 }],
  barrel(-4.3, 7.6, 'Кадка с верёвками для винограда', 0.7),
  barrel(21.4, 1.2, 'Кадка с верёвками для винограда', 0.7),
  mist(-9, -8, 20, 6),
  mist(3.4, 15.4, 190, 6),
  mist(23.4, 3.6, 90, 5),
  mist(18.6, 11.4, 200, 5),
  mist(-9, 11, 70, 5),
]

// ─── погреб ───
/** два ряда бутылок; в мороз бутылки ещё целы */
const RACK: Item[] = Array.from({ length: 4 }, (_, i): Item[] => [
  ['M:bottle_rack_a_2a', 8.5 + i, 5.8, 0, { ...tall('Настойка Красный Дракон: сорок бутылок', [0.96, 0.4]), sight: false }],
  ['M:bottle_rack_a_2a', 8.5 + i, 6.18, 180, { ...tall('Настойка Красный Дракон: сорок бутылок', [0.96, 0.4]), sight: false }],
]).flat()
const COLD: Item[] = [
  ...[1, 3, 5, 8, 10, 12].flatMap((x) => [post(x, 5), post(x, 7)]),
  shelf('Пустая стойка для бутылок', 3, 5.82, 0, 3.9, 0.38),
  shelf('Пустая стойка для бутылок', 3, 6.18, 180, 3.9, 0.38),
  ...RACK,
  bottle(4.3, 6.75, 30, 'Пурпурная Наливка №3, одна бутылка'),
  ['B:Bottle_Wine_Broken_01', 3.4, 6.7, 100, small('Осколки бутылок', 0.5)],
  ...[7.45, 8.1, 9.35].map((x): Item => [
    'B:Barrel_Small_Closed',
    x,
    4.45,
    0,
    { ...waist('Замёрзший бочонок Пурпурной Наливки №3'), size: [0.6, 0.6], tint: '#a9c6dc' },
  ]),
  ['B:Smoke_06', 6.5, 4.6, 30, { ...flat('Морозный пар', [1, 1.8]), z: 5, tint: '#bcd6e8' }],
  mist(2.2, 4.9, 10, 3),
  mist(9.6, 7.4, 190, 3),
  mist(11.4, 4.8, 80, 2.4),
  ...coil(270, 10, 90, 235),
  ...slide(-90, 180, 90, 235),
  ...poles,
  ...Array.from({ length: 8 }, (_, i): Item => [
    'B:pillar_stone_15',
    9.8 - i * 0.37,
    8.5,
    0,
    { ...flat('Ступени во мху', [0.36, 0.86]), tint: tone(110 + i * 17) },
  ]),
  lamp(10.9, 8.5, 90, 8),
  lamp(0.2, 5.8, 270, 10),
  lamp(12.8, 5.9, 90, 10),
]

// ─── первый этаж ───
const hall = (x: number, y: number) => barrel(x, y, 'Пустая бочка с клеймом «Винный Волшебник»', 0.52)
const WAGON: Item[] = [
  ['A:cart_01', 14, 1.95, 180, { ...waist('Винный фургон'), z: 2, move: false, size: [1.5, 3.5] }],
  ...[2, 2.6, 3.2].map((y): Item => ['A:barrel_04b', 14, y, 0, { ...waist('Бочка Пурпурной Наливки №3', [0.78, 0.55]), move: false, z: 3 }]),
]
const horse = (x: number, y: number, rot: number, n: 1 | 2): Item => [
  `B:Horse_0${n}`,
  x,
  y,
  rot,
  { name: 'Упряжная лошадь Мартиковых', ft: 5, z: 3, move: true, scale: 0.46 },
]
const FIRST: Item[] = [
  // W1
  horse(17, 2.05, 90, 1),
  horse(19, 2.05, 90, 2),
  ...[16.25, 18.25].map((x): Item => ['B:Trough_Base', x, 1.6, 0, { ...waist('Кормушка', [0.3, 0.8]), move: false }]),
  hay(17.6, 2.75, 0),
  hay(19.6, 2.75, 0),
  // W2
  ...WAGON,
  ...[1, 2, 3, 4].flatMap((y) => [post(13, y, 0.22, 'Столб двора'), post(15, y, 0.22, 'Столб двора')]),
  ...[13, 15].map((x) => post(x, 0.05, 0.38, 'Каменная опора')),
  steps(12.5, 0.1, 0, [0.85, 0.4], 'Ступени на платформу'),
  crate(15.6, 0.7, 8, 'Ящик', 0.55),
  lamp(12.18, 2.4, 270, 12),
  // W3
  bench(11.6, 1.35, 90, 'Верстак бондаря', [1.2, 0.55]),
  bench(11.6, 3.15, 90, 'Верстак бондаря', [1.2, 0.55]),
  ['B:Bed_Floor_03', 10.35, 1.2, 0, { ...flat('Доски для бочек', [0.45, 1]), z: 2 }],
  ['B:Bed_Floor_02', 10.5, 3.65, 90, { ...flat('Доски для бочек', [0.4, 0.8]), z: 2 }],
  ['B:Bed_Floor', 11.45, 0.35, 90, { ...flat('Доски для бочек', [0.4, 0.8]), z: 2 }],
  ['B:Barrel_Stand', 11, 2.4, 20, { ...flat('Железные полосы'), z: 2, scale: 0.45, tint: '#8d939b' }],
  lantern(11.6, 2.25, 12, 'Фонарь'),
  // W4: тринадцать пустых бочек
  ...[0.4, 0.95, 1.5, 2.05, 2.6].flatMap((y) => [lying(7.45, y, 90, 'Новая пустая бочка'), lying(8.5, y, 90, 'Новая пустая бочка')]),
  ...[0.4, 0.95, 1.5].map((y) => lying(9.5, y, 90, 'Новая пустая бочка')),
  ...nook(false),
  // W5
  ...[0, 3, 6].map((x) => post(x, 0, 0.36, 'Каменная опора')),
  post(0, 3, 0.36, 'Каменная опора'),
  ...TUBS.flatMap(([x, y]): Item[] => [
    ['D:ladder_2aa', x - 0.52, y - 0.5, 315, { ...flat('Лесенка'), z: 2, size: [0.35, 0.5] }],
    ['D:barrel_3b', x, y, 0, { ...waist('Кадка, в которой давят виноград', [1.05, 1.05]) }],
    ['D:bucket_2a', x, y + 0.7, 0, small('Таз для сока', 0.8)],
  ]),
  steps(-0.5, 4.45, 90, [0.8, 0.35], 'Крыльцо'),
  steps(10.5, -0.4, 0, [0.85, 0.5], 'Крыльцо'),
  steps(9.5, 9.5, 270, [0.8, 0.55], 'Крыльцо'),
  // W7
  ['D:toilet_3a', -2.72, 4.5, 270, { ...waist('Уборная', [0.45, 0.45]), move: false }],
  ['B:Food_Potato_01', -2.2, 4.12, 0, { ...small('Пучок душистых трав', 0.4), tint: '#6f9a4a' }],
  // W8
  cloaks(0.3, 5.98, 180, 'Пустые крюки для плащей', 1),
  ['D:shelf_4a', 0.8, 5.4, 90, { name: 'Полка с сандалиями', ft: 3, z: 3, size: [0.8, 0.26] }],
  shoes(0.78, 5.2, 90, 'Деревянные сандалии для винограда'),
  shoes(0.78, 5.6, 90, 'Деревянные сандалии для винограда'),
  ['B:Broken_Plank_06', 0.42, 4.95, 65, { ...flat('Брус: им запирают наружную дверь'), z: 2, scale: 0.6 }],
  // W9
  ...[1.7, 2.28, 2.86, 3.44].map((x) => hall(x, 7.62)),
  ...[4.05, 4.62, 5.2].map((x) => lying(x, 7.6, 0, 'Пустая бочка с клеймом «Винный Волшебник»')),
  hall(7.3, 7.66),
  hall(8.05, 7.66),
  hall(7.68, 7.2),
  ...[8.98, 9.58].map((x) => lying(x, 7.6, 0, 'Пустая бочка с клеймом «Винный Волшебник»')),
  ...[10.2, 10.8, 11.55].map((x) => hall(x, 7.62)),
  ...Array.from({ length: 6 }, (_, i) => wooden(6.5, 5.17 + i * 0.33, 0, [0.88, 0.36], 'Лестница на балкон')),
  ...[2, 4, 9, 11].map((x) => post(x, 7, 0.2, 'Столб балкона')),
  litter(9.2, 6.9, 40, 0.5, 'Сухие веточки'),
  litter(6.5, 4.75, 100, 0.4, 'Сухие веточки'),
  lamp(1.9, 4.16, 0, 14),
  lamp(10.6, 4.16, 0, 14),
  lamp(6.5 - 0.62, 7.84, 180, 14),
  // W10
  ['D:forge_4aa', 4.52, 9.5, 225, { ...tall('Печь стеклодува', [1, 0.82]), light: 14, steady: true }],
  ['D:table_9a', 5.1, 8.35, 0, { ...waist('Стол с инструментами стеклодува', [1.5, 0.5]) }],
  bottle(4.7, 8.35, 80, 'Заготовка бутылки'),
  bottle(5.4, 8.3, 110, 'Заготовка бутылки'),
  ['D:barrel_2c', 5.25, 9.62, 0, { ...waist('Бочка песка', [0.5, 0.5]), tint: '#f2dc9a' }],
  ...[6.55, 7.5, 8.35].map((x): Item => ['M:bottle_rack_a_1a', x, 9.68, 180, { ...waist('Новые бутылки без этикеток', [0.88, 0.36]), move: false }]),
  ...Array.from({ length: 6 }, (_, i): Item => [
    'B:pillar_stone_15',
    7.17 + i * 0.33,
    8.5,
    0,
    { ...flat('Ступени вниз', [0.33, 0.86]), tint: tone(215 - i * 26) },
  ]),
  // башенки
  ...coil(-90, -225, 150, 235),
  ...coil(0, 130, 190, 80),
  ...slide(-90, 40, 160, 240),
  ...slide(180, 45, 190, 80),
  ...poles,
  ...YARD,
]

// ─── второй этаж ───
const locker = (x: number, y: number): Item => ['D:chest_4aa', x, y, 270, { ...waist('Сундучок с одеждой'), move: false, scale: 0.46 }]
const bunk = (x: number, y: number, rot: number): Item => bed('D:bed_5a', x, y, rot, [0.72, 1.25], 'Койка')
const dorm = (x: number): Item[] => [
  bunk(x + 0.72, 0.5, 270),
  bunk(x + 1.58, 2.22, 180),
  ...[1.15, 1.63, 2.11, 2.59].map((y) => locker(x + 0.26, y)),
  candle(x + 1.7, 0.3, 8),
]
const paper = (x: number, y: number, rot: number): Item => ['D:paper_1a', x, y, rot, { ...flat('Выброшенные бумаги'), z: 2, scale: 0.6 }]
const TOP: Item[] = [
  // W20
  ['D:rack_1b', 1.25, 0.5, 0, { ...waist('Печатный станок', [1.15, 0.7]) }],
  ['D:table_10a', 1.25, 0.52, 0, { ...waist('Печатный станок: пластина с этикеткой', [0.7, 0.36]), z: 4, tint: '#9a9ca2' }],
  ['D:gear_3a', 1.78, 0.5, 0, { name: 'Ворот станка', z: 5, size: [0.36, 0.36] }],
  cupboard(0.33, 0.62, 270, 'Шкаф: чернила, пергамент и ключ от веранды на бечёвке'),
  ['D:table_10a', 0.36, 1.75, 90, { ...waist('Стол', [0.8, 0.45]) }],
  seat(0.82, 1.75, 90),
  paper(0.75, 0.95, 20),
  paper(1.05, 1.15, 100),
  paper(0.8, 2.6, 250),
  paper(1.5, 2.05, 330),
  lantern(0.36, 1.6, 12),
  // W19
  ...dorm(2),
  ...dorm(4),
  ['B:Horse_01', 4.8, 1.5, 30, { name: 'Чёрная лошадка-качалка Буцефал с огненной гривой', z: 2, scale: 0.24, tint: '#8a7a70' }],
  // W18
  ['D:table_10a', 7.5, 1.5, 90, { ...waist('Обеденный стол', [1.45, 0.72]) }],
  ...[1.05, 1.5, 1.95].flatMap((y) => [seat(6.93, y, 270), seat(8.07, y, 90)]),
  seat(7.5, 0.58, 0),
  seat(7.5, 2.42, 180),
  shelf('Буфет с посудой', 6.24, 1.15, 270, 1.9, 0.32),
  shelf('Буфет с посудой', 6.72, 0.24, 0, 0.62, 0.3),
  ['D:pot_2a', 6.24, 0.8, 0, small('Горшок с ягодами', 0.5)],
  ['D:pot_5b', 6.24, 1.3, 0, small('Ступка с пестом', 0.6)],
  ['D:potion_1a', 6.24, 1.75, 0, small('Пахучая настойка', 0.7)],
  ['D:stove_2b', 8.08, 0.34, 0, { ...waist('Железная печка', [0.46, 0.42]), light: 12, steady: true }],
  cupboard(8.62, 0.32, 0, 'Шкаф до потолка: травы и инструменты винодела'),
  lantern(7.5, 1.5, 10),
  // W17
  ['M:carpet_r_7a', 9.95, 1.5, 0, { ...rug('Мягкий чёрный ковёр', [0.95, 1.4]), tint: '#4a4a52' }],
  bed('D:bigbed_3a', 11.15, 1.5, 90, [1.1, 1.4], 'Кровать с балдахином: в столбике ключ от сундука'),
  ['D:raven_1', 11.72, 1.5, 90, { name: 'Резной ворон в изголовье', z: 5, scale: 0.42, tint: '#9a7452' }],
  ['D:table_10a', 10.5, 0.36, 0, { ...waist('Стол с записями поставок', [0.7, 0.4]) }],
  ['D:paper_1a', 10.5, 0.36, 15, small('Записи за сто лет', 0.5)],
  seat(10.5, 0.8, 180),
  ['B:Mirror_Upright', 9.5, 0.5, 320, { name: 'Напольное зеркало', ft: 5, z: 3, scale: 0.55 }],
  chest(11.45, 0.3, 0, 'Запертый сундук'),
  cupboard(9.42, 2.66, 200, 'Гардероб Стефании'),
  cupboard(11.55, 2.68, 160, 'Гардероб Дага'),
  ['D:crate_1b', 10.5, 2.4, 0, { name: 'Колыбель с резьбой', ft: 3, z: 3, size: [0.4, 0.55], tint: '#d8b48c' }],
  ['I:curtain_rail_1a', 10.5, 2.88, 180, { ...flat('Церковный гобелен', [1, 0.18]), z: 5, tint: '#b89a4a' }],
  // коридор и балкон
  ...nook(true),
  lamp(3.4, 3.9, 180, 10),
  lamp(0.18, 5, 270, 10),
  lamp(10.2, 3.9, 180, 10),
  ...[
    [1.5, 5.15],
    [1.5, 5.43],
    [1.5, 5.71],
    [11.5, 5.15],
    [11.5, 5.43],
    [11.5, 5.71],
  ].map(([x, y]) => wooden(x, y, 0, [0.85, 0.3], 'Ступени к двери, пять футов')),
  ...VATS.map(([x, y], i): Item => [
    'D:barrel_3b',
    x,
    y,
    i * 40,
    { name: i === 3 ? 'Треснувший чан' : 'Чан с отравленным вином', z: 3, size: [1.55, 1.55], ft: 2 },
  ]),
  ...VATS.slice(0, 3).map(([x, y]): Item => ['B:Bed_Floor_02', x, y + 0.4, 90, { ...flat('Люк в крышке: внизу вино', [0.3, 0.42]), z: 4, tint: '#4a1628' }]),
  bottle(3.3, 7.3, 200, 'Бутыль с ядом'),
  ...Array.from({ length: 6 }, (_, i): Item => {
    const [ref, x, y, rot, look] = wooden(6.5, 5.17 + i * 0.33, 0, [0.88, 0.36], 'Лестница вниз, в зал')
    return [ref, x, y, rot, { ...look, tint: tone(105 + i * 25) } as Look]
  }),
  lamp(2.4, 7.84, 180, 10),
  lamp(10.4, 7.84, 180, 10),
  // W16
  // в проёме виден только верх фургона
  ['B:Bed_Floor_03', 14, 3, 0, { ...flat('Фургон внизу', [1.35, 1.85]), tint: '#8a8580' }],
  ...[2.55, 3.35].map((y): Item => ['A:barrel_04b', 14, y, 0, { ...flat('Бочка в фургоне', [0.78, 0.55]), z: 2, tint: '#8a8580' }]),
  ['A:crane_02', 14, 1.45, 180, { ...tall('Лебёдка с крюком', [0.95, 2.6]), move: false, z: 5 }],
  ...[
    [13, 2],
    [15, 2],
    [13, 4],
    [15, 4],
  ].map(([x, y]) => post(x, y, 0.28, 'Столб у проёма')),
  crate(15.6, 4.5, 12, 'Ящик', 0.55),
  crate(12.4, 1.4, 350, 'Ящик', 0.5),
  litter(13.6, 4.5, 60, 0.5, 'Мокрые листья'),
  lamp(15.82, 2.5, 90, 14),
  // башенки
  ...coil(0, 268, 225, 80),
  ...slide(180, -88, 235, 90),
  ...poles,
  ...YARD.slice(2),
]
export const ITEMS: Record<string, Item[]> = { [CELLAR]: COLD, [GROUND]: FIRST, [UPPER]: TOP }
