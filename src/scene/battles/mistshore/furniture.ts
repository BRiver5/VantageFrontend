/** Обстановка Туманного Берега: сети, ящики, горелые балки. 0° — спинка вверх, 90 — вправо, 180 — вниз, 270 — влево. */
import type { Item, Look } from '../plan'

const waist = (name: string): Look => ({ name, ft: 3, move: true })
const tall = (name: string): Look => ({ name, ft: 7, move: true })
const small = (name: string): Look => ({ name, z: 4 })
const flat = (name: string): Look => ({ name, flat: true, z: 1 })

const crate = (x: number, y: number, size: number, rot = 0): Item => ['B:Crate_02', x, y, rot, { ...waist('Ящик'), size: [size, size] }]
const barrel = (x: number, y: number, size = 0.7): Item => ['I:barrel_4d', x, y, 0, { ...waist('Бочка'), size: [size, size] }]
const net = (x: number, y: number, rot: number): Item => ['B:Fish_Net_02', x, y, rot, { name: 'Сеть', z: 2 }]
const rope = (x: number, y: number, kind = 2): Item => [`D:rope_${kind}a`, x, y, 0, { ...flat('Канат'), z: 2, scale: 0.7 }]
const beam = (x: number, y: number, rot: number, kind = 1): Item => [
  `D:broken_beam_${kind}a`,
  x,
  y,
  rot,
  { name: 'Горелая балка', z: 2, scale: 0.9, tint: '#5a4d48' },
]
const plank = (x: number, y: number, rot: number): Item => ['B:Broken_Plank_06', x, y, rot, { ...flat('Горелая доска'), tint: '#6b5f5a' }]
/** горелые балки и доски сгоревшего дома */
const ashes = (x: number, y: number): Item[] => {
  const turn = Math.round(Math.abs(x * 53 + y * 31))
  return [beam(x - 0.6, y, 40 + turn), beam(x + 0.6, y + 0.3, 120 + turn * 2, 4), plank(x, y + 0.9, 15 + turn)]
}
const pile = (x: number, y: number): Item => ['I:pillar_wood_9b', x, y, 0, { name: 'Свая', ft: 3, size: [0.32, 0.32] }]
const mast = (x: number, y: number): Item => ['I:pillar_wood_9b', x, y, 0, { name: 'Мачта', ft: 20, move: true, size: [0.55, 0.55] }]
const steps = (x: number, y: number, rot: number, size: [number, number]): Item => ['D:stairs_1ca', x, y, rot, { ...flat('Ступени'), size }]
const lamp = (x: number, y: number, light = 15): Item => ['D:lantern_1c', x, y, 0, { name: 'Фонарь', z: 5, light, steady: true }]
const cot = (x: number, y: number, rot: number): Item => ['B:Bed_Cot_01', x, y, rot, { ...flat('Тюфяк'), size: [0.7, 1.35], tint: '#b3a37c' }]
const boat = (x: number, y: number, rot: number): Item => ['D:rowboata', x, y, rot, { name: 'Шлюпка', z: 2, scale: 0.75 }]

export const PLACE_ITEMS: Item[] = [
  // «Глупость Кракена»
  mast(1.3, 19),
  mast(8, 17),
  mast(15.5, 14.7),
  ['I:shipwheel_1c', 18.4, 14, 75, { ...waist('Штурвал'), z: 4 }],
  ['B:Hatch_02', 22.2, 11.3, 0, { ...flat('Люк в каюты'), size: [0.9, 0.9] }],
  steps(16.5, 12.1, 90, [0.9, 0.7]),
  steps(17.6, 16.8, 90, [0.9, 0.7]),
  steps(3.1, 16.3, 270, [0.9, 0.7]),
  steps(4.2, 20.2, 270, [0.9, 0.7]),
  steps(20.8, 10.2, 0, [1.1, 0.8]),
  steps(4.4, 14.7, 30, [1, 0.7]),
  steps(21.4, 16.1, 155, [1.1, 0.8]),
  crate(13.2, 12.7, 0.8, 10),
  barrel(12.3, 12.9),
  crate(14, 18.5, 0.8, 340),
  barrel(14.9, 18.2, 0.65),
  net(10.8, 14, 40),
  rope(8.9, 17.6),
  rope(16.3, 15.4, 4),
  ['D:anchor_1a', -0.4, 19.6, 60, { name: 'Якорь', z: 2, scale: 0.8 }],
  lamp(12, 15.8),

  // набережная
  crate(17.6, 9.7, 0.8, 5),
  crate(17.7, 8.9, 0.6, 20),
  barrel(19.8, 9.1, 0.9),
  crate(20.6, 9.3, 0.6),
  crate(19.2, 9.7, 0.55, 15),
  net(18.6, 8, 0),
  ['I:fish_rack_1a', 11.2, 7.1, 0, { ...waist('Сушится рыба'), scale: 0.55 }],
  boat(2, 6, 80),
  rope(27.4, 10.9, 1),
  // сгоревший дотла дом у причала
  beam(26.3, 12.3, 20),
  beam(27.4, 13, 100, 4),
  plank(27.3, 12.2, 40),
  plank(26.2, 13.3, 160),
  // завал у пристройки
  beam(6, 8, 60),
  beam(7.6, 7.9, 130, 4),
  plank(6.8, 8.4, 20),
  // выгоревший двор
  beam(14.6, 8, 50),
  beam(15.4, 9.6, 10, 4),
  plank(14.1, 7.7, 100),
  ['I:barrel_4d', 15.7, 7.5, 0, { ...waist('Обгоревшая бочка'), size: [0.6, 0.6], tint: '#5a4d48' }],

  // сваи
  ...[0.7, 3, 5.6].flatMap((y) => [pile(22.9, y), pile(25.05, y - 0.7)]),
  pile(32.3, 10),
  pile(32.3, 10.9),
  pile(33.1, 13),
  pile(33.1, 13.9),
  pile(1.1, 11.8),
  pile(19.8, 5.7),
  // лодка у причала
  ['I:pillar_wood_9b', 31.2, 11.9, 0, { name: 'Мачта', ft: 15, size: [0.35, 0.35] }],

  // дом Гринды: лаборатория, койка, плита, сундук с руной
  ['D:table_2a', 25.6, 9.65, 0, { ...waist('Лабораторный стол'), size: [1, 0.55] }],
  ['I:potion_bottle_1b', 25.4, 9.6, 0, { ...small('Колба'), scale: 0.5 }],
  ['I:potion_bottle_4c', 25.8, 9.7, 0, { ...small('Колба'), scale: 0.5 }],
  ['B:Bed_Single', 28.1, 8.4, 90, { ...waist('Незастеленная кровать'), size: [0.7, 1.4] }],
  ['B:Stone_Stove', 25.5, 8.35, 0, { ...waist('Маленькая плита'), scale: 0.5 }],
  ['I:chest_1c', 26.9, 9.7, 180, { ...waist('Моряцкий сундук (охранная руна)'), scale: 0.9 }],
  lamp(26.6, 8.9, 10),
  // сарай
  ['B:Barrel_Side', 27.7, 5.5, 90, { ...waist('Аппарат Квалиша'), size: [1.5, 2.1], tint: '#9aa3a8' }],
  lamp(25.5, 3.6, 10),
  rope(25.6, 7.3),

  // дома бедняков: по паре вещей
  cot(-1.8, 2.6, 90),
  crate(1.8, 4.5, 0.6),
  cot(3.3, 2, 10),
  cot(9.4, 4.4, 90),
  barrel(6.7, 2.6, 0.6),
  cot(8.6, 5.7, 90),
  net(6.4, 5.7, 20),
  cot(13.1, 3.6, 0),
  barrel(13.7, 4.9, 0.6),
  ['D:table_2a', 10.1, 10.5, 0, { ...waist('Стол'), size: [0.9, 0.6] }],
  ['B:Bed_Single', 13.75, 10, 0, { ...waist('Кровать'), size: [0.8, 1.5] }],
  cot(4.5, 11.5, 45),
  crate(5.6, 13.3, 0.6, 20),
  cot(-1.9, 7.7, 90),
  barrel(-2.3, 10.5, 0.6),
  cot(24.9, 17.3, 90),
  crate(25.6, 15.4, 0.6),

  // дальние кварталы: пепелища
  ...ashes(-5, -11.8),
  ...ashes(2, -10.8),
  ...ashes(3.9, -9.4),
  ...ashes(3.5, -2.2),
  ...ashes(-15.4, 4.8),
  ...ashes(-13.4, 7.5),
  ...ashes(-14.4, 10),
  ...ashes(-13, 14),
  ...ashes(-9.6, 16.6),
  // двор длинного дома и углы улиц
  crate(-9.1, -3.3, 0.7),
  crate(-9.7, -2.6, 0.5, 15),
  barrel(-9.8, -3.4, 0.6),
  barrel(-5.1, -0.4, 0.6),
  barrel(1.8, -4.8, 0.7),
  net(-3.2, -5.6, 30),
  // жильё
  cot(-15.8, -12.8, 0),
  cot(-11.8, -11.2, 0),
  barrel(-7, -12.3, 0.6),
  crate(-16.2, -7.1, 0.8),
  crate(-15.3, -7.2, 0.7, 10),
  barrel(-6.3, -4.6, 0.7),
  ['D:table_2a', -10, -5.8, 0, { ...waist('Длинный стол'), size: [2, 0.9] }],
  cot(-15.9, -3, 90),
  cot(-6.4, -2.8, 0),
  cot(-10.4, 2.4, 0),
  cot(0.4, -8.6, 45),
  cot(-2.9, -4.4, 90),
  crate(-0.9, -3.3, 0.7),
  cot(7.7, -12.2, 45),
  net(7, -9.6, 0),
  cot(8.4, -3.5, 45),
  cot(16.2, -6, 0),
  cot(26.5, -4.2, 0),
  ['D:table_2a', 23.6, -4, 0, { ...waist('Стол'), size: [1.1, 0.7] }],
  barrel(27.8, -1.6, 0.7),
  crate(23, -2.2, 0.7),
  net(28.4, 0.5, 0),
  cot(-7.9, 6.7, 0),
  cot(-8.7, 11.8, 0),
  crate(-4.3, 9.6, 0.7),
  cot(-6.8, 16.2, 0),
  barrel(-4.2, 14.6, 0.7),
  cot(-5.9, 19.4, 90),
]

/** лодки на открытой воде */
export const WATER_ITEMS: Item[] = [
  boat(22, 1.4, 4),
  boat(30, 14.9, 95),
  ['D:canoe_1a', 10.9, 4.8, 10, { name: 'Челнок', z: 2, scale: 0.45 }],
  ['B:Broken_Plank_05', 20.6, 3.8, 20, flat('Обломок')],
]

/** Гринда завалила обе двери мебелью */
export const barricade: Item[] = [
  ['D:shelf_4a', 25.45, 8.95, 270, { ...tall('Шкаф у двери'), size: [0.9, 0.4] }],
  ['D:table_2a', 28.4, 9.65, 180, { ...waist('Стол у двери'), size: [0.9, 0.5] }],
]

const fire = (x: number, y: number): Item => ['D:campfire_2a', x, y, 0, { name: 'Костёр', z: 2, light: 10, steady: true }]
export const winterItems: Item[] = [
  fire(-0.7, 6),
  fire(17.6, 7.2),
  fire(-4.6, -8.9),
  // карета Агорна ждёт на краю квартала
  ['M:caravan_undercarriage_2b', -6.8, 4.7, 90, { name: 'Карета Агорна', z: 2, size: [1.6, 2.3] }],
  ['M:caravan_4a', -6.8, 4.7, 90, { ...tall('Карета Агорна'), size: [1.2, 2.4] }],
  ['B:Horse_02', -4.4, 4.4, 180, { name: 'Лошадь', z: 3, scale: 0.6 }],
  ['B:Horse_02', -4.4, 5, 180, { name: 'Лошадь', z: 3, scale: 0.6 }],
  // тонкий лёд
  ['B:Broken_Plank_05', 11.4, 4.6, 20, flat('Доска, на которой катаются')],
]
