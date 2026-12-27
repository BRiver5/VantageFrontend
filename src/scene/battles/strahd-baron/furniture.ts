/** Обстановка особняка по областям N3a–N3t. 0° – спинка вверх, 90 – вправо, 180 – вниз, 270 – влево. */
import { chimney } from '../alley/houses'
import type { Item } from '../plan'
import { flat, lamp, mist, small, steps, tall, tree, waist, web } from '../strahd-village/kit'
import { BEDS } from './place'

const wooden = (...a: Parameters<typeof steps>): Item => {
  const [ref, x, y, rot, look] = steps(...a)
  return [ref, x, y, rot, { ...look, tint: '#c08a58' }]
}
const seat = (x: number, y: number, rot: number, ref = 'D:chair_6a', name = 'Стул'): Item => [ref, x, y, rot, { name, ft: 2, scale: 0.62 }]
const armchair = (x: number, y: number, rot: number, ref = 'I:couch_single_1a'): Item => [ref, x, y, rot, { name: 'Мягкое кресло', ft: 2, scale: 0.6 }]
const lantern = (x: number, y: number, light = 10, name = 'Масляная лампа'): Item => ['D:lantern_1c', x, y, 0, { name, z: 5, scale: 0.7, light, steady: true }]
const shelf = (name: string, x: number, y: number, rot: number, long: number): Item => ['D:shelf_4a', x, y, rot, tall(name, [long, 0.34])]
const books = (x: number, y: number, rot: number, n = '1'): Item => [`D:books_side_${n}a`, x, y, rot, { name: 'Книги', z: 4, scale: 0.75 }]
const chest = (x: number, y: number, rot: number, name = 'Сундук'): Item => ['D:chest_4aa', x, y, rot, { ...waist(name), move: false, scale: 0.55 }]
const bed = (x: number, y: number, rot: number, name = 'Простая кровать', ref = 'D:bed_5b'): Item => [ref, x, y, rot, { name, ft: 2, size: [0.8, 1.37] }]
const picture = (x: number, y: number, rot: number, name: string, n = 1): Item => [`B:Painting_Wall_0${n}`, x, y, rot, { name, z: 5, scale: 0.8 }]
const curtain = (x: number, y: number, rot: number): Item => [
  'I:curtain_rail_1a',
  x,
  y,
  rot,
  { ...flat('Красные шторы'), z: 5, size: [1, 0.2], tint: '#b83a3a' },
]
const sticks = (x: number, y: number, rot: number, n: number): Item => [`D:logs_${n}`, x, y, rot, { name: 'Вязанка хвороста', ft: 2, z: 3, scale: 1.05 }]
const bush = (x: number, y: number, size: number, kind = '07'): Item => [`S:bush_${kind}a`, x, y, x * 40, { name: 'Куст', ft: 4, z: 5, size: [size, size] }]
const flowers = (x: number, y: number): Item => ['I:flowers_1a', x, y, x * 60, { name: 'Чахлые розы', ft: 1, scale: 0.9, tint: '#c8b8b0' }]

const GARDEN: Item[] = [
  tree('07', -3.6, -2, 20, 2.8),
  tree('11', 21.4, -1.6, 130, 2.6),
  tree('09', 21.6, 9.4, 250, 2.4),
  bush(-4.1, 10.8, 1.7),
  bush(5, -1.8, 1.6),
  bush(14.4, -1.8, 1.9, '10'),
  bush(18.7, 2, 1.4),
  bush(18.9, 8.3, 1.5, '10'),
  mist(-3.4, 12.6, 0, 3.4),
  mist(20.4, 1.2, 150, 4),
]
const YARD: Item[] = [
  ...GARDEN,
  ...[1, 2.2, 3.4, 4.6].map((y) => flowers(-0.7, y)),
  ...BEDS.flatMap(([x, y, long, down], row) =>
    Array.from({ length: Math.floor(long / 0.45) }, (_, i): Item => {
      const far = 0.25 + i * 0.45
      return [
        `I:lettuce_${1 + (row % 2)}a`,
        down ? x : x + far,
        down ? y + far : y,
        (i * 70 + row * 40) % 360,
        { name: 'Чахлая зелень', scale: 0.62, tint: '#b9c08a' },
      ]
    }),
  ),
  ...[2.4, 3.4, 6.8, 7.8].map((y) => flowers(17.8, y)),
  steps(17.6, 5, 90, [1.7, 0.9], 'Крыльцо'),
  lamp(17.2, 3.9, 90, 16),
]
/** марши парадной лестницы: первый виден на обоих этажах */
const flight: Item[] = [2.5, 3.5].map((y) => wooden(14, y, 0, [1.7, 1], 'Парадная лестница'))
const kitchenFlight = (from: number, to: number): Item[] =>
  Array.from({ length: to - from }, (_, i): Item => wooden(from + 0.5 + i, 9.5, 90, [0.9, 1], 'Лестница кухни'))

export const GROUND_ITEMS: Item[] = [
  ...YARD,
  // N3a: портреты с одним и тем же носом, хворост, ковёр
  ...flight,
  ...[5.8, 10.3].map((x): Item => ['B:Carpet_Runner_Flourish_01', x, 5, 90, { ...flat('Ковёр холла'), z: 0, scale: 0.85 }]),
  picture(4.2, 4.12, 0, 'Портрет предка'),
  picture(7.4, 4.12, 0, 'Портрет предка', 2),
  picture(12, 4.12, 0, 'Портрет барона', 3),
  picture(4, 5.88, 180, 'Портрет предка', 4),
  picture(8, 5.88, 180, 'Портрет предка: тот же нос', 1),
  picture(12.2, 5.88, 180, 'Портрет баронессы', 2),
  picture(16.86, 3.2, 90, 'Портрет предка', 3),
  sticks(6.9, 4.35, 80, 7),
  sticks(8.4, 4.35, 95, 6),
  sticks(9.1, 4.36, 75, 7),
  sticks(3.8, 5.62, 100, 6),
  sticks(4.6, 5.62, 85, 7),
  sticks(11.8, 5.62, 80, 7),
  sticks(12.5, 5.6, 100, 6),
  sticks(13.6, 5.3, 20, 7),
  sticks(13.5, 6.4, 80, 6),
  sticks(14.3, 6.55, 95, 7),
  sticks(16.5, 6.55, 100, 6),
  ['D:armoire_1a', 15.35, 2.35, 0, { ...tall('Шкафчик у лестницы'), scale: 0.45 }],
  lamp(8, 4.16, 0, 14),
  lamp(13.16, 5, 270, 14),
  lamp(16.84, 6.4, 90, 12),
  ['B:Hook_Apron_01', 15.2, 0.6, 180, { name: 'Плащи', z: 5, scale: 0.7, tint: '#8a7a70' }],
  ['B:Cloth_Hook_Hanging_02', 15.18, 1.3, 180, { name: 'Накидки', z: 5, scale: 0.9 }],
  ['B:Cloth_Hook_Hanging_01', 16, 0.2, 90, { name: 'Плащи', z: 5, scale: 0.9 }],
  ['B:Cloth_Hook_Hanging_02', 16.8, 0.9, 0, { name: 'Накидки', z: 5, scale: 0.9 }],
  ['B:Shoes_01', 16.5, 0.4, 20, { name: 'Ботинки хорошего качества', z: 2, scale: 0.6 }],
  // N3b
  armchair(13.7, 7.7, 315, 'I:couch_single_1b'),
  armchair(13.7, 9.3, 225, 'I:couch_single_1b'),
  armchair(15.7, 8.1, 340, 'I:couch_single_1b'),
  armchair(16.5, 8.15, 20, 'I:couch_single_1b'),
  ['B:Oval_Coffee_Table', 16, 8.85, 0, { ...waist('Чайный столик'), scale: 0.6 }],
  ['D:cabinet_1a', 16, 9.72, 180, { ...waist('Комод с фарфором'), scale: 0.6 }],
  ['B:Carpet_Round_Simple_01', 15, 8.7, 0, { ...flat('Ковёр'), z: 0, scale: 1.2 }],
  ['I:plant_1a', 13.5, 8.5, 0, { name: 'Комнатный цветок', ft: 2, scale: 0.35 }],
  lamp(15, 9.84, 180, 14),
  // N3c: длинный стол, кованая люстра, торт
  ['D:table_10a', 9.35, 7.95, 0, { ...waist('Обеденный стол'), scale: 0.85 }],
  ['D:table_10a', 10.9, 7.95, 0, { ...waist('Обеденный стол'), scale: 0.85 }],
  ...[9, 10.1, 11.2].flatMap((x): Item[] => [
    seat(x, 7.28, 0, 'D:chair_1a', 'Кресло с высокой спинкой'),
    seat(x, 8.65, 180, 'D:chair_1a', 'Кресло с высокой спинкой'),
  ]),
  seat(8.3, 7.95, 270, 'D:chair_1a', 'Кресло с высокой спинкой'),
  seat(11.95, 7.95, 90, 'D:chair_1a', 'Кресло с высокой спинкой'),
  ['D:chandelier_2aa', 10.1, 7.95, 0, { name: 'Кованая люстра', z: 6, scale: 0.6, light: 18, steady: true }],
  ['B:Food_Bread_Pie_01', 9.5, 7.95, 0, small('Торт', 0.8)],
  ['D:plate_1a', 10.7, 7.75, 0, small('Чашки', 0.7)],
  ['D:plate_1a', 11.2, 8.15, 0, small('Чашки', 0.7)],
  ['D:cabinet_1a', 8.1, 9.72, 180, { ...waist('Сервировочный стол'), scale: 0.65 }],
  ['M:clothes_pile_3a', 11.1, 7.7, 30, small('Костюм цветка', 0.45)],
  // N3d
  ['D:table_10c', 5, 7.4, 0, { ...waist('Стол под белой скатертью'), scale: 0.95 }],
  ['D:table_10c', 5, 8.7, 0, { ...waist('Стол под белой скатертью'), scale: 0.95 }],
  ...[4.5, 5, 5.5].flatMap((x): Item[] => [
    ['D:plate_1a', x, 7.4, x * 50, small('Серебряная посуда', 0.7)],
    ['D:plate_1b', x, 8.7, x * 50, small('Серебряная посуда', 0.8)],
  ]),
  ['D:table_2a', 3.5, 9.4, 0, { ...waist('Стол'), scale: 0.85 }],
  ['D:fruit_basket_1a', 3.5, 9.3, 0, small('Корзины репы и свёклы', 0.8)],
  ['D:fruit_basket_1a', 4.1, 9.65, 50, { name: 'Корзины репы и свёклы', z: 3, scale: 0.8 }],
  lamp(6.84, 7, 90, 14),
  // N3e: медведь скалится с восточной стены на гостя
  ['I:couch_double_1a', 9, 3.6, 180, { name: 'Диван', ft: 2, scale: 0.5 }],
  ['I:couch_double_1a', 12.1, 3.6, 180, { name: 'Диван', ft: 2, scale: 0.5 }],
  armchair(8.7, 1, 300),
  armchair(8.65, 2.3, 250),
  armchair(10.5, 0.55, 0),
  ['D:table_2a', 10.5, 1.9, 0, { ...waist('Столик: трубка и табак'), scale: 0.85 }],
  ['B:Carpet_Rectangular_Throne_01', 10.5, 1.9, 0, { ...flat('Ковёр'), z: 0, size: [2.6, 2.6] }],
  ['I:bear_head_1a', 12.72, 1.9, 90, { name: 'Голова бурого медведя: скалится на гостя', z: 5, scale: 0.75 }],
  ['D:desk_3a', 12.5, 0.45, 45, { ...waist('Столик с графином'), scale: 0.4 }],
  curtain(10.5, 0.16, 0),
  lamp(8.16, 1.6, 270, 14),
  // N3f
  ...(
    [
      [3.5, 0.8, 0, 'горничная', 4.1, 0.35, 0],
      [7.5, 0.8, 0, 'повар', 6.9, 0.35, 0],
      [3.5, 3.2, 180, 'дворецкий, пустая', 4.1, 3.65, 180],
      [7.5, 3.2, 180, 'фрейлина, пустая', 6.9, 3.65, 180],
    ] as const
  ).flatMap(([x, y, rot, who, cx, cy, crot]): Item[] => [bed(x, y, rot, `Кровать: ${who}`), chest(cx, cy, crot, 'Сундук с униформой')]),
  ['D:table_2a', 5.5, 1.6, 0, { ...waist('Стол'), scale: 0.9 }],
  seat(4.95, 1.6, 270),
  seat(6.05, 1.6, 90),
  lantern(5.5, 1.6, 14),
  // N3g
  ['D:stove_4a', 0.4, 6.1, 270, { ...tall('Очаг'), scale: 0.7, light: 16, steady: true }],
  ['B:Pot_Soup', 0.75, 6.1, 0, small('Котёл', 0.55)],
  ['D:table_10a', 2.1, 6.4, 0, { ...waist('Кухонный стол'), scale: 0.65 }],
  ['D:cutting_board_1a', 1.8, 6.4, 10, small('Разделочная доска', 0.7)],
  ['D:cabinet_1a', 0.3, 3.75, 270, { ...waist('Мойка и посуда'), scale: 0.6 }],
  ['D:table_2a', 1.6, 4.6, 0, { ...waist('Колода для рубки'), scale: 0.6 }],
  shelf('Полка с утварью', 2.3, 3.2, 0, 1),
  shelf('Полка с горшками', 2.1, 8.78, 180, 1.4),
  ['D:sack_4b', 0.4, 8.6, 0, { name: 'Мешок муки', ft: 2, scale: 0.7 }],
  ...kitchenFlight(1, 3),
  steps(-0.5, 7.6, 90, [0.9, 0.7], 'Порог кухни'),
  // N3h
  shelf('Полупустая полка', 0.95, 0.26, 0, 1.6),
  shelf('Полупустая полка', 0.95, 1.2, 0, 1.6),
  shelf('Полупустая полка', 0.95, 2.1, 0, 1.6),
  ['D:pot_4a', 0.6, 1.2, 0, small('Припасы', 0.8)],
  ['D:pot_4c', 1.2, 2.1, 0, small('Припасы', 0.8)],
  ['I:barrel_4d', 2.6, 1.6, 0, { ...waist('Настойка Красный Дракон'), size: [0.58, 0.58] }],
  ['I:barrel_4d', 2.6, 2.3, 0, { ...waist('Настойка Красный Дракон'), size: [0.58, 0.58] }],
  lamp(2.84, 0.8, 90, 8),
]

const doll = (x: number, y: number, rot: number, tint = '#ffffff'): Item => [
  'D:body_1a',
  x,
  y,
  rot,
  { name: 'Кукла с каштановыми волосами: всегда одно лицо', z: 4, size: [0.13, 0.34], tint },
]
export const UPPER_ITEMS: Item[] = [
  ...YARD,
  // N3i: пейзажи и красные шторы
  ...flight,
  ...[2.5, 3.5].map((y) => wooden(16, y, 180, [1.7, 1], 'Парадная лестница')),
  ...kitchenFlight(1, 4),
  ...[5.5, 8.5, 11.5, 14.5].map((x) => curtain(x, 9.82, 180)),
  curtain(16.82, 5, 90),
  ...[6.4, 7.6, 11.5].map((x, i) => picture(x, 8.12, 0, 'Пейзаж: солнечная долина', i + 1)),
  ...[7, 10, 13].map((x, i) => picture(x, 9.88, 180, 'Пейзаж: горы под солнцем', i + 2)),
  picture(14, 0.12, 0, 'Пейзаж', 1),
  picture(15.8, 0.12, 0, 'Пейзаж', 4),
  ['B:Carpet_Runner_Flourish_01', 7.2, 9, 90, { ...flat('Ковёр галереи'), z: 0, scale: 0.85 }],
  ['B:Carpet_Runner_Flourish_01', 12, 9, 90, { ...flat('Ковёр галереи'), z: 0, scale: 0.85 }],
  lamp(5.6, 8.16, 0, 14),
  lamp(12.6, 8.16, 0, 14),
  lamp(13.16, 1, 270, 14),
  lamp(9.16, 3.6, 270, 10),
  lamp(4.16, 6.6, 270, 10),
  lamp(16.84, 7.6, 90, 14),
  // N3o: шнур от люка висит посреди спальни
  ['D:bigbed_3a', 2.4, 0.85, 0, { name: 'Кровать барона и баронессы', ft: 3, scale: 0.65 }],
  ['D:side_table_1a', 3.65, 0.4, 0, { ...waist('Столик'), scale: 0.6 }],
  lantern(3.65, 0.4, 14),
  ['D:cabinet_1a', 4.7, 2.1, 90, { ...waist('Поблёкший комод'), scale: 0.65 }],
  armchair(0.6, 0.55, 315, 'I:couch_single_1e'),
  armchair(0.6, 2.4, 225, 'I:couch_single_1e'),
  ['B:Carpet_Rectangular_Throne_01', 2.4, 2, 0, { ...flat('Выцветший ковёр'), z: 0, size: [2, 2] }],
  ['D:rope_1a', 3.5, 2.55, 0, { ...flat('Шнур от люка в потолке'), z: 4, scale: 0.35 }],
  curtain(0.18, 1.55, 270),
  // чулан у спальни, N3n, N3m
  chest(0.5, 3.35, 0, 'Бельё'),
  ...[5.4, 6, 6.6].map((x, i): Item => [`B:Cloth_Hook_Hanging_0${(i % 3) + 1}`, x, 0.24, 90, { name: 'Плащи и мантии', z: 5, scale: 0.9 }]),
  shelf('Туфли, тапки и ботинки', 6, 1.8, 180, 1.6),
  ['B:Shoes_01', 5.6, 1.75, 0, small('Туфли', 0.5)],
  ['B:Shoes_01', 6.4, 1.75, 180, small('Туфли', 0.5)],
  ['B:Chain_Broken_05', 7.25, 0.9, 90, { ...flat('Кандалы в стене'), z: 4, scale: 0.5 }],
  ['B:Blood_07', 7.8, 1.2, 40, { ...flat('Кровь'), scale: 0.4 }],
  // N3l: полки от пола до потолка, стол барона
  shelf('Книжная стена', 6.2, 2.24, 0, 2.2),
  shelf('Книжная стена', 8, 2.24, 0, 1.4),
  ...[3.3, 5, 6.7].map((y) => shelf('Книжная стена', 5.22, y, 270, 1.65)),
  shelf('Книжная стена', 8.78, 3.6, 90, 2),
  shelf('Книжная стена', 8.78, 7.05, 90, 1.5),
  ...[6, 7.9].map((x) => shelf('Книжная стена', x, 7.78, 180, 1.8)),
  ...[5.8, 6.7, 8].map((x, i) => books(x, 2.24, 0, `${(i % 4) + 1}`)),
  ...[3, 4.2, 5.4, 6.6].map((y, i) => books(5.22, y, 270, `${(i % 4) + 1}`)),
  ...[3.2, 4.1, 7].map((y, i) => books(8.78, y, 90, `${(i % 4) + 1}`)),
  ...[5.8, 7, 8].map((x, i) => books(x, 7.78, 180, `${(i % 4) + 1}`)),
  ['D:desk_3a', 7.05, 5, 90, { ...waist('Стол барона: налоговые книги трёх поколений'), scale: 0.7 }],
  seat(6.35, 5, 270, 'D:seat_1a', 'Кресло с ревущим медведем'),
  lantern(7.05, 4.6, 18, 'Латунная лампа'),
  ['B:Paper_01', 7.05, 5.3, 20, small('Перо и пергамент', 0.5)],
  ...[3.65, 6.35].map((y): Item => ['B:Carpet_Simple_01', 6.4, y, 90, { ...flat('Коврик мастифа'), z: 0, scale: 0.4 }]),
  // N3k
  ['D:bigbed_2b', 11.5, 3.2, 180, { name: 'Кровать с балдахином', ft: 3, scale: 0.6 }],
  shelf('Сказки, мифы, геральдика', 10.24, 0.95, 270, 1.6),
  books(10.24, 0.7, 270, '2'),
  books(10.24, 1.3, 270, '3'),
  ['B:Mirror_Upright', 12.8, 2.3, 90, { ...tall('Напольное зеркало'), move: false, scale: 0.8 }],
  ['D:side_table_1a', 12.6, 3.5, 0, { ...waist('Столик'), scale: 0.6 }],
  lantern(12.6, 3.5, 12),
  curtain(11.5, 0.16, 0),
  // N3j: куклы Блинского рядами
  shelf('Полка с куклами', 11.3, 4.24, 0, 1.6),
  shelf('Полка с куклами', 10.24, 6.6, 270, 1.2),
  shelf('Полка с куклами', 11.9, 7.78, 180, 1.8),
  bed(12.55, 4.85, 0, 'Кровать Айзека: под ней пустые бутылки', 'D:bed_5a'),
  chest(10.45, 7.6, 180, 'Сундук Айзека: одежда и короткий меч'),
  ...[10.7, 11, 11.3, 11.6, 11.9].map((x, i) => doll(x, 4.26, 0, ['#ffffff', '#ffc0c0', '#c0d0ff'][i % 3])),
  ...[11.2, 11.5, 11.8, 12.1, 12.4].map((x, i) => doll(x, 7.76, 180, ['#c0ffc8', '#ffffff', '#ffd8a0'][i % 3])),
  ...[6.2, 6.5, 6.8, 7.1].map((y, i) => doll(10.24, y, 270, ['#ffffff', '#ffd8a0'][i % 2])),
  doll(12.4, 5, 20),
  doll(12.7, 5.15, 340, '#ffc0c0'),
  doll(12.55, 4.75, 90, '#c0d0ff'),
  ['B:Bottle_Side_01', 12.1, 5.65, 40, { ...flat('Пустая бутылка'), z: 2, scale: 0.7 }],
  lamp(12.84, 6.6, 90, 12),
  // N3p: зеркало в золотой раме на западной стене
  ['B:Mirror_Upright', 0.2, 5.1, 270, { ...tall('Зеркало духов в золотой раме: КД 10, 5 хитов'), move: false, scale: 0.9, tint: '#ffd870' }],
  ['M:mannequin_clothes_3a', 2.7, 6.55, 180, { ...waist('Манекен в белом свадебном платье'), scale: 0.6 }],
  ['D:cabinet_1a', 1.45, 6.68, 180, { ...waist('Туалетный столик: пудра и духи'), scale: 0.6 }],
  seat(1.45, 6.15, 0),
  ['B:Bottle_Octagon_Small_01', 1.2, 6.65, 0, small('Духи', 0.7)],
  ['B:Bottle_Octagon_Small_03', 1.65, 6.7, 0, small('Духи', 0.7)],
  lamp(1.4, 4.16, 0, 12),
  // N3q
  ['D:bath_1a', 0.5, 8, 0, { ...waist('Железная ванна на когтистых лапах'), scale: 0.6, tint: '#a8acb4' }],
  ['D:table_2a', 3.55, 8.55, 0, { ...waist('Столик'), scale: 0.7 }],
  ['B:Cloth_Folded_Square_01', 3.55, 8.55, 0, small('Полотенца', 0.7)],
  lamp(2.2, 8.84, 180, 10),
]

const sheeted = (x: number, y: number, rot: number, scale: number, corner = false): Item => [
  `B:Crate_Cloth_${corner ? 'Corner' : 'Covered'}_01`,
  x,
  y,
  rot,
  { ...waist('Мебель под простынёй'), scale },
]
const crate = (x: number, y: number, rot: number, scale = 0.6): Item => ['D:crate_1a', x, y, rot, { ...waist('Ящик'), scale }]
const barrel = (x: number, y: number): Item => ['I:barrel_4d', x, y, 0, { ...waist('Старая бочка'), size: [0.6, 0.6] }]
const footprint = (x: number, y: number, rot: number): Item => ['B:Shoes_01', x, y, rot, { ...flat('Следы в пыли'), scale: 0.45, tint: '#5a4a38' }]
export const ATTIC_ITEMS: Item[] = [
  ...GARDEN,
  chimney(-0.15, 6.1),
  // N3r
  ['D:table_2a', 1.6, 3.4, 30, { ...waist('Старый стол'), scale: 0.75 }],
  lantern(1.6, 3.4, 14, 'Фонарь'),
  web(0.35, 2.35, 0, 0.7),
  web(3.65, 4.65, 180, 0.7),
  // N3s: лабиринт хлама, следы ведут сквозь него к двери Виктора
  ...(
    [
      [1.8, 5.75, 100],
      [2.8, 6, 95],
      [3.9, 5.9, 80],
      [5, 5.7, 85],
      [6.1, 5.75, 100],
      [7.2, 6, 95],
      [8.3, 6, 85],
      [9.4, 5.8, 80],
      [10.5, 5.6, 85],
      [11.6, 5.5, 90],
      [12.5, 5.5, 90],
    ] as const
  ).map(([x, y, rot]) => footprint(x, y, rot)),
  sheeted(4.7, 2.7, 0, 0.7),
  sheeted(5.8, 2.6, 90, 0.6, true),
  sheeted(8.6, 3.3, 20, 0.95),
  sheeted(11.2, 2.7, 0, 0.8),
  sheeted(12.4, 3.9, 90, 0.7, true),
  sheeted(1, 7.2, 0, 0.8),
  sheeted(3.4, 7.4, 90, 0.75),
  sheeted(8, 7.3, 10, 0.8, true),
  sheeted(11.4, 7.3, 0, 0.85),
  ['I:couch_double_1a', 5.6, 7.35, 200, { name: 'Продавленный диван', ft: 2, scale: 0.5, tint: '#b8a898' }],
  armchair(9.3, 7.4, 160, 'I:couch_single_1e'),
  ['D:table_10b', 6, 3.9, 60, { ...waist('Стол без ножки'), scale: 0.7 }],
  crate(4.5, 3.8, 10),
  crate(7.3, 2.6, 5),
  crate(7.4, 3.9, 30, 0.5),
  crate(10.1, 2.6, 0),
  crate(12.5, 7.5, 10),
  crate(2.3, 7.5, 0, 0.5),
  barrel(9.9, 3.7),
  barrel(10.5, 4.1),
  barrel(12.5, 2.6),
  barrel(6.9, 7.5),
  barrel(0.5, 5.6),
  ['B:Painting_Upright_Covered', 8, 2.3, 0, { ...tall('Картины под тканью'), move: false, scale: 0.8 }],
  ['B:Painting_Upright_01', 10.3, 7.7, 180, { ...tall('Старая картина'), move: false, scale: 0.8 }],
  ['B:Mirror_Upright_Covered', 4.3, 7.7, 180, { ...tall('Зеркало под простынёй'), move: false, scale: 0.8 }],
  sheeted(6.9, 3.3, 60, 0.55),
  sheeted(9.4, 4.6, 300, 0.6, true),
  sheeted(5.1, 4.6, 40, 0.5, true),
  sheeted(11.9, 6.6, 70, 0.55),
  sheeted(6.7, 6.75, 15, 0.55, true),
  sheeted(4.4, 6.8, 330, 0.5),
  crate(5.4, 3.3, 40, 0.8),
  crate(9.4, 2.4, 80, 1),
  crate(8.4, 4.5, 10, 0.9),
  crate(10.3, 6.8, 20, 1),
  crate(3.2, 6.6, 60, 0.8),
  crate(8.9, 6.7, 350, 0.9),
  barrel(12, 3.1),
  barrel(0.5, 6.4),
  barrel(7.5, 6.9),
  barrel(8, 3.9),
  seat(11.7, 4.6, 200),
  seat(5.7, 6.6, 40),
  ['D:globe_2a', 10.9, 3.4, 0, { ...waist('Треснувший глобус'), scale: 0.6 }],
  ['B:Candle_Quadstand_01', 7.9, 6.6, 0, { name: 'Погнутый подсвечник', ft: 4, scale: 0.7 }],
  chest(11.4, 4, 340, 'Пыльный сундук'),
  chest(1.9, 6.95, 20, 'Пыльный сундук'),
  web(4.35, 2.35, 0, 0.6),
  web(12.65, 7.65, 180, 0.7),
  web(9.2, 2.3, 0, 0.6),
  web(0.35, 7.65, 270, 0.6),
  // дверь Виктора: череп с охранными рунами
  ['B:Skull_Human_01', 12.82, 5.5, 270, { name: 'Вырезанный череп и табличка «ВСЁ НЕ ХОРОШО!»', z: 5, scale: 0.7 }],
  // N3t: круг под ковром, парты, трое «учеников» лицом в угол
  ['B:Carpet_Circle_Magic_03', 14.3, 6.75, 0, { ...flat('Самодельный круг телепортации: 3к10 силовым'), z: 0, scale: 0.62 }],
  ['D:desk_3a', 14.5, 3.6, 90, { ...waist('Стол: чертежи кругов'), scale: 0.75 }],
  seat(15.1, 3.6, 90),
  ['B:Paper_Scatter_01', 14.5, 3.7, 30, small('Чертежи', 0.55)],
  ['B:Book_Rune_Open_02', 14.5, 3.1, 90, small('Книга заклинаний', 0.5)],
  ['D:desk_3a', 16.66, 5.2, 90, { ...waist('Стол у стены'), scale: 0.7 }],
  seat(16.1, 5.2, 270),
  lantern(16.66, 5.4, 16),
  shelf('Полка: травы, кости, склянки', 15.8, 7.1, 90, 1.5),
  ['B:Beaker_Circle_02', 15.8, 6.7, 0, small('Склянка', 0.6)],
  ['B:Beaker_Circle_03', 15.8, 7.4, 0, small('Склянка', 0.6)],
  ...(
    [
      [16.05, 2.45, 1],
      [16.65, 2.55, 2],
      [16.6, 3.1, 4],
    ] as const
  ).map(([x, y, n]): Item => [`M:mannequin_clothes_${n}a`, x, y, 45, { ...waist('«Ребёнок» лицом в угол: кукла в старой одежде'), move: false, scale: 0.4 }]),
  ...[
    [13.5, 4.8, 0.3],
    [15.5, 4.6, 0.25],
  ].map(([x, y, scale]): Item => ['B:Carpet_Circle_Magic_04', x, y, 0, { ...flat('Стёртый меловой круг'), z: 0, scale, tint: '#b0b0b0' }]),
  lamp(13.16, 3, 270, 12),
]
