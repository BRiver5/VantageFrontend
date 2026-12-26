/** Обстановка театра, одинаковая при всех хозяевах. 0° — спинка вверх, 90 — вправо, 180 — вниз, 270 — влево. */
import type { Item, Look } from '../plan'
import { ROWS, seat } from './walls'

export const flat = (name: string): Look => ({ name, flat: true, z: 1 })
export const waist = (name: string): Look => ({ name, ft: 3, move: true })
export const small = (name: string): Look => ({ name, z: 4 })

const chandelier = (x: number, y: number, light = 20): Item => ['D:chandelier_2ba', x, y, 0, { name: 'Люстра', z: 6, scale: 0.7, light, steady: true }]
const candles = (x: number, y: number, light = 5): Item => ['B:Candle_Quadstand_01', x, y, 0, { name: 'Подсвечник', z: 5, scale: 0.7, light, steady: true }]
const flight = (x: number, y: number, rot: number, w = 0.95, h = 1): Item => ['D:stairs1', x, y, rot, { ...flat('Ступени'), size: [w, h] }]
export const dummy = (kind: string, x: number, y: number, rot: number, name: string): Item => [
  `M:mannequin_clothes_${kind}`,
  x,
  y,
  rot,
  { ...waist(name), scale: 0.62 },
]

/** каждый ряд гнётся вместе со ступенью: диванчик на три места между точками */
const SPANS: [number, number][] = [
  [1.1, 2.9],
  [4.1, 5.5],
  [5.6, 7],
  [7.1, 8.45],
  [8.55, 9.9],
  [10, 11.4],
  [11.5, 12.9],
  [14.1, 15.9],
]
const seats: Item[] = Array.from({ length: ROWS }, (_, row) => row).flatMap((row) =>
  SPANS.map(([a, b]): Item => {
    const [x1, x2] = [seat(row, a)[0], seat(row, b)[0]]
    const lean = Math.round((Math.atan2(x2 - x1, b - a) * 180) / Math.PI)
    return ['D:sofa_double_2a', (x1 + x2) / 2, (a + b) / 2, 270 - lean, { name: 'Мягкие кресла', ft: 3, size: [Math.hypot(x2 - x1, b - a), 0.52] }]
  }),
)

/** касса и комната за ней; d — вниз или вверх от перегородки */
const booth = (y: number, back: number): Item[] => [
  ['B:Counter_01', 5.45, y, 90, { ...waist('Прилавок кассира'), size: [1.4, 0.5] }],
  ['B:Paper_04', 5.45, y - 0.3, 90, { ...small('Стопка билетов'), scale: 0.7 }],
  ['D:coin_1a', 5.45, y + 0.25, 0, small('Мелочь')],
  ['D:desk_1b', 6.6, back, back < 3 ? 0 : 180, { ...waist('Стойка'), size: [2, 0.6] }],
  ['D:chest_7a', 6.1, back, 0, { ...small('Кассовый ящик'), scale: 0.45 }],
  ['B:Paper_Scatter_01', 7, back, 20, { ...small('Бумаги'), scale: 0.7 }],
  candles(7.5, back, 10),
  candles(5.45, y + 0.55, 10),
]

/** семь гримёрных: стол с зеркалом у дальней стены и костюмы */
const DRESSING: [top: number, bottom: number, dress: string, pile: string][] = [
  [1, 4, '6a', '1a'],
  [4, 6, '5b', '5d'],
  [6, 8, '7c', '3b'],
  [8, 10, '2d', '4a'],
  [10, 12, '6d', '2c'],
  [12, 14, '5a', '5b'],
  [14, 16, '7a', '1d'],
]
const dressing: Item[] = DRESSING.flatMap(([top, bottom, dress, pile]): Item[] => [
  ['D:desk_1a', 24.7, bottom - 0.65, 90, { ...waist('Гримёрный столик'), size: [1, 0.45] }],
  ['B:Mirror_Upright', 24.82, bottom - 0.65, 90, { ...small('Зеркало'), size: [0.75, 0.25] }],
  ['D:stool_3a', 24.2, bottom - 0.6, 0, { name: 'Табурет', scale: 0.8 }],
  dummy(dress, 23.6, top + 0.5, 180, 'Костюм на болване'),
  [`M:clothes_pile_${pile}`, 24.65, top + 0.4, 90, { ...small('Костюмы'), scale: 0.7 }],
  candles(24.7, bottom - 0.2),
])

export const PLACE: Item[] = [
  // фойе: лестницы к залу, ковёр, фигуры героев известных пьес
  flight(4.5, 5.5, 90),
  flight(5.5, 5.5, 90),
  flight(4.5, 11.5, 90),
  flight(5.5, 11.5, 90),
  ...[11.5, 12.5, 13.5].map((x) => flight(x, 16.5, 0)),
  ['B:Carpet_Runner_Flourish_01', 2.4, 8.5, 0, { ...flat('Ковровая дорожка'), size: [1.3, 6.6] }],
  dummy('6e', 5.3, 8.5, 90, 'Деревянная фигура: Королева фей'),
  dummy('3d', 5.3, 7.5, 90, 'Деревянная фигура: Золотой рыцарь'),
  dummy('1c', 5.3, 9.5, 90, 'Деревянная фигура: Разбойник'),
  dummy('5c', 2, 1.6, 0, 'Деревянная фигура: Шут'),
  dummy('2b', 1.6, 18.4, 0, 'Деревянная фигура: Капитан'),
  dummy('7b', 8, 18.5, 180, 'Деревянная фигура: Дуэлянт'),
  ['D:sofa_double_5b', 5, 17.5, 0, { ...waist('Диван'), size: [1.8, 0.65] }],
  ['D:sofa_double_5b', 10, 18.5, 180, { ...waist('Диван'), size: [1.8, 0.65] }],
  chandelier(2.4, 3.6, 15),
  chandelier(2.4, 8.5, 15),
  chandelier(2.4, 13.4, 15),
  chandelier(7, 18, 15),
  chandelier(12.4, 18, 10),
  // проходы из фойе в зал и к чёрному ходу
  ...[
    [6.75, 5.75],
    [6.75, 11.25],
    [15.2, 17.2],
  ].map(([x, y]) => candles(x, y, 10)),
  ...booth(3.95, 1.45),
  ...booth(13.05, 15.55),

  // зал
  ...seats,
  chandelier(10.6, 5.4),
  chandelier(10.6, 11.6),
  ...[4.5, 8.5, 12.5].map((y): Item => ['B:Torch_Wall_02', 17.6, y, 90, { name: 'Огонь рампы', z: 5, scale: 0.6, light: 15, steady: true }]),

  // закулисье: бутафорское оружие
  flight(20.65, 17.2, 90, 0.9, 0.65),
  ['B:Table_Mid_01', 18.55, 16.95, 0, { ...waist('Стол с бутафорией'), size: [0.7, 1.05] }],
  ['D:sword_1a', 18.55, 16.6, 0, { ...small('Бутафорский меч'), scale: 0.85 }],
  ['D:sword_1c', 18.55, 16.95, 180, { ...small('Бутафорский меч'), scale: 0.85 }],
  ['B:Dagger_Knife', 18.5, 17.25, 70, small('Бутафорский кинжал')],
  ['D:hat_1a', 19.7, 17.7, 30, { ...small('Треуголка'), scale: 0.8 }],
  candles(20.3, 16.45, 10),
  // кабинет импресарио
  flight(20.65, 19.1, 90, 0.9, 0.65),
  ['D:desk_3a', 19.2, 18.6, 0, { ...waist('Рабочий стол'), size: [1.7, 0.7] }],
  ['B:Paper_Scatter_01', 18.8, 18.6, 0, small('Афиши и письма')],
  ['B:Paper_Scatter_01', 19.5, 18.55, 80, small('Афиши и письма')],
  ['B:Paper_05', 19.1, 19.6, 30, { ...flat('Листы на полу'), z: 2 }],
  ['D:chair_1a', 19.2, 19.3, 180, { name: 'Стул', scale: 0.8 }],
  candles(18.45, 18.45, 10),
  // комната отдыха: три дивана из разных гостиных
  ['D:carpet_21b', 23.5, 18.6, 0, { ...flat('Грязный бежевый ковёр'), size: [1.7, 1.9], tint: '#d9c9ae' }],
  ['D:sofa_double_1b', 23.9, 17.45, 0, { ...waist('Синий диван'), tint: '#8fb4f0', size: [1.8, 0.75] }],
  ['D:sofa_double_3c', 24.55, 18.75, 90, { ...waist('Рыжий диван'), size: [1.6, 0.75] }],
  ['D:sofa_double_4b', 23.4, 19.6, 180, { ...waist('Зелёный диван'), size: [1.6, 0.7] }],
  ['D:stool_1b', 23.5, 18.5, 10, { name: 'Табурет вместо стола', scale: 1.1 }],
  candles(23.5, 18.5, 10),
  // коридор и гримёрные
  ...[3.5, 9, 14.3].map((y): Item => ['B:Lantern_Wall_02', 22.2, y, 270, { name: 'Фонарь', z: 5, scale: 0.8, light: 10, steady: true }]),
  ...dressing,
  flight(22.5, -0.3, 180, 0.95, 0.55),
  flight(12.5, 0.6, 180, 0.95, 0.75),
  // двор
  ['B:Crate_02', 14.4, 20.5, 6, { name: 'Ящики с декорациями', ft: 3, size: [0.8, 0.8] }],
  ['B:Crate_Mid_04', 13.7, 20.4, 20, { name: 'Ящики с декорациями', ft: 3, size: [0.6, 0.6] }],
  ['I:barrel_4d', 26.5, 1.2, 0, { name: 'Бочка', ft: 3, size: [0.65, 0.65] }],
]
