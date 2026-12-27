/** Обстановка Ривергарда по ярусам. Поворот: 0° – верх рисунка вверх, 90 – вправо, 180 – вниз, 270 – влево. */
import type { Item, Look } from '../plan'
import { K, NORTH } from './shape'

const flat = (name: string): Look => ({ name, flat: true, z: 1 })
const small = (name: string): Look => ({ name, z: 4 })
const waist = (name: string): Look => ({ name, ft: 3, move: true })
const xy = (pts: string) => pts.split(',').map(Number) as [number, number]

const lamp = (x: number, y: number): Item => ['D:candle_3a', x, y, 0, { ...small('Масляная лампа'), z: 5, light: 15, steady: true }]
const torch = (x: number, y: number, rot: number, light = 20): Item => ['D:torch_1a', x, y, rot, { name: 'Факел', z: 5, scale: 1.3, light, steady: true }]
const bunk = (x: number, y: number, rot: number, color = 'c'): Item[] => [
  [`D:bed_6${color}`, x, y, rot, { ...waist('Двухъярусная койка, под ней сундуки'), scale: 0.78 }],
  ['M:bed_frame_2c', x, y, rot, { name: 'Верхний ярус', z: 4, size: [0.98, 1.66] }],
]
const barrel = (kind: string, x: number, y: number, name: string): Item => [`D:barrel_${kind}`, x, y, x * 40, { ...waist(name), scale: 0.95 }]
const chest = (x: number, y: number, rot: number, name: string): Item => ['D:chest_2b', x, y, rot, { name, ft: 2, z: 3 }]
const boulder = (n: number, x: number, y: number, size: number, rot: number): Item => [
  `N:rock_stone_${n}`,
  x,
  y,
  rot,
  { name: 'Валун', size: [size * 0.8, size], ft: 3, move: true },
]
const LEAF = ['7b', '8a', '6a', '9b', '8b', '6b']
const bushes = (list: string): Item[] =>
  list.split(' ').map((p, i) => {
    const [x, y, s] = p.split(',').map(Number)
    return [`N:bush_${LEAF[i % LEAF.length]}`, x, y, (i * 67) % 360, { name: 'Куст', ft: 3, scale: s ?? 0.9 }]
  })

const rowboat = (x: number, y: number, rot: number): Item => ['D:rowboata', x, y, rot, { name: 'Лодка', ft: 1, z: 2, scale: 0.95 }]
const crate = (kind: string, x: number, y: number, rot: number): Item => [`D:crate_${kind}`, x, y, rot, { ...waist('Краденый груз'), scale: 0.9 }]

/** то, что видно и сверху */
const HARBOUR: Item[] = [
  rowboat(40.7, 33.8, 0),
  ['D:rowboata', 41.2, 36.4, 14, { name: 'Лодка', ft: 1, z: 2, scale: 0.8 }],
  ['D:rope_1a', 38.3, 31, 0, { ...small('Бухта каната'), scale: 0.8 }],
  crate('1a', 36.6, 34.2, 10),
  crate('2a', 36.7, 35.3, 80),
  crate('1b', 35.6, 34.6, 40),
  barrel('3a', 36.9, 36.5, 'Бочонок эля'),
  barrel('3b', 36, 36.3, 'Солёная рыба'),
  boulder(38, 35.2, 39.6, 1.5, 30),
  boulder(33, 31.9, 39.7, 1.1, 120),
  boulder(39, 33, 47.8, 1.7, 70),
  boulder(36, 36.4, 51.4, 1.5, 10),
  boulder(35, 34, 51.9, 1.1, 200),
  ...bushes('32.7,37.6,0.8 36.3,38.6,0.9 32.6,50.2,1.1 35.4,48.6,0.8 37.4,52.8,1'),
]
const YARDED: Item[] = [
  ...bushes(
    '15.6,24.4,1 16.6,27,0.9 15.4,30.4,1.1 17.6,30.9,0.8 18.2,25.6,1 16.9,34.2,0.9 19.4,35.6,1.1 20.6,38.6,0.9 19.2,40.6,0.8 28.6,33.4,1 27.4,35.8,0.8 32,24,1 33.4,21.6,1.1 31.6,19.4,0.9 35.6,20,1 41.6,18.6,1.1 28,20.6,0.9 24.6,21.4,0.8 39.2,16.4,0.8',
  ),
  ...bushes('8.6,24.6,1.3 9.8,30.2,1.1 6,33.6,1.2 7.4,42.6,1.2 5.8,46.2,1 3.2,29,1.3 1.4,45,1.3 -0.8,33.4,1.2 8.4,52,1.3 14,52.4,1.1 20.4,49.6,1.2 24,52,1.2'),
  ...bushes('1.8,8.6,1.3 5,20.8,1.2 -1,17.6,1.1 9.4,5.6,1.2 17.6,5.4,1.1 30.4,7.6,1.3 36.2,5.6,1.1 38.6,8.4,1 24,6.4,0.9 47.4,4.4,1'),
  boulder(38, 3.6, 24.2, 1.7, 40),
  boulder(39, 6.6, 28.2, 1.3, 100),
  boulder(36, 21.6, 51.6, 1.6, 20),
  boulder(33, 34, 7.2, 1.1, 60),
  boulder(37, 2.6, 13.2, 1.8, 0),
  boulder(35, 27.2, 41.4, 0.9, 30),
]
/** обстановка нижнего яруса глазами с верхнего: темнее, без света и теней */
const seen = (items: Item[], depth: number): Item[] =>
  items.map(([ref, x, y, rot, o]): Item => [
    ref,
    x,
    y,
    rot,
    {
      size: o?.size,
      scale: o?.scale,
      name: `Внизу: ${o?.name?.toLowerCase()}`,
      flat: true,
      z: (o?.z ?? 3) - 10,
      tint: o?.tint ?? (depth > 1 ? '#8f8b90' : '#b0acb2'),
    },
  ])

export const AT_RIVER: Item[] = [
  ...HARBOUR,
  // «Речная дева»: рубка, люки на носу и корме, верёвочная лестница со стены
  ['A:ship_grate_01b', 45.6, 25, 0, { name: 'Люк на носу: в кубрик', flat: true, z: 2, scale: 0.62 }],
  ['A:ship_grate_01b', 45.6, 30, 0, { name: 'Люк на корме: в трюм', flat: true, z: 2, scale: 0.62 }],
  ['B:Bed_Cot_01', 46.45, 28.05, 0, { name: 'Койка Шоалара', flat: true, z: 2, scale: 0.6 }],
  chest(46.5, 26.7, 90, 'Запертый сундук: 190 см и 95 зм'),
  lamp(45.55, 28.4),
  ['I:ladder_1b', 47.5, 26.3, 90, { name: 'Верёвочная лестница', z: 4, size: [0.75, 1.1] }],
  ['A:anchor_01a', 45.6, 24, 200, { ...small('Якорь'), scale: 0.4 }],

  // башня у воды
  ['M:rope_mechanism_1c', 40.75, 42.6, 0, { name: 'Ворот с цепью: три действия, чтобы опустить', ft: 3, move: true, scale: 1.15 }],
  ['B:Bed_Cot_01', 38.75, 44.9, 270, { ...flat('Соломенный тюфяк'), scale: 0.75, tint: '#d8c178' }],
  ['B:Bed_Cot_01', 39, 46.1, 240, { ...flat('Соломенный тюфяк'), scale: 0.75, tint: '#d8c178' }],
  ['B:Bed_Cot_01', 40.1, 46.9, 200, { ...flat('Соломенный тюфяк'), scale: 0.75, tint: '#d8c178' }],
  ['D:bed_5a', 42.75, 46.6, 145, { ...waist('Походная кровать Риша'), scale: 0.72, tint: '#8fb0a8' }],
  ['D:table_1a', 42.95, 43.3, 40, { ...waist('Стол Риша'), scale: 0.95 }],
  ['M:backpack_f_2c', 42.95, 43.3, 20, { ...small('Седельная сумка: 70 зм, 12 пм, шесть агатов'), scale: 0.65 }],
  ['D:chair_6c', 42.4, 44, 40, { name: 'Стул', z: 2 }],
  lamp(43.3, 43.8),
  torch(38.4, 42.3, 90, 15),

  // скрытый причал
  rowboat(8.4, 20.3, 0),
  rowboat(11.4, 20.4, 172),
  ...[6.8, 8.4, 10, 11.6, 13.2].map((x): Item => ['B:Pillar_Wall_Wood_01', x, 18.35, 0, { name: 'Причальный столб', ft: 3, size: [0.32, 0.32] }]),
  ['D:rope_1a', 9.4, 17.8, 0, { ...small('Бухта каната'), scale: 0.7 }],
  torch(8.2, 13.75, 180, 25),
  torch(11.8, 13.75, 180, 25),
  crate('1a', 6.7, 14.2, 5),
  crate('2a', 6.8, 15.3, 85),
  barrel('3a', 13.4, 13.9, 'Бочка смолы'),
  ['D:tool_7a', 7.7, 14.2, 60, small('Весло')],
]

/** скамья часовни: сидят лицом к алтарю, на запад */
const pew = (x: number, y: number): Item => ['D:bench_3ba', x, y, 270, { name: 'Скамья', ft: 2, z: 2, size: [2.1, 0.75] }]
const rack = (x: number, y: number, rot: number): Item => ['D:weapon_rack', x, y, rot, { name: 'Стойка с копьями', ft: 3, move: true, scale: 0.8 }]
const banner = (kind: string, x: number, y: number, rot: number): Item => [
  `B:Banner_Wall_${kind}`,
  x,
  y,
  rot,
  { name: 'Рваное знамя с морским узором', z: 5, ft: 9, scale: 1.4 },
]
const spear = (x: number, y: number, rot: number): Item => ['B:Weapon_Spear_02', x, y, rot, small('Копьё')]

const HALL: Item[] = [
  ['D:carpet_10a', 20.9, 14, 90, { ...flat('Истёртый ковёр'), z: 0, size: [2.8, 5.4], tint: '#4f7f86' }],
  ['B:Table_Rectangle_02', 20.4, 14, 90, { ...waist('Длинный стол'), size: [1.1, 1.75] }],
  ['B:Table_Rectangle_02', 22, 14, 90, { ...waist('Длинный стол'), size: [1.1, 1.75] }],
  ...[13.05, 14.95].flatMap((y) => [20.3, 22.1].map((x): Item => ['D:bench_1b', x, y, 0, { name: 'Скамья', ft: 2, z: 2, scale: 0.88 }])),
  ['D:plate_3b', 20.2, 13.8, 0, small('Блюдо')],
  ['D:plate_3b', 21.8, 14.2, 0, small('Блюдо')],
  lamp(21.1, 14),
  banner('01', 20.9, 10.2, 0),
  banner('03', 22.8, 10.2, 0),
  banner('03', 20.9, 17.8, 180),
  banner('01', 22.8, 17.8, 180),
]

const KITCHEN: Item[] = [
  ['D:fireplace_4b', 11.9, 10.45, 0, { name: 'Очаг с котлом', ft: 5, move: true, scale: 0.72, light: 10, steady: true }],
  ['D:fireplace_4b', 13.9, 10.45, 0, { name: 'Очаг с котлом', ft: 5, move: true, scale: 0.72, light: 10, steady: true }],
  ['M:cauldron_2b', 11.9, 10.7, 0, { ...small('Котёл: тушится мясо'), scale: 0.75 }],
  ['M:cauldron_2b', 13.9, 10.7, 0, { ...small('Котёл: тушится мясо'), scale: 0.75 }],
  ['D:table_10b', 12.2, 12.2, 0, { ...waist('Стол со старой посудой'), scale: 0.72 }],
  ['D:table_10a', 14.4, 12.2, 0, { ...waist('Мойка'), scale: 0.72 }],
  ['B:Bowl', 14.4, 12.2, 0, { ...small('Таз'), scale: 1.6 }],
  ['D:plate_3b', 12, 12.1, 0, small('Битая тарелка')],
  ['I:knife_3a', 12.6, 12.3, 60, small('Кухонный нож')],
  ['B:Sack_Pile_01', 8.9, 12.9, 300, { name: 'Мешки муки', ft: 3 }],
  ['B:Sack_Tied_Upright_01', 9.1, 11.9, 0, { name: 'Мешок муки', ft: 2 }],
  ['B:Sack_Tied_Upright_02', 9.9, 13.4, 30, { name: 'Мешок муки', ft: 2 }],
  barrel('3a', 10.8, 13.4, 'Бочка солонины'),
  barrel('3b', 11.65, 13.45, 'Бочка солонины'),
  barrel('2a', 14.6, 13.55, 'Фляга эля, 10 зм'),
  barrel('2b', 15.2, 13.5, 'Фляга эля, 10 зм'),
  ['I:meat_slab_1a', 10.4, 11.2, 20, { ...small('Копчёная рыба под потолком'), z: 6, scale: 0.7 }],
]
const SERVANTS: Item[] = [
  ...bunk(8.9, 15, 0),
  ...bunk(10.1, 15, 0),
  ...bunk(11.3, 15, 0),
  ['D:table_1a', 12.4, 17.3, 0, { ...waist('Столик'), scale: 0.85 }],
  ['D:chair_6c', 11.6, 17.3, 90, { name: 'Стул', z: 2, scale: 0.8 }],
  lamp(12.4, 17.3),
  ['B:Bath_Wood_Simple_01', 14.5, 16.75, 90, { name: 'Стиральное корыто', ft: 2, scale: 0.65 }],
  ['B:Bath_Wash_Basin', 14, 17.65, 90, { name: 'Стиральное корыто', ft: 2, scale: 1.05 }],
  ['I:basket_4b', 9.2, 16.5, 0, { name: 'Корзина белья', ft: 2, size: [0.75, 0.75] }],
  ['I:basket_4b', 10, 17, 40, { name: 'Корзина белья', ft: 2, size: [0.75, 0.75] }],
]
const OUTBUILDINGS: Item[] = [
  // баня
  ['B:Bath', 22, 25.6, 0, { name: 'Деревянная ванна', ft: 2, scale: 0.82 }],
  ['B:Bath', 22.2, 27.1, 0, { name: 'Деревянная ванна', ft: 2, scale: 0.82 }],
  ...[24.8, 26, 27.2].map((y): Item => ['D:toilet_3c', 20.5, y, 270, { name: 'Уборная за занавеской', ft: 2, scale: 0.75 }]),
  ...[24.8, 26, 27.2].map((y): Item => ['B:Curtain_01', 21, y, 90, { name: 'Занавеска', z: 5, scale: 0.7 }]),
  lamp(23.5, 26.3),
  // арсенал
  rack(21, 31.45, 180),
  rack(22.6, 31.45, 180),
  rack(20.45, 30.2, 270),
  rack(22, 28.5, 0),
  spear(23.4, 30.9, 8),
  spear(23.6, 30.7, 352),
  ['B:Weapons_Barell_Spears', 20.5, 29.65, 0, { ...waist('Бочонок болтов и стрел'), scale: 0.62 }],
  ['B:Weapons_Barell_Spears', 23.35, 29.65, 40, { ...waist('Бочонок болтов и стрел'), scale: 0.62 }],
  chest(21.6, 30, 0, 'Открытый сундук: кожаная броня'),
  chest(22.5, 30, 0, 'Открытый сундук: кожаная броня'),
  ['D:shield_8a', 23.5, 28.35, 0, { ...small('Медный щит, панцирь мечехвоста'), tint: '#d08a5c' }],
  ['D:shield_8a', 23.1, 28.35, 0, { ...small('Медный щит, панцирь мечехвоста'), tint: '#d08a5c' }],
  lamp(22.05, 29.4),
  // казармы: девять коек
  ...[26.2, 27.35, 30.35, 31.4].flatMap((y) => bunk(25, y, 270)),
  ...[24.7, 26.2, 27.35, 30.35, 31.4].flatMap((y) => bunk(28.8, y, 90)),
  ['D:table_12b', 26.9, 27, 0, { ...waist('Стол: кости и медяки'), scale: 0.7 }],
  ['I:stool_1a', 26.1, 27.3, 0, { name: 'Табурет', z: 2 }],
  ['I:stool_1a', 27.6, 26.6, 0, { name: 'Табурет', z: 2 }],
  lamp(26.9, 27),
  lamp(27, 31.3),
  // часовня
  ['D:altar_1aa', 30.75, 15, 90, { ...waist('Алтарь Сокрушительной Волны'), scale: 1.2, tint: '#a9c4c4' }],
  ...[32.6, 33.7, 34.7, 35.7, 36.8].flatMap((x) => [pew(x, 13.4), pew(x, 16.6)]),
  lamp(30.5, 13.4),
  lamp(30.5, 16.2),
  ['S:hay_stack_02', 37.2, 13.9, 90, { ...flat('Солома у двери'), scale: 0.9 }],
  // северная башня: логово багбиров
  ['B:Bed_Cot_01', 43.7, 9.7, 330, { ...flat('Лежанка из шкур и соломы'), scale: 0.95, tint: '#b88f5c' }],
  ['B:Bed_Cot_01', 46.1, 9.7, 35, { ...flat('Лежанка из шкур и соломы'), scale: 0.95, tint: '#b88f5c' }],
  ['B:Bed_Cot_01', 46.2, 12.3, 145, { ...flat('Лежанка из шкур и соломы'), scale: 0.95, tint: '#b88f5c' }],
  ['D:skulls_4a', 43, 13.2, 0, { ...flat('Обглоданные кости'), scale: 0.8 }],
  ['B:Skeleton_19', 44.9, 13.4, 50, { ...flat('Обглоданные кости'), scale: 0.6 }],
  torch(...xy(NORTH.at(2.8, 340)), 270, 15),
]
const GATES: Item[] = [
  ...bunk(11.5, 43.7, 320),
  ...bunk(11.5, 46.3, 220),
  lamp(14.9, 42.4),
  ['D:table_1a', 14.6, 44.9, 0, { ...waist('Стол стражи'), scale: 0.85 }],
  torch(11.2, 38.2, 180, 15),
  torch(14.6, 38.2, 180, 15),
  // знамя с синей латной перчаткой над воротами
  ['B:Banner_Wall_05', 9.4, 37, 270, { name: 'Белое знамя, синяя латная перчатка', z: 5, ft: 10, scale: 1.5 }],
]
/** рухнувшая крыша */
const RUIN: Item[] = [
  ['B:Broken_Plank_03', 23, 36, 40, { ...flat('Гнилые балки'), z: 3, scale: 1.3 }],
  ['B:Broken_Plank_05', 24.4, 37.2, 110, { ...flat('Гнилые балки'), z: 3, scale: 1.3 }],
  ['B:Broken_Plank_07', 23.2, 38.6, 75, { ...flat('Гнилые балки'), z: 3, scale: 1.3 }],
  ['D:broken_table_1b', 24.7, 39, 20, { ...flat('Обломки крыши'), z: 3, scale: 0.8 }],
  ['B:Debris_Stone_Block_Pile_04', 23, 37.4, 0, { ...flat('Обломки крыши'), z: 2, scale: 1.6 }],
  ['B:Debris_Stone_Block_Pile_04', 24.8, 41, 90, { ...flat('Обломки крыши'), z: 2, scale: 1.4 }],
  ['S:hay_stack_02', 25.2, 33, 0, { name: 'Прелая солома', ft: 1 }],
  ['D:trough_1a', 25.5, 35, 0, { name: 'Кормушка', ft: 2, scale: 0.7 }],
]
export const IN_YARD: Item[] = [
  ...YARDED,
  ...seen(HARBOUR, 1),
  ...HALL,
  // под балконом
  ['D:chair_6c', 16.75, 14, 90, { name: 'Кресло Гримджоу', ft: 3, z: 3, scale: 1.25 }],
  ['D:table_10b', 17.95, 14, 90, { ...waist('Стол: отчёты разбойников и пустые тарелки'), scale: 0.85 }],
  ['B:Paper_Scatter_01', 17.95, 13.8, 20, small('Отчёты: «телега муки, около Б.»')],
  ['D:plate_3b', 18, 14.7, 0, small('Пустая тарелка')],
  lamp(17, 11.2),
  lamp(17, 16.8),
  lamp(24.9, 12.4),
  ...KITCHEN,
  ...SERVANTS,
  ...OUTBUILDINGS,
  ...GATES,
  ...RUIN,
]

const shelf = (x: number, y: number, rot: number, name = 'Пустая книжная полка'): Item => ['D:shelf_1a', x, y, rot, { name, ft: 6, move: true, scale: 0.75 }]
const winch = (x: number, y: number, name: string): Item => ['M:rope_mechanism_1c', x, y, 90, { name, ft: 3, move: true, scale: 1 }]
export const ON_WALLS: Item[] = [
  ...seen(YARDED, 1),
  ...seen(HARBOUR, 2),
  ...seen(
    HALL.filter((i) => i[0] !== 'D:candle_3a'),
    1,
  ),
  // верхняя сторожка
  winch(10.9, 38, 'Ворот: засов ворот, три действия'),
  winch(14.8, 38, 'Ворот: решётка, три действия'),
  ...bunk(11.5, 43.7, 320),
  ...bunk(14.3, 43.7, 40),
  ['D:bed_6a', 11.05, 45.2, 270, { ...waist('Койка Хольгера, под ней запертый сундук'), scale: 0.75 }],
  chest(11.2, 46.4, 220, 'Сундук Хольгера: 150 см, 40 зм, два зелья'),
  lamp(12.9, 42.9),
  // библиотека Уршноры
  shelf(13.3, 9.35, 0),
  shelf(14.6, 9.35, 0, 'Полка: дюжина морских книг, по 25 зм'),
  shelf(12.8, 12.05, 180),
  ['D:bed_1c', 15.55, 10.2, 0, { ...waist('Кровать Уршноры, под ней сундучок'), scale: 0.72 }],
  ['D:table_10b', 13.3, 10.9, 90, { ...waist('Письменный стол'), scale: 0.62 }],
  ['D:chair_6c', 13.95, 10.9, 270, { name: 'Стул', z: 2, scale: 0.8 }],
  lamp(13.3, 11.3),
  // караулка
  ...bunk(15.5, 16, 90),
  ...bunk(15.5, 17.4, 90),
  ['D:table_1a', 13, 16.6, 0, { ...waist('Стол'), scale: 0.85 }],
  lamp(13, 16.6),
  // палаты лорда
  ['D:bed_1b', ...xy(K.at(3.9, 212)), 300, { ...waist('Жёсткая койка Гримджоу'), scale: 0.78 }],
  ['D:table_12b', 9.6, 15.1, 0, { ...waist('Стол'), scale: 0.72 }],
  ['D:chair_6c', 8.7, 15.1, 90, { name: 'Стул', z: 2, scale: 0.8 }],
  ['D:chair_6c', 10.5, 15.1, 270, { name: 'Стул', z: 2, scale: 0.8 }],
  lamp(9.6, 15.1),
  chest(10.6, 18.3, 200, 'Большой сундук: 600 см и 450 эм'),
  chest(11.5, 18.6, 180, 'Большой сундук: лазуриты'),
  chest(9.6, 17.6, 215, 'Большой сундук: награбленное'),
  lamp(15.6, 13.6),
  // дырявая крыша конюшни
  ['B:Roof_Hole_13', 23.7, 37.2, 90, { ...flat('Провал в крыше'), z: 3, size: [3.2, 2.3] }],
  ['B:Roof_Hole_15', 24.1, 40.6, 80, { ...flat('Провал в крыше'), z: 3, size: [2.3, 1.95] }],
]
