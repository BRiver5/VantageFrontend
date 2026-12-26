/**
 * Обстановка укрытия гильдии Занатара: бедно, грязно, соломенные тюфяки и ржавое железо.
 * 0° — спинка вверх, 90 — вправо, 180 — вниз, 270 — влево.
 */
import type { Item, Look } from '../plan'

const waist = (name: string): Look => ({ name, ft: 3, move: true })
const tall = (name: string): Look => ({ name, ft: 7, move: true })
const small = (name: string): Look => ({ name, z: 4 })
const flat = (name: string): Look => ({ name, flat: true, z: 1 })
const lit = (ref: string, x: number, y: number, light: number, look: Look = {}): Item => [ref, x, y, 0, { name: 'Фонарь', z: 5, light, steady: true, ...look }]
const lantern = (x: number, y: number, light = 15) => lit('D:lantern_1c', x, y, light)
const brazier = (x: number, y: number) => lit('D:braziers_1a', x, y, 15, { name: 'Жаровня', ft: 3, move: true, z: 3, scale: 0.8 })

/** соломенный тюфяк: по нему можно пройти */
const straw = (x: number, y: number, rot = 0): Item => [
  'B:Bed_Cot_01',
  x,
  y,
  rot,
  { name: 'Соломенный тюфяк', flat: true, z: 1, size: [0.7, 1.35], tint: '#b3a37c' },
]
const rags = (kind: string, x: number, y: number, rot: number): Item => [
  `D:clothing_rubble_${kind}`,
  x,
  y,
  rot,
  { name: 'Поношенная одежда', flat: true, z: 2 },
]
const rust = (ref: string, x: number, y: number, rot: number): Item => [ref, x, y, rot, { name: 'Ржавое оружие', z: 2, scale: 0.75, tint: '#b98a63' }]
const shackle = (x: number, y: number, rot: number): Item => ['B:Chain_Broken_03', x, y, rot, { name: 'Ржавые кандалы', z: 2, scale: 0.9, tint: '#b98a63' }]
const barrel = (x: number, y: number, size: number, rot = 0): Item => [
  size > 0.7 ? 'I:barrel_4d' : 'I:barrel_2c',
  x,
  y,
  rot,
  { name: 'Бочка', size: [size, size], ft: 3, move: size > 0.5 },
]
const crate = (x: number, y: number, size: number, rot = 0): Item => ['B:Crate_02', x, y, rot, { ...waist('Ящик'), size: [size, size] }]
const rubble = (x: number, y: number, rot: number): Item => ['B:Debris_Stone_Pile_03', x, y, rot, { name: 'Камни', flat: true, z: 1, scale: 0.6 }]
const grate = (x: number, y: number): Item => ['D:sewer_1aa', x, y, 0, { ...flat('Решётка: внизу туннель'), size: [0.72, 0.85] }]
/** ступени: переносят на другой ярус */
const steps = (x: number, y: number, name: string): Item => ['D:stairs_1ca', x, y, 180, { ...flat(name), size: [0.92, 1.95], tint: '#a7a3a0' }]
/** плита над лазом */
const slab = (x: number, y: number): Item => ['B:pillar_stone_15', x, y, 4, { ...flat('Неплотная плита'), size: [0.85, 0.85] }]

export const MAIN: Item[] = [
  // ступени, на которых меняется ярус
  steps(3.5, 3, 'Ступени под сток'),
  steps(19.5, 9, 'Ступени под сток'),
  slab(23.5, 9.5),
  slab(23.5, 4.5),

  // посты: гоблины уснули, рядом стрелы и объедки
  ['B:Weapon_Arrow_Bucket_01', 6.6, 4.4, 0, small('Стрелы')],
  ['D:sack_1c', 4.4, 5.6, 20, { name: 'Мешок', z: 3 }],
  ['D:skull_01', 5, 4.4, 30, small('Обглоданный череп')],
  lantern(4.4, 4.4, 10),
  ['B:Weapon_Arrow_Bucket_01', 12.6, 9.4, 0, small('Стрелы')],
  ['D:sack_1a', 11.6, 9.4, 330, { name: 'Мешок', z: 3 }],
  lantern(12.6, 10.6, 10),

  // захламлённая комната: гардероб и оружейная
  ['D:weapon_rack', 2, 8.35, 0, { ...waist('Стойка с ржавым оружием'), scale: 0.7, tint: '#c9a27c' }],
  ['D:shelf_4a', 1.3, 9.6, 270, tall('Полка')],
  rust('D:weapon_4c', 2.6, 9.3, 40),
  rust('D:weapon_6c', 3.4, 9.7, 110),
  rust('D:weapon_4c', 2.2, 10.5, 290),
  rags('12a', 3.2, 10.5, 20),
  rags('10a', 1.7, 10.4, 80),
  rags('16b', 2.6, 9.9, 200),
  rags('1b', 3.6, 8.9, 0),
  crate(3.6, 10.6, 0.6, 12),
  lantern(1.4, 8.4, 10),

  // стоки: мусор у стен и сорванная решётка
  ['D:skulls_3a', 7.5, 12, 0, { name: 'Кости', flat: true, z: 1, scale: 0.6 }],
  rubble(7.5, 10.9, 40),
  ['D:sewer_3aa', 7.4, 9.4, 0, { ...flat('Слив'), scale: 0.9 }],
  // решётки на дне стока — там, где под ним проходят туннели нижнего яруса
  grate(8.5, 1.5),
  grate(19.5, 7.5),
  grate(23.5, 7.5),

  // чёрный ход: столб со знаком, ключ к порталу в южной стене
  ['B:pillar_stone_13', 15, 15, 0, { name: 'Столб со знаком Занатара', ft: 10, move: true, sight: true, size: [0.7, 0.7] }],
  ['D:sewer_3aa', 15, 15, 0, { name: 'Выемка под каменный глаз', z: 4, scale: 0.8 }],
  lantern(13.4, 16.6),
  rubble(16.6, 13.4, 100),

  // камеры: солома и кандалы
  straw(15, 10.8, 90),
  shackle(14.3, 11.6, 0),
  shackle(15.7, 11.5, 90),
  straw(10.6, 15, 0),
  shackle(11.5, 14.3, 90),
  straw(23.4, 13, 0),
  shackle(22.5, 12.4, 90),
  straw(23.4, 16, 0),
  shackle(22.5, 15.4, 90),
  ['B:Curtain_01', 21, 12.5, 90, { name: 'Занавеска', z: 5, size: [0.95, 0.3], sight: true }],
  ['B:Curtain_01', 21, 16.5, 90, { name: 'Занавеска', z: 5, size: [0.95, 0.3], sight: true }],

  // длинный зал: допрос на ковре, помост с каменным креслом на юге
  ['B:Carpet_Cloth_Square_02', 19.5, 13.4, 0, { ...flat('Истёртый ковёр'), z: 0, size: [2.2, 3] }],
  ['B:Blood_05', 19.6, 13.9, 30, { ...flat('Кровь'), scale: 0.9 }],
  brazier(18.5, 10.5),
  brazier(20.5, 19.5),
  ['D:desk_1b', 20.6, 11.5, 90, { ...waist('Стол с инструментами'), scale: 0.6 }],
  ['D:weapon_6c', 20.6, 11.4, 60, { ...small('Нож'), scale: 0.6 }],
  ['D:stairs_1ca', 18.5, 17.55, 180, { ...flat('Ступени помоста'), size: [0.9, 0.75], tint: '#a7a3a0' }],
  ['D:stairs_1ca', 20.5, 17.55, 180, { ...flat('Ступени помоста'), size: [0.9, 0.75], tint: '#a7a3a0' }],
  ['M:throne_1e', 19.5, 18.4, 180, { name: 'Каменное кресло', ft: 4, size: [1.25, 1.25], tint: '#a9a7ad' }],
  ['D:chest_7a', 19.5, 19.55, 0, waist('Сундучок Грум’шара')],

  // комната с лазом почти пуста
  rubble(22.4, 10.6, 0),
  lantern(21.4, 10.6, 10),

  // погреб таверны: кладовые, лестница наверх, стойка у стены
  barrel(0.45, 13.45, 0.6),
  barrel(1.4, 13.35, 0.45),
  barrel(1.45, 14.6, 0.55),
  barrel(0.5, 17.45, 0.75),
  barrel(1.25, 17.5, 0.55),
  barrel(0.45, 16.6, 0.6),
  crate(1.5, 16.45, 0.5),
  ['D:stairs_1ca', 2.55, 15.55, 0, { ...flat('Лестница в таверну'), size: [0.85, 2.9] }],
  crate(3.55, 13.5, 0.65),
  crate(4.45, 13.5, 0.7, 6),
  ['D:shelf_4a', 4.75, 17, 90, { ...tall('Полка с бутылками'), scale: 0.8 }],
  lantern(3.6, 17.5),

  // погреб Пибодисов: здесь варят пиво
  ['M:cauldron_1a', 24.5, 3.6, 0, { ...waist('Пивной котёл'), scale: 0.9 }],
  barrel(23.5, 1.5, 0.7),
  barrel(24.2, 1.45, 0.6),
  barrel(23.45, 2.25, 0.6),
  ['D:sack_4b', 23.5, 3.1, 0, { name: 'Мешок ячменя', z: 3 }],
  ['D:stairs_1ca', 26.5, 3, 0, { ...flat('Лестница в дом'), size: [0.9, 1.95] }],
  barrel(25.5, 4.5, 0.7),
  barrel(25.6, 3.7, 0.55),
  crate(26.5, 4.55, 0.65, 8),
  crate(25.6, 2.9, 0.55),
  lantern(24.6, 4.6),
  lantern(26.6, 1.4, 10),
]

export const LOWER: Item[] = [
  steps(3.5, 3, 'Ступени к посту'),
  steps(19.5, 9, 'Ступени к залу'),
  slab(23.5, 9.5),
  slab(23.5, 4.5),
  rubble(6.5, 1.35, 0),
  rubble(19.6, 5.5, 70),
  rubble(23.5, 7, 20),

  // пустая спальня
  straw(11.6, 2.8, 4),
  straw(12.5, 2.9, 356),
  straw(13.45, 2.7, 3),
  straw(11.6, 4.25, 358),
  straw(12.55, 4.2, 8),
  straw(13.1, 1.5, 92),
  rags('14b', 13.6, 3.8, 10),
  ['D:sack_1c', 11.4, 1.4, 0, { name: 'Мешок', z: 3 }],
  lantern(12.1, 1.35, 10),

  // спальня Земка: мебель сдвинута к двери уборной
  straw(15.5, 1.85, 2),
  straw(15.5, 3.3, 357),
  straw(16.45, 4.2, 5),
  straw(17.45, 4.2, 354),
  straw(16.45, 3.2, 95),
  straw(17.4, 3, 0),
  ['D:desk_1b', 17.7, 1.55, 97, { ...waist('Стол у двери'), scale: 0.6 }],
  ['D:chair_2b', 17.25, 1.3, 40, { name: 'Стул', ft: 2, scale: 0.75 }],
  ['D:chest_7a', 17.2, 1.95, 80, waist('Сундук')],
  lantern(15.4, 4.6),

  // уборная: дыра в полу, слизь и кости двух гоблинов
  ['B:Toilet_02', 20.5, 0.45, 0, { ...flat('Дыра в полу'), size: [0.85, 0.85] }],
  ['B:Slime_03', 20.3, 0.8, 0, { ...flat('Слизь'), size: [1.2, 1.2], tint: '#9aa08f', z: 1 }],
  ['D:skulls_3a', 19.7, 1.4, 60, { name: 'Кости гоблинов', flat: true, z: 2, scale: 0.6 }],
  rust('D:weapon_6c', 20.4, 1.7, 30),
  lantern(19.3, 0.35, 10),
]
