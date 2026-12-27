/** Обстановка монастыря по ярусам. Поворот: 0° – верх рисунка вверх, 90 – вправо, 180 – вниз, 270 – влево. */
import type { Item, Look } from '../plan'
import { COLUMNS } from './shape'

const flat = (name: string): Look => ({ name, flat: true, z: 1 })
const small = (name: string): Look => ({ name, z: 4 })
const waist = (name: string): Look => ({ name, ft: 3, move: true })
const tall = (name: string): Look => ({ name, ft: 6, move: true })

const boulder = (n: number, x: number, y: number, size: number, rot: number, name = 'Валун'): Item => [
  `N:rock_stone_${n}`,
  x,
  y,
  rot,
  { name, size: [size * 0.8, size], ft: 3, move: true, tint: '#d9c9ac' },
]
/** скала с человека и выше: стена под рисунком не пускает */
const crag = (n: number, x: number, y: number, size: number, rot: number, name: string): Item => [
  `N:rock_stone_${n}`,
  x,
  y,
  rot,
  { name, size: [size * 0.88, size], ft: 15, z: 3, tint: '#d3c4a8' },
]
const LEAF = ['7b', '8a', '6a', '9b', '8b', '6b']
const bushes = (list: string, name = 'Колючий куст'): Item[] =>
  list.split(' ').map((p, i) => {
    const [x, y, s] = p.split(',').map(Number)
    return [`N:bush_${LEAF[i % LEAF.length]}`, x, y, (i * 67) % 360, { name, ft: 3, scale: s ?? 0.9 }]
  })
/** горгулья и простая статуя с виду одинаковы: так и задумано */
const statue = (x: number, y: number, rot: number): Item => ['D:statue_22b', x, y, rot, { name: 'Статуя горгульи', ft: 5, scale: 0.55 }]
const shelf = (x: number, y: number, rot: number, name: string, kind = '1b'): Item => [`D:shelf_${kind}`, x, y, rot, { ...tall(name), scale: 0.9 }]
const barrel = (x: number, y: number, name: string, kind = '3a'): Item => [`D:barrel_${kind}`, x, y, x * 40, { ...waist(name), scale: 0.9 }]
const mat = (x: number, y: number, rot: number, name: string, scale = 0.82): Item => ['D:sleeping_mat_3a', x, y, rot, { ...flat(name), scale }]
const web = (n: number, x: number, y: number, rot: number, scale = 1): Item => [`D:web_0${n}`, x, y, rot, { name: 'Паутина', flat: true, z: 5, scale }]

const OUTSIDE: Item[] = [
  crag(38, 59.4, 12.6, 3.1, 20, 'Скальный столб'),
  crag(36, 62.4, 20.2, 2.9, 80, 'Скальный столб'),
  crag(39, 46.9, 38.8, 2.2, 140, 'Скальный столб'),
  boulder(35, 3.4, 38.2, 1.1, 30),
  boulder(33, 2.6, 36.4, 0.8, 100),
  boulder(37, 4.8, 39.4, 0.8, 200),
  boulder(38, 9.6, 41.6, 1, 60),
  boulder(35, 1.2, 25.4, 1.1, 10),
  boulder(33, 60.8, 28.4, 1.2, 70),
  boulder(36, 57.6, 23.6, 1, 130),
  boulder(37, 53.8, 8.2, 1.1, 0),
  boulder(35, 12, 6.4, 1, 45),
  boulder(39, 36.6, 41.9, 1.3, 90),
  boulder(33, 55.4, 34.4, 0.9, 210),
  ...bushes(
    '9.8,10.6,0.9 4.6,12.4,0.8 0.9,23.6,0.9 4.2,25.2,0.8 4.8,30.6,0.9 6.9,36.6,0.9 18.4,40.6,1 21,41.6,0.7 30.4,40.4,0.8 42.6,36.4,1 47.6,34.6,0.9 53.8,29.6,1 56.4,19.6,0.8 57.4,30.4,1 51.8,11.6,1 52.4,16.4,0.8 44,7.4,0.8 36,5.4,0.9 27.8,4.6,0.8 19.4,5.2,0.9 14.2,9.4,0.8 61.6,16.2,0.9 60,31.6,0.8 41.4,41.2,0.9',
  ),
]

const SHRINE: Item[] = [
  ...COLUMNS.map(([x, y], i) => crag([38, 39, 36, 38][i], x, y, 1.75, i * 90 + 15, 'Колонна из необработанного камня')),
  ['D:table_stone_1a', 24, 12.4, 0, { ...waist('Алтарь: каменная плита'), scale: 1.25, tint: '#c98f7c' }],
  ['B:Lever_02', 18.55, 11.5, 270, { ...small('Бронзовый рычаг: складывает ступени лестницы'), scale: 1.2 }],
  // знак Чёрной Земли на северной стене
  ['B:Banner_Wall_03', 24, 10.25, 0, { name: 'Знак Чёрной Земли: треугольник', z: 5, ft: 9, scale: 1.5, tint: '#8a7458' }],
  // двор: статуи смотрят на двор, на юг
  ...[16.5, 20.5, 27.3, 31.4].map((x) => statue(x, 28.8, 0)),
]

const tub = (x: number, y: number): Item => ['B:Bath_Wood_Simple_01', x, y, x * 30, { ...waist('Лохань'), scale: 0.8 }]
const KITCHEN: Item[] = [
  tub(3.1, 17.1),
  tub(3, 21),
  tub(4.8, 21),
  ['I:basket_4b', 5.3, 19.2, 0, { name: 'Корзина грязных ряс', ft: 2, size: [0.7, 0.7] }],
  // двойной кирпичный очаг посреди кухни
  ['D:fireplace_4b', 10, 16.55, 180, { name: 'Очаг: варится жидкая каша', ft: 5, move: true, scale: 0.75, light: 10, steady: true, tint: '#e0a48c' }],
  ['D:fireplace_4b', 10, 17.65, 0, { name: 'Очаг', ft: 5, move: true, scale: 0.75, light: 10, steady: true, tint: '#e0a48c' }],
  ['M:cauldron_2b', 10, 15.95, 0, { ...small('Котёл с кашей'), scale: 0.75 }],
  ['B:Sack_Pile_01', 15.2, 13, 40, { name: 'Мешки зерна', ft: 3 }],
  ['B:Sack_Pile_02', 13.2, 16.3, 270, { name: 'Мешки муки', ft: 3 }],
  ['B:Sack_Tied_Upright_01', 13.3, 17.6, 0, { name: 'Мешок репы', ft: 2 }],
  barrel(13.4, 18.5, 'Бочка солонины'),
  barrel(13.4, 19.4, 'Бочка воды', '3b'),
  barrel(6.6, 14.7, 'Бочка квашеной капусты'),
  barrel(6.6, 19.3, 'Бочка пива', '2a'),
  ['D:table_10b', 11.6, 19.35, 0, { ...waist('Разделочный стол'), scale: 0.72 }],
  ['I:knife_3a', 11.9, 19.3, 60, small('Кухонный нож')],
  // трапезная
  ...[
    [9, 22.9],
    [13.1, 22.9],
    [9, 25.1],
    [13.1, 25.1],
  ].flatMap(([x, y]): Item[] => [
    ['B:Table_Rectangle_02', x, y, 90, { ...waist('Стол трапезной'), size: [0.95, 2.5] }],
    ['D:bench_1b', x, y - 0.72, 0, { name: 'Скамья', ft: 2, z: 2, scale: 1.1 }],
    ['D:bench_1b', x, y + 0.72, 0, { name: 'Скамья', ft: 2, z: 2, scale: 1.1 }],
    ['B:Bowl', x - 0.6, y - 0.1, 0, small('Деревянная миска')],
    ['B:Bowl', x + 0.5, y + 0.1, 0, small('Деревянная миска')],
  ]),
  shelf(7, 20.55, 0, 'Полка с мисками', '2a'),
  shelf(11.2, 20.55, 0, 'Полка с кружками', '2a'),
  shelf(13, 20.55, 0, 'Полка с посудой', '2a'),
  shelf(7.2, 27.45, 180, 'Полка с утварью', '2a'),
  shelf(13, 27.45, 180, 'Полка с утварью', '2a'),
  shelf(14.8, 27.45, 180, 'Полка с утварью', '2a'),
]

const cot = (x: number, y: number, rot: number, name = 'Койка'): Item => ['B:Bed_Cot_01', x, y, rot, { name, ft: 2, scale: 0.82 }]
const roll = (x: number, y: number): Item => ['D:sleeping_mat_4a', x, y, x * 9, { ...flat('Скатанная циновка'), size: [0.35, 0.95], tint: '#cdb98a' }]
const desk = (x: number, y: number, rot: number): Item[] => [
  ['D:table_10b', x, y, rot, { ...waist('Письменный стол'), scale: 0.72 }],
  ['B:Paper_0' + (1 + (Math.round(x) % 5)), x - 0.25, y, rot + 8, small('Переписанная страница')],
  ['B:Quill_Ink_01', x + 0.4, y, rot, small('Чернила и перо')],
]
const SLEEPERS: Item[] = [
  // дуэргары: десять тюфяков у стен
  ...[29.9, 31.5, 32.4, 33.3].map((y) => mat(7.05, y, 270, 'Соломенный тюфяк', 0.75)),
  mat(7.05, 29, 270, 'Соломенный тюфяк', 0.75),
  ...[29, 29.9, 30.8, 31.7].map((y) => mat(9, y, 90, 'Соломенный тюфяк', 0.75)),
  mat(7.9, 33.4, 180, 'Соломенный тюфяк', 0.75),
  ['B:Stone_Stove', 8.1, 28.75, 0, { name: 'Жарко натопленная железная печь', ft: 4, move: true, scale: 0.8, light: 5, steady: true }],
  // гостевые покои
  ...[8.8, 9.8, 10.8, 11.8].map((x) => cot(x, 35.1, 0)),
  ...[8.8, 9.8, 12.4, 13.4].map((x) => cot(x, 36.95, 180)),
  ['B:Stone_Stove', 13.4, 35.4, 90, { name: 'Холодная печь', ft: 4, move: true, scale: 0.65 }],
  ['D:table_1a', 11.1, 37.2, 0, { ...waist('Столик'), scale: 0.75 }],
  // монахи: спят на циновках, лишние скатаны
  ...[15.2, 16.6, 18, 19.3].map((x): Item => ['B:Bed_Cot_01', x, 37, 180, { ...flat('Циновка'), scale: 0.78, tint: '#d8c178' }]),
  ...[17.4, 17.9, 18.4, 18.9, 19.3].map((x) => roll(x, 34.75)),
  ['B:Sack_Open_01', 14.5, 35.6, 0, { name: 'Рясы монахов', ft: 2 }],
  // скрипторий
  ...[32.5, 35].flatMap((x) => desk(x, 34.75, 0)),
  ...[31.3, 34.2, 37.2].flatMap((x) => desk(x, 37.3, 180)),
  ...[32.5, 35].map((x): Item => ['D:chair_2a', x, 35.55, 180, { name: 'Стул', z: 2, scale: 0.85 }]),
  ...[31.3, 34.2, 37.2].map((x): Item => ['D:chair_2a', x, 36.5, 0, { name: 'Стул', z: 2, scale: 0.85 }]),
  shelf(28.55, 36.2, 270, 'Полка: свитки и хроники'),
  shelf(39.45, 36, 90, 'Полка: списки священных текстов'),
]

const NORTH_ROOMS: Item[] = [
  // покои Хеленрей
  ['D:bed_1b', 32.85, 19.4, 0, { ...waist('Кровать Хеленрей'), scale: 0.85, tint: '#c9b48d' }],
  ['D:table_10b', 37, 18.75, 0, { ...waist('Письменный стол: письма культа'), scale: 0.72 }],
  ['B:Paper_Scatter_01', 37, 18.75, 0, small('Письма других пророков')],
  ['D:chair_6c', 36.9, 19.6, 180, { name: 'Кресло', z: 2, scale: 0.85 }],
  ['D:table_round_1a', 34.6, 22.3, 0, { ...waist('Круглый стол'), size: [1.2, 1.2] }],
  ['D:chair_2a', 34.6, 21.4, 0, { name: 'Стул', z: 2, scale: 0.8 }],
  ['D:chair_2a', 34.6, 23.2, 180, { name: 'Стул', z: 2, scale: 0.8 }],
  ['D:chair_2a', 33.65, 22.3, 270, { name: 'Стул', z: 2, scale: 0.8 }],
  ['D:chair_2a', 35.55, 22.3, 90, { name: 'Стул', z: 2, scale: 0.8 }],
  ['D:chest_2b', 32.75, 21.2, 270, { name: 'Запертый сундук Хеленрей', ft: 2, z: 3 }],
  // винокурня и кладовая
  ...[19, 20.8, 22.6].flatMap((y): Item[] => [
    ['M:cauldron_1b', 40.9, y, 0, { ...waist('Перегонный куб'), scale: 1.35, tint: '#d99a62', light: 5, steady: true }],
    ['M:potion_tube_4a', 41.7, y, 0, { ...small('Змеевик'), scale: 0.75, tint: '#d99a62' }],
  ]),
  ['B:Log_Firewood_04', 40.7, 24, 0, { ...flat('Дрова'), z: 3, scale: 1.4 }],
  ['B:Log_Firewood_05', 41.1, 24.2, 20, { ...flat('Дрова'), z: 3, scale: 1.4 }],
  ...[19, 20.6, 22.2, 23.7].map((y) => shelf(43.5, y, 90, 'Полка с припасами')),
  barrel(43.4, 25.3, 'Бочонок самогона', '2a'),
  barrel(42.5, 25.4, 'Бочонок самогона', '2b'),
  // лестница
  ['D:bucket_3a', 32.6, 24.7, 0, { name: 'Пустое ведро', ft: 1, z: 3, scale: 0.9 }],
  ['D:bucket_3b', 32.6, 25.6, 40, { name: 'Ведро воды из колодца', ft: 1, z: 3, scale: 0.9 }],
  ['D:bucket_3a', 32.6, 27.2, 80, { name: 'Пустое ведро', ft: 1, z: 3, scale: 0.9 }],
  // додзё
  ['M:matras_h_d_1a', 40.95, 31.1, 0, { ...flat('Соломенный мат для поединков'), size: [3, 3.2] }],
  ['D:weapon_rack', 42.6, 28.55, 0, { name: 'Стойка с посохами', ft: 3, move: true, scale: 0.8 }],
  ['D:weapon_rack', 38.5, 32.8, 270, { name: 'Стойка с посохами', ft: 3, move: true, scale: 0.8 }],
  ['D:weapon_rack', 43.5, 32.7, 90, { name: 'Стойка с нунчаками и дубинками', ft: 3, move: true, scale: 0.8 }],
  ['B:Banner_Wall_03', 38.25, 30.9, 270, { name: 'Знак Чёрной Земли: треугольник', z: 5, ft: 9, scale: 1.3, tint: '#8a7458' }],
]

const GARDEN: Item[] = [
  statue(32.7, 10.9, 135 + 180),
  statue(39.3, 10.85, 0),
  statue(37.4, 13.2, 0),
  statue(41.6, 13.2, 0),
  statue(45.2, 14.6, 90),
  statue(36.6, 17, 180),
  statue(41.8, 16.9, 180),
  ...bushes(
    '35.3,13.2,0.8 36.3,12.2,0.7 38.6,12.5,0.8 39.6,13.6,0.8 40.5,12.5,0.7 42.7,12.3,0.8 42.6,14.1,0.7 35.8,14.5,0.7 45.4,11.6,0.8 46.4,11.8,0.7 44.6,14.9,0.5 35.6,17.3,0.6 37.7,17.3,0.6 40.6,17.3,0.6 42.9,17.2,0.6 32.8,13,0.6 32.7,14.6,0.6',
    'Садовый куст',
  ),
  ['D:flowers_8b', 38.2, 13.9, 0, { ...flat('Горные цветы'), z: 2 }],
  ['D:flowers_8a', 41.8, 14.4, 0, { ...flat('Горные цветы'), z: 2 }],
  ['D:flowers_8b', 45.8, 15.2, 0, { ...flat('Горные цветы'), z: 2, scale: 0.8 }],
]

const book = (kind: string, x: number, y: number, rot: number): Item => [`B:Book_${kind}`, x, y, rot, small('Книга Ренвика')]
const LICH: Item[] = [
  ['B:Table_Rectangle_02', 46.5, 22.9, 0, { ...waist('Рабочий стол с алхимией'), size: [1.1, 2] }],
  ['M:potion_1a', 46.4, 22.3, 0, small('Мутная склянка')],
  ['M:potion_tube_6a', 46.6, 22.9, 0, small('Перегонная трубка')],
  ['M:potion_3b', 46.4, 23.5, 0, small('Пыльная колба')],
  ['D:table_10b', 51, 21.5, 0, { ...waist('Столик Ренвика'), scale: 0.72 }],
  book('Rune_Open_01', 50.9, 21.5, 0),
  ['B:Quill_Ink_01', 51.5, 21.5, 0, small('Перо и чернила')],
  ['D:chair_6c', 51, 20.7, 0, { name: 'Кресло', z: 2, scale: 0.85 }],
  shelf(52.7, 18.6, 0, 'Полка: странные вещи и глиняные банки', '1c'),
  shelf(44.6, 21.4, 270, 'Полка: пыльные банки', '1c'),
  shelf(44.6, 24.3, 270, 'Полка: книги о философии магии', '1c'),
  shelf(53.4, 24.4, 90, 'Полка: книги о философии магии', '1c'),
  shelf(46.2, 18.6, 0, 'Полка: зелья и свитки', '1c'),
  book('Rune_01', 47.4, 25.3, 30),
  book('Rune_02', 53, 22.9, 60),
  ['B:Paper_Scatter_01', 49.7, 24.6, 30, { ...flat('Пергаменты с письменами'), z: 2 }],
  web(7, 44.9, 18.9, 0),
  web(7, 53.3, 25.2, 180),
  web(4, 53.2, 19.2, 0, 0.8),
  web(8, 44.9, 25.4, 0, 0.8),
  // покои
  ['D:bigbed_2a', 48.8, 30.65, 180, { ...waist('Кровать с истлевшим балдахином'), scale: 0.95, tint: '#a79a9a' }],
  web(8, 48.8, 30.6, 20, 1.3),
  ['D:sofa_double_1a', 49, 26.75, 0, { ...waist('Кушетка, изъеденная молью'), scale: 0.85, tint: '#b9a994' }],
  ['D:sofa_double_1a', 51.3, 29, 90, { ...waist('Кушетка, изъеденная молью'), scale: 0.85, tint: '#b9a994' }],
  ['D:chest_2b', 46.7, 30.9, 270, { name: 'Пустой сундук', ft: 2, z: 3 }],
  web(7, 46.8, 26.9, 0, 0.8),
  web(4, 51.4, 31.3, 90, 0.8),
]
export const AT_ABBEY: Item[] = [...OUTSIDE, ...SHRINE, ...KITCHEN, ...SLEEPERS, ...NORTH_ROOMS, ...GARDEN, ...LICH]

// ─── шахты ───
/** завал в тупике: камни поверх старых брёвен */
const rubble = (x: number, y: number, rot: number, climb = false): Item[] => {
  const look: Look = climb ? { name: 'Завал в шесть футов: лезть трудно, но можно', ft: 5 } : { name: 'Завал', ft: 6, move: true }
  const at = (a: number, r: number): [number, number] => [x + Math.cos(a + rot) * r, y + Math.sin(a + rot) * r]
  return [
    ['B:Broken_Plank_03', ...at(2.4, 0.4), rot * 57 + 20, { ...flat('Старая крепь'), z: 2, scale: 1.2 }],
    ['N:rock_stone_38', ...at(0.4, 0.45), rot * 57, { ...look, size: [0.9, 1.1], tint: '#a89c8a' }],
    ['N:rock_stone_35', ...at(2.5, 0.5), rot * 57 + 120, { ...look, size: [0.75, 0.9], tint: '#a89c8a' }],
    ['N:rock_stone_33', ...at(4.6, 0.5), rot * 57 + 200, { ...look, size: [0.7, 0.85], tint: '#b3a693' }],
    ['B:Debris_Castle_Pile_03', ...at(5.6, 0.95), rot * 57 + 70, { ...flat('Щебень'), z: 2, scale: 0.7 }],
  ]
}
const coffin = (x: number, y: number, rot: number): Item => [
  'D:sarcophagus_1a',
  x,
  y,
  rot,
  { ...waist('Гробница старого монаха'), scale: 0.88, tint: '#a9a49c' },
]
const straw = (x: number, y: number, rot: number, scale = 0.8): Item => [
  'B:Bed_Cot_01',
  x,
  y,
  rot,
  { ...flat('Грязный соломенный тюфяк'), scale, tint: '#d8c178' },
]
const lichen = (n: number, x: number, y: number, rot: number): Item => [`B:Moss_Blue_0${n}`, x, y, rot, { ...flat('Странный лишайник'), scale: 0.7 }]

export const AT_MINES: Item[] = [
  ...rubble(17, 16.8, 1),
  ...rubble(10.8, 19, 3),
  ...rubble(26.8, 19, 3),
  ...rubble(33, 13.8, 1),
  ...rubble(35.3, 15, 0),
  ...rubble(41, 16.8, 1),
  ...rubble(35, 20.4, 2),
  ...rubble(27, 39.2, 2),
  ...rubble(21.7, 27.1, 3),
  ...rubble(4.8, 29, 3),
  ...rubble(37, 40.2, 2),
  ...rubble(33, 36.4, 2),
  ...rubble(53, 24.2, 2),
  ...rubble(61.3, 13, 0),
  ...rubble(63, 18.8, 1),
  ...rubble(63, 27.2, 2),
  ...rubble(3.6, 23, 3, true),
  ...rubble(4.6, 22.9, 5, true),
  // новые раскопки
  ['A:pickaxe_01a', 59.2, 8.2, 30, small('Кирка')],
  ['D:shovel_2a', 58.5, 9, 80, small('Лопата')],
  ['B:Debris_Castle_Pile_06', 58.7, 7.6, 0, { ...flat('Отвал'), z: 2 }],
  ['D:bucket_3a', 59.4, 9.8, 0, { name: 'Ведро с камнем', ft: 1, z: 3 }],
  lichen(1, 13, 17, 20),
  lichen(2, 17, 34, 80),
  lichen(3, 26, 31, 0),
  lichen(4, 45, 35, 40),
  lichen(5, 42, 19, 10),
  lichen(6, 59, 24.6, 70),
  lichen(2, 9, 36, 140),
  // зал жаждущего камня
  ['D:table_stone_1a', 25, 7.4, 0, { ...waist('Глыба камня на красной земле'), scale: 1.2, tint: '#b9aba0' }],
  ['D:skulls_2a', 27, 10.9, 0, { ...flat('Кости'), scale: 0.7 }],
  ['D:skulls_3a', 18.2, 12.6, 0, { ...flat('Кости'), scale: 0.7 }],
  ['B:Blood_04', 23.6, 9.4, 0, flat('Старая кровь')],
  ['B:Blood_06', 26.4, 6, 90, flat('Старая кровь')],
  // склеп
  ['N:rock_stone_38', 43.05, 7, 40, { name: 'Каменный столб', size: [1.9, 2.1], ft: 15, z: 3, tint: '#a89c8a' }],
  ...[48.7, 50.4, 52.3].map((x) => coffin(x, 5.3, 0)),
  ...[41, 42.6, 48.7, 51.3, 53.1].map((x) => coffin(x, 12.8, 180)),
  ['D:sarcophagus_1a-001', 54.9, 9.1, 90, { ...waist('Саркофаг Самулара Карадуна: крышка сдвигается'), scale: 1.05 }],
  // караулка
  ['D:fountain_12a', 45, 28.2, 0, { ...waist('Колодец'), size: [1.6, 1.6], tint: '#b8b2aa' }],
  ['M:rope_mechanism_1c', 45, 28.2, 0, { name: 'Ворот с ведром', z: 5, ft: 4, scale: 0.8 }],
  straw(41, 25.2, 270, 1.15),
  straw(47.1, 22.9, 90),
  straw(47.1, 25.2, 90),
  straw(40.7, 28.9, 180),
  ['B:Debris_Stone_Pile_02', 47.4, 24.2, 0, { ...flat('Вынимается камень: 90 зм и 40 эм'), z: 2, scale: 0.4 }],
  ['D:candle_3a', 44.2, 25.7, 0, { ...small('Масляная лампа стражи'), light: 20, steady: true }],
  // загоны
  straw(48.8, 29, 0),
  straw(50.6, 29, 20),
  straw(53.3, 30.3, 80),
  straw(48.8, 31.2, 200),
  straw(56.8, 31, 0),
  straw(59.2, 31, 10),
  straw(57, 33.2, 30),
  straw(59.2, 34.6, 100),
  straw(50.8, 39, 0),
  straw(56, 39, 0),
  straw(57.3, 39.1, 10),
  straw(53, 41.1, 180),
  straw(57.1, 41.2, 120),
  ['D:bucket_3a', 53.4, 28.6, 0, { name: 'Поганое ведро', ft: 1, z: 3 }],
  ['D:bucket_3a', 59.5, 32.6, 0, { name: 'Поганое ведро', ft: 1, z: 3 }],
  ['D:bucket_3a', 50.5, 41.4, 0, { name: 'Поганое ведро', ft: 1, z: 3 }],
  ['B:Blood_02', 51.8, 40, 0, flat('Пятно крови')],
  // площадка лестницы
  ['D:bucket_3a', 32.7, 24.6, 0, { name: 'Пустое ведро', ft: 1, z: 3 }],
]
