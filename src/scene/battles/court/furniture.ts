/** Обстановка суда, одинаковая в обоих округах. 0° — спинка вверх, 90 — вправо, 180 — вниз, 270 — влево */
import type { Item, Look } from '../plan'

const flat = (name: string): Look => ({ name, flat: true, z: 1 })
const waist = (name: string): Look => ({ name, ft: 3, move: true })
const small = (name: string): Look => ({ name, z: 4 })
/** вечный огонь: ровный яркий свет в каждой комнате */
const lamp = (x: number, y: number, rot: number, light = 20): Item => [
  'B:Lantern_Wall_02',
  x,
  y,
  rot,
  { name: 'Фонарь: вечный огонь', z: 5, scale: 0.8, light, steady: true },
]
const flight = (x: number, y: number, rot: number, w: number, h: number): Item => ['D:stairs1', x, y, rot, { ...flat('Ступени'), size: [w, h] }]
const pew = (x: number, y: number, name = 'Скамья для публики', w = 2.2, rot = 0): Item => ['D:bench_3ba', x, y, rot, { name, ft: 3, size: [w, 0.55] }]
const paper = (x: number, y: number, rot: number, name = 'Протоколы'): Item => ['B:Paper_Scatter_01', x, y, rot, { ...small(name), scale: 0.7 }]

const BOOKS = ['1a', '2a', '3a']
/** полка с делами вдоль стены; rot 0 — у северной, 180 — у южной */
const files = (x: number, y: number, rot: number): Item[] => [
  ['D:shelf_3b', x, y, rot, { ...waist('Полка с делами по месяцам'), ft: 8, size: [2.9, 0.45] }],
  ...BOOKS.map((b, i): Item => [`D:books_side_${b}`, x + (i - 1) * 0.95, y, rot, { ...small('Судебные дела'), scale: 0.85 }]),
]
/** знамёна в кистях на западной стене зала */
const BANNERS: [kind: string, y: number, name: string][] = [
  ['01', 3.9, 'Знамя Глубоководья'],
  ['03', 5.9, 'Знамя Городского Дозора'],
  ['05', 7.9, 'Знамя Городской Стражи'],
  ['02', 9.9, 'Знамя Лордов Глубоководья'],
  ['04', 11.9, 'Знак Тира, бога справедливости'],
]

export const MAIN: Item[] = [
  // крыльцо
  flight(-0.45, 16, 270, 2, 0.8),
  ['D:statue_38a', -0.75, 14.1, 90, { ...waist('Каменный лев'), size: [0.8, 1.6] }],
  ['D:statue_38a', -0.75, 17.9, 90, { ...waist('Каменный лев'), size: [0.8, 1.6] }],
  lamp(-0.25, 14.8, 90, 15),

  // зал ожидания
  ...[4.85, 6.85].flatMap((x) => [
    pew(x, 15.4, 'Скамья под табличкой «Присядьте, за вами скоро придут»', 1.8),
    pew(x, 18.75, 'Скамья под табличкой «Присядьте, за вами скоро придут»', 1.8, 180),
  ]),
  ['D:desk_1b', 8.5, 17.05, 90, { ...waist('Стол секретаря'), size: [1.6, 0.6] }],
  ['D:chair_1a', 9.2, 17.05, 90, { name: 'Стул', scale: 0.8 }],
  ['D:book_open_1a', 8.5, 17.1, 90, small('Книга записей')],
  paper(8.5, 16.55, 40, 'Прошения'),
  lamp(5.85, 19, 180),
  lamp(8.9, 15.1, 0),
  lamp(10.85, 13.9, 90),
  ['D:toilet_3b', 1.42, 17.6, 270, { name: 'Уборная', ft: 2 }],
  ['D:toilet_3b', 1.42, 18.62, 270, { name: 'Уборная', ft: 2 }],
  lamp(2.4, 17.25, 0, 5),
  lamp(2.4, 18.97, 180, 5),

  // архивы и комната писарей
  ...files(13.5, 14.28, 0),
  ...files(13.5, 15.72, 180),
  ...files(13.5, 17.35, 0),
  ...files(13.5, 18.85, 180),
  lamp(12.15, 14.3, 270, 10),
  lamp(12.15, 18.7, 270, 10),
  ['D:desk_1b', 13.5, 11.8, 0, { ...waist('Стол писаря'), size: [1.7, 0.42] }],
  ['D:desk_1b', 13.5, 12.22, 180, { ...waist('Стол писаря'), size: [1.7, 0.42] }],
  paper(13.1, 11.8, 10),
  paper(13.8, 12.2, 190),
  ['D:chair_1a', 13.5, 11.38, 0, { name: 'Стул', scale: 0.75 }],
  ['D:chair_1a', 13.5, 12.65, 180, { name: 'Стул', scale: 0.75 }],
  lamp(12.2, 11.2, 0, 15),
  lamp(13.15, 8.6, 270, 10),

  // кабинет судьи
  ['D:carpet_25c', 10.6, 3.5, 0, { ...flat('Герб Глубоководья на полу'), size: [2.4, 2.4] }],
  ['D:desk_3a', 12.5, 3.5, 90, { ...waist('Ореховый стол'), size: [2.9, 1] }],
  ['D:book_open_1b', 12.5, 3.5, 90, small('Свод Законов')],
  paper(12.5, 2.6, 70),
  paper(12.4, 4.4, 120),
  ['I:couch_single_1a', 13.4, 3.5, 90, { ...waist('Кресло судьи'), move: false, scale: 0.75 }],
  ['I:couch_single_1b', 11.35, 2.3, 270, { ...waist('Мягкое кресло'), move: false, scale: 0.75 }],
  ['I:couch_single_1b', 11.35, 4.7, 270, { ...waist('Мягкое кресло'), move: false, scale: 0.75 }],
  ['D:shelf_3b', 11, 5.75, 180, { ...waist('Книжная полка'), size: [2.9, 0.45] }],
  ['D:books_side_1a', 10.2, 5.75, 180, small('Книги')],
  ['D:books_side_3a', 11.6, 5.75, 180, small('Книги')],
  ['D:globe_2a', 9.6, 1.6, 0, { ...waist('Глобус'), scale: 0.75 }],
  lamp(11.5, 1.15, 0),

  // зал суда
  ['B:Carpet_Runner_Flourish_01', 4.5, 5.4, 0, { ...flat('Ковровая дорожка'), size: [1.2, 2.6] }],
  ['D:desk_3a', 4.5, 3.5, 180, { ...waist('Стол судьи'), size: [3, 1] }],
  ['D:table_carpet_1c', 4.5, 3.5, 90, { ...small('Сукно на столе судьи'), z: 3, size: [0.9, 2.2] }],
  ['D:book_open_1b', 4.5, 3.45, 180, small('Свод Законов')],
  paper(3.6, 3.4, 30),
  ['I:couch_single_1a', 4.55, 2.45, 0, { ...waist('Кресло судьи'), move: false, scale: 0.8 }],
  ...BANNERS.map(([kind, y, name]): Item => [`B:Banner_Wall_${kind}`, 1.18, y, 270, { name, z: 4, size: [1.25, 0.4] }]),
  ['D:bench_1b', 4.5, 7.8, 0, { name: 'Скамья обвиняемого', size: [1.8, 0.35] }],
  ...[9.7, 11.7].flatMap((y) => [pew(3.4, y), pew(5.65, y)]),
  ...[2.2, 4.5, 6.8].map((x) => pew(x, 13.6)),
  ['D:chandelier_2ba', 4.5, 5.2, 0, { name: 'Люстра: вечный огонь', z: 6, scale: 0.7, light: 25, steady: true }],
  ['D:chandelier_2ba', 4.5, 10.7, 0, { name: 'Люстра: вечный огонь', z: 6, scale: 0.7, light: 25, steady: true }],
  lamp(7.45, 6.1, 0, 10),

  // лестницы вниз: северная для конвоя, южная для посетителей
  flight(10.5, 7.6, 90, 0.95, 1),
  flight(11.5, 7.6, 90, 0.95, 1),
  flight(11.5, 9.15, 90, 1.6, 1),
  flight(10, 10.45, 0, 1.95, 0.75),
  lamp(9.3, 7.2, 0, 10),
  lamp(9.15, 9.2, 270, 10),
]

const bunk = (x: number, y: number, right: boolean): Item[] => [
  ['D:bench_1b', x, y - 0.28, 0, { name: 'Нары', ft: 2, size: [1.35, 0.42] }],
  ['D:bucket_1a', right ? x + 0.55 : x - 0.55, y + 0.3, 0, { ...small('Ведро'), scale: 0.8 }],
  lamp(right ? x + 0.68 : x - 0.68, y - 0.02, right ? 90 : 270, 10),
]
/** сопло в стене душевой */
const nozzle = (x: number, y: number): Item => ['B:Light_Brazier_01', x, y, 0, { ...small('Железное сопло'), scale: 0.5 }]
export const LOWER: Item[] = [
  flight(10.5, 7.6, 90, 0.95, 1),
  flight(11.5, 7.6, 90, 0.95, 1),
  flight(10.5, 9.15, 90, 1.6, 1),
  flight(11.5, 9.15, 90, 1.6, 1),
  lamp(12.6, 9.95, 180, 15),

  // камеры и пост конвоя
  ...[1.5, 3.5, 5.5].flatMap((y) => bunk(3.85, y, false)),
  ...[1.5, 3.5].flatMap((y) => bunk(7.15, y, true)),
  lamp(5.5, 1.15, 0, 15),
  lamp(5.5, 4.4, 0, 10),
  ['D:desk_1b', 8.6, 5.35, 0, { ...waist('Стол дежурных'), size: [1.5, 0.55] }],
  ['D:book_open_1a', 8.4, 5.35, 0, small('Журнал заключённых')],
  ['D:stool_3a', 8.6, 5.95, 0, { name: 'Табурет', scale: 0.8 }],
  ['B:Chain_Broken_03', 10.4, 5.25, 0, { ...small('Кандалы на стене'), scale: 0.6 }],
  ['B:Chain_Broken_05', 7.6, 6.75, 0, { ...small('Кандалы на стене'), scale: 0.8 }],
  lamp(9.6, 5.15, 0),
  lamp(13.85, 6, 90, 15),
  lamp(13.85, 7.6, 90, 10),

  // душевая
  ['B:Grate_Small_03', 7, 9.6, 0, { ...flat('Сток'), scale: 0.9 }],
  ...[9.5, 10.6].flatMap((y) => [nozzle(5.12, y), nozzle(8.88, y)]),
  nozzle(6.5, 10.98),
  nozzle(7.5, 10.98),
  ['B:Lever_01', 7.3, 8.25, 0, { ...small('Цепь с рукоятью: пускает воду'), scale: 0.7 }],
  ['D:bench_1b', 8.1, 8.3, 0, { name: 'Скамья для одежды', size: [1.1, 0.35] }],
  ['M:clothes_pile_2c', 8.1, 8.3, 0, { ...small('Отобранная одежда'), scale: 0.6 }],
  ['D:bucket_2b', 5.45, 8.5, 0, { name: 'Ведро воды', z: 2 }],
  lamp(5.9, 8.2, 0, 15),

  // карета Дозора: оглобли к воротам
  ['M:caravan_undercarriage_1d', 10.9, 2.5, 90, { name: 'Колёса', z: 2, size: [2.05, 2.7] }],
  ['M:caravan_lead_3d', 13.2, 2.5, 90, { name: 'Дышло', z: 2, size: [1.2, 1.6] }],
  ['M:caravan_3d', 10.9, 2.5, 90, { name: 'Бронированная карета: два замка', z: 3, size: [1.6, 2.5], ft: 4, move: true, tint: '#7f8a99' }],
  ['B:Crate_02', 13.5, 1.4, 5, { name: 'Ящик с упряжью', ft: 3, size: [0.7, 0.7] }],
  ['I:barrel_4d', 12.8, 1.4, 0, { name: 'Бочка', ft: 3, size: [0.6, 0.6] }],
  lamp(11.9, 1.15, 0),
  lamp(9.15, 3.4, 270, 15),

  // комната для знати
  ['D:carpet_21c', 13.6, 15.4, 0, { ...flat('Ковёр'), size: [1.4, 4] }],
  ['D:sofa_double_1b', 12.4, 13, 270, { ...waist('Диван'), size: [1.8, 0.75] }],
  ['D:sofa_double_3c', 12.4, 15, 270, { ...waist('Диван'), size: [1.8, 0.75] }],
  ['D:sofa_double_4b', 12.4, 17, 270, { ...waist('Диван'), size: [1.8, 0.75] }],
  ['D:sofa_double_5b', 14.6, 15.1, 90, { ...waist('Диван'), size: [1.8, 0.7] }],
  ['D:sofa_double_5b', 14.6, 17.4, 90, { ...waist('Диван'), size: [1.8, 0.7] }],
  ['D:desk_1b', 13.4, 18.75, 180, { ...waist('Стол'), size: [1.5, 0.55] }],
  paper(13.1, 18.75, 15, 'Старые газеты'),
  paper(13.6, 18.7, 200, 'Старые газеты'),
  lamp(13.5, 18.97, 180, 15),
  lamp(14.4, 11.25, 0, 15),
  lamp(16.2, 11.6, 270, 15),
]
