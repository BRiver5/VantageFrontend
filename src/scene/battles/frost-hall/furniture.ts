/**
 * Обстановка ратуши по описаниям T1–T19. 0° — спинка вверх, 90 — вправо, 180 — вниз, 270 — влево.
 */
import type { Item, Look } from '../plan'

const flat = (name: string, more: Look = {}): Look => ({ name, flat: true, z: 1, ...more })
const rug = (name = 'Ковёр', more: Look = {}): Look => ({ name, flat: true, z: 0, ...more })
const small = (name: string, more: Look = {}): Look => ({ name, z: 4, ...more })
const waist = (name: string, more: Look = {}): Look => ({ name, ft: 3, move: true, ...more })
const tall = (name: string, more: Look = {}): Look => ({ name, ft: 7, move: true, ...more })
const seat = (name = 'Стул', more: Look = {}): Look => ({ name, ft: 2, ...more })

/** низко висящий фонарь */
const lantern = (x: number, y: number, light = 15): Item => ['I:lantern_3b', x, y, 0, { name: 'Фонарь на стропилах', z: 6, light, steady: true, scale: 1.3 }]
const picture = (n: number, x: number, y: number, rot: number, name: string, w = 1.5): Item => [
  `B:Painting_Wall_0${n}`,
  x,
  y,
  rot,
  flat(name, { size: [w, 0.28], z: 4 }),
]
const tapestry = (n: number, x: number, y: number, rot: number, name: string): Item => [
  `B:Banner_Wall_0${n}`,
  x,
  y,
  rot,
  flat(name, { size: [1.7, 0.45], z: 4 }),
]
/** письменный стол, за ним стул и бумаги; rot — куда обращена спинка стула */
const desk = (x: number, y: number, rot: number, name = 'Стол клерка'): Item[] => {
  const a = (rot * Math.PI) / 180
  const [dx, dy] = [Math.sin(a), -Math.cos(a)]
  return [
    ['D:desk_1b', x, y, rot + 180, waist(name)],
    ['D:chair_4a', x + dx * 1.05, y + dy * 1.05, rot, seat()],
    ['I:paper_1a', x - dy * 0.4, y + dx * 0.4, rot + 12, small('Бумаги')],
    ['I:book_open_1c', x + dy * 0.45, y - dx * 0.45, rot, small('Учётная книга', { scale: 0.7 })],
  ]
}
const chair = (x: number, y: number, rot: number, ref = 'D:chair_2a'): Item => [ref, x, y, rot, seat()]
const row = (xs: number[], y: number, rot: number, ref?: string): Item[] => xs.map((x) => chair(x, y, rot, ref))
const shelf = (x: number, y: number, rot: number, name = 'Полка с припасами'): Item => ['D:shelf_3a', x, y, rot, tall(name)]
/** стеллаж с книгами; rot — куда спинкой */
const books = (x: number, y: number, rot: number): Item[] => {
  const a = (rot * Math.PI) / 180
  return [
    ['D:shelf_3b', x, y, rot, tall('Книжный шкаф')],
    ...[-1.05, -0.5, 0.05, 0.6, 1.1].map((d, i): Item => [
      `D:books_side_${(i % 3) + 1}a`,
      x + Math.cos(a) * d,
      y + Math.sin(a) * d,
      rot,
      { name: 'Книги', z: 4, scale: 0.85 },
    ]),
  ]
}
const crate = (n: number, x: number, y: number, rot = 0, scale = 1.2): Item => [`I:crate_${n}a`, x, y, rot, waist('Коробка', { scale })]
const barrel = (x: number, y: number): Item => ['I:barrel_3a', x, y, 0, waist('Бочка')]
const column = (x: number, y: number): Item => ['D:woodenpillar_1', x, y, 0, { name: 'Деревянный столб', size: [0.95, 0.95], ft: 20, move: true }]
const bed = (x: number, y: number, rot: number): Item => ['D:bed_5a', x, y, rot, waist('Кровать')]
const COLUMNS = [column(24, 10), column(30, 10), column(24, 14), column(30, 14)]
/** фонари двух высоких залов видны с обоих этажей; до самой фигуры свет не достаёт */
const LOBBY_LIGHT = [lantern(4.6, 7.4, 20), lantern(4.6, 14, 20)]
const HALL_LIGHT = [lantern(23.4, 8.2, 10), lantern(31.4, 8.4, 10), lantern(23, 15.6, 10), lantern(30.8, 15.6, 10)]
/** фигура балора Эррту: восемь футов чардалина */
const demon = (below = false): Item => [
  'D:statue_21a',
  27,
  12,
  0,
  { name: 'Носовая фигура из чардалина', size: [3.6, 2.3], ft: below ? 0 : 8, move: !below, tint: '#1d1a28', z: 3 },
]

const CELLS: [x: number, y: number][] = [
  [4, 8],
  [4, 12],
  [4, 16],
  [10, 8],
  [10, 12],
  [14, 12],
  [10, 18],
  [14, 18],
]

export const CELLAR_ITEMS: Item[] = [
  // камеры: нары у дальней от двери стены и ведро
  ...CELLS.flatMap(([x, y], i): Item[] => {
    const low = y === 18
    const bunkY = low ? y + 3.4 : y + 0.75
    return [
      ['D:bench_1b', x + 2, bunkY, 0, { name: 'Нары', size: [2.6, 0.9], ft: 2, z: 2 }],
      ['D:bucket_1b', x + (x < 8 ? 0.7 : 3.3), low ? y + 2.4 : y + 3.3, 0, small('Ведро')],
      ...(i % 3 ? [] : [['B:Chain_01', x + 1, low ? y + 3.4 : y + 1.6, 90, small('Кандалы')] as Item]),
    ]
  }),
  // допросная
  ['B:Chair_Wooden_Fancy_01', 9, 2.5, 0, seat('Дубовый стул с кандалами', { size: [1.1, 1.1] })],
  ['B:Chain_01', 8.35, 2.6, 60, small('Кандалы')],
  ['B:Chain_01', 9.7, 2.6, 200, small('Кандалы')],
  ['I:broom_3a', 4.7, 1.2, 330, small('Швабра')],
  ['D:bucket_2b', 5.5, 0.9, 0, small('Ведро')],
  lantern(9, 3.8, 15),
  lantern(9, 9, 10),
  lantern(9.4, 17, 15),
  lantern(18.6, 17, 15),
  lantern(27, 17, 10),
  // пост: пятеро вёдер, на среднем карты
  ['D:bucket_1a', 28, 13, 0, { name: 'Перевёрнутое ведро', scale: 1.7, z: 3 }],
  ['D:card_1a', 27.85, 12.9, 20, small('Карты')],
  ['D:card_2a', 28.15, 13.1, 300, small('Карты')],
  ['D:bucket_1a', 26.5, 13.5, 0, seat('Ведро вместо стула', { scale: 1.6 })],
  ['D:bucket_1a', 28.5, 11.5, 0, seat('Ведро вместо стула', { scale: 1.6 })],
  ['D:bucket_1a', 29.5, 13.5, 0, seat('Ведро вместо стула', { scale: 1.6 })],
  ['D:bucket_1a', 27.5, 14.7, 0, seat('Ведро вместо стула', { scale: 1.6 })],
  ['D:rack_1a', 31.4, 12.6, 90, waist('Стойка с оружием')],
  ['D:cabinet_1b', 25.4, 10.6, 0, tall('Шкаф стражи')],
  ['I:key_1a', 24.7, 13, 90, small('Кольцо с восемью ключами', { scale: 1.4 })],
  barrel(31.2, 10.8),
  lantern(28, 12.4, 20),
]

export const GROUND_ITEMS: Item[] = [
  // приёмная
  ['I:carpet_15d', 2.4, 10, 90, rug('Ковёр с форелью', { size: [3.6, 2.4] })],
  ['D:table_round_4a', 4.4, 5, 0, waist('Подставка под стеклом', { size: [1.2, 1.1] })],
  ['I:book_open_2c', 4.4, 5, 0, small('Книга жалоб')],
  ['I:fish_10a', 5, 19.45, 0, flat('Чучело форели, 5 футов', { size: [2.1, 0.95], z: 4 })],
  ['D:cabinet_10a', 5, 19.15, 180, flat('Медная табличка', { size: [2.4, 0.5], z: 3 })],
  picture(1, 5, 0.32, 0, 'Вид Восточной Гавани', 3.6),
  picture(2, 0.32, 5, 270, 'Рыбаки на льду'),
  picture(1, 0.32, 15, 270, 'Лодки'),
  picture(2, 1.8, 0.32, 0, 'Паром'),
  ['B:Painting_Wall_01', 9.72, 1.2, 90, flat('Картина с лодками над потайной дверью', { size: [1.9, 0.42], z: 5 })],
  ['D:bench_3aa', 0.75, 3, 270, seat('Скамья')],
  ['D:bench_3aa', 0.75, 17, 270, seat('Скамья')],
  ['D:bench_3aa', 2.2, 19.2, 180, seat('Скамья')],
  ...LOBBY_LIGHT,

  // кабинет спикера
  ['D:carpet_6a', 14.6, 3, 90, rug('Ковёр', { size: [3.6, 6] })],
  ['D:table_9a', 14.4, 3, 0, waist('Большой стол спикера', { size: [3.8, 1.7] })],
  ['D:chair_6a', 11.8, 3, 270, seat('Кресло с гербом города', { scale: 1.3 })],
  ...row([13.3, 14.4, 15.5], 1.65, 0, 'D:chair_5a'),
  ...row([13.3, 14.4, 15.5], 4.35, 180, 'D:chair_5a'),
  ['I:book_open_1d', 13.4, 3, 90, small('Бумаги спикера', { scale: 0.8 })],
  ['I:paper_3a', 14.7, 2.8, 20, small('Письмо из Таргоса')],
  ['D:map_2a', 15.5, 3.1, 90, small('Карта озера', { scale: 0.8 })],
  tapestry(5, 10.3, 1.2, 270, 'Гобелен со снежной горой'),
  tapestry(1, 12.4, 0.32, 0, 'Гобелен'),
  tapestry(3, 18, 0.32, 0, 'Гобелен'),
  picture(1, 10.3, 4.6, 270, 'Пейзаж'),
  ['D:cabinet_7a', 13, 5.45, 180, tall('Шкаф')],
  lantern(16.8, 2.4, 20),

  // гардероб и уборная
  ['D:chest_4ba', 19.2, 8, 90, waist('Сундук с тёплой одеждой', { scale: 1.6 })],
  ['D:cabinet_4b', 17.8, 9.5, 180, tall('Платяной шкаф')],
  ['B:Cloth_Hook_Hanging_01', 16.5, 9.2, 270, small('Шуба на крюке', { scale: 1.2 })],
  ['D:hat_1a', 19.4, 6.8, 20, small('Шапка')],
  lantern(18, 7.6, 10),
  ['D:toilet_2a', 10.7, 8, 270, seat('Унитаз', { scale: 1.4 })],
  ['D:bucket_3b', 11.2, 9.4, 0, small('Ведро')],
  ['I:broom_3a', 12, 9.2, 20, small('Швабра')],
  ['I:water_basin_1a', 13.4, 6.8, 0, waist('Умывальник', { size: [1, 1] })],
  ['I:cloth_1a', 14.6, 6.4, 0, small('Полотенце')],
  ['I:cloth_1c', 15.1, 6.4, 0, small('Полотенце')],
  lantern(12.8, 8.2, 10),

  // кабинет администрации
  ...desk(12.6, 13.2, 0),
  ...desk(16.6, 13.2, 0),
  ...desk(12.6, 16.4, 0),
  ...desk(16.6, 16.4, 0),
  ...[11.2, 13.2, 15.2, 17.2].map((x): Item => ['D:cabinet_1a', x, 10.55, 0, tall('Картотечный шкаф', { scale: 1.25 })]),
  ['D:sofa_1a', 12.6, 19.1, 180, seat('Мягкое кресло')],
  ['D:sofa_1a', 14.3, 19.1, 180, seat('Мягкое кресло')],
  ['D:sofa_1a', 16, 19.1, 180, seat('Мягкое кресло')],
  picture(2, 19.68, 12.4, 90, 'Рыбный рынок'),
  lantern(14.6, 14.8, 20),

  // зал с фигурой
  ...COLUMNS,
  demon(),
  ['B:Broken_Plank_03', 27, 10.6, 90, flat('Обломки корабля', { z: 2 })],
  ['B:Broken_Plank_01', 26.2, 10.7, 70, small('Обломок борта', { scale: 0.8 })],
  ['B:Broken_Plank_05', 27.9, 10.8, 100, small('Обломок борта', { scale: 0.8 })],
  ...HALL_LIGHT,
  lantern(21, 4, 10),
  picture(1, 27.8, 6.32, 0, 'Лодки у пристани'),
  picture(2, 33.68, 10, 90, 'Рыбак с форелью'),
  ['D:bench_3aa', 22.2, 19.2, 180, seat('Скамья')],
  ['D:bench_3aa', 30, 19.2, 180, seat('Скамья')],

  // стулья для собраний и архив
  ...row([22.7, 23.5, 24.3, 25.7, 26.5, 27.3], 0.7, 0),
  ...row([22.7, 23.5, 26.5, 27.3], 1.6, 0),
  ...[2.5, 3.3, 4.1, 4.9].flatMap((y): Item[] => [chair(22.7, y, 270), chair(23.5, y, 270), chair(27.3, y, 90), chair(26.5, y, 90)]),
  ['D:chair_2a', 25, 2.6, 30, seat('Стул')],
  lantern(25, 3.4, 10),
  crate(2, 28.8, 0.9, 5),
  crate(4, 29.8, 0.9, 0, 1),
  crate(3, 28.8, 2, 90),
  crate(2, 28.7, 3.2, 8),
  crate(4, 28.8, 4.3, 0, 1),
  crate(3, 33.2, 0.9, 0),
  crate(2, 33.2, 2, 12),
  crate(4, 33.2, 3.2, 0, 1.1),
  crate(3, 32.3, 0.8, 4),
  crate(2, 33.2, 4.6, 350),
  ['I:paper_6a', 30.4, 2.4, 40, flat('Рассыпанные бумаги', { z: 2 })],
  ['I:paper_2a', 31.6, 3.4, 300, flat('Рассыпанные бумаги', { z: 2 })],
  ['I:paper_4a', 30.8, 4.3, 120, flat('Рассыпанные бумаги', { z: 2 })],
  lantern(31, 2.6, 10),

  // улица: столб у северного входа, сугробы
  ['D:pillar_wood_1a', 23.6, -1.2, 0, { name: 'Столб для привязи', scale: 1.4, ft: 4, move: true }],
  ['B:Lantern_Wall_01', -0.5, 7.7, 270, { name: 'Фонарь у входа', z: 5, light: 15, steady: true }],
  ['B:Lantern_Wall_01', 22.4, -0.5, 0, { name: 'Фонарь у входа', z: 5, light: 15, steady: true }],
  ['S:dead_snow_tree_07', 38, 14, 40, { name: 'Дерево', size: [3.4, 3.4], ft: 5 }],
  ['S:tree_snow_10', 37.6, 3.4, 10, { name: 'Ель в снегу', size: [3, 3], ft: 5 }],
]

const table = (x: number, y: number): Item[] => [
  ['D:table_10a', x, y, 0, waist('Стол', { size: [2.6, 1.2] })],
  ...row([x - 0.7, x + 0.7], y - 1, 0),
  ...row([x - 0.7, x + 0.7], y + 1, 180),
]

export const UPPER_ITEMS: Item[] = [
  // внизу видны столбы и фигура
  ...COLUMNS,
  demon(true),
  ...LOBBY_LIGHT,
  ...HALL_LIGHT,
  ['D:table_round_4a', 4.4, 5, 0, flat('Подставка с книгой жалоб внизу', { size: [1.2, 1.1] })],
  ['I:carpet_15d', 2.4, 10, 90, rug('Ковёр внизу', { size: [3.6, 2.4] })],

  // разрешения на лов: три стола вместе, спинки стульев к наружной стене
  ...[13.2, 15, 16.8].flatMap((x): Item[] => [
    ['D:desk_3a', x, 1.9, 180, waist('Стол выдачи разрешений', { size: [1.8, 1.05] })],
    chair(x, 0.9, 0, 'D:chair_4a'),
    ['I:paper_3a', x + 0.3, 1.9, 8, small('Разрешение на лов')],
  ]),
  ['D:map_1a', 19.2, 1.9, 55, flat('Карта озера в раме из удочек', { scale: 1.6, z: 4 })],
  ['B:Fishin_pole', 18.35, 1.9, 0, flat('Удочка с блесной-фламфом', { scale: 2, z: 5 })],
  ['D:cabinet_1a', 10.8, 0.6, 0, tall('Картотека')],
  lantern(15, 3, 15),
  lantern(15, 5, 10),
  picture(2, 11.6, 4.3, 0, 'Рыбаки'),

  // суд мелких тяжб: стол спикера у западной стены, ряды лицом к нему
  ['D:table_9a', 12.2, 9, 90, waist('Судейский стол под скатертью', { size: [3.6, 1.4], tint: '#c9605a' })],
  ['D:chair_6a', 11, 9, 270, seat('Кресло спикера', { scale: 1.3 })],
  ['D:desk_1b', 12.2, 11.2, 180, waist('Столик секретаря', { size: [1.4, 0.8] })],
  chair(11.1, 11.2, 270, 'D:chair_4a'),
  ['I:book_open_1a', 12.2, 9, 90, small('Протокол', { scale: 0.8 })],
  ...[15.4, 16.8, 18.2].flatMap((x): Item[] => [7.4, 8.3, 9.2, 10.1, 11].map((y) => chair(x, y, 90))),
  lantern(14, 9, 15),

  // комната собраний
  ...table(12.8, 14.6),
  ...table(17, 14.6),
  ...table(12.8, 18),
  ...table(17, 18),
  ['I:mug_1b', 12.4, 14.5, 0, small('Кружка')],
  ['I:mug_1c', 17.4, 14.7, 80, small('Кружка')],
  ['I:mug_side_1a', 13.2, 18.1, 40, small('Опрокинутая кружка')],
  ['B:Curtain_01', 19.7, 15, 90, flat('Занавешенное окно', { size: [1.6, 0.45], z: 5 })],
  lantern(14.9, 16.3, 20),

  // комната отдыха
  ['I:rug_1d', 23.4, 2.9, 0, rug('Ковёр', { size: [3.6, 3] })],
  ['D:sofa_4b', 21.4, 2.2, 270, seat('Кресло')],
  ['D:sofa_4b', 21.4, 3.6, 270, seat('Кресло')],
  ['D:sofa_4b', 25.3, 2.9, 90, seat('Кресло')],
  ['D:table_round_1a', 23.3, 2.9, 0, waist('Столик')],
  ['I:mug_1c', 23.1, 2.8, 0, small('Кружка')],
  ['I:book_1b', 23.6, 3.1, 30, small('Книга')],
  ['D:cabinet_5b', 27.4, 0.65, 0, tall('Буфет', { scale: 1.2 })],
  ['I:food_plate_4a', 27.1, 0.7, 0, small('Рыба')],
  lantern(23.4, 1.2, 15),

  // кладовка
  shelf(33.5, 2, 90),
  shelf(33.5, 4.6, 90),
  shelf(31.9, 5.6, 180),
  ['D:sack_1b', 33.4, 1.3, 20, small('Мешок муки')],
  ['D:sack_1c', 33.4, 2.6, 80, small('Мешок крупы')],
  ['I:fish_barrel_1a', 30.8, 4.9, 0, waist('Бочка солёной рыбы')],
  crate(2, 32.4, 0.7, 0, 1),
  lantern(31.9, 2.8, 10),

  // балкон: кран с ручным воротом нависает над фигурой
  ['A:crane_pulley_02', 28.4, 17.3, 335, { name: 'Кран', size: [1.5, 4.2], ft: 6, z: 5 }],
  ['M:crane_wheel_1a', 29.5, 19.1, 0, waist('Ручной ворот', { scale: 1 })],
  lantern(26, 18.8, 10),
  crate(3, 33.2, 19.2, 5),
]

export const ATTIC_ITEMS: Item[] = [
  ['B:roof_dormer_02', 26, 18.4, 0, { name: 'Козырёк над дверью балкона', size: [3, 3.2], ft: 5, z: 2 }],
  // библиотека
  ...books(32.2, 4.55, 0),
  ...books(33.45, 12, 90),
  ...books(28, 15.5, 180),
  ...books(31.4, 15.5, 180),
  ...books(26.55, 13.2, 270),
  ['I:carpet_13d', 30, 10.4, 0, rug('Ковёр', { size: [3.6, 3.6] })],
  ['D:sofa_1b', 28.8, 9.2, 315, seat('Мягкое кресло')],
  ['D:sofa_1b', 31.2, 9.2, 45, seat('Мягкое кресло')],
  ['D:sofa_1b', 30, 12.2, 180, seat('Мягкое кресло')],
  ['B:Chair_Sofa_Ottoman_01', 30, 10.9, 0, seat('Скамеечка для ног', { size: [0.9, 0.6] })],
  ['B:Chair_Sofa_Ottoman_01', 29.4, 9.9, 315, seat('Скамеечка для ног', { size: [0.9, 0.6] })],
  ['I:book_1b', 31.4, 15.25, 100, small('Красный томик стихов: книга заклинаний Дазона')],
  lantern(30, 10.2, 20),
  lantern(32, 7, 10),

  // коридор
  picture(1, 9, 8.3, 0, 'Озеро летом'),
  picture(2, 17, 8.3, 0, 'Озеро зимой'),
  picture(1, 9, 11.7, 180, 'Лодки'),
  lantern(6, 10, 10),
  lantern(14, 10, 10),
  lantern(22, 10, 10),

  // шесть комнат внаём: заняты склад и кабинет писателя
  crate(1, 0.9, 5, 0, 1.6),
  crate(2, 2, 4.9, 8),
  crate(3, 0.9, 6.3, 0),
  crate(4, 1.9, 6.2, 90, 1),
  crate(2, 6.9, 5, 4),
  crate(3, 6.9, 6.2, 90),
  barrel(5.6, 5),
  barrel(4.4, 4.9),
  barrel(0.9, 7.4),
  ...desk(12.6, 14.7, 180, 'Стол писателя'),
  ['I:paper_6a', 12.2, 14.4, 70, small('«Потерянные в лавандовых сферах»')],
  ['D:carpet_7a', 12.8, 13.9, 90, rug('Ковёр', { size: [2.6, 4.6] })],
  ['D:sofa_2a', 9.2, 13.2, 300, seat('Кресло у окна')],
  ...books(17.45, 14, 90),
  ['D:candle_3a', 13.3, 14.7, 0, small('Свеча', { light: 10, steady: true })],
  ['D:cabinet_5b', 9.4, 15.4, 180, tall('Комод')],
  // пустые
  ...[
    [9, 5.4, 270],
    [19, 5.4, 270],
    [1, 13.4, 270],
    [19, 13.4, 270],
  ].map(([x, y]) => bed(x, y, 0)),
  ['D:table_round_4a', 16.6, 5, 0, waist('Столик', { scale: 1.4 })],
  chair(15.4, 5, 270),
  ['D:table_round_4a', 24.8, 5, 0, waist('Столик', { scale: 1.4 })],
  chair(23.6, 5, 270),
  ['D:table_round_4a', 6.6, 15, 0, waist('Столик', { scale: 1.4 })],
  chair(5.4, 15, 270),
  ['D:table_round_4a', 24.8, 15, 0, waist('Столик', { scale: 1.4 })],
  chair(23.6, 15, 270),
]
