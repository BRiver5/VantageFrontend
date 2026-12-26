/** Обстановка таверны по рисунку на с. 20–21. 0° — спинка вверх, 90 — вправо, 180 — вниз, 270 — влево */
import { flat, junk, lamp, small, tall, waist } from '../alley/furniture'
import type { Item } from '../plan'
import { EAST, WELL, WEST } from './walls'

const lantern = (x: number, y: number): Item => ['D:lantern_1c', x, y, 0, { name: 'Фонарь на цепи', z: 6, light: 20, steady: true }]
const pillar = (x: number, y: number): Item => ['I:pillar_wood_2f', x, y, 0, { name: 'Столб', ft: 15, move: true, size: [0.5, 0.5] }]
const spiral = ([x, y]: [number, number]): Item => ['D:stairs_2aa', x, y, 0, { ...flat('Винтовая лестница'), size: [2.3, 2.3] }]
const stool = (x: number, y: number): Item => ['D:stool_3a', x, y, 0, { name: 'Табурет', z: 2, size: [0.55, 0.55] }]
const mug = (x: number, y: number, rot: number): Item => [`B:Mug_0${1 + (Math.round(rot) % 3)}`, x, y, rot, small('Кружка')]
/** круглый стол, табуреты по сторонам и пара кружек */
const table = (x: number, y: number, seats: number[], turn = 0): Item[] => [
  ['B:Table_Round_01', x, y, turn, { ...waist('Стол'), size: [1.3, 1.3] }],
  ...seats.map((deg) => stool(x + 0.98 * Math.cos((deg * Math.PI) / 180), y + 0.98 * Math.sin((deg * Math.PI) / 180))),
  ...seats.slice(0, 2).map((deg) => mug(x + 0.38 * Math.cos(((deg + 15) * Math.PI) / 180), y + 0.38 * Math.sin(((deg + 15) * Math.PI) / 180), deg + 20)),
  ['D:candle_2', x, y, 0, small('Свеча')],
]
/** длинный стол в выгородке, скамьи по бокам */
const booth = (x: number, y: number): Item[] => [
  ['B:Table_Rectangle_01', x, y, 90, { ...waist('Стол'), size: [0.95, 1.9] }],
  ['I:bench_1a', x, y - 0.95, 0, { name: 'Скамья', z: 2, size: [1.9, 0.45] }],
  ['I:bench_1a', x, y + 0.95, 0, { name: 'Скамья', z: 2, size: [1.9, 0.45] }],
  mug(x - 0.5, y - 0.2, 40),
  mug(x + 0.4, y + 0.15, 200),
]
const [wx, wy] = WELL
const shade = (size: number): Item => ['D:ShadowFullCircleLarge100', wx, wy, 0, { ...flat('Темнота: до Подгорья 140 футов'), size: [size, size] }]
/** темнота, люлька и канат видны со всех этажей */
export const HOIST: Item[] = [
  shade(8.4),
  shade(7),
  shade(5),
  ['M:crane_platform_1b', wx, wy, 0, { ...flat('Люлька на канате'), z: 2, size: [1.4, 1.5] }],
  ['M:crane_platform_rope_1a', wx, wy, 0, { ...flat('Канаты'), z: 3, size: [1.3, 1.6] }],
]

export const BAR: Item[] = [
  ...[8.7, 10.75, 12.8, 14.85].map((x): Item => ['B:Bar_Counter_Base', x, 3.3, 180, { ...waist('Стойка'), size: [2.06, 0.85] }]),
  ...Array.from({ length: 8 }, (_, i): Item => [
    'I:barrel_side_1a',
    7.4 + i * 1.12,
    0.95,
    0,
    { ...tall('Бочка: латандерское красное, алуриат, огненное вино'), size: [1.05, 1.4] },
  ]),
  ...[8.2, 9.8, 11.4, 13, 14.6].map((x) => stool(x, 4.2)),
  mug(8.9, 3.4, 30),
  mug(11.2, 3.3, 200),
  mug(13.7, 3.4, 90),
  ['B:Weapon_Sword_05', 12.4, 2.75, 90, { ...small('Меч Дурнана: лежит под стойкой'), size: [0.35, 1.5] }],
  ['D:lantern_1c', 15.4, 3.2, 0, { ...small('Лампа: масло пригодится против тролля') }],
]
export const HALL_BASE: Item[] = [
  ...HOIST,
  ...BAR,
  spiral(WEST),
  ...[
    [6.4, 6],
    [17.8, 6],
    [6.4, 16],
    [17.8, 16],
    [24.6, 6.6],
  ].map(([x, y]) => pillar(x, y)),
  ...[
    [4.6, 6.6],
    [5, 15.4],
    [11.8, 5.6],
    [19.4, 10.4],
    [18.6, 19.2],
    [25.2, 14],
    [10.4, 20],
    [26, 3.6],
    [26.4, 18.6],
    [2.2, 18.4],
  ].map(([x, y]) => lantern(x, y)),
  // камин в пасти каменного чудища
  ['D:fireplace_5a', 20.8, 0.75, 0, { ...tall('Камин в пасти каменного чудища'), size: [3, 1.4], light: 20, steady: true }],
  ['D:sofa_1b', 19, 2.4, 300, { ...waist('Кресло у огня'), scale: 0.85 }],
  ['D:sofa_1b', 22.6, 2.4, 60, { ...waist('Кресло у огня'), scale: 0.85 }],
  // кухня
  ['B:Stone_Stove', 0.75, 2.6, 270, { ...tall('Плита'), light: 10, steady: true }],
  ['B:Stone_Sink', 4.6, 0.6, 0, { ...waist('Мойка'), scale: 0.75 }],
  ['D:table_2a', 3.2, 2.7, 0, { ...waist('Разделочный стол'), size: [1.3, 0.9] }],
  ['I:meat_slab_2a', 3, 2.6, 0, { ...small('Мясо'), scale: 0.8 }],
  ['I:barrel_4d', 5.3, 4.6, 0, { ...waist('Бочка муки'), size: [0.7, 0.7] }],
  ['D:sack_4b', 0.6, 4.6, 10, { name: 'Мешок', z: 3 }],
  // помост музыкантов
  ['B:Instrument_Lute_01', 27.2, 8.3, 30, { name: 'Лютня с тремя струнами', z: 3 }],
  stool(26.6, 9.4),
  stool(26.8, 11.6),
  ['B:Mounted_MonsterHead_02', 27.6, 10.4, 90, { name: 'Чучело на стене', z: 4, scale: 0.8 }],
  // улица
  ['B:Shop_Sign', 13.6, 22.7, 0, { name: 'Вывеска «Зияющий портал»', z: 5, scale: 1 }],
  lamp(10.6, 22.4, 0),
  junk('I:barrel_4d', 8.4, 22.8, 0, 0.8, 'Пустая бочка'),
  junk('I:barrel_4d', 7.5, 22.9, 40, 0.8, 'Пустая бочка'),
  junk('B:Crate_Closed', -0.8, 11.6, 90, 0.8),
  junk('B:Crate_Mid_02', -0.8, 10.6, 10, 0.7),
  // столы, которых драка не касается
  ...table(19.4, 6.6, [30, 150, 270], 20),
  ...table(23, 9, [0, 120, 240], 70),
  ...table(22.4, 13, [60, 180, 300], 10),
  ...table(21.8, 18.4, [20, 200, 290], 45),
  ...table(4.2, 12, [40, 160, 280], 60),
  ...booth(26.6, 16.2),
  ...booth(26.6, 20),
  ...booth(1.4, 19.8),
]

/** нижние комнаты попроще, верхние для тех, кто вернулся из Подгорья с золотом */
const bedroom = (x: number, rich: boolean): Item[] => [
  rich
    ? ['D:bigbed_1a', x + 1.15, 1.25, 0, { ...waist('Широкая кровать'), size: [1.7, 1.9] }]
    : ['D:bed_5c', x + 0.85, 1.2, 0, { ...waist('Кровать'), size: [1.05, 1.8] }],
  ['D:chest_7a', x + 0.7, 3.75, 180, { ...waist('Сундук'), scale: 0.75 }],
  ['D:table_2a', x + 4.9, 0.8, 0, { ...waist('Столик'), size: [0.9, 0.7] }],
  ['D:candle_2', x + 4.9, 0.7, 0, { ...small('Свеча'), light: 10, steady: true }],
  rich ? ['D:sofa_1a', x + 4.8, 2, 90, { ...waist('Кресло'), scale: 0.8 }] : ['D:chair_2a', x + 4.9, 1.6, 180, { name: 'Стул', scale: 0.8 }],
  rich
    ? ['B:Carpet_Runner_Flourish_01', x + 2.9, 2.2, 0, { ...flat('Ковёр'), size: [1.2, 2.6] }]
    : ['I:carpet_woven_1a', x + 2.9, 2.4, 90, { ...flat('Циновка'), scale: 0.55 }],
]
const gallery = (rich: boolean): Item[] => [
  ...HOIST,
  ...[0, 6, 12, 18].flatMap((x) => bedroom(x, rich)),
  spiral(EAST),
  ...[
    [6.2, 5.6],
    [17.8, 5.6],
    [6.2, 16.4],
    [17.8, 16.4],
  ].map(([x, y]) => pillar(x, y)),
  ...[
    [4.6, 6.6],
    [19.2, 6.4],
    [5, 15.4],
    [18.4, 18.4],
    [25.2, 13.6],
    [26, 2.4],
    [26.4, 18.6],
    [2.2, 18.4],
  ].map(([x, y]) => lantern(x, y)),
  ...booth(26.6, 16.2),
  ...booth(26.6, 20),
  ...booth(1.4, 19.8),
]
export const SECOND_ITEMS: Item[] = [
  ...gallery(false),
  spiral(WEST),
  // лебёдка: канат идёт через блок под крышей
  ['M:rope_mechanism_1a', 18, 9.4, 90, { ...waist('Лебёдка: опускает люльку в колодец'), size: [1.6, 0.6] }],
  ['D:rope_2a', 18.8, 10.6, 0, { ...flat('Бухта каната'), z: 2 }],
  ...table(3.6, 13.4, [40, 160, 280], 60),
  ...table(9, 19.4, [0, 130, 250], 15),
  ...table(15, 19.4, [60, 180, 310], 70),
  ...table(22.6, 9.6, [20, 140, 260], 30),
  ...table(26.2, 5.2, [60, 180, 300], 80),
]
export const THIRD_ITEMS: Item[] = [
  ...gallery(true),
  // тихий этаж: диваны у перил, арфа, стол для карт
  ['D:sofa_double_1c', 3.4, 7.2, 0, { ...waist('Диван'), scale: 0.9 }],
  ['D:table_2a', 3.4, 8.7, 0, { ...waist('Столик'), size: [1.2, 0.8] }],
  ['D:sofa_double_1c', 3.4, 10.2, 180, { ...waist('Диван'), scale: 0.9 }],
  ['B:Carpet_Runner_Flourish_01', 12, 19.2, 90, { ...flat('Ковровая дорожка'), size: [1.5, 9] }],
  ['D:harp_5a', 23.6, 7.4, 30, { ...waist('Арфа'), size: [1, 1] }],
  ...table(3.4, 14.4, [90, 210, 330], 20),
  ...table(24.6, 10.4, [20, 110, 200, 290], 30),
  ...table(26.2, 5.2, [60, 180, 300], 80),
  ['B:Mounted_MonsterHead_03', 27.5, 10.4, 90, { name: 'Чучело на стене', z: 4, scale: 0.8 }],
]
/** вечер до тролля: стол героев и пара столов у драки */
export const CALM: Item[] = [
  ...table(15.6, 18.6, [45, 135, 225, 315], 30),
  ...table(5, 19.4, [0, 120, 240], 45),
  ['B:Broken_Stool_01', 7, 18.2, 40, { ...flat('Сломанный табурет'), z: 2 }],
  ['D:mug_side_1a', 9.8, 17.8, 70, { ...flat('Опрокинутая кружка'), z: 2 }],
]
/** тролль вылез: столы у колодца опрокинуты */
export const WRECKED: Item[] = [
  ...table(15.6, 18.6, [45, 225], 30),
  ['B:Table_Broken_Circle_01', 18.9, 12.6, 30, { ...waist('Опрокинутый стол'), size: [1.2, 1.2] }],
  ['B:Table_Broken_Side_01', 5, 19.4, 20, { ...waist('Опрокинутый стол'), scale: 0.8 }],
  ['B:Broken_Stool_01', 7, 18.2, 40, { ...flat('Сломанный табурет'), z: 2 }],
  ['B:Broken_Stool_02', 18, 14, 200, { ...flat('Сломанный табурет'), z: 2 }],
  ['B:Broken_Stool_01', 17.4, 9, 120, { ...flat('Сломанный табурет'), z: 2 }],
  ['D:mug_side_1a', 9.8, 17.8, 70, { ...flat('Опрокинутая кружка'), z: 2 }],
  ['D:mug_side_1a', 18.2, 11.8, 160, { ...flat('Опрокинутая кружка'), z: 2 }],
  ['B:Blood_03', 16.4, 11.6, 0, { ...flat('Кровь тролля'), z: 2, tint: '#7f9a4a' }],
  ['D:broken_glass_2a', 14, 16.4, 0, { ...flat('Осколки посуды'), scale: 0.7 }],
]
