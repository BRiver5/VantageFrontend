/** Обстановка Валлаки по тексту книги (с. 91–95, 112–116, 120–121) */
import { chimney } from '../alley/houses'
import type { Item } from '../plan'
import { bed, candle, chair, flat, lamp, litter, mist, shelf, small, steps, symbol, tall, tree, waist, web } from '../strahd-village/kit'
import { CRYPT, CX, CY, OPEN_RIDGES, RIDGES, STREET, WALL } from './place'

type XY = [number, number]
const barrel = (x: number, y: number, name = 'Бочка', size = 0.8): Item => ['I:barrel_4d', x, y, 0, waist(name, [size, size])]
const crate = (kind: string, x: number, y: number, rot: number, size = 0.8, name = 'Ящик'): Item => [
  `B:Crate_${kind}`,
  x,
  y,
  rot,
  { name, ft: 3, size: [size, size] },
]
const torch = (x: number, y: number, light = 20): Item => ['D:braziers_1a', x, y, 0, { name: 'Жаровня стражи', ft: 3, scale: 0.8, light, steady: true }]
const bush = (kind: string, x: number, y: number, size: number): Item => [
  `S:bush_${kind}a`,
  x,
  y,
  (x * 37) % 360,
  { name: 'Куст', ft: 3, z: 3, size: [size, size] },
]
const pine = (x: number, y: number, d: number, i: number): Item => [
  `S:bush_${['07', '10', '09'][i % 3]}a`,
  x,
  y,
  (i * 67) % 360,
  { name: 'Деревья', ft: 15, z: 5, size: [d, d], move: true },
]
/** ящик мёртвых цветов на карнизе */
const planter = (x: number, y: number, rot: number): Item => [
  'B:Planter_Wall',
  x,
  y,
  rot,
  { name: 'Расписной ящик с мёртвыми цветами', ft: 1, z: 2, scale: 0.8 },
]
export const poster = (x: number, y: number, rot: number, name = 'Плакат: «Пирушка Волчьей Головы. Всё будет хорошо!»'): Item => [
  'B:Paper_01',
  x,
  y,
  rot,
  { ...flat(name), z: 4, scale: 1 },
]
/** волчья голова на пике; turn – куда смотрит: 0 – юг, 90 – запад */
const wolf = (x: number, y: number, turn: number): Item[] => [
  ['B:Spike_Stick_01', x, y, turn, { name: 'Пика', ft: 6, z: 3, scale: 1 }],
  [
    'D:mounted_head_4a',
    x - 0.1 * Math.sin((turn * Math.PI) / 180),
    y + 0.1 * Math.cos((turn * Math.PI) / 180),
    turn,
    { name: 'Волчья голова на пике', ft: 6, z: 4, scale: 0.85 },
  ],
  ['B:Blood_03', x + 0.2, y + 0.6, (x * 90) % 360, { ...flat('Капли крови'), scale: 0.35 }],
]

const ALWAYS: Item[] = [
  ...RIDGES,
  ...(
    [
      [45, 13.6],
      [59, 17.2],
      [17, 35],
      [28.6, 40],
      [48.6, 2.6],
      [54, 5.2],
      [68, 5.8],
      [66, 14],
      [75, 15],
      [68.2, 21],
      [37, 44.4],
      [46.2, 47.2],
      [58.6, 49],
      [21, 48.6],
      [62.6, 43],
    ] as XY[]
  ).map(([x, y]) => chimney(x, y)),
  ...(
    [
      [1.6, 4, 3],
      [4.2, 8.8, 2.6],
      [1.4, 12.6, 2.8],
      [2, 40, 3],
      [4.8, 44.4, 2.6],
      [1.6, 47.4, 3],
      [83, 5, 3.2],
      [81.4, 11.4, 2.4],
      [84.4, 15.4, 2.8],
      [82.4, 36, 2.8],
      [84.2, 41.6, 3.2],
      [81.6, 46.6, 2.6],
      [15, 1.4, 2.2],
      [26, 1.2, 2.4],
      [36.4, 23.4, 1.6],
      [72, 25, 0.1],
    ] as [number, number, number][]
  )
    .filter(([, , d]) => d > 1)
    .map(([x, y, d], i) => pine(x, y, d, i)),
  tree('09', 34.2, 5.6, 40, 3.2),
  tree('08', 12.6, 31.6, 200, 2.6),
]

const pew = (x: number, y: number, long = 3.2): Item => ['D:bench_7a', x + CX, y + CY, 0, { name: 'Скамья', ft: 3, size: [long, long * 0.21] }]
const KINDS = ['1a', '5a', '6b', '7b', '2a', '3b', '4b', '5c']
const graves = (y: number, ...xs: number[]): Item[] =>
  xs.flatMap((x, i): Item[] => [
    [`D:gravestone_${KINDS[(i * 3 + Math.round(y)) % 8]}`, x, y, ((i * 7) % 11) - 5, { name: 'Надгробие', ft: 3, z: 3, scale: 0.9 }],
    ['D:grave_1b', x, y + 1.05, ((i * 5) % 9) - 4, { ...flat('Могильный холмик'), scale: 0.8, tint: '#8a7f6c' }],
  ])
const CHURCH: Item[] = [
  ...graves(5, 14.2, 16, 24.4, 26.2, 28.4, 30.2, 32),
  ...graves(8.2, 28.4, 30.2, 32, 33.8),
  ...graves(11.4, 28.4, 30.2, 33.8),
  ...graves(14.6, 28.4, 30.2, 32, 33.8),
  // Миливой копает
  ['D:grave_1b', 32, 12.5, 0, { ...flat('Свежая яма'), scale: 0.9 }],
  ['D:altar_1aa', CX + 6, CY + 1.05, 0, waist('Алтарь: доски над склепом уже заменены', [1.5, 0.9])],
  ['D:hatch_2b', CX + 6, CY + 1.97, 0, { ...flat('Новые доски в полу', [0.85, 0.85]), z: 2, move: true }],
  ['D:rope_1a', CX + 6.5, CY - 0.55, 0, { ...flat('Верёвка колокола'), z: 3, scale: 0.6 }],
  symbol(CX + 6, CY - 0.98, 0),
  ...[1.7, 2.75, 3.8].flatMap((y) => [pew(2.9, y), pew(9.1, y)]),
  ['B:Candle_Quadstand_01', CX + 4.8, CY + 0.7, 0, { name: 'Канделябр', z: 4, scale: 0.7, light: 14, steady: true }],
  ['B:Candle_Quadstand_01', CX + 7.2, CY + 0.7, 0, { name: 'Канделябр', z: 4, scale: 0.7, light: 14, steady: true }],
  candle(CX + 0.45, CY + 0.5, 14),
  candle(CX + 11.55, CY + 0.5, 14),
  candle(CX + 0.5, CY + 4.5, 12),
  candle(CX + 11.5, CY + 4.5, 12),
  steps(CX + 6, CY + 10.35, 0, [6, 0.7], 'Ступени крыльца'),
  bed('D:bed_5a', CX + 2.8, CY + 6.05, 0, [0.8, 1.4], 'Кровать Лукьяна'),
  ['D:chest_4aa', CX + 4, CY + 5.4, 0, { name: 'Сундук', ft: 2, scale: 0.75 }],
  lamp(CX + 4.4, CY + 6.7, 0, 8),
  bed('D:bed_5c', CX + 2.8, CY + 8.1, 180, [0.75, 1.3], 'Кровать Йески'),
  ['D:chest_7a', CX + 4, CY + 7.4, 0, { name: 'Сундук Йески', ft: 2, scale: 0.6 }],
  ['D:desk_3a', CX + 8.5, CY + 6.7, 180, waist('Стол с церковными книгами', [1, 0.45])],
  chair(CX + 8.5, CY + 6.2, 0),
  shelf('Свечи и ризы', CX + 9.6, CY + 5.9, 90, 1.3),
  crate('Mid_02', CX + 9.4, CY + 7.6, 5, 0.6),
  barrel(CX + 9.5, CY + 8.4, 'Бочка воды', 0.6),
  shelf('Кладовая', CX + 8.4, CY + 7.35, 0, 1.4),
]

const TOYS: Item[] = [
  ['B:Shop_Sign', 41.5, 35.2, 90, { name: 'Деревянная лошадка с буквой «Б»', ft: 8, z: 5, scale: 0.7 }],
  poster(41.25, 32.7, 90, 'Плакат: «Нет веселья без Блинского!»'),
  ['D:table_bar_2a', 38.9, 35.3, 0, waist('Прилавок с висельниками и куклами без голов', [0.7, 2.6])],
  ['B:Cage_Wooden_Hanger', 38.9, 34.4, 20, { ...small('Игрушечная виселица с люком', 0.3), z: 5 }],
  ['D:mounted_head_3a', 38.9, 35.4, 90, { ...small('Кукла чревовещателя с лицом Страда', 0.4), z: 5 }],
  shelf('Матрёшки, которые стареют к середине', 39.3, 32.65, 0, 2.6),
  shelf('Карусель с волками, куклы', 39.3, 37.85, 180, 2.6),
  ['D:lantern_1c', 38.9, 36.4, 0, { name: 'Лампа', z: 5, light: 16, steady: true }],
  crate('Small_01', 40.4, 33.6, 0, 0.5, 'Кубики'),
  ['D:table_2a', 36.3, 34, 90, waist('Верстак: пила, краски, руки кукол', [1.6, 0.9])],
  chair(37, 34.9, 200),
  ['B:Crate_Mid_Open_01', 36.2, 35.4, 0, { ...waist('Ящик с одинаковыми куклами Ирины'), scale: 0.8 }],
  bed('D:bed_5c', 36.5, 37.6, 90, [0.85, 1.5], 'Кровать Блинского'),
]

const STORE: Item[] = [
  ['B:Shop_Sign', 70.8, 30.35, 0, { name: 'Вывеска «Оптовый склад Арасека»', z: 5, ft: 8, scale: 0.9 }],
  // ячейки под замком
  crate('Large_01', 68.6, 31.7, 0, 0.9),
  barrel(68.5, 33.1),
  crate('Cloth_Corner_01', 68.7, 34.8, 10, 1, 'Мебель под холстом'),
  ['D:armoire_1a', 68.4, 36.4, 180, tall('Чужой шкаф', [1.1, 0.55])],
  ['D:coffin_2c', 68.6, 38.6, 0, waist('Гроб на хранении', [0.9, 1.8])],
  ['B:Sack_Pile_01', 68.8, 41.4, 30, { name: 'Мешки', z: 2, scale: 0.8 }],
  // общее хранилище
  shelf('Снаряжение впятеро дороже', 73.4, 35, 0, 2.6, 0.6),
  shelf('Верёвки, факелы, фонари', 73.4, 38.4, 0, 2.6, 0.6),
  crate('Large_02', 74.6, 41, 0, 1),
  crate('02', 73.5, 41.2, 12, 0.8),
  crate('Mid_03', 74.6, 42.3, 5, 0.7),
  barrel(74.7, 36.4, 'Бочка с гвоздями'),
  barrel(73.8, 36.7),
  ['D:desk_3a', 74.2, 32.6, 180, waist('Конторка Арасеков', [1.3, 0.6])],
  ['D:coin_bag_1a', 74.4, 32.6, 20, small('Выручка')],
  ['D:lantern_1c', 73.8, 32.5, 0, { name: 'Лампа', z: 5, light: 18, steady: true }],
  lamp(70.6, 40, 90, 14),
  web(74.9, 42.7, 180),
  // «Карнавал Чудес Риктавио»
  ['M:caravan_undercarriage_1b', 71, 46.1, 90, { ...flat('Колёса фургона'), z: 0, size: [3.1, 3.35] }],
  ['M:caravan_lead_3d', 73.6, 46.1, 90, { ...flat('Оглобли', [1.25, 1.75]), z: 1 }],
  ['M:caravan_top_1b', 71, 46.1, 90, { ...flat('Пол фургона', [2.1, 3.7]), z: 1 }],
  ['B:Blood_07', 70.4, 46, 20, { ...flat('Засохшая кровь'), z: 2, scale: 0.7 }],
  ['D:clothing_rubble_4a', 72.2, 45.4, 0, { ...flat('Изодранная кукла вистани с биркой Блинского'), z: 2, scale: 0.5 }],
  ['B:Skeleton_12', 72, 46.8, 40, { ...flat('Кости от волчьих стейков'), z: 2, scale: 0.35 }],
]

const SQUARE: Item[] = [
  ['D:fountain_9a', 51, 37.4, 0, { ...waist('Разбитый фонтан'), scale: 1.15 }],
  ['I:hero_statue_7a', 51, 37.4, 90, { name: 'Статуя, которую барон зовёт предком: смотрит на запад', ft: 12, z: 4, scale: 0.7 }],
  ['B:Debris_Stone_Pile_03', 52.9, 38.9, 40, { ...flat('Осколки чаши'), scale: 1.1 }],
  ['D:bucket_2b', 49, 38.6, 0, small('Ведро')],
  poster(43.2, 45.9, 0),
  poster(56, 45.95, 4),
  poster(61.35, 35.2, 90, 'На стене нацарапано: «не хорошо»'),
  poster(41.25, 41.8, 90),
  planter(46.4, 45.9, 90),
  planter(58, 45.9, 90),
  planter(61.35, 41, 0),
  planter(41.3, 43.4, 180),
  planter(61.35, 32.4, 0),
  ['B:Shop_Sign', 61.2, 39.4, 90, { name: 'Вывеска в виде гроба: N6, гробовщик', z: 5, ft: 8, scale: 0.8, tint: '#8a7a70' }],
  crate('Mid_01', 60.4, 44, 10, 0.7),
  barrel(42.6, 43.6),
  ['M:cart_4d', 57.6, 30.4, 80, waist('Телега', [1.5, 3])],
  ['B:Plant_Flower_Bunch_02', 53.6, 42.4, 20, { ...flat('Растоптанные цветы'), scale: 0.7, tint: '#8c8070' }],
]

const STREETS: Item[] = [
  ...ALWAYS,
  ...CHURCH,
  ...TOYS,
  ...STORE,
  ...SQUARE,
  ...([22.6, 24, 28.2, 29.6] as const).flatMap((y, i) => wolf(5.2 - (i % 2) * 0.5, y, [62, 78, 104, 116][i])),
  ...([22.4, 23.8, 29, 30.4] as const).flatMap((y, i) => wolf(80.6 + (i % 2) * 0.5, y, [298, 282, 256, 244][i])),
  // столбы под настилом
  ...[2, 8, 14, 20, 32, 38, 44, 48].flatMap((y): Item[] => [
    ['I:pillar_wood_2f', 8.95, y, 0, { name: 'Столб настила', ft: 12, move: true, size: [0.32, 0.32] }],
    ['I:pillar_wood_2f', 77.05, y, 0, { name: 'Столб настила', ft: 12, move: true, size: [0.32, 0.32] }],
  ]),
  ['D:ladder_1aa', 8, 17.6, 0, { ...flat('Лестница на настил'), z: 2, scale: 0.9 }],
  ['D:ladder_1aa', 78, 17.6, 0, { ...flat('Лестница на настил'), z: 2, scale: 0.9 }],
  torch(9.9, 23.2),
  torch(76.2, 23.2),
  ['B:Chain_Broken_05', 8.2, 28.2, 0, { ...flat('Цепь и замок: ворота стягивают на ночь'), scale: 0.8 }],
  // «Синяя Вода» и особняк – снаружи
  ['B:Shop_Sign', 61, 17.4, 90, { name: 'Вывеска «Синяя Вода»: внутри своя карта', z: 5, ft: 8, scale: 0.9, tint: '#6f9ac0' }],
  ['D:altar_5ba', 58.8, 22.4, 0, { ...waist('Колодец во мху'), size: [1.2, 1.2] }],
  ['D:ShadowFullCircleLarge100', 58.8, 22.4, 0, { ...flat('Вода внизу', [1, 1]), z: 4 }],
  steps(32.8, 37.75, 90, [2, 0.7], 'Парадный вход особняка: внутри своя карта'),
  ...[33.4, 34.6, 35.8, 38.4, 39.6, 40.8].map((y): Item => ['D:flowers_9a', 13, y, 0, { ...flat('Грядки барона'), z: 2, scale: 1, tint: '#7d9a78' }]),
  bush('07', 33, 34.8, 1),
  bush('10', 33, 40.8, 1),
  bush('09', 23, 31.2, 1.2),
  bush('07', 28.4, 31.3, 1),
  ['M:road_sign_2d', 42, 23, 0, { name: 'Указатель: озеро Зарович, площадь, ворота', z: 5, ft: 6, scale: 0.9 }],
  ['I:firewood_2a', 50.6, 7.5, 0, { name: 'Поленница', ft: 3, scale: 0.8 }],
  barrel(70.6, 8.3),
  barrel(70.8, 24),
  crate('Closed', 63.9, 16.4, 90),
  crate('Large_01', 41.9, 5.4, 10, 0.9),
  litter(24, 44.2, 30),
  litter(3.4, 23.2, 60),
  planter(48, 7.3, 90),
  planter(67, 23, 90),
  poster(66, 23.05, 2),
  lamp(42.4, 28, 0, 14),
  lamp(60.6, 28.2, 0, 14),
  lamp(35, 26, 0, 12),
  mist(3, 26, 20, 6),
  mist(82.6, 27, 150, 6),
  mist(29, 18, 80, 5),
  mist(16, 6, 200, 5),
  mist(39.6, 6, 40, 5),
  mist(62, 20, 110, 4),
  mist(55, 40.6, 160, 5),
  mist(34, 47, 0, 5),
]
export const ITEMS: Record<string, Item[]> = {
  [STREET]: STREETS,
  [WALL]: [
    ...ALWAYS,
    ...OPEN_RIDGES,
    chimney(73.6, 41.8),
    chimney(36.6, 33),
    ['D:ladder_1aa', 8, 20.4, 0, { ...flat('Лестница вниз'), z: 2, scale: 0.9 }],
    ['D:ladder_1aa', 78, 20.4, 0, { ...flat('Лестница вниз'), z: 2, scale: 0.9 }],
    barrel(8, 31.6, 'Бочка с камнями', 0.6),
    barrel(78, 31.6, 'Бочка с камнями', 0.6),
    torch(8.4, 9.6),
    torch(77.6, 9.6),
    torch(8.4, 42),
    torch(77.6, 42),
  ],
  [CRYPT]: [
    ['B:Skeleton_12', CX + 5.5, CY + 0.9, 30, { ...flat('Обломок кости: остальное украли'), scale: 0.2 }],
    ['D:chest_7a', CX + 6.4, CY + 0.8, 0, { name: 'Пустой ларец св. Андрала', ft: 2, scale: 0.8 }],
    web(CX + 5.3, CY + 2.1, 270, 0.5),
    steps(CX + 6, CY + 1.97, 0, [0.85, 0.7], 'Наверх, под алтарь'),
  ],
}

/** колодки: доска поперёк, голова над ней */
export const stocks = (x: number, y: number): Item => [
  'D:table_5a',
  x,
  y,
  90,
  { name: 'Колодки, железный замок', ft: 3, z: 5, size: [0.32, 1.05], tint: '#9a8468' },
]
