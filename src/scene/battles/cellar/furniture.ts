/** Обстановка подвалов: одинаковая во все сезоны и общие помощники. 0° — спинка вверх, 90 — вправо, 180 — вниз, 270 — влево. */
import type { Item, Look } from '../plan'

export const flat = (name: string): Look => ({ name, flat: true, z: 1 })
export const waist = (name: string): Look => ({ name, ft: 3, move: true })
export const small = (name: string): Look => ({ name, z: 4 })
export const lantern = (x: number, y: number, light = 10): Item => ['D:lantern_1c', x, y, 0, { name: 'Фонарь', z: 5, light, steady: true }]
export const candle = (x: number, y: number): Item => ['D:candle_3a', x, y, 0, { name: 'Огарок', z: 5, light: 5, steady: true, scale: 0.7 }]
export const blood = (x: number, y: number, rot = 0): Item => ['B:Blood_07', x, y, rot, { ...flat('Кровь'), scale: 0.9 }]
export const cot = (x: number, y: number, rot = 0, size: [number, number] = [0.75, 1.45]): Item => [
  'B:Bed_Cot_01',
  x,
  y,
  rot,
  { name: 'Тюфяк', flat: true, z: 1, size, tint: '#b9a883' },
]

const barrel = (x: number, y: number, size: number): Item => ['I:barrel_4d', x, y, 0, { name: 'Бочка с солониной', size: [size, size], ft: 3, move: true }]
const crate = (x: number, y: number, size: number, rot = 0): Item => ['B:Crate_02', x, y, rot, { ...waist('Ящик с едой'), size: [size, size] }]
const bricks = (kind: string, x: number, y: number, rot: number, scale = 0.9): Item => [
  `I:rubble_bricks_${kind}`,
  x,
  y,
  rot,
  { name: 'Обломки кладки', flat: true, z: 2, scale },
]
const stones = (x: number, y: number, rot: number): Item => ['B:Debris_Stone_Pile_03', x, y, rot, { ...flat('Камни'), scale: 0.7 }]
const web = (ref: string, x: number, y: number, rot: number): Item => [ref, x, y, rot, { name: 'Паутина', flat: true, z: 5, scale: 0.8 }]
const rat = (x: number, y: number, rot: number, kind = 1): Item => [`B:Rat_0${kind}`, x, y, rot, { name: 'Крыса', z: 3, scale: 0.7 }]
/** марш каменной лестницы; верхний светлее */
const flight = (x: number, y: number, rot: number, top: boolean): Item => [
  'D:stairs1',
  x,
  y,
  rot,
  { ...flat('Каменная лестница'), size: [0.94, 1], tint: top ? '#ffffff' : '#a9a5a1' },
]
const wine = (x: number, y: number, rot: number, kind: string): Item => [
  `M:bottle_rack_a_${kind}`,
  x,
  y,
  rot,
  { ...waist('Прогнившая винная стойка'), scale: 0.95, tint: '#cfc0ad' },
]
const shards = (x: number, y: number, rot: number): Item => ['B:Bottle_Wine_Broken_01', x, y, rot, { name: 'Битая бутылка', flat: true, z: 2, scale: 0.8 }]
const hook = (x: number, y: number): Item => ['B:Chain_Broken_03', x, y, 90, { name: 'Крюк под потолком', z: 6, scale: 0.7, tint: '#8c8a90' }]

export const PLACE: Item[] = [
  // лестницы: нижний марш у пола, верхний у двери
  flight(-4.5, 3.5, 0, false),
  flight(-5.5, 2.5, 90, true),
  flight(1.5, 13.5, 90, false),
  flight(0.5, 14.5, 0, true),
  flight(9.5, 18.5, 90, false),
  flight(8.5, 18.5, 90, true),
  flight(11.5, 3.5, 90, false),
  flight(12.5, 2.5, 0, true),
  ['D:stairs1', 8.5, 15.5, 0, { ...flat('Ступени вниз'), size: [0.9, 0.9], tint: '#a9a5a1' }],
  ['D:stairs1', 5.45, 17.5, 90, { ...flat('Ступени вниз'), size: [0.9, 0.7], tint: '#a9a5a1' }],
  ['D:barrel_1a', -4.35, 2.35, 0, { ...waist('Бочка'), size: [0.5, 0.5] }],

  // стоки: осыпи на дорожке и уступе
  stones(-7.45, 5.2, 0),
  stones(-7.3, 8.7, 50),
  stones(-5.5, 13.8, 120),
  ['D:sewer_3aa', -8.5, 0.5, 0, { ...flat('Слив'), scale: 0.8 }],
  ['D:sewer_3aa', 13.5, 9.5, 0, { ...flat('Слив'), scale: 0.8 }],

  // подвал с колоннами: пролом в старой стене между половинами
  bricks('2a', 8.5, 1.5, 0),
  bricks('4a', 8.4, 3.6, 40),
  bricks('3a', 8.8, 4.3, 110, 0.7),
  web('D:web_02', 0.5, 0.5, 0),
  web('D:web_05', 13.5, 7.5, 180),
  web('D:web_07', 13.5, 0.5, 90),
  stones(3.4, 2.5, 70),
  // дверь наверху заложена
  ['I:rubble_bricks_12a', 12.5, 2.12, 0, { name: 'Кирпичная кладка вместо двери', z: 4, size: [0.9, 0.3], ft: 7, move: true }],

  // винный погреб
  wine(15.7, -1.65, 0, '1b'),
  wine(17.2, -1.65, 0, '2b'),
  wine(17.65, -0.3, 90, '1c'),
  wine(17.65, 1.2, 90, '1b'),
  shards(16.3, -0.9, 40),
  shards(17, 0.6, 200),
  shards(15.6, 0.1, 110),
  shards(16.8, 2, 300),
  web('D:web_05', 17.5, 2.5, 180),
  web('D:web_07', 16.4, 6.5, 270),

  // обвал: рухнувшая стена между x = 6…10 и 10…13
  bricks('12a', 10.1, 12.6, 0, 0.8),
  bricks('2a', 10.3, 13.4, 80),
  bricks('3a', 9.6, 13.7, 200, 0.8),
  bricks('4a', 11.1, 12.2, 20, 0.7),
  stones(12.5, 11.5, 30),
  stones(12.3, 14.4, 80),
  stones(6.5, 11.5, 10),
  ['B:Debris_Wood_Pile_10', 11.6, 13.6, 30, { ...flat('Мусор'), scale: 0.8 }],
  rat(12.6, 13.2, 300),

  // проход за ржавой дверью и комната с бойницами
  stones(16.4, 11.5, 0),
  stones(16.6, 13.2, 140),
  bricks('4a', 15.2, 14.6, 10, 0.6),

  // чулан: крюки на потолке
  hook(12.5, 16.6),
  hook(12.5, 17.5),
  hook(12.5, 18.4),

  // подвал с крысами: бочки и ящики у лестницы
  crate(1.45, 14.45, 0.6),
  barrel(1.85, 15, 0.5),
  crate(1.4, 15.5, 0.55, 8),
  crate(0.4, 15.55, 0.55),
  barrel(0.95, 15.6, 0.42),
  ['D:sack_4b', 4.6, 18.5, 20, { name: 'Мешок муки', z: 3 }],
  ['D:sack_1c', 4.1, 18.6, 200, { name: 'Мешок', z: 3 }],
  rat(3.2, 14.3, 60),
  rat(4.2, 15.9, 200, 3),
  rat(2.6, 18.3, 130, 2),
  web('D:web_07', 4.5, 14.4, 90),

  // склад мебели
  ['D:desk_1b', 0.45, 16.9, 270, { ...waist('Поцарапанный стол'), scale: 0.6 }],
  ['B:Chair_Broken_01', 1.15, 16.6, 100, { name: 'Сломанное кресло', z: 3, scale: 0.75 }],
  ['B:Chair_Broken_02', 0.45, 18.55, 190, { name: 'Сломанное кресло', z: 3, scale: 0.75 }],
  ['B:Chair_Basic_Laying_01', 1.1, 18.55, 60, { name: 'Опрокинутый стул', z: 3, scale: 0.75 }],
  ['I:table_1a', 1.6, 18.5, 0, { ...waist('Журнальный столик'), size: [0.55, 0.55] }],
  ['I:table_1a', 0.4, 17.85, 0, { ...waist('Журнальный столик'), size: [0.5, 0.5] }],
  ['D:chest_7a', 1.5, 17.7, 90, { ...waist('Пустой сундук'), scale: 0.8 }],
]
