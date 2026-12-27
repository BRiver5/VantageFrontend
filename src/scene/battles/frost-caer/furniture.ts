/**
 * Обстановка замка по описаниям C1–C24. 0° — спинка вверх, 90 — вправо, 180 — вниз, 270 — влево.
 */
import type { Item, Look } from '../plan'
import { polarXY, R, TOWERS, under, type Tower } from './place'

const flat = (name: string, more: Look = {}): Look => ({ name, flat: true, z: 1, ...more })
const rug = (name = 'Ковёр', more: Look = {}): Look => ({ name, flat: true, z: 0, ...more })
const small = (name: string, more: Look = {}): Look => ({ name, z: 4, ...more })
const waist = (name: string, more: Look = {}): Look => ({ name, ft: 3, move: true, ...more })
const tall = (name: string, more: Look = {}): Look => ({ name, ft: 7, move: true, ...more })
const seat = (name = 'Стул', more: Look = {}): Look => ({ name, ft: 2, ...more })

const torch = (x: number, y: number, rot: number, light = 15): Item => ['B:Torch_Wall_01', x, y, rot + 90, { name: 'Факел', z: 5, light, steady: true }]
const chair = (x: number, y: number, rot: number, ref = 'D:chair_2a'): Item => [ref, x, y, rot, seat()]
const barrel = (x: number, y: number, name = 'Бочка'): Item => ['I:barrel_3a', x, y, 0, waist(name)]
const crate = (n: number, x: number, y: number, rot = 0, name = 'Ящик'): Item => [`I:crate_${n}a`, x, y, rot, waist(name, { scale: 1.2 })]
const hearth = (x: number, y: number, rot: number, light = 15): Item => [
  'D:fireplace_4b',
  x,
  y,
  rot,
  tall(light ? 'Камин' : 'Потемневший камин, из него дует', { size: [1.7, 1.05], ...(light ? { light, steady: true } : { tint: '#5d5a5a' }) }),
]
const tapestry = (n: number, x: number, y: number, rot: number, name = 'Гобелен'): Item => [
  `B:Banner_Wall_0${n}`,
  x,
  y,
  rot,
  flat(name, { size: [1.7, 0.45], z: 4 }),
]
const cot = (x: number, y: number, rot: number, n = 0): Item[] => [
  ['B:Bed_Cot_01', x, y, rot, { name: 'Кровать', ft: 2, size: [0.9, 1.75], z: 2 }],
  [
    `B:Blanket_Animal_Hide_0${(n % 2) + 1}`,
    x - 0.25 * Math.sin((rot * Math.PI) / 180),
    y + 0.25 * Math.cos((rot * Math.PI) / 180),
    rot,
    small('Меховая шкура', { size: [0.95, 1.1], z: 3 }),
  ],
]
const firewood = (x: number, y: number, rot = 0): Item => ['I:firewood_2a', x, y, rot, waist('Колотые брёвна', { scale: 1.3 })]

/** казарма в башне: шесть кроватей изголовьями к стене, жаровня посередине, сундуки между */
const barracks = (t: Tower): Item[] => [
  ...t.beds.flatMap((a, i) => cot(...polarXY(t, 3.3, a), a + 90, i)),
  ...t.chests.map((a): Item => ['D:chest_4ba', ...polarXY(t, 3.75, a), a + 90, waist('Сундук с тёплой одеждой', { scale: 1.2 })]),
  ['B:Light_Brazier_04', t.x, t.y, 0, { name: 'Медная жаровня с мехами', ft: 3, move: true, light: 20, steady: true, scale: 1.1 }],
]

const sled = (x: number, y: number): Item[] => [
  ['D:bench_1b', x, y - 0.32, 0, { name: 'Полоз нарт', size: [2.3, 0.22], z: 2 }],
  ['D:bench_1b', x, y + 0.32, 0, { name: 'Полоз нарт', size: [2.3, 0.22], z: 2 }],
  ['B:Crate_Mid_01', x + 0.35, y, 0, { name: 'Ездовые нарты', size: [1.3, 0.8], ft: 2, z: 3 }],
]
/** следы: у нужника их больше всего */
const prints = (pts: string): Item[] => {
  const p = pts.split(' ').map((t) => t.split(',').map(Number))
  return p.slice(1).flatMap(([x, y], i) => {
    const [a, b] = p[i]
    const d = Math.hypot(x - a, y - b)
    const [ux, uy] = [(x - a) / d, (y - b) / d]
    return Array.from({ length: Math.round(d / 0.45) }, (_, k): Item => {
      const s = k % 2 ? 0.13 : -0.13
      return [
        'D:ShadowFullCircleVSmall30',
        a + ux * k * 0.45 - uy * s,
        b + uy * k * 0.45 + ux * s,
        (Math.atan2(uy, ux) * 180) / Math.PI + 90,
        flat('След', { size: [0.2, 0.36] }),
      ]
    })
  })
}
const deep = (ref: string, u: number, v: number, rot: number, look: Look): Item => [ref, ...under([u, v]), rot, look]

const TABLES = [20.75, 22, 23.25]

export const GROUND_ITEMS: Item[] = [
  ...Object.values(TOWERS).flatMap(barracks),
  ['B:Hatch_02', 8.7, 4.8, 0, { name: 'Каменный люк в цистерну', z: 1, flat: true, tint: '#aab2bd' }],
  tapestry(5, ...polarXY(TOWERS.nw, R - 0.42, -13), 77, 'Полотнище над потайной дверью'),
  tapestry(5, 13.42, 5.85, 270, 'Гобелен над потайной дверью'),

  // двор
  ['B:Merchant_Stall_Small_Base_01', 14.7, 13, 90, waist('Пустой прилавок', { size: [0.95, 1.3] })],
  ['B:Merchant_Stall_Small_Roof_01', 17.9, 13, 90, waist('Пустой прилавок, навес порван', { size: [0.95, 2.2] })],
  ['D:toilet_1a', 9.55, 11.75, 340, seat('Доска с дырой')],
  barrel(33.3, 11.9),
  barrel(33.9, 12.4),
  firewood(33, 16, 20),
  torch(20.6, 12.05, 180, 10),
  torch(23.4, 12.05, 180, 10),
  torch(18.6, 19.68, 0, 10),
  torch(25.4, 19.68, 0, 10),
  torch(18.8, 24.72, 180, 5),
  torch(25.2, 24.72, 180, 5),
  ...prints('21,20 18,16.5 14,14.2 11.6,12'),
  ...prints('20.6,12.8 16,14.6 11.7,12.2'),
  ...prints('13.7,17.4 12.8,15 11.5,12.3'),
  ...prints('11,10.4 11.4,11.7'),
  ...prints('12.4,16.6 11.6,16'),
  ...prints('23,19 27,16.2'),
  ...prints('30.4,17.6 27.4,15.6'),
  ...prints('23,13 30,16 32.2,12.8 33,10.4'),
  // снаружи
  ['S:tree_snow_10', 2.4, 28.6, 0, { name: 'Ель в снегу', size: [2.6, 2.6], ft: 5, z: 5 }],
  ['S:tree_snow_12', 41.4, 27.4, 60, { name: 'Ель в снегу', size: [2.4, 2.4], ft: 5, z: 5 }],
  ['S:tree_snow_06', 43.6, 17, 20, { name: 'Ель в снегу', size: [2.4, 2.4], ft: 5, z: 5 }],
  ['S:tree_snow_08', 1.4, 16.4, 110, { name: 'Ель в снегу', size: [2.2, 2.2], ft: 5, z: 5 }],
  ['S:dead_snow_tree_07', 35, 30.6, 40, { name: 'Дерево', size: [3, 3], ft: 5, z: 5 }],

  // псарня: нарты у стены, упряжь на крюках, подстилка
  ...sled(26.4, 14),
  ['B:Blanket_Animal_Hide_02', 28.3, 13.4, 20, flat('Подстилка', { scale: 1.2 })],
  ['B:Blanket_Animal_Hide_01', 29.2, 12.6, 80, flat('Подстилка')],
  ['B:Chain_01', 25.3, 12.3, 90, small('Упряжь и поводья')],
  ['B:Bowl', 27.6, 12.4, 0, small('Миска')],

  // большой зал
  ...TABLES.flatMap((x, i): Item[] => [
    ['B:Table_Wooden_Long_02', x, 8.5, 90, waist('Длинный стол', { size: [3.6, 0.78] })],
    ['I:food_plate_4a', x, 7.3 + i * 0.4, 30, small('Грязная тарелка')],
    ['I:mug_side_1a', x + 0.15, 8.4, 60 * i, small('Опрокинутая кружка')],
    ['B:Bowl', x - 0.1, 9 + i * 0.2, 0, small('Грязная миска')],
    ['I:food_plate_4a', x + 0.05, 9.8 - i * 0.2, 200, small('Грязная тарелка')],
  ]),
  ['D:chandelier_2aa', 22, 6.5, 0, { name: 'Канделябр, горит каждая пятая свеча', scale: 0.7, z: 6, light: 15, steady: true }],
  ['D:chandelier_2aa', 22, 10.6, 0, { name: 'Канделябр, горит каждая пятая свеча', scale: 0.7, z: 6, light: 10, steady: true }],
  tapestry(1, 22, 2.75, 0, 'Знамя: сторожевая башня и красная рыба на синем'),
  ['D:bench_1b', 20.7, 11, 0, small('Засов ворот', { size: [1.9, 0.25] })],

  // гостиная спикера
  hearth(13.95, 9.6, 270),
  ['D:carpet_6a', 15.6, 9.5, 90, rug('Ковёр', { size: [2.3, 2.9] })],
  ['D:sofa_4b', 15.2, 8.6, 20, seat('Кресло')],
  ['D:sofa_4b', 15.2, 10.5, 160, seat('Кресло')],
  ['D:sofa_1a', 17.3, 10.7, 135, seat('Мягкое кресло')],
  ['D:table_round_1a', 16.2, 9.6, 0, waist('Столик')],
  ['I:mug_1c', 16.1, 9.5, 0, small('Кружка')],
  ['D:cabinet_5b', 14, 7.65, 0, tall('Буфет')],
  // кабинет: Кадрот смотрит в камин
  hearth(13.95, 4, 270),
  ['D:carpet_7a', 16, 4.2, 0, rug('Ковёр', { size: [3, 3] })],
  ['D:table_9a', 15.5, 4.2, 90, waist('Стол спикера', { size: [2.4, 1.1] })],
  ['D:chair_6a', 16.4, 4.2, 90, seat('Кресло спикера')],
  ['I:book_open_1d', 15.6, 3.7, 270, small('Книга донесений', { scale: 0.7 })],
  ['I:paper_3a', 15.4, 4.8, 200, small('Бумаги на подпись')],
  ['D:shelf_3b', 16.6, 2.85, 0, tall('Книжный шкаф', { size: [2.2, 0.5] })],
  ['I:key_1a', 15.9, 4.6, 40, small('Связка ключей', { scale: 1.2 })],

  // кухня
  ['B:Oven_Round_02', 28, 3.2, 0, tall('Каменная печь', { size: [1.5, 1.45], light: 10, steady: true })],
  hearth(30.1, 4.5, 90),
  ['I:stove_1a', 29.7, 3, 0, waist('Плита')],
  ['D:table_9a', 28.2, 5.7, 0, waist('Кухонный стол', { size: [2, 0.8] })],
  ['I:fish_10a', 28, 5.7, 0, small('Тупоголовая форель', { size: [1, 0.45] })],
  ['I:fish_barrel_1a', 30.3, 6.4, 0, waist('Бочка рыбы')],
  ['D:cookpot_2a', 29.9, 5.5, 0, small('Чайник', { scale: 0.8 })],
  // загон у двери
  ['D:bench_1b', 27, 4.7, 90, waist('Загородка загона', { size: [1.4, 0.14], z: 2 })],
  ['D:bench_1b', 26.55, 5.4, 0, waist('Загородка загона', { size: [0.9, 0.14], z: 2 })],
  ['D:bench_1b', 27, 3.4, 90, waist('Загородка загона', { size: [1.4, 0.14], z: 2 })],
  ['S:animals_goat_04', 26.5, 3.4, 10, { name: 'Коза', z: 3, scale: 0.8 }],
  ['S:animals_goat_06', 26.5, 4.6, 190, { name: 'Коза', z: 3, scale: 0.8 }],

  // покои прислуги: шесть коек и лохань
  hearth(30.1, 9.5, 90),
  ...[26.8, 27.9, 29].flatMap((x, i) => cot(x, 8.25, 0, i)),
  ...cot(28.4, 10.4, 180, 1),
  crate(2, 26.4, 10.4, 0, 'Ящик факелов'),
  crate(2, 26.4, 11, 4, 'Ящик факелов'),
  crate(3, 27.1, 11, 0, 'Ящик факелов'),
  firewood(29.8, 11, 0),
  ['I:cloth_1a', 28.4, 10.9, 0, small('Униформа')],
]

const embers = { light: 15, steady: true }
export const UPPER_ITEMS: Item[] = [
  // зал внизу
  ...TABLES.map((x): Item => ['B:Table_Wooden_Long_02', x, 8.5, 90, flat('Длинный стол внизу', { size: [3.6, 0.78] })]),
  ['D:chandelier_2aa', 22, 6.5, 0, { name: 'Канделябр, горит каждая пятая свеча', scale: 0.7, z: 6, ...embers }],
  tapestry(1, 22, 2.75, 0, 'Знамя: сторожевая башня и красная рыба на синем'),
  torch(18.65, 11, 270, 10),
  torch(25.35, 7, 90, 10),

  // комната прорицательницы
  hearth(13.95, 4.2, 270),
  ['D:chair_5a', 15.4, 4.2, 90, seat('Кресло-качалка', { scale: 1.2 })],
  ['D:table_round_4a', 15.5, 5.3, 0, waist('Столик', { scale: 1.1 })],
  ['I:food_plate_4a', 15.5, 5.3, 0, small('Форель, к которой не притронулись')],
  ['D:bed_5a', 17.2, 3.7, 0, waist('Кровать')],
  ['D:carpet_6a', 15.3, 4.2, 0, rug('Ковёр', { size: [2, 2.2] })],
  torch(17.2, 6.55, 0, 10),
  // спальня Кадрота
  hearth(13.95, 10, 270),
  ['B:Mirror_Upright', 17.7, 9.9, 90, tall('Большое позолоченное зеркало', { size: [2.6, 0.55], tint: '#ffd98a' })],
  ['D:table_round_4a', 15.9, 10, 0, waist('Стол', { scale: 1.5 })],
  chair(15.9, 10.9, 180),
  ['I:food_plate_4a', 15.9, 10, 0, small('Ужин Кадрота')],
  ['D:animal_2b', 14.9, 9.3, 0, { name: 'Чёрная кошка Туш', z: 3, tint: '#3a3640', scale: 1.1 }],
  // старая библиотека: пусто и горело
  hearth(30.1, 4.6, 90, 0),
  ['B:Debris_Wood_Pile_10', 27, 3.2, 20, flat('Обгоревшие полки', { size: [1.8, 1.2], tint: '#4a4340', z: 2 })],
  ['B:Broken_Plank_03', 29, 2.95, 90, flat('Обгоревшая полка', { tint: '#4a4340', z: 2 })],
  ['B:Broken_Plank_01', 26.4, 5.6, 10, flat('Обгоревшая полка', { tint: '#4a4340', z: 2 })],
  // спальня спикера
  hearth(30.1, 9, 90),
  ['D:bigbed_2c', 28.3, 10.3, 180, waist('Мягкая кровать', { size: [1.9, 1.85] })],
  ['D:carpet_7a', 28, 8.6, 90, rug('Ковёр', { size: [1.8, 3] })],
  ['B:Bucket_Water_01', 26.5, 10.9, 0, small('Позолоченный ночной горшок', { tint: '#ffd070' })],
  tapestry(3, 26.8, 7.15, 0),
  tapestry(1, 30.2, 7.15, 0),
  ['D:cabinet_7a', 30.2, 10.9, 90, tall('Платяной шкаф')],

  // сторожка: шестерни вдоль ворот, дыры в полу
  ...[20.4, 21.3, 22.2, 23.1, 24].flatMap((x, i): Item[] => [
    [`B:Gears_Metal_0${(i % 3) * 3 + 2}`, x, 20.75, i * 20, { name: 'Шестерни решётки', ft: 3, move: true, z: 3, scale: 0.85, tint: '#aeb4bd' }],
  ]),
  ['B:Lever_01', 24.4, 21.7, 0, small('Рычаг решёток')],
  ...[20.7, 21.6, 22.5, 23.4].flatMap((x) =>
    [21.8, 22.6].map((y): Item => ['B:Grate_Small_03', x, y, 0, flat('Дыра в полу', { size: [0.42, 0.42], tint: '#30343a' })]),
  ),
  ...cot(25.7, 21.4, 0, 1),
  ...cot(26.8, 21.4, 0, 0),
  torch(24.8, 20.6, 0, 15),
  torch(19.4, 22, 270, 10),
  // оружейная
  ['D:rack_1a', 17.7, 21.2, 0, waist('Стойка: двадцать копий')],
  ['D:chest_4ba', 18.4, 20.55, 0, waist('Сундук: шесть фляг алхимического огня', { scale: 1.2 })],
  ['D:weapon_rack', 17.2, 20.5, 0, small('Длинные луки и колчаны', { size: [1, 0.35] })],
]

const swordsmen: Item[] = [
  ['11b', 8, 7.2, 20],
  ['11c', 9.3, 8.9, 200],
  ['11b', 11, 7.1, 100],
  ['11c', 12.2, 8.6, 310],
  ['11b', 13.6, 7.3, 250],
  ['11c', 14.8, 9.1, 30],
  ['11b', 16.2, 7.4, 160],
  ['11c', 17.6, 8.8, 80],
  ['11b', 18.8, 7.2, 340],
  ['11c', 20, 9, 230],
  ['11b', 20.6, 7.1, 60],
  ['11c', 10.4, 9.4, 140],
].map(([n, u, v, rot], i) =>
  deep(
    `D:body_${n}`,
    u as number,
    v as number,
    rot as number,
    flat('Стражник замка на дне', { size: i % 2 ? [1.3, 0.85] : [1.6, 1.05], tint: '#4f7486', z: 1 }),
  ),
)
const floe = (n: number, u: number, v: number, s: number, rot = 0): Item => deep(`E:ice_block_${n}`, u, v, rot, flat('Льдина', { scale: s, z: 2 }))

export const CISTERN_ITEMS: Item[] = [
  deep('D:ladder_2aa', 0.55, 8, 270, { name: 'Деревянная лестница к люку', z: 2, size: [0.8, 1] }),
  ...(
    [
      [0.6, 7.15, 0],
      [4.8, 7.15, 0],
      [0.6, 8.85, 180],
      [4.8, 8.85, 180],
    ] as const
  ).map(([u, v, rot]) => torch(...under([u, v]), rot, 15)),
  deep('A:rowboat_01a', 7, 8, 90, { name: 'Лодка на двоих', size: [1.15, 2.5], ft: 2, z: 3 }),
  ...swordsmen,
  floe(1, 12, 6.8, 0.9),
  floe(3, 13, 6.5, 3, 40),
  floe(2, 14, 9.5, 2.4, 90),
  floe(4, 17.8, 6.5, 2.4, 10),
  floe(5, 19.2, 9.4, 3, 70),
  floe(6, 24.2, 6.7, 2.4, 20),
  floe(1, 28.8, 9, 1, 130),
  floe(3, 30.1, 6.9, 2.4, 80),
  // холодная комната
  ...[2.4, 3.15, 3.9, 4.6].flatMap((u, i): Item[] => [
    deep('D:body_14a', u, 3, 0, flat('Убитый культист', { size: [0.6, 1.4], z: 2, tint: '#8f9aa8' })),
    deep('B:Bed_Cot_01', u, 3.05, 0, { name: 'Тело под простынёй', tint: '#d3dae4', size: [0.68, i === 3 ? 1.2 : 1.6], z: 3 }),
  ]),
  // хранилище
  deep('D:sack_1b', 9.9, 2, 20, small('Мешок зерна')),
  deep('B:Rat_01', 9.4, 2.2, 90, small('Крыса')),
  // храм
  deep('E:ice_block_1', 16.5, 14.1, 0, tall('Столб льда', { size: [1.4, 1.7], z: 2, ft: 8 })),
  deep('D:body_10a', 16.5, 14.1, 0, small('Рогатый манекен: Левистус', { size: [0.95, 1.05], tint: '#b9dcf5' })),
  // Алчность
  deep('D:carpet_5a', 11.4, 13.5, 0, rug('Красный ковёр', { size: [1.9, 1.7] })),
  deep('D:desk_3a', 11.4, 13.4, 0, waist('Письменный столик', { size: [1.2, 0.65] })),
  deep('I:book_open_2c', 11.4, 13.35, 180, small('Книга в белом переплёте', { scale: 0.7 })),
  deep('D:bed_5a', 10.6, 14.1, 180, waist('Узкая кровать', { size: [0.9, 1.7] })),
  deep('B:Mirror_Upright', 12.5, 12.15, 0, tall('Зеркало в деревянной раме', { size: [0.9, 0.35] })),
  deep('D:raven_1', 11.8, 12.4, 200, small('Ворон Скельм', { scale: 0.7 })),
  // рычаг
  deep('B:Lever_01', 21.5, 12.15, 0, small('Железный рычаг поднимает плиту', { scale: 1.5 })),
  // темница
  deep('B:Bed_Floor_02', 25.6, 3.7, 90, flat('Подстилка')),
  deep('D:bucket_1b', 27.8, 3.8, 0, small('Ведро')),
  deep('B:Blanket_Animal_Hide_01', 26.5, 2.2, 30, flat('Шкура')),
]
