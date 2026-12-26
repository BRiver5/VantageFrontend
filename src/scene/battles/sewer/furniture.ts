/** Обстановка перекрёстка и погреба над ним. 0° — спинка вверх, 90 — вправо, 180 — вниз, 270 — влево. */
import { flat, small, tall, waist } from '../alley/furniture'
import type { Item } from '../plan'

const lantern = (x: number, y: number, light = 15): Item => ['D:lantern_1c', x, y, 0, { name: 'Фонарь', z: 5, light, steady: true }]
const stub = (x: number, y: number): Item => ['D:candle_3a', x, y, 0, { name: 'Огарок у знака', z: 5, light: 10, steady: true, scale: 0.7 }]
const stones = (x: number, y: number, rot: number, scale = 0.7): Item => ['B:Debris_Stone_Pile_03', x, y, rot, { ...flat('Камни'), scale }]
const bricks = (kind: string, x: number, y: number, rot: number, scale = 0.9): Item => [
  `I:rubble_bricks_${kind}`,
  x,
  y,
  rot,
  { ...flat('Обломки кладки'), scale },
]
const rat = (x: number, y: number, rot: number, kind = 1): Item => [`B:Rat_0${kind}`, x, y, rot, { name: 'Крыса', z: 3, scale: 0.7 }]
const web = (kind: string, x: number, y: number, rot: number): Item => [`D:web_${kind}`, x, y, rot, { name: 'Паутина', flat: true, z: 5, scale: 0.8 }]
const slime = (x: number, y: number, rot: number, size: number): Item => [
  'B:Slime_03',
  x,
  y,
  rot,
  { ...flat('Склизкое пятно'), size: [size * 0.75, size * 0.6], tint: '#a39a7c' },
]
const drain = (x: number, y: number): Item => ['D:sewer_3aa', x, y, 0, flat('Слив')]
/** устье трубы: раструбом от стены */
const spout = (x: number, y: number, rot: number): Item => ['D:sewer_2a', x, y, rot, { name: 'Сточная труба', z: 3, ft: 2, scale: 0.8 }]
const barrel = (x: number, y: number, size: number, name = 'Бочка эля'): Item => ['I:barrel_4d', x, y, 0, { ...waist(name), size: [size, size] }]
const crate = (x: number, y: number, size: number, rot = 0): Item => ['B:Crate_02', x, y, rot, { ...waist('Ящик'), size: [size, size] }]
const net = (kind: number, x: number, y: number, rot = 0): Item => [`B:Fish_Net_0${kind}`, x, y, rot, { name: 'Свёрнутая сеть', z: 3, ft: 2 }]

export const SEWER_ITEMS: Item[] = [
  // перекрёсток: лестница в шахте, фонарь на крюке
  ['I:ladder_1b', 17, 6.4, 0, { ...flat('Лестница к люку'), size: [0.75, 0.95] }],
  lantern(18.1, 7.45),
  spout(20.95, 8.35, 45),
  spout(13.05, 15.65, 225),
  ['D:sewer_tool_1a', 21.6, 11.2, 0, { name: 'Вентиль заслонки', z: 4 }],
  drain(14.8, 7.6),
  drain(19.6, 16.4),
  slime(20.9, 15.2, 30, 0.8),
  bricks('2a', 13.3, 8.35, 20, 0.7),
  bricks('4a', 21.2, 14.3, 130, 0.7),
  rat(15.4, 16.2, 250),
  ['D:skulls_3a', 21.3, 9.5, 20, { ...flat('Кости'), scale: 0.6 }],

  // запад: дорога к укрытию
  stub(12.4, 13.6),
  stub(3.7, 6.6),
  stones(6.9, 9.6, 40),
  stones(3.4, 10.4, 120),
  slime(8.4, 10.5, 80, 0.7),
  rat(2.2, 6.5, 100, 3),
  spout(10.9, 13.6, 180),
  bricks('12a', 8.8, 15.4, 0, 0.8),
  bricks('2a', 8.6, 16, 90, 0.8),
  bricks('3a', 9.1, 14.7, 200, 0.7),
  stones(9.1, 15.9, 10),
  web('02', 8.4, 14.5, 0),

  // восток: дальние стоки, знаков здесь нет
  spout(31.4, 6.4, 0),
  stones(25.1, 10, 0),
  stones(32.6, 9.5, 70),
  bricks('3a', 28, 11.4, 45, 0.7),
  slime(30.4, 6.7, 10, 0.8),
  rat(26.6, 12.7, 320),
  drain(27.1, 7.9),
  lantern(29.4, 9.9, 10),

  // отстойник и обходная труба
  ['D:sewer_1a', 31.5, 17.2, 0, { ...waist('Старая труба'), scale: 0.95 }],
  ['D:sewer_3a', 31.35, 19.3, 180, { ...waist('Колено трубы'), scale: 0.8 }],
  ['D:sewer_2a', 28.5, 15.45, 0, { name: 'Сточная труба', z: 3, ft: 2 }],
  ['D:sewer_tool_1a', 27.3, 15.5, 0, { name: 'Вентиль заслонки', z: 4 }],
  ['D:sewer_6aa', 28.5, 18.5, 0, flat('Решётка на дне')],
  ['B:Skeleton_19', 24, 16.2, 30, { name: 'Чей-то скелет', flat: true, z: 2 }],
  ['D:sack_1c', 23.5, 15.1, 40, { name: 'Рваный мешок', z: 3 }],
  barrel(25.6, 21.4, 0.8, 'Пустая бочка'),
  ['I:barrel_broken_3c', 26.6, 21.3, 40, { name: 'Разбитая бочка', z: 3, scale: 0.8 }],
  crate(31.4, 21.4, 0.8, 8),
  bricks('2a', 30.9, 15.8, 60),
  bricks('4a', 25.7, 19.6, 0, 0.7),
  stones(29.4, 21.3, 80),
  slime(24.4, 18, 0, 0.9),
  slime(26, 17.4, 60, 0.8),
  web('07', 31.6, 15.4, 90),
  rat(27.6, 21.2, 80),
  lantern(26.1, 15.6, 10),
  stones(21.3, 18.1, 60),
  rat(20.3, 18.2, 90, 2),

  // юг: отсюда пришли герои
  stub(15.4, 16.6),
  stones(22.4, 24, 0),
  stones(16.6, 21.7, 140),
  spout(20.7, 21.1, 45),
  slime(19.4, 23.9, 200, 0.7),
  rat(19.4, 20.1, 200),
  lantern(22.7, 24.6, 10),

  // кладовая ассенизаторов: лопаты, вёдра, тачка
  ['D:wheelbarrow_1a', 11.2, 21.7, 30, { ...waist('Тачка'), scale: 0.9 }],
  ['D:shovel_2a', 14.6, 21.3, 0, small('Лопата')],
  ['D:shovel_2a', 14.6, 22.1, 12, small('Лопата')],
  ['D:broom_5a', 14.2, 22.5, 90, small('Метла')],
  ['D:shelf_4a', 11.2, 18.1, 0, { ...tall('Полка с инструментом'), scale: 0.8 }],
  ['D:bucket_2a', 12.6, 18.2, 0, small('Ведро')],
  ['D:bucket_2b', 13.1, 18.4, 0, small('Ведро')],
  ['D:bucket_1b', 9.9, 18.3, 0, { ...small('Ведро с жёлтым мелом'), scale: 1.2, tint: '#f0d35a' }],
  ['D:sewer_tool_1b', 9.75, 20, 0, small('Запасной вентиль')],
  ['D:sewer_10a', 9.9, 22.5, 0, { name: 'Колено трубы', z: 3 }],
  ['D:sewer_4a', 12.9, 22.55, 90, { ...waist('Труба'), scale: 0.7 }],
  ['I:table_1a', 12.1, 20, 0, { ...waist('Столик'), size: [0.9, 0.9] }],
  lantern(12.1, 20, 15),
  ['D:bucket_1a', 13, 20.1, 0, { name: 'Перевёрнутое ведро', z: 3, scale: 1.3 }],
]

export const CELLAR_ITEMS: Item[] = [
  ['D:sewer_3aa', 17, 6.4, 0, { ...flat('Крышка люка'), size: [0.95, 0.95], tint: '#c9c6bd' }],
  ['D:stairs_1ca', 12, 3.1, 0, { ...flat('Лестница в таверну'), size: [1.2, 1.9] }],
  ['I:barrel_side_1a', 14.2, 2.95, 0, waist('Бочка эля на козлах')],
  ['I:barrel_side_1c', 15.4, 2.95, 0, waist('Бочка эля на козлах')],
  ['I:barrel_side_1a', 16.6, 2.95, 0, waist('Бочка эля на козлах')],
  ['I:barrel_side_1c', 17.8, 2.95, 0, waist('Бочка эля на козлах')],
  ['I:fish_rack_1a', 20.8, 3.3, 0, { ...waist('Вяленая рыба'), scale: 0.85 }],
  ['I:fish_barrel_1b', 22.4, 5, 0, waist('Бочка с рыбой')],
  ['I:fish_barrel_1a', 22.4, 7.4, 0, waist('Бочка с рыбой')],
  barrel(11.6, 9.4, 0.9),
  barrel(12.5, 9.45, 0.8),
  barrel(11.55, 8.5, 0.75),
  crate(14.2, 9.4, 0.9),
  crate(15.2, 9.45, 0.8, 6),
  crate(14.6, 8.6, 0.7, 14),
  net(2, 18.6, 9.4),
  net(4, 19.4, 9.3, 40),
  ['D:shelf_4a', 21.4, 9.6, 180, { ...tall('Полка с бутылками'), scale: 0.9 }],
  ['D:sack_4b', 11.6, 6.4, 0, { name: 'Мешок соли', z: 3 }],
  ['D:sack_4b', 11.7, 5.7, 70, { name: 'Мешок соли', z: 3 }],
  ['D:broom_5a', 13.3, 2.6, 10, small('Метла')],
  ['D:rope_1a', 13, 6.9, 0, small('Моток верёвки')],
  rat(20, 7.8, 220),
  lantern(13.2, 4.4, 15),
  lantern(20.2, 6, 15),
  // ледник
  ['I:fish_rack_1a', 25.2, 4.95, 0, { ...waist('Свежий улов'), scale: 0.6 }],
  ['I:fish_barrel_1b', 26.4, 5.6, 40, waist('Бочка с рыбой')],
  crate(26.4, 7.8, 0.8),
  crate(25.5, 7.9, 0.7, 5),
  lantern(23.6, 7.9, 10),
]
