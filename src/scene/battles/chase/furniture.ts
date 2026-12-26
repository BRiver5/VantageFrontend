/** Улица погони, одинаковая весь год. Осложнения стоят прямо на пути. 0° – спинка вверх, 90 – вправо, 180 – вниз, 270 – влево. */
import { flat, junk, lamp, small, tall, waist } from '../alley/furniture'
import { chimney, ridge } from '../alley/houses'
import type { Item } from '../plan'
import { LADDERS, RIDGES } from './houses'

export const awning = (n: number, x: number, y: number): Item => [`B:Awning_Cloth_Large_0${n}`, x, y, 90, { name: 'Навес', z: 6, size: [0.9, 2] }]
export const basket = (kind: string, x: number, y: number, name = 'Лоток с фруктами'): Item => junk(`D:fruit_basket_${kind}`, x, y, 0, 0.7, name)
const barrel = (x: number, y: number, size = 0.8): Item => ['I:barrel_4d', x, y, 0, { ...waist('Бочка'), size: [size, size] }]
const rolled = (x: number, y: number, rot: number): Item => ['B:Barrel_Side', x, y, rot, { name: 'Катящаяся бочка', ft: 3, scale: 0.7 }]
const mask = (tint: string, x: number, y: number, rot: number): Item => ['B:Cloth_Fall_Triangle_01', x, y, rot, { ...small('Маска тролля'), scale: 0.4, tint }]

/** карета: возок под крышей и пара лошадей. Едет вправо (rot 0) или влево (180) */
export const carriage = (x: number, y: number, rot: 0 | 180, name: string): Item[] => {
  const k = rot ? -1 : 1
  return [
    ['D:cart_1a', x, y, 270 + rot, { ...waist(name), size: [1.7, 3.6] }],
    ['D:tent_1a', x - 0.45 * k, y, 90, { name, z: 4, ft: 7, size: [1.5, 2.1], tint: '#7a3440' }],
    ...[-0.38, 0.38].map((d): Item => ['B:Horse_02', x + 2.3 * k, y + d, 180 - rot, { name: 'Лошадь', z: 5, ft: 5, size: [2.7, 0.62] }]),
  ]
}

const CROWN: Item[] = [
  ...RIDGES,
  ...LADDERS.map(({ x, y, rot }): Item => ['I:ladder_1b', x, y, rot, { name: 'Приставная лестница', z: 3, size: [0.75, 1] }]),
  chimney(1.4, 4),
  chimney(8.6, 7.2),
  chimney(13.4, 0.9),
  chimney(27.8, 1.6),
  chimney(22.8, 8.4),
  chimney(33.2, 3.4),
  chimney(43, 6),
  chimney(52.6, 3.4),
  chimney(58.6, 5.4),
  chimney(5.2, 19.4),
  chimney(17.4, 23),
  chimney(29.6, 22.4),
  chimney(43.6, 17.6),
  chimney(49.4, 16),
  chimney(59.8, 18.4),
  chimney(64.6, 21),
]

export const STREET_ITEMS: Item[] = [
  ...CROWN,
  // фонари через каждые 40-60 футов
  lamp(6.4, 10.45, 0),
  lamp(20.4, 11.95, 45),
  lamp(27.6, 13.4, 0),
  lamp(30, 18.75, 180),
  lamp(37.2, 8.3, 0),
  lamp(48.6, 8.3, 0),
  lamp(57.6, 9.75, 0),
  lamp(59.8, 13.7, 180),
  lamp(20.6, 4.2, 0),
  lamp(46.4, 21.75, 180),
  // телега поперёк изгиба: в обход, поверху или под ней
  ['M:cart_2b', 19.6, 13.2, 35, { name: 'Телега с сеном', ft: 4, z: 3, size: [1.6, 2.3] }],
  // площадь
  ['D:fountain_1a', 35.6, 13, 0, { ...waist('Фонтан'), size: [2.6, 2.6] }],
  ['D:bench_1b', 35.6, 10.6, 0, { ...waist('Скамья'), scale: 0.8 }],
  ['D:sewer_1aa', 32.4, 13.4, 0, flat('Слив')],
  // лотки у стен: опрокинутый лоток задержит погоню
  awning(2, 8.4, 10.6),
  basket('2a', 7.9, 10.6),
  basket('4a', 8.9, 10.6, 'Лоток с овощами'),
  awning(4, 24.9, 16.6),
  basket('3a', 25.4, 16.6, 'Лоток с овощами'),
  awning(3, 45.2, 11.65),
  basket('6a', 44.7, 11.6),
  basket('1a', 45.7, 11.6),
  awning(2, 62.4, 10.8),
  basket('2b', 62, 10.7),
  // северный переулок: бочки
  barrel(19.2, 4.6),
  barrel(20.1, 5.3, 0.7),
  barrel(21.2, 4.5),
  barrel(22.1, 5.4),
  barrel(23.3, 4.4, 0.7),
  rolled(20.9, 5.5, 40),
  rolled(22.8, 4.9, 100),
  junk('B:Crate_02', 26.6, 5.3, 10, 0.8),
  junk('B:Crate_Mid_02', 27.3, 4.6, 5, 0.6),
  junk('B:Crate_Closed', 13.8, 4.5, 0, 0.8),
  junk('B:Crate_Small_01', 10.6, 4.7, 20, 0.5),
  // южный переулок: псы дерутся за кость
  ['B:Sack_Pile_01', 43.6, 20.6, 20, { name: 'Мешки с мусором', z: 2, ft: 2, scale: 0.8 }],
  ['I:meat_slab_1a', 46.8, 21, 20, { ...flat('Кусок мяса: из-за него дерутся псы'), scale: 0.8 }],
  junk('B:Crate_Mid_04', 42.6, 20.5, 15, 0.6),
  junk('B:Crate_Large_01', 51.4, 21.3, 4, 0.9),
  junk('I:barrel_4d', 55.4, 15.4, 0, 0.7, 'Бочка с дождевой водой'),
  ['B:Debris_Wood_Pile_10', 40.8, 21.2, 30, { ...flat('Мусор'), scale: 0.7 }],
  ['B:Debris_Wood_Pile_10', 54.9, 20.4, 100, { ...flat('Мусор'), scale: 0.6 }],
  ['B:Rat_01', 49.8, 20.4, 60, { name: 'Крыса', z: 2, scale: 0.6 }],
  ['D:cart_2a', 58.4, 12.9, 100, { ...waist('Тачка'), scale: 0.8 }],
  junk('B:Crate_Closed', 46.7, 1.6, 0, 0.8),
  junk('I:barrel_4d', 24.5, 23.4, 0, 0.7, 'Бочка'),
  // мастерская: из переулка на улицу насквозь
  ['I:table_1a', 14.4, 7.9, 0, { ...waist('Верстак'), size: [1.7, 0.9] }],
  mask('#8fb96a', 14, 7.8, 20),
  mask('#b5a35a', 14.8, 7.9, 300),
  ['D:shelf_4a', 12.35, 8, 270, { ...tall('Полка с масками'), size: [2.4, 0.5] }],
  ['D:shelf_4a', 17.65, 7.8, 90, { ...tall('Полка с красками'), size: [2.4, 0.5] }],
  ['D:lantern_1c', 14.6, 8.1, 0, { name: 'Лампа', z: 5, light: 15, steady: true }],
  ['B:Crate_Mid_02', 17.4, 9.4, 8, { ...waist('Ящик тряпок'), size: [0.6, 0.6] }],
  ['B:Shop_Sign', 15.4, 10.4, 0, { name: 'Вывеска: «Маски и рожи»', z: 5, scale: 0.8 }],
]

export const ROOF_ITEMS: Item[] = [
  ...CROWN,
  ...ridge(12, 8, 18, 8, true),
  ['B:Roof_Accent_Hatch', 29, 1, 0, { ...small('Чердачный люк, заперт'), scale: 1.2 }],
  junk('B:Crate_Mid_02', 25.4, 2.9, 10, 0.7),
  junk('I:barrel_4d', 42.6, 24.6, 0, 0.7, 'Бочка с дождевой водой'),
  ['B:Bird_Nest', 38.8, 23.2, 0, { ...small('Гнездо'), scale: 1.1 }],
  ['D:raven_3', 39.6, 23.8, 40, { ...small('Птицы взлетят, если пройти рядом'), scale: 1.1 }],
  ['D:flower_pot_1a', 51.5, 8.4, 0, { name: 'Цветы в ящике', z: 3, scale: 0.8 }],
]
