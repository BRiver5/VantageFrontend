/** Обстановка пещеры некроманта: тела, столы из валунов, инструменты, костюмы. 0° – верх рисунка вверх, 90 – вправо, 180 – вниз, 270 – влево. */
import type { Item, Look } from '../plan'

const flat = (name: string): Look => ({ name, flat: true, z: 1 })
const small = (name: string): Look => ({ name, z: 4 })
const waist = (name: string): Look => ({ name, ft: 3, move: true })
/** трупная бледность */
const PALE = '#b9b6a4'

const torch = (x: number, y: number, rot: number, light = 20): Item => ['D:torch_1a', x, y, rot, { name: 'Факел', z: 5, scale: 1.4, light, steady: true }]
const boulder = (n: number, x: number, y: number, size: number, rot = 0): Item => [
  `N:rock_stone_${n}`,
  x,
  y,
  rot,
  { name: 'Валун', size: [size * 0.78, size], ft: 3, move: true },
]
const pebbles = (x: number, y: number, rot: number): Item => ['B:Debris_Stone_Block_Pile_04', x, y, rot, { ...flat('Камни'), scale: 1.4 }]
const blood = (n: string, x: number, y: number, rot: number, scale = 1): Item => [
  `B:Blood_${n}`,
  x,
  y,
  rot,
  { ...flat('Засохшая кровь'), scale, tint: '#8c5a50' },
]
const rags = (kind: string, x: number, y: number, rot: number): Item => [`D:clothing_rubble_${kind}`, x, y, rot, { name: 'Тряпьё', flat: true, z: 2 }]
const corpse = (ref: string, x: number, y: number, rot: number, scale = 0.8): Item => [ref, x, y, rot, { name: 'Труп', flat: true, z: 2, scale, tint: PALE }]

/** стол-валун с телом: три в ряд, как на плане */
const TABLES = [45.6, 47.6, 49.6]
const tables = (): Item[] => TABLES.map((y) => ['N:rock_stone_36', 7, y, 90, { ...waist('Плоский валун'), size: [1.35, 2.5] }])
const TORCHES: [x: number, y: number, rot: number][] = [
  [1.9, 17.2, 90],
  [3, 38.6, 90],
  [4.4, 48.9, 90],
  [12.6, 43.6, 270],
  [8.7, 18.4, 180],
  [2.5, 28.7, 90],
  [12.6, 37.3, 270],
  [13.4, 22.9, 270],
]
const torches = (): Item[] => TORCHES.map(([x, y, rot]) => torch(x, y, rot))
const block = (): Item[] => [['N:rock_stone_40', 43.4, 54.7, 40, { ...waist('Плоский камень'), size: [1.4, 1.9] }], blood('05', 43.4, 54.7, 30, 0.7)]
const flesh = (x: number, y: number, part: string, rot: number): Item[] => [
  ['I:basket_4b', x, y, 0, { name: 'Корзина с частями тел', ft: 2, size: [0.85, 0.85] }],
  [`I:${part}`, x, y, rot, { ...small('Часть тела'), scale: 0.8, tint: PALE }],
]

const BUSHES =
  '4,65.8 13.2,67 16.6,68.9 22.3,68.4 21.4,72.4 24.3,72.9 25,71 29,74.7 27.6,77.6 24.4,78.4 29.4,76.7 19.7,74.9 17,83.6 22.8,86.4 35.4,77.6 37.2,78.8 38.4,84 33.9,79.6 37.8,84.6 38.9,85.2 34.7,87.4'
const LEAF = ['8a', '7b', '9a', '6a', '8b', '9b', '7a']
const bushes = (): Item[] =>
  BUSHES.split(' ').map((p, i) => {
    const [x, y] = p.split(',').map(Number)
    return [`N:bush_${LEAF[i % LEAF.length]}`, x, y, (i * 67) % 360, { name: 'Куст', ft: 3, scale: 1.05 + (i % 3) * 0.2 }]
  })
const sign = (x: number, y: number, rot: number): Item[] => [
  ['D:table_10a', x, y, rot, { name: 'Табличка: дальше чума', ft: 4, size: [1.25, 0.6] }],
  ['B:Paper_01', x, y, rot, { ...small('Подпись: Лорд Пикового Камня'), size: [0.75, 0.4] }],
]

/** у стен трупной: семь скелетов и пять свежих тел, трое скелетов стоят бойцами */
/** приставная лестница на карниз, верхом к стене */
const ladder: Item = ['I:ladder_1b', 42.75, 57.2, 215, { name: 'Приставная лестница на уступ', z: 3, size: [0.75, 1.1] }]

const GUESTS: Item[] = [
  corpse('D:body_8b', 54.5, 47.6, 340, 0.75),
  ['B:Skeleton_09', 55.35, 47.4, 0, { name: 'Скелет у стены', flat: true, z: 2, scale: 0.7 }],
  corpse('D:body_4b', 57.3, 47.2, 30, 0.75),
  ['B:Skeleton_09', 57.5, 48.3, 90, { name: 'Скелет у стены', flat: true, z: 2, scale: 0.6 }],
  corpse('D:body_17a', 56.6, 49.8, 160, 0.65),
  corpse('D:body_14b', 54.4, 49.4, 290, 0.75),
  ['B:Skeleton_12', 55.3, 50.2, 190, { name: 'Скелет у стены', flat: true, z: 2, scale: 0.7 }],
  corpse('D:body_7b', 54.3, 51, 250, 0.7),
  ['B:Skeleton_10', 56.3, 47.1, 350, { name: 'Скелет у стены', flat: true, z: 2, scale: 0.6 }],
  ['D:weapon_6c', 55.6, 48.9, 70, { name: 'Старый короткий меч', z: 2, tint: '#b98a63' }],
  ['D:weapon_6a', 56.2, 48.6, 200, { name: 'Старый короткий меч', z: 2, tint: '#b98a63' }],
]

const WORKSHOP: Item[] = [
  ...tables(),
  ['D:body_16b', 7, 45.6, 90, { name: 'Труп на столе', flat: true, z: 4, scale: 0.85, tint: PALE }],
  ['D:body_1a', 7, 47.6, 90, { name: 'Зашитый труп', flat: true, z: 4, scale: 1.05 }],
  ['B:Skeleton_06', 7, 49.6, 80, { name: 'Разобранный скелет', flat: true, z: 4, scale: 1 }],
  ...flesh(9.2, 45.3, 'meat_slab_1a', 20),
  ...flesh(9.3, 47.3, 'meat_slab_3a', 120),
  ...flesh(9.2, 49.4, 'meat_slab_1a', 200),
  ...flesh(4.7, 46.6, 'meat_slab_3a', 40),
  ...flesh(4.9, 48.4, 'meat_slab_2a', 300),
  blood('07', 8.2, 46.7, 0),
  blood('08', 6, 50.9, 60),
  // инструменты на каменной плите: все очень чистые
  ['D:tool_4a', 2.4, 24.75, 70, small('Пила')],
  ['I:knife_2a', 3.1, 24.7, 90, small('Нож')],
  ['D:tool_11a', 4.4, 24.6, 10, { ...small('Шило и игла'), scale: 1.2 }],
  ['B:Bowl', 5, 24.75, 0, { ...small('Металлическая чаша'), scale: 1.6 }],
  ['I:jug_1b', 5.7, 24.7, 30, { ...small('Кувшин спирта'), tint: '#d8dcdf' }],
  ['D:barrel_3a', 2.85, 26.4, 0, { name: 'Бочонок воды', size: [0.8, 0.8], ft: 3, move: true }],
  // гардероб для представлений
  ['M:mannequin_clothes_6d', 10.4, 41.4, 90, { name: 'Костюм на подставке', ft: 5 }],
  ['M:mannequin_clothes_7a', 10.7, 39.8, 80, { name: 'Костюм на подставке', ft: 5 }],
  ['M:clothes_pile_3a', 12.1, 40.4, 20, { name: 'Стопка костюмов', z: 3 }],
  ['M:clothes_pile_5d', 12.3, 41.3, 70, { name: 'Стопка костюмов', z: 3 }],
  ['D:table_10b', 5.2, 34.2, 90, { ...waist('Стол с выкройками'), scale: 0.9 }],
  ['B:Paper_Scatter_01', 5.2, 34.2, 20, small('Роли для мертвецов')],
  // пол неровный
  boulder(38, 3.4, 20.6, 1.5, 30),
  boulder(39, 11.7, 21, 1.6, 100),
  boulder(37, 3.2, 41.6, 1.6, 0),
  boulder(33, 8.4, 13.6, 1.1, 200),
  pebbles(4.7, 31, 40),
  pebbles(6.4, 15.2, 90),
  ['D:skulls_4a', 2.9, 36.6, 0, { ...flat('Кости'), scale: 1 }],
  ['B:Skeleton_19', 3.6, 32.3, 30, { ...flat('Куча костей'), scale: 0.9 }],
  ...torches(),
]

const STUDY: Item[] = [
  // подставка: груда рук, над ней свет
  ['D:altar_5aa', 43.5, 10.6, 0, { name: 'Подставка из мёртвых рук', ft: 3, move: true, size: [1.3, 1.3], tint: '#c9a18c' }],
  ['M:bell_sign_1b', 43.5, 10.6, 0, { name: 'Парящая сфера', z: 5, size: [0.6, 0.6], tint: '#cfeaff', light: 25, steady: true }],
  // убежище за драпировкой
  ['B:Bed_Cot_01', 48.65, 11.6, 5, { name: 'Постель Орейота', flat: true, z: 1, scale: 0.75, tint: '#b8a68f' }],
  ['M:backpack_f_2c', 48.7, 9.4, 10, { name: 'Припасы и 165 см, 78 зм', z: 3, scale: 0.8 }],
  ['D:chest_2a', 48.2, 13.6, 200, { name: 'Ларец: четыре гагата', z: 3, scale: 0.8 }],
  ['D:bucket_2b', 47.9, 8.4, 0, { name: 'Вода', z: 3 }],
  ['D:tool_7a', 49.1, 10.3, 60, small('Палочка снарядов')],
]

const CAVES: Item[] = [
  ...bushes(),
  ...sign(33.1, 80.7, 8),
  ...sign(43.4, 79, 335),
  boulder(38, 39.9, 80.4, 1.4, 40),
  boulder(37, 9.6, 74.2, 1.6, 70),
  boulder(39, 3.6, 80.4, 1.7, 20),

  // вход: полуголый мертвец лицом вниз
  ['D:body_16b', 45.1, 64.4, 200, { name: 'Полуголый мертвец', flat: true, z: 2, tint: PALE }],
  // концы скал у лаза
  boulder(38, 42.95, 62.2, 1.9, 15),
  boulder(39, 46.85, 62.1, 1.8, 200),
  boulder(36, 49, 80.1, 1.7, 20),
  boulder(31, 46.7, 68.6, 1, 80),
  pebbles(44.8, 70.8, 100),

  ...block(),
  boulder(33, 47.2, 49.6, 1.1, 120),
  ladder,
  pebbles(45.9, 57, 0),
  blood('03', 45, 56.6, 80, 0.8),
  torch(47.5, 56.4, 270, 15),
  torch(41, 50.6, 90, 15),
  ...GUESTS,
  torch(53.9, 48.9, 90, 10),
  blood('01', 33.6, 53, 90, 0.6),

  // сцена для танцующих мертвецов
  torch(23.6, 52.2, 90, 15),
  torch(27.2, 55.6, 270, 15),
  ['D:carpet_10a', 25.3, 53.6, 0, { ...flat('Истёртый ковёр: сцена'), z: 0, size: [2.6, 3.4], tint: '#8d8378' }],
  ['B:Shop_Bell', 26.4, 52, 0, { ...small('Бубенец'), scale: 0.6 }],
  rags('16b', 23.4, 55.6, 80),

  // тупик с пустыми сундуками
  ['D:chest_4ca', 15.6, 35.2, 340, { name: 'Железный сундук', ft: 2, tint: '#a9b0b8' }],
  ['D:chest_4ca', 16.75, 35.3, 10, { name: 'Железный сундук', ft: 2, tint: '#a9b0b8' }],
  torch(17.6, 34.3, 270, 10),

  ...WORKSHOP,
  ...STUDY,
  torch(22.6, 10.3, 180, 15),
  boulder(33, 25.4, 9.3, 0.8, 0),
  pebbles(20.6, 11.4, 0),
]

/** что видно с уступов: обстановка мастерской, пещеры с охраной и тупика, темнее, без теней и без света: пятна от факелов спорили бы с самим уступом */
const inSight = (x: number, y: number) =>
  (x < 14.5 && y > 12 && y < 53) || (x > 14.5 && x < 18 && y > 33 && y < 36.2) || (x > 39.6 && x < 49 && y > 48 && y < 58.5)
const BELOW: Item[] = CAVES.filter((it) => it !== ladder && inSight(it[1], it[2])).map(([ref, x, y, rot, o]): Item => [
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
    tint: '#b4b0b6',
  },
])

const LEDGES: Item[] = [
  ...BELOW,
  ladder,
  ['B:Crate_Mid_Open_01', 44.85, 59.9, 0, { name: 'Ящик с камнями', ft: 2, size: [0.8, 0.7] }],
  ['B:Debris_Stone_Block_Pile_04', 44.85, 59.9, 40, { ...small('Камни в ящике'), scale: 0.8 }],
  pebbles(45.4, 61.7, 20),
  ['B:Lever_01', 13.45, 35.95, 0, { ...small('Рычаг: камни над сундуками'), scale: 1.1 }],
]
export { CAVES, LEDGES }
