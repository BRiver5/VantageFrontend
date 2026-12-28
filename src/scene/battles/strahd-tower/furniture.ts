/** Обстановка башни ван Рихтена по областям V1–V7. 0° – спинка вверх, 90 – вправо, 180 – вниз, 270 – влево. */
import { read, type XY } from '../frost-dougan/place'
import type { Item, Look } from '../plan'
import { bed, bush, candle, crate, flat, litter, mist, rug, small, steps, tall, tree, waist, web } from '../strahd-village/kit'
import { ABOVE, CAUSEWAY, FOURTH, GROUND, SECOND, SHORE, THIRD, WAGON } from './place'

// ─── остров ───
const reed = (x: number, y: number, i: number): Item => [
  `D:reeds_${(i % 6) + 1}a`,
  x,
  y,
  (i * 73) % 360,
  { ...flat('Камыш'), z: 3, scale: 0.9 + (i % 3) * 0.15, tint: '#b9b48c' },
]
const shore = read(SHORE)
const REEDS: Item[] = [
  ...shore
    .filter((_, i) => i % Math.ceil(shore.length / 34) === 0)
    .filter(([x, y]) => !(x > 13 && y > 11))
    .map(([x, y], i) => reed(x * 1.02 + ((i % 3) - 1) * 0.3, y + (i % 2) * 0.3, i)),
  ...read(CAUSEWAY)
    .filter(([x], i) => i % 3 === 0 && x > 20 && x < 52)
    .map(([x, y], i) => reed(x, y + (i % 2 ? 2.4 : -2.4), i + 2)),
]
const shrub = (x: number, y: number, d: number, kind: string): Item => {
  const [ref, , , rot, look] = bush(x, y, d, kind)
  return [ref, x, y, rot, { ...look, tint: '#c9a56a' }]
}
const TREES: Item[] = [
  tree('01', -11.6, -4.6, 20, 3.4),
  tree('02', 10.8, -8.6, 140, 3.2),
  tree('01', 12.4, 4.4, 250, 2.8),
  tree('02', -9.6, 14.6, 80, 3),
  tree('01', 57.2, -11.6, 10, 3.6),
  tree('02', 57.4, -4.6, 100, 3.4),
  tree('01', 57.3, 4.6, 200, 3.2),
  tree('02', 57.2, 21.6, 300, 3.6),
  tree('01', 57, 25.6, 60, 3),
  ...(
    [
      [-9.6, -8.4, 1.7],
      [-5.4, -10.6, 1.4],
      [1.8, -8.4, 1.5],
      [3.6, -11, 1.8],
      [8, -5.4, 1.5],
      [8.6, 0.6, 1.7],
      [10.4, -2.2, 1.3],
      [7.6, 5.2, 1.4],
      [11.4, 9.4, 1.6],
      [-11.4, 2.4, 1.6],
      [-10.8, 8.2, 1.3],
      [-7.2, 12.8, 1.8],
      [-2.8, 17.4, 1.5],
      [3.4, 18.2, 1.8],
      [8.6, 18.4, 1.3],
      [57.6, 9.4, 1.5],
      [57.2, -8.2, 1.7],
    ] as [number, number, number][]
  ).map(([x, y, d], i) => shrub(x, y, d, i % 2 ? '07' : '05')),
]
const FOG: Item[] = [
  mist(-14, 16, 20, 6),
  mist(-14, -11, 80, 6),
  mist(24, 8, 190, 7),
  mist(24, 24, 30, 6),
  mist(41, 21, 200, 7),
  mist(44, 6, 60, 6),
  mist(16, -10, 10, 6),
]
const rock = (x: number, y: number, rot: number, d: number): Item => [
  rot % 2 ? 'S:rock_stone_38' : 'S:rock_stone_32',
  x,
  y,
  rot,
  { name: 'Мшистый камень', ft: 2, z: 2, size: [d, d], tint: '#a9b096' },
]
const rubble = (x: number, y: number, rot: number, scale = 0.7): Item => [
  'I:rubble_bricks_2a',
  x,
  y,
  rot,
  { ...flat('Обломки кладки'), z: 2, scale: scale * 1.4, tint: '#a8a49a' },
]
const beam = (x: number, y: number, rot: number, n = '1b', scale = 0.7): Item => [`D:broken_beam_${n}`, x, y, rot, { ...flat('Упавшая балка'), z: 2, scale }]
const plank = (x: number, y: number, rot: number, n = 1): Item => [`B:Broken_Plank_0${n}`, x, y, rot, { ...flat('Гнилая доска'), z: 2, scale: 0.8 }]

// ─── V3 ───
const POSTS: XY[] = [
  [-6.9, 3.3], [-6.9, 0.6], [-6.9, -2.2], [-6.9, -4.9], [-5.2, -6.9], [-3, -6.9], [-0.8, -6.9], [-5.15, 3.3], [-5.15, 0.6], [-5.15, -2.2], [-0.8, -5.25],
] // prettier-ignore
const post = ([x, y]: XY): Item => ['B:Pillar_Wood_Round_01', x, y, 0, { name: 'Стойка лесов', ft: 20, z: 4, size: [0.32, 0.32] }]
const ladder = (x: number, y: number, name: string): Item => ['D:ladder_3aa', x, y, 0, { ...flat(name), z: 4, size: [0.8, 1.7] }]
const [UP_1, UP_2]: XY[] = [
  [-6.05, 2.3],
  [-2.75, -6.05],
]

// ─── V1: вещи охотницы; +x – к козлам ───
const inCart = (ref: string, x: number, y: number, rot: number, look: Look): Item => [ref, WAGON[0] + x, WAGON[1] + y, rot, look]
const CART: Item[] = [
  inCart('M:caravan_undercarriage_1b', 0, 0, 90, { ...flat('Позолоченные колёса', [3.75, 3.9]), z: 0, tint: '#f0cf72' }),
  inCart('M:caravan_top_1b', 0, 0, 90, { ...flat('Пол фургона', [2.56, 4.16]), z: 1 }),
  inCart('D:bench_1b', 2.62, 0, 90, { name: 'Козлы', ft: 3, z: 2, size: [1.9, 0.55] }),
  ...(
    [
      [-2.2, -1.42],
      [2.2, -1.42],
      [-2.2, 1.42],
      [2.2, 1.42],
    ] as XY[]
  ).map(([x, y]) => inCart('D:lantern_1c', x, y, 0, { name: 'Медный фонарь', z: 5, scale: 0.6, light: 6, steady: true })),
  inCart('D:hatch_1b', 0.7, 0.1, 0, { ...flat('Люк в днище'), z: 2, scale: 0.75 }),
  inCart('D:bed_5b', 1.45, 0, 180, { name: 'Узкая постель', ft: 2, z: 3, size: [0.85, 1.75] }),
  inCart('D:chest_4aa', -0.1, -0.95, 0, { ...waist('Сундук: пять комплектов одежды'), move: false, scale: 0.55 }),
  inCart('B:Weapons_Axe_08', -1.6, -1.05, 90, small('Боевой топор', 0.9)),
  inCart('B:Weapon_Morningstar_01', -1.6, -0.75, 90, small('Моргенштерн', 0.8)),
  inCart('B:Weapon_Mace', -0.9, -1.05, 90, small('Цеп', 0.8)),
  inCart('B:Weapon_Bolt_01', -0.9, -0.78, 0, small('Посеребрённые болты', 0.35)),
  inCart('B:Cage_Wooden_Small', -1.65, 0.95, 0, { ...waist('Курица в клетке'), move: false, scale: 0.55 }),
  inCart('B:Vase_Small_01', -1.05, 1, 0, { ...small('Серебряный кувшин с яйцами', 0.6), tint: '#dfe6ee' }),
  inCart('D:pot_1a', -0.5, 1, 30, { ...small('Медная посуда', 0.55), tint: '#e0935a' }),
  inCart('D:instrument_1a', 0.15, 1, 80, small('Лира с золотыми струнами', 0.55)),
  inCart('M:mannequin_clothes_3a', 0.75, -0.95, 0, { ...waist('Парики и маска арлекина'), move: false, scale: 0.45 }),
  inCart('D:card_1a', -0.45, 0.62, 20, small('Колода Тарокка', 0.8)),
  inCart('D:paper_1a', -0.15, 0.6, 340, small('Карта Баровии и страница дневника', 0.5)),
  // гирлянды склянок под потолком, проволока к двери
  ...Array.from({ length: 16 }, (_, i) =>
    inCart('D:potion_1x', -1.75 + (i % 8) * 0.42, i < 8 ? -0.42 : 0.38, 0, { name: 'Алхимический огонь', z: 5, scale: 0.65, tint: '#ff9a4a' }),
  ),
]
/** фургон сверху */
const CART_TOP: Item[] = [inCart('M:caravan_1e', 0, 0, 90, { ...flat('Крыша фургона', [2.7, 4.3]), z: 2 })]

// ─── подъёмник ───
const pulleys = (name: string, scale: number): Item[] =>
  [0, 1, 2, 3].map((i): Item => ['D:gear_6a', i % 2 ? 0.7 : -0.7, i > 1 ? 0.7 : -0.7, i * 40, { ...small(name, scale), tint: '#8d8780' }])

const gryphons: Item[] = [135, 225, 315, 45].map((rot, i): Item => {
  const [x, y] = [
    [-4.25, -4.25],
    [4.25, -4.25],
    [4.25, 4.25],
    [-4.25, 4.25],
  ][i]
  return ['D:statue_22b', x, y, rot, { name: 'Мшистый каменный грифон', ft: 5, z: 4, size: [2.1, 1.26], tint: '#a3b08c' }]
})
/** гобелен на стене: rot – куда от стены */
const tapestry = (x: number, y: number, rot: number, n: number): Item => [`B:Banner_Wall_0${n}`, x, y, rot, { name: 'Яркий гобелен', z: 4, size: [1.15, 0.42] }]
const mould = (x: number, y: number, rot: number, w: number): Item => [
  'B:Smoke_06',
  x,
  y,
  rot,
  { ...flat('Маслянистая плесень', [w, w * 0.6]), z: 3, tint: '#3c4a2c' },
]

export const ITEMS: Record<string, Item[]> = {
  [GROUND]: [
    ...TREES,
    ...REEDS,
    ...FOG,
    rock(-7.8, -9.4, 31, 1.2),
    rock(6.4, -8.6, 80, 1),
    rock(9.6, 12.2, 143, 0.9),
    rock(-12.4, 5.4, 210, 1.1),
    rock(-6.4, 16.6, 47, 1.3),
    rock(12.8, 0.4, 118, 1),
    rubble(-8.2, -3.4, 30),
    rubble(-3.6, -8.2, 120),
    rubble(5.9, -3, 200, 0.6),
    plank(-8, 1.9, 60),
    plank(-1.8, -8, 10, 5),
    // V3
    ...POSTS.map(post),
    ladder(...UP_1, 'Лестница на леса'),
    // V1
    ...CART,
    // V2
    steps(0, 6.72, 0, [1.9, 0.5], 'Ступени'),
    steps(0, 7.2, 0, [1.9, 0.5], 'Ступени'),
    ['B:Carpet_Circle_Magic_03', 0, 6.85, 0, { ...flat('Над дверью имя «Хазан», на ней круг из линий и восемь человечков', [1, 1]), z: 3, tint: '#5a5550' }],
    web(-0.65, 5.9, 180, 0.5),
    // V4
    ...pulleys('Шкив с цепью', 0.75),
    crate(3.3, -1.7, 0, 'Пустой старый ящик', 1.3),
    crate(3.45, -0.55, 12, 'Пустой старый ящик', 1.3),
    crate(3.3, 0.6, 35, 'Пустой старый ящик', 1.3),
    crate(3.2, 2.05, 5, 'Пустой старый ящик', 1.3),
    rubble(-3.2, -1.6, 20, 0.8),
    rubble(-3.3, 0.9, 200, 0.9),
    rubble(-1.7, 3.4, 90, 0.7),
    rubble(-2.6, -2.7, 140, 0.6),
    beam(-3.1, -0.4, 80),
    beam(-2.6, 2.7, 50, '4b'),
    beam(-1.3, -3.3, 15, '2b', 0.6),
    plank(-2.2, 0.3, 30),
    plank(-3.4, 2, 100, 5),
    litter(-2.9, 0.2, 60, 0.6, 'Гнилая труха'),
    litter(-1, 3.2, 10, 0.5, 'Гнилая труха'),
    web(1.7, -3.6, 0),
    web(-3.6, -1.7, 270),
    web(3.65, 1.4, 90, 0.6),
  ],
  ...Object.fromEntries(ABOVE.map((on) => [on, [...TREES, ...REEDS, ...CART_TOP]])),
}
ITEMS[SECOND].push(
  ...gryphons,
  ...POSTS.map(post),
  ladder(...UP_1, 'Лестница вниз'),
  ladder(...UP_2, 'Лестница на третий этаж'),
  plank(-6.2, -3.4, 95),
  litter(-4.2, -6.2, 20, 0.5),
  crate(-1.3, -6.4, 10, 'Ящик с ржавыми гвоздями', 0.5),
  ['D:bucket_2a', -6.5, -1, 0, small('Ведро засохшей извёстки', 0.7)],
  ...pulleys('Цепь подъёмника', 0.45),
  web(-2.2, -3.6, 0, 1),
  web(3.7, -2, 90, 1),
  web(2, 3.7, 180, 1),
  web(-3.7, 1.9, 270, 1),
  web(3, 2.9, 135, 0.8),
  litter(-2.7, -1.6, 30),
  litter(2.5, -1.7, 100),
  litter(1.9, 2.5, 200, 0.7),
  litter(-2.2, 2.3, 300, 0.7),
  plank(-3.1, 0.9, 10, 5),
  plank(3.1, 0.7, 70),
  beam(0.4, 3.1, 5, '1b', 0.6),
  beam(-0.6, -2.8, 170, '4b', 0.6),
  ['D:nest_1', 2.6, -2.8, 0, small('Старое гнездо', 0.7)],
)
ITEMS[THIRD].push(
  ladder(...UP_2, 'Лестница вниз'),
  ...pulleys('Цепь подъёмника', 0.45),
  rubble(-3.2, -3.2, 45, 0.7),
  rubble(-2.1, -2.6, 100, 0.8),
  rubble(-3, -1.6, 10, 0.6),
  plank(-4.7, -4.4, 40),
  litter(-2.4, -6.3, 20, 0.5),
  mould(0, -3.7, 0, 2.6),
  mould(3.6, 0, 90, 2.6),
  mould(2.8, 2.8, 135, 2.2),
  mould(-2.7, 2.7, 45, 2.4),
  mould(2.8, -2.8, 45, 2.2),
  mould(-0.6, 3.6, 180, 2),
  litter(2.2, 1.9, 40),
  litter(-2.5, 1.2, 120),
  litter(1.7, -2.2, 260, 0.7),
  beam(-0.4, 2.4, 10, '2b', 0.6),
  beam(2.8, -1.3, 75, '1b', 0.6),
  plank(-1.7, 2.6, 60, 5),
  web(3.7, 2, 90, 0.9),
  web(-2, 3.7, 180, 0.9),
  ['B:Bird_02', -1.4, -3.4, 30, small('Дохлая ворона', 0.8)],
)
ITEMS[FOURTH].push(
  ['D:carpet_16a', -2.6, 0.1, 90, rug('Тёплый ковёр', [2.4, 1.6])],
  ...pulleys('Цепь уходит к балкам', 0.55),
  // стол и стул
  ['D:desk_3a', -3, -2.7, 315, { ...waist('Письменный стол', [1.7, 0.85]), z: 3 }],
  ['D:chair_6a', -2.3, -2, 135, { name: 'Стул', ft: 2, scale: 0.95 }],
  candle(-3.45, -2.3, 10),
  ['D:paper_1a', -2.95, -2.75, 300, { ...small('Чистые листы', 0.6), z: 5 }],
  ['D:book_1a', -2.6, -3.1, 330, { ...small('Книга', 0.7), z: 5 }],
  // постель изголовьем к углу
  bed('D:bed_5c', -2.7, 2.8, 315, [1.3, 2.3], 'Застеленная кровать'),
  // печка с дровами
  ['D:stove_2b', 2.6, -0.1, 90, { ...tall('Железная печка, в ней сожжённые записи', [1.35, 1.2]), light: 10, steady: true }],
  ['I:woodpile_1a', 4, 0, 90, { ...waist('Большая поленница'), size: [1.9, 0.95] }],
  ['D:logs_2', 3.2, 1.15, 20, small('Поленья', 0.9)],
  ['D:broom_5a', 2.7, -1.5, 30, small('Метла', 0.8)],
  ['D:chest_4aa', 2.7, 2.7, 315, { ...waist('Сундук, пахнет лавандой'), move: false, scale: 1 }],
  ['D:flowers_7a', 3.35, 2.2, 0, small('Пучок лаванды', 0.6)],
  ...(
    [
      [-3.75 + 0.95, -3.75 - 0.75, 315, 4],
      [-3.75 - 0.75, -3.75 + 0.95, 315, 1],
      [3.75 - 0.95, -3.75 - 0.75, 45, 2],
      [3.75 + 0.75, -3.75 + 0.95, 45, 3],
      [3.75 + 0.75, 3.75 - 0.95, 135, 4],
      [3.75 - 0.95, 3.75 + 0.75, 135, 5],
      [-3.75 + 0.95, 3.75 + 0.75, 225, 2],
      [-3.75 - 0.75, 3.75 - 0.95, 225, 3],
    ] as [number, number, number, number][]
  ).map(([x, y, rot, n]) => tapestry(x * 0.965, y * 0.965, rot + 180, n)),
  ['D:side_table_1a', -4.9, 0.7, 90, { ...waist('Столик у окна'), move: false, scale: 0.6 }],
  ['D:candle_2', -4.9, 0.7, 0, { ...small('Огарок', 0.7), z: 5 }],
  ['B:Shoes_01', -1.5, 3.7, 40, small('Сапоги', 0.7)],
  ['D:bucket_2b', 3.3, -2.4, 0, { ...waist('Ведро с золой'), move: false, scale: 0.75 }],
  ['I:water_basin_1a', 0.8, 5.5, 0, { ...waist('Умывальный таз'), move: false, scale: 0.7 }],
)
