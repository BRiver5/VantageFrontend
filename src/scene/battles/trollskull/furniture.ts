/**
 * Обстановка особняка. По книге разгромлен только главный зал, остальные комнаты пусты: пыль, паутина и мыши.
 * Там стоит лишь то, что не вынести: очаги, плита, ванны. 0° — спинка вверх, 90 — вправо, 180 — вниз, 270 — влево.
 */
import type { Item, Look } from '../plan'

const waist = (name: string): Look => ({ name, ft: 3, move: true })
const tall = (name: string): Look => ({ name, ft: 7, move: true })
const small = (name: string): Look => ({ name, z: 4 })
const flat = (name: string): Look => ({ name, flat: true, z: 1 })

const web = (x: number, y: number, rot: number, scale = 0.8): Item => ['D:web_02', x, y, rot, { ...flat('Паутина'), z: 5, scale }]
const mouse = (x: number, y: number, rot: number): Item => ['B:Rat_01', x, y, rot, { name: 'Мышь', z: 2, scale: 0.5 }]
/** холодный очаг: спинкой к трубе */
const hearth = (x: number, y: number, rot: number, w = 1.15): Item => ['D:fireplace_2a', x, y, rot, { ...tall('Холодный камин'), size: [w, 0.7] }]
const chair = (x: number, y: number, rot: number, kind = 1): Item => [`B:Chair_Broken_Side_0${kind}`, x, y, rot, { name: 'Сломанный стул', z: 2, scale: 0.75 }]
const stool = (x: number, y: number, rot: number): Item => ['B:Broken_Stool_01', x, y, rot, { name: 'Сломанный табурет', z: 2, scale: 0.8 }]
const bottle = (x: number, y: number, rot: number, kind = 1): Item => [
  `D:bottle_side_1${kind === 1 ? 'a' : 'c'}`,
  x,
  y,
  rot,
  { ...small('Бутылка'), scale: 0.8 },
]
const shards = (x: number, y: number, rot: number): Item => ['B:Bottle_Wine_Broken_01', x, y, rot, { ...flat('Разбитая бутылка'), scale: 0.7 }]
const silver = (x: number, y: number, rot: number): Item => ['B:Plate_Small', x, y, rot, { ...small('Потемневшее серебро'), scale: 0.7, tint: '#6f6d72' }]
const barrel = (x: number, y: number, size: number): Item => ['I:barrel_4d', x, y, 0, { ...waist('Пустая бочка'), size: [size, size] }]
/** бочка на боку, краном к проходу */
const cask = (x: number, y: number, rot: number): Item => ['D:barrel_side_2a', x, y, rot, { ...waist('Бочка из-под эля'), scale: 0.8 }]

const flight = (x: number, y: number, rot: number, size: [number, number], name = 'Лестница'): Item => ['D:stairs_1ca', x, y, rot, { ...flat(name), size }]
/** лестница углом: нижний марш вдоль x, верхний вдоль y */
const angled = (x: number, y: number): Item[] => [flight(x + 1.3, y + 0.5, 90, [0.9, 1.35]), flight(x + 0.5, y - 0.2, 0, [0.9, 1.35])]

export const CELLAR_ITEMS: Item[] = [
  flight(5.45, 6.5, 90, [0.85, 1], 'Лестница в пивную'),
  // винный погреб: полки пусты, пара бутылок уцелела
  ['D:shelf_4a', 1.3, 5.4, 270, tall('Винная полка')],
  ['D:shelf_4a', 2.7, 4.5, 90, { ...tall('Винная полка'), scale: 0.6 }],
  ['M:bottle_rack_a_1b', 1.35, 3.9, 270, { ...small('Уцелевшие бутылки'), scale: 0.8 }],
  shards(2.2, 6.4, 30),
  web(1.4, 6.6, 180),
  // погреб с элем
  cask(3.7, 3.65, 0),
  cask(4.7, 3.65, 0),
  barrel(5.5, 3.55, 0.75),
  barrel(6.6, 5.4, 0.6),
  ['B:Barrel_Broken_01', 5.4, 4.7, 40, { ...waist('Рассохшаяся бочка'), scale: 0.8 }],
  mouse(4.2, 5.4, 60),
  web(6.6, 6.6, 90),
]

export const FIRST_ITEMS: Item[] = [
  // камин посреди зала: труба и очаг, открытый на юг
  ['D:chimney_5aa', 2.6, 1.35, 0, { ...tall('Труба'), size: [1.2, 0.95], sight: true }],
  hearth(2.6, 2.1, 0, 1.3),
  // стойка углом, за ней полки и люк
  ['D:table_bar_2a', 4.25, 6, 0, { ...waist('Стойка'), size: [0.5, 2] }],
  ['D:table_bar_2a', 5, 5.25, 90, { ...waist('Стойка'), size: [0.5, 2] }],
  ['D:shelf_4a', 6.7, 4, 90, tall('Полка')],
  ['M:bottle_rack_a_1a', 6.7, 6.5, 90, { ...tall('Полка с бутылками'), scale: 0.8 }],
  ['B:Hatch_02', 5.5, 6.5, 0, { ...flat('Люк в подвал'), size: [0.85, 0.85] }],
  silver(4.25, 6.5, 0),
  ['B:Mug_05', 4.3, 5.6, 40, small('Кружка')],
  ['B:Mug_05', 5.4, 5.25, 200, small('Кружка')],
  bottle(4.8, 5.25, 20),
  stool(3.4, 5.2, 20),
  stool(3.3, 6.7, 100),
  stool(5, 4.4, 330),
  // столы стоят, как на плане; половина разломана
  ['D:table_round_1a', 0.75, 3.5, 0, { ...waist('Стол'), size: [0.95, 0.95] }],
  ['B:Table_Broken_Circle_01', 0.8, 5.6, 30, { ...waist('Разбитый стол'), size: [0.95, 0.95] }],
  ['B:Table_Broken_Side_01', 4.7, 1, 6, { ...waist('Опрокинутый стол'), scale: 0.65 }],
  ['D:table_2a', 3.5, 9.5, 0, { ...waist('Стол'), size: [0.85, 0.75] }],
  chair(1.5, 2.9, 40),
  chair(1.6, 4.6, 200, 2),
  chair(0.5, 6.6, 100),
  chair(5.4, 1.6, 300),
  chair(3.7, 0.5, 150, 2),
  chair(2.3, 8.2, 75),
  chair(6.3, 2.7, 20, 2),
  silver(0.8, 3.4, 0),
  silver(2.2, 3.7, 40),
  silver(2.9, 7.3, 110),
  bottle(2.7, 4.3, 70),
  bottle(1.4, 7.4, 200, 2),
  shards(2.1, 5.6, 20),
  shards(5.7, 3.3, 130),
  shards(-0.6, 0.9, 60),
  ['D:broken_glass_2a', 3.4, 3.6, 0, { ...flat('Осколки посуды'), scale: 0.7 }],
  // Лиф начинает с того, что роняет её рядом с гостем
  ['D:chandelier_2aa', 2.2, 5, 0, { name: 'Люстра на цепи', z: 6 }],
  web(-1.5, 0, 0),
  web(6.6, 2.4, 60, 0.7),
  web(1.4, 9.6, 200, 0.7),
  // буфетная и кухня: плита и мойка остались
  ['D:shelf_4a', 5.7, 9, 90, tall('Пустая полка')],
  ['B:Stone_Stove', 5.35, 11, 90, tall('Остывшая плита')],
  ['B:Stone_Sink', 1.6, 10.4, 0, { ...waist('Мойка'), scale: 0.75 }],
  mouse(3.3, 11.4, 110),
  mouse(4.6, 8.3, 20),
  web(0.4, 11.6, 200),
  // снаружи
  flight(6.5, 1, 180, [0.9, 1.9], 'Лестница на второй этаж'),
  ['I:pillar_wood_2f', -0.9, 3.5, 0, { name: 'Столб веранды', ft: 10, move: true, size: [0.2, 0.2] }],
  ['I:pillar_wood_2f', -0.9, 5.4, 0, { name: 'Столб веранды', ft: 10, move: true, size: [0.2, 0.2] }],
  flight(-0.5, 7.25, 0, [0.9, 0.5], 'Ступени веранды'),
]

export const SECOND_ITEMS: Item[] = [
  flight(6.5, 1, 180, [0.9, 1.9], 'Лестница на улицу'),
  ...angled(1, 6),
  // очаги спинка к спинке: на кабинет и зал, на спальню и запасную комнату
  hearth(2.6, 1.6, 180),
  hearth(2.6, 2.4, 0),
  hearth(3.65, 7.9, 90, 0.9),
  hearth(4.35, 7.9, 270, 0.9),
  web(-1.4, 0, 0),
  web(5.6, 0.4, 90, 0.7),
  web(6.6, 4.6, 180),
  web(0.4, 9.6, 270),
  web(5.6, 9.6, 180, 0.7),
  mouse(3.8, 3.8, 45),
  mouse(0.5, 5, 180),
  shards(4.8, 1.2, 80),
]

export const THIRD_ITEMS: Item[] = [
  ...angled(1, 6),
  flight(1.5, 3.3, 0, [0.9, 1.35]),
  flight(2.3, 2.5, 90, [0.9, 1.35]),
  ['D:ladder_2aa', -1.5, 1.45, 0, { ...flat('Лесенка в пик башни'), size: [0.7, 0.9] }],
  hearth(2.55, 1.6, 180),
  hearth(3.65, 7.85, 90, 0.9),
  hearth(4.35, 7.85, 270, 0.9),
  ['D:bath_2a', 5.3, 1.3, 90, { ...waist('Сухая ванна'), scale: 0.65 }],
  ['D:bath_1a', 5.4, 9.2, 0, { ...waist('Сухая ванна'), scale: 0.65 }],
  ['D:toilet_3a', 3.5, 2.35, 0, { ...waist('Уборная'), size: [0.6, 0.6] }],
  ['D:toilet_3a', 6.6, 6.5, 90, { ...waist('Уборная'), size: [0.6, 0.6] }],
  // полки пусты, книги давно вынесли
  ['D:shelf_4a', 5.2, 2.35, 0, tall('Пустой книжный шкаф')],
  ['D:shelf_4a', 5.2, 5.65, 180, tall('Пустой книжный шкаф')],
  web(6.6, 2.4, 90),
  web(0.4, 0.4, 0, 0.7),
  web(0.4, 9.6, 270),
  web(3.6, 5.6, 180, 0.7),
  mouse(2.2, 9, 300),
  mouse(5.6, 4, 20),
]

export const ATTIC_ITEMS: Item[] = [
  flight(1.75, 2.5, 90, [0.9, 1.35], 'Лестница на третий этаж'),
  ['B:Hatch_02', -1.5, 1.45, 0, { ...flat('Люк в башню'), size: [0.75, 0.75] }],
  hearth(2.55, 1.6, 180),
  ['D:broken_beam_1a', 1.8, 4.6, 70, { name: 'Упавшая балка', z: 2, scale: 0.7 }],
  web(-0.7, 0.5, 90, 0.7),
  web(4.6, 0.4, 90),
  web(4.6, 5.6, 180),
  web(1.4, 5.6, 270, 0.7),
  mouse(3.4, 4.4, 130),
]
