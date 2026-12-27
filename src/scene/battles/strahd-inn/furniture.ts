/** Обстановка «Синей Воды» по областям N2a–N2q. 0° – спинка вверх, 90 – вправо, 180 – вниз, 270 – влево. */
import { chimney } from '../alley/houses'
import type { Item } from '../plan'
import { flat, lamp, mist, rug, small, steps, tall, tree, waist, web } from '../strahd-village/kit'
import { RIDGES } from './place'

const wooden = (...a: Parameters<typeof steps>): Item => {
  const [ref, x, y, rot, look] = steps(...a)
  return [ref, x, y, rot, { ...look, tint: '#c08a58' }]
}
const seat = (x: number, y: number, rot: number): Item => ['D:chair_6a', x, y, rot, { name: 'Стул', ft: 2, scale: 0.6 }]
const lantern = (x: number, y: number, light = 12, name = 'Фонарь'): Item => [
  'D:lantern_1c',
  x,
  y,
  0,
  { name, z: 5, scale: 0.7, ...(light && { light, steady: true }) },
]
const barrel = (x: number, y: number, name: string, size = 0.62): Item => ['I:barrel_4d', x, y, 0, { ...waist(name), size: [size, size] }]
const chest = (x: number, y: number, rot: number, name = 'Сундук'): Item => ['D:chest_4aa', x, y, rot, { ...waist(name), move: false, scale: 0.5 }]
const hay = (x: number, y: number, rot: number, scale = 0.7): Item => ['S:hay_stack_01', x, y, rot, { ...waist('Сено'), scale }]
const bed = (x: number, y: number, rot: number, ref = 'D:bed_5a', name = 'Кровать с волчьей шкурой', size: [number, number] = [0.8, 1.37]): Item => [
  ref,
  x,
  y,
  rot,
  { name, ft: 2, size },
]
const wardrobe = (x: number, y: number, rot: number): Item => ['D:armoire_1a', x, y, rot, { ...tall('Чёрный гардероб'), scale: 0.55 }]
const head = (x: number, y: number, rot: number): Item => ['D:mounted_head_4a', x, y, rot, { name: 'Волчья голова на доске', z: 5, scale: 0.55 }]
const well: Item[] = [
  ['D:altar_5ba', 15.6, 8.6, 0, { ...waist('Колодец во мху, 40 футов'), size: [1.05, 1.05] }],
  ['D:ShadowFullCircleLarge100', 15.6, 8.6, 0, { ...flat('Вода внизу', [0.85, 0.85]), z: 4 }],
]
const YARD: Item[] = [
  tree('07', 19.8, 1.4, 20, 2.6),
  tree('11', -2.4, 0.4, 130, 2.4),
  mist(-2.2, 12.4, 0, 4),
  mist(19.6, 12.4, 160, 4),
  ['S:bush_07a', 1.6, -2, 0, { name: 'Куст', ft: 5, z: 5, size: [1.8, 1.8] }],
  ['S:bush_07a', 9.4, 13, 80, { name: 'Куст', ft: 5, z: 5, size: [1.7, 1.7] }],
]

/** столы зала; сверху их видно тусклее */
const tables = (tint?: string): Item[] => {
  const dim = tint ? { tint } : {}
  const at = (it: Item): Item => [it[0], it[1], it[2], it[3], { ...it[4], ...dim }]
  const all: Item[] = [
    ['D:table_10a', 10.6, 2.05, 0, { ...waist('Длинный стол'), scale: 0.85 }],
    ...[10.15, 11.05].flatMap((x): Item[] => [seat(x, 1.4, 0), seat(x, 2.72, 180)]),
    seat(9.55, 2.05, 270),
    seat(11.65, 2.05, 90),
    ['D:table_round_3b', 11, 4, 0, { ...waist('Круглый стол'), scale: 0.62 }],
    ...[270, 342, 54, 126, 198].map((a) => seat(11 + 0.76 * Math.cos((a * Math.PI) / 180), 4 + 0.76 * Math.sin((a * Math.PI) / 180), a + 90)),
    ['D:table_round_3b', 10.95, 6, 0, { ...waist('Круглый стол'), scale: 0.62 }],
    ...[300, 12, 84, 156, 228].map((a) => seat(10.95 + 0.76 * Math.cos((a * Math.PI) / 180), 6 + 0.76 * Math.sin((a * Math.PI) / 180), a + 90)),
    ...[2.5, 4.5, 7.4].flatMap((y): Item[] => [
      ['D:table_2a', 12.62, y, 0, { ...waist('Столик у стены'), scale: 0.62 }],
      seat(12.62, y - 0.47, 0),
      seat(12.62, y + 0.47, 180),
    ]),
  ]
  return all.map(at)
}
const stairs = (n: number): Item[] => Array.from({ length: n }, (_, i): Item => wooden(9.5 + i, 0.5, 90, [0.9, 1], 'Лестница на балкон'))
const outside: Item[] = [0.5, 1.5, 2.5].map((y) => wooden(13.5, y, 0, [0.9, 1], 'Наружная лестница'))

export const GROUND_ITEMS: Item[] = [
  ...YARD,
  ...well,
  ...[
    [15, 4.1],
    [16.85, 4.1],
    [16.85, 8],
    [7.15, 9.85],
    [9, 9.85],
    [11, 9.85],
    [13, 9.85],
    [15, 9.85],
    [16.85, 9.85],
  ].map(([x, y]): Item => ['I:pillar_wood_2f', x, y, 0, { name: 'Столб верхнего этажа', ft: 15, size: [0.34, 0.34], move: true }]),
  steps(4.55, 1.4, 90, [0.8, 0.8], 'Крыльцо кухни'),
  steps(14.55, 6, 90, [1.6, 0.9], 'Крыльцо'),
  steps(6.05, 8.5, 0, [1.4, 0.8], 'Крыльцо кладовой'),
  ['B:Shop_Sign', 14.35, 4.75, 0, { name: 'Вывеска: синий водопад', z: 5, scale: 0.7, tint: '#6fa8dc' }],
  lamp(14.2, 7.3, 90, 15),
  ['D:bucket_2a', 16.4, 9.1, 0, small('Ведро', 0.7)],
  // зал: стойка, фонари, плащи и волчьи головы
  ...tables(),
  ['D:table_10a', 11, 8.05, 90, { ...waist('Стол в эркере'), scale: 0.8 }],
  ...[7.6, 8.5].flatMap((y): Item[] => [seat(10.33, y, 270), seat(11.67, y, 90)]),
  ...[4.9, 6.1, 7.3].map((y): Item => ['B:Narrow_Table', 9.08, y, 90, { ...waist('Стойка'), scale: 0.55 }]),
  ...[4.6, 5.15, 5.7, 6.25, 6.8, 7.35, 7.8].map((y): Item => ['D:stool_3a', 9.6, y, 0, { name: 'Табурет', ft: 2, size: [0.34, 0.34] }]),
  lantern(9.08, 4.7, 0),
  lantern(9.08, 6.6, 12),
  lantern(10.6, 2.05, 9),
  lantern(11, 4, 12),
  lantern(10.95, 6, 0),
  lantern(11, 8.05, 8),
  ['D:mug_1a', 9.1, 5.6, 40, small('Кружка', 0.8)],
  ['D:mug_1a', 11.2, 6.2, 100, small('Кружка', 0.8)],
  ['D:mug_1a', 10.8, 3.8, 200, small('Кружка', 0.8)],
  ['D:plate_1a', 10.2, 2.1, 0, small('Волчий стейк', 0.8)],
  ['D:plate_1a', 11, 1.95, 0, small('Суп с хлебом', 0.8)],
  ['B:Cloth_Hook_Hanging_02', 13.3, 5.16, 90, { name: 'Мокрые плащи', z: 5, scale: 0.8 }],
  ['B:Cloth_Hook_Hanging_01', 13.7, 5.16, 90, { name: 'Мокрые плащи', z: 5, scale: 0.8 }],
  ['B:Cloth_Hook_Hanging_01', 13.4, 6.84, 270, { name: 'Мокрые плащи', z: 5, scale: 0.8 }],
  head(12.8, 1.5, 90),
  head(12.8, 3.5, 90),
  head(9.2, 1.75, 270),
  head(12.8, 5.5 - 0.55 - 1.2, 90),
  ...stairs(3),
  ...outside,
  // N2d: три бочки в нишах за занавесями и двенадцать пустых, одна на одной
  ...[5.5, 6.5, 7.5].flatMap((y): Item[] => [
    ['B:Barrel_Side', 7.55, y, 90, { ...waist('Винная бочка с латунным краном, пуста на три четверти'), scale: 0.68 }],
    ['I:curtain_rail_1a', 7.02, y, 90, { ...flat('Красная занавесь'), z: 5, size: [0.9, 0.18], tint: '#b03a3a' }],
  ]),
  ...[3.45, 4.05, 4.65].flatMap((y) => [7.05, 7.65].map((x) => barrel(x, y, 'Две пустые бочки, одна на другой', 0.56))),
  lamp(6.16, 5.6, 270, 10),
  // N2e
  ['B:Simple_Fireplace_03', 6.5, 0.38, 0, { ...tall('Очаг'), scale: 0.62, light: 14, steady: true }],
  ['B:Pot_Soup', 6.5, 0.72, 0, { ...small('Котёл с супом'), scale: 0.6 }],
  ['D:table_10a', 6.95, 1.6, 0, { ...waist('Сосновый стол'), scale: 0.75 }],
  lantern(6.6, 1.55, 14),
  ['D:cutting_board_1a', 7.3, 1.6, 20, small('Разделочная доска', 0.7)],
  ['D:pot_5b', 7, 1.45, 0, small('Горшок', 0.8)],
  ['D:shelf_4a', 8.76, 1.3, 90, tall('Буфет с посудой', [1.6, 0.34])],
  ['D:plate_1a', 8.76, 1, 0, small('Посуда', 0.8)],
  ['D:pot_2a', 8.76, 1.6, 0, small('Посуда', 0.6)],
  barrel(5.35, 0.36, 'Бочонок муки', 0.5),
  // дверь на лестницу: полка прикрывает её, но не держит
  ['D:shelf_4a', 5.5, 2.84, 180, { name: 'Полка с приправами', z: 3, size: [0.85, 0.18] }],
  wooden(5.5, 3.95, 180, [0.9, 0.9], 'Тайная лестница'),
  wooden(5.5, 4.6, 180, [0.9, 0.7], 'Тайная лестница'),
  // N2f, N2g
  hay(0.6, 2.7, 0),
  hay(1.4, 2.5, 90, 0.55),
  hay(4.5, 7.4, 0, 0.6),
  hay(0.6, 7.3, 0, 0.55),
  hay(1.5, 7.2, 90),
  hay(3.5, 7.4, 180, 0.55),
  ...(
    [
      [1.6, 3.6],
      [0.45, 6.4],
      [3.45, 6.4],
    ] as const
  ).map(([x, y]): Item => ['D:trough_1a', x, y, 90, { ...waist('Поилка'), move: false, scale: 0.3 }]),
  ['B:Horse_02', 4.05, 3, 80, { name: 'Друсилла, серая кобыла Риктавио', z: 3, ft: 5, move: true, scale: 0.5, tint: '#b8bcc4' }],
  ['D:trough_1a', 3.3, 2.5, 90, { ...waist('Поилка'), move: false, scale: 0.3 }],
  ['D:ladder_1aa', 3.4, 5.5, 0, { ...flat('Лестница на сеновал'), z: 2, size: [0.55, 0.9] }],
  lamp(2.95, 4.15, 0, 12),
  ['D:chest_4aa', 5.5, 6.6, 180, { ...waist('Сундук: молоток, дюжина подков, гвозди'), move: false, scale: 0.55 }],
  ['D:clothing_rubble_1a', 5.75, 5.35, 0, { name: 'Сёдла и упряжь на двух лошадей', z: 3, scale: 0.45, tint: '#8a5a3a' }],
]

export const UPPER_ITEMS: Item[] = [
  ...YARD,
  ...tables('#8a8078'),
  ['I:curtain_rail_1a', 5.16, 3.5, 90, { ...flat('Карниз со шторой'), z: 5, size: [0.9, 0.18], tint: '#7a3a3a' }],
  ...stairs(3),
  ...outside,
  // N2h
  lamp(4.84, 5.4, 90, 14),
  hay(0.6, 3.4, 90, 0.6),
  hay(1.7, 3.45, 80, 0.65),
  hay(3, 3.4, 100, 0.6),
  hay(0.7, 6.55, 90, 0.6),
  hay(2, 6.5, 270, 0.65),
  hay(3.1, 6.55, 90, 0.6),
  hay(4.4, 6.4, 0, 0.65),
  chest(4.55, 4.75, 90, 'Запертый сундук под сеном'),
  ['S:hay_stack_02', 4.5, 4.8, 60, { ...flat('Сено'), z: 4, scale: 0.4 }],
  ['D:pitchfork_1a', 3.6, 6.2, 60, { ...flat('Вилы'), scale: 0.6 }],
  ['D:pitchfork_1a', 1.4, 3.6, 130, { ...flat('Вилы'), scale: 0.6 }],
  ['D:pitchfork_1a', 4.1, 3.9, 20, { ...flat('Вилы'), scale: 0.6 }],
  ['D:ladder_1aa', 3.4, 5.5, 0, { ...flat('Лестница в конюшню'), z: 2, size: [0.55, 0.9] }],
  ...(
    [
      [0.5, 4.08, 90],
      [1.2, 4.05, 200],
      [2.2, 4.08, 160],
      [3.04, 4.5, 80],
      [0.8, 5.95, 20],
      [1.7, 5.95, 340],
      [2.6, 6, 10],
      [4.2, 3.3, 45],
      [4.7, 5.6, 300],
      [2.4, 3.3, 250],
    ] as const
  ).map(([x, y, rot]): Item => ['B:Bird_02', x, y, rot, { name: 'Ворон', z: 5, scale: 0.8, tint: '#34343c' }]),
  // N2p
  ['B:Simple_Fireplace_03', 6.5, 0.38, 0, { ...tall('Камин'), scale: 0.62, light: 12, steady: true }],
  ['D:bigbed_3a', 5.78, 2.1, 270, { name: 'Большая кровать с красным балдахином', ft: 3, scale: 0.55 }],
  ['D:side_table_1a', 5.35, 1.35, 0, { ...waist('Столик'), scale: 0.5 }],
  ['D:side_table_1a', 5.35, 2.85, 0, { ...waist('Столик'), scale: 0.5 }],
  lantern(5.35, 2.85, 10, 'Лампа'),
  wardrobe(6.4, 3.72, 180),
  ['B:Banner_Wall_01', 7.86, 2, 90, { name: 'Гобелен: горная долина', z: 4, size: [1.5, 0.19] }],
  ['D:carpet_16a', 7, 2.1, 0, rug('Ковёр', [0.9, 1.5])],
  // N2i
  wooden(5.5, 4.55, 180, [0.9, 0.9], 'Тайная лестница'),
  wooden(5.5, 5.5, 180, [0.9, 1], 'Тайная лестница'),
  wooden(5.5, 6.5, 180, [0.9, 1], 'Тайная лестница'),
  web(7.75, 7.8, 180, 0.5),
  // N2o: две кроватки, раскрашенный ящик Блинского
  bed(6.75, 4.42, 270, 'D:bed_5c', 'Кроватка', [0.62, 1.06]),
  bed(6.75, 6.58, 270, 'D:bed_5c', 'Кроватка', [0.62, 1.06]),
  ['D:chest_5aa', 6.38, 5.5, 270, { ...waist('Раскрашенный ящик с игрушками Блинского'), move: false, scale: 0.55, tint: '#ffb070' }],
  ['B:Horse_01', 7.15, 5.3, 30, { name: 'Деревянная лошадка', z: 2, scale: 0.13 }],
  ['D:body_1a', 7.05, 5.8, 70, { name: 'Кукла-вампир', z: 2, size: [0.12, 0.3] }],
  ['D:pot_1a', 7.45, 5.05, 0, { name: 'Волчок', z: 2, scale: 0.6 }],
  lamp(7.4, 4.16, 0, 9),
  // балконы
  lamp(8.16, 3, 270, 12),
  lamp(8.16, 6.6, 270, 10),
  lamp(13.84, 6.5, 90, 10),
  head(8.2, 1.9, 270),
  head(8.2, 4.3, 270),
  // N2n
  bed(7.5, 8.82, 0),
  chest(7.35, 9.76, 0, 'Дорожный сундук'),
  wardrobe(8.72, 8.75, 90),
  ['D:desk_3a', 8.68, 9.55, 90, { ...waist('Письменный стол'), scale: 0.45 }],
  seat(8.25, 9.55, 270),
  ['D:book_1a', 8.7, 9.65, 20, small('Тетрадь в красной обложке', 0.8)],
  lantern(8.7, 9.3, 10, 'Масляная лампа'),
  // N2m
  ...[9.6, 10.6, 11.6, 12.55].flatMap((x): Item[] => [bed(x, 8.82, 0, 'D:bed_5a', 'Кровать с соломенным матрасом'), chest(x, 9.72, 180)]),
  ['D:table_2a', 13.4, 9.35, 0, { ...waist('Стол'), scale: 0.7 }],
  seat(12.98, 9.35, 270),
  seat(13.4, 9.75, 180),
  lantern(13.4, 9.35, 14, 'Масляная лампа'),
  // N2l
  ...[4, 7].flatMap((y): Item[] => [
    bed(16.2, y + 0.55, 90),
    bed(16.2, y + 2.45, 90),
    chest(15.3, y + 0.55, 90),
    chest(15.3, y + 2.45, 90),
    ['D:side_table_1a', 16.66, y + 1.5, 90, { ...waist('Стол под окном'), scale: 0.75 }],
    lantern(16.66, y + 1.5, 12, 'Лампа'),
  ]),
  wardrobe(14.34, 4.6, 270),
  wardrobe(14.34, 6.45, 270),
  wardrobe(14.34, 8.6, 270),
  wardrobe(14.34, 9.5, 270),
]

export const ATTIC_ITEMS: Item[] = [
  ...YARD,
  ...RIDGES,
  chimney(6.5, 0.1),
  chimney(16.05, 7),
  ...(
    [
      [6.55, 1.65, 0],
      [7.45, 2.45, 90],
      [6.55, 4.55, 200],
      [7.45, 5.45, 300],
    ] as const
  ).map(([x, y, rot]): Item => ['D:nest_3', x, y, rot, { name: 'Соломенное гнездо размером с человека', z: 2, scale: 0.27 }]),
  ['D:chest_3a', 7.5, 7.6, 180, { ...waist('Железный сундук, заперт'), move: false, scale: 0.6 }],
  ['D:feather_1a', 6.45, 7.72, 40, { ...flat('Чёрное перо'), scale: 0.7 }],
  ['D:feather_1a', 7, 3.3, 200, { ...flat('Чёрное перо'), scale: 0.6 }],
  web(6.3, 1.3, 0, 0.5),
  web(7.75, 1.25, 90, 0.5),
  ...(
    [
      [3, 5, 90],
      [9, 4.2, 200],
      [9, 8.8, 160],
      [12.4, 7, 20],
      [14, 7, 340],
    ] as const
  ).map(([x, y, rot]): Item => ['B:Bird_02', x, y, rot, { name: 'Ворон', z: 5, scale: 1, tint: '#34343c' }]),
]
