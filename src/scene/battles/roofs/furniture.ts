/** Крыши и улица под ними. Осложнения погони стоят прямо на пути: пролом, гнездо, флюгер, руны. */
import { flat, junk, lamp, small } from '../alley/furniture'
import { chimney } from '../alley/houses'
import type { Item } from '../plan'
import { LADDERS, RIDGES, ROTTEN } from './houses'

const HOLES = ['Roof_Hole_07', 'Roof_Hole_03', 'Roof_Hole_03', 'Roof_Hole_01']
const vane = (x: number, y: number, rot: number): Item => ['B:Roof_Accent_Weathervane', x, y, rot, { name: 'Флюгер', ft: 4, move: true, z: 5, scale: 0.9 }]
const pipes = (ref: string, x: number, y: number, rot = 0): Item => [`B:Chimney_${ref}`, x, y, rot, { name: 'Печные трубы', ft: 5, move: true, scale: 0.9 }]
const slipped = (ref: string, x: number, y: number, rot: number): Item => [
  `B:Roof_Shingles_${ref}`,
  x,
  y,
  rot,
  { ...flat('Сползшая черепица'), z: 2, scale: 1.2 },
]
const washing = (ref: string, x: number, y: number, rot: number): Item => [`D:${ref}`, x, y, rot, { ...small('Бельё на верёвке'), scale: 0.8 }]

export const DORMERS: [x: number, y: number, rot: number, color: 'blue' | 'red'][] = [
  [5.4, 6.8, 0, 'blue'],
  [22, 1.4, 180, 'blue'],
  [34, 6.2, 0, 'blue'],
  [5.2, 13.4, 270, 'red'],
  [27, 18.4, 0, 'blue'],
  [40, 18.6, 0, 'blue'],
  [53.4, 3, 270, 'red'],
]
export const CROWN: Item[] = [
  ...RIDGES,
  ...DORMERS.map(([x, y, rot, color]): Item => [
    color === 'blue' ? 'B:roof_dormer_02' : 'B:Roof_dormer_01',
    x,
    y,
    rot,
    { name: 'Слуховое окно', ft: 6, move: true, z: 3, size: [1.7, 1.9] },
  ]),
  chimney(2.4, 1.6),
  chimney(12.4, 6.9),
  chimney(20, 6.4),
  chimney(30, 1.6),
  chimney(49.8, 6.6),
  chimney(1.6, 18.6),
  chimney(21.4, 12.6),
  chimney(33, 18.4),
  chimney(43.4, 13.4),
  chimney(49, 18.8),
  pipes('Piped_03', 16.9, 1.2),
  pipes('Piped_02', 44.4, 1.2),
  pipes('Piped_03', 11, 19),
  pipes('Piped_02', 38, 13.2),
]
export const TOPS: Item[] = [
  ...ROTTEN.map(([x, y], i): Item => [`B:${HOLES[i]}`, x, y, 0, { ...flat('Гнилая крыша'), z: 2 }]),
  vane(24.6, 3.8, 20),
  vane(6.6, 3.8, 300),
  vane(36.9, 16, 60),
  vane(51.5, 0.8, 160),
  ['B:Bird_Nest', 41.6, 3.4, 0, { ...small('Гнездо на трубе'), scale: 1.1 }],
  ['D:raven_1', 40.9, 2.7, 40, { ...small('Птицы взлетят, если пройти рядом'), scale: 1.2 }],
  ['D:raven_2', 42.5, 2.9, 200, { ...small('Птицы взлетят, если пройти рядом'), scale: 1.2 }],
  ['D:raven_3', 42.2, 4.4, 300, { ...small('Птицы взлетят, если пройти рядом'), scale: 1.2 }],
  ['D:raven_4', 12.6, 13.2, 100, { ...small('Птицы взлетят, если пройти рядом'), scale: 1.2 }],
  ['B:Bird_Nest', 12, 13.9, 60, { ...small('Гнездо'), scale: 1 }],
  slipped('01', 31.2, 7, 20),
  slipped('02', 31.8, 7.3, 70),
  slipped('01', 32.6, 7.1, 140),
  slipped('01', 23.6, 18.6, 40),
  slipped('02', 24.5, 18.9, 110),
  slipped('01', 25.3, 18.4, 200),
  slipped('03', 16.3, 6.5, 30),
  slipped('04', 17.6, 6.7, 120),
  slipped('03', 30.4, 14, 60),
  slipped('04', 30, 15, 160),
  // бельё сушится над переулками
  washing('clothing_rubble_4a', 9.6, 6, 20),
  washing('clothing_rubble_5a', 10.4, 6.1, 350),
  washing('clothing_rubble_2a', 37.2, 3.8, 10),
  washing('clothing_rubble_4b', 37.9, 3.9, 340),
  washing('clothing_rubble_5b', 34.6, 15.8, 15),
  washing('clothing_rubble_2b', 35.4, 15.9, 350),
  // плоские крыши: люки, ящики, лежанка голубятника
  ['B:Roof_Accent_Hatch', 14.6, 18.8, 0, { ...small('Чердачный люк, заперт'), scale: 1.2 }],
  ['B:Roof_Accent_Hatch', 44.4, 5.4, 90, { ...small('Чердачный люк, заперт'), scale: 1.2 }],
  junk('B:Crate_Mid_02', 10, 12, 10, 0.7),
  junk('B:Crate_Closed', 10.2, 13, 90, 0.8),
  junk('B:Crate_Small_01', 39.4, 0.2, 20, 0.5),
  junk('I:barrel_4d', 16.2, 12, 0, 0.7, 'Бочка с дождевой водой'),
  junk('I:barrel_4d', 39.3, 7.8, 0, 0.7, 'Бочка с дождевой водой'),
  ['D:altar_4ba', 53, 13.6, 0, { ...flat('Охранные руны от воров'), size: [1.6, 1.6], light: 5, steady: true }],
]
const ladders: Item[] = LADDERS.map(({ x, y, rot }): Item => ['I:ladder_1b', x, y, rot, { name: 'Приставная лестница', z: 3, size: [0.75, 1] }])
export const ON_ROOFS: Item[] = [...CROWN, ...TOPS, ...ladders]

const awning = (ref: string, x: number, y: number): Item => [`B:Awning_Cloth_Large_${ref}`, x, y, 90, { name: 'Навес', z: 6, size: [0.9, 2] }]
export const BELOW: Item[] = [
  ...CROWN,
  ...ladders,
  ...[3, 17, 31, 44, 52].map((x, i) => lamp(x, i % 2 ? 11.35 : 8.95, i % 2 ? 180 : 0)),
  // улица идёт прямо, поэтому лотки жмутся к стенам
  awning('02', 5, 10.45),
  awning('03', 11.8, 8.95),
  awning('04', 33.4, 9.2),
  awning('02', 49.6, 9.15),
  junk('D:fruit_basket_1a', 4.5, 10.4, 0, 0.6, 'Лоток с фруктами'),
  junk('D:fruit_basket_4a', 5.4, 10.4, 0, 0.6, 'Лоток с фруктами'),
  junk('D:fruit_basket_2a', 33.2, 9.2, 0, 0.6, 'Лоток с овощами'),
  junk('B:Crate_Mid_02', 10, 7, 12, 0.6),
  junk('B:Crate_Closed', 9.6, 0.4, 0, 0.7),
  junk('B:Crate_02', 7.6, 13, 0, 0.6),
  junk('I:barrel_4d', 8.4, 18.6, 0, 0.6, 'Бочка'),
  junk('B:Crate_Mid_04', 18.4, 16.4, 8, 0.6),
  junk('B:Crate_Closed', 27.6, 1.2, 90, 0.7),
  junk('I:barrel_4d', 26.5, 8.4, 0, 0.6, 'Бочка'),
  junk('B:Crate_Small_01', 37, 6.4, 20, 0.5),
  junk('B:Crate_02', 38, 1, 0, 0.7),
  junk('B:Crate_Mid_02', 35.4, 18, 0, 0.6),
  junk('B:Crate_Closed', 47.4, 2.4, 0, 0.7),
  junk('B:Crate_Mid_04', 45.6, 19, 15, 0.6),
  ['M:cart_2b', 20.6, 9.9, 90, { name: 'Телега с сеном', ft: 4, z: 3, size: [1.4, 2] }],
  ['M:cart_4a', 46.8, 9.6, 70, { name: 'Телега', ft: 4, z: 3, size: [1.4, 2.8] }],
  ['B:Debris_Wood_Pile_10', 37.4, 12.6, 30, { ...flat('Мусор'), scale: 0.7 }],
  ['B:Debris_Stone_Pile_03', 28.6, 9.8, 60, { ...flat('Камни'), scale: 0.6 }],
  ['B:Rat_01', 8.2, 14.4, 60, { name: 'Крыса', z: 2, scale: 0.6 }],
]
