/**
 * Обстановка виллы: ассет, место в клетках плана, поворот. 0° — спинка вверх, 90 — вправо, 180 — вниз,
 * 270 — влево. Тела и разгром — по сцене «Вилла»: бой в доме уже идёт.
 */
import type { Item, Look } from '../plan'

const seat: Look = { name: 'Кресло', ft: 2 }
const tall = (name: string): Look => ({ name, ft: 7, move: true })
const waist = (name: string): Look => ({ name, ft: 3, move: true })
const rug: Look = { name: 'Ковёр', flat: true, z: 0 }
const small = (name: string): Look => ({ name, z: 4 })
const body = (name: string, scale = 0.8): Look => ({ name, z: 2, scale })
const blood: Look = { name: 'Кровь', flat: true, z: 1, scale: 1.3 }
const fire = (size: [number, number]): Look => ({ name: 'Камин', ft: 7, move: true, light: 15, size })
const lamp: Look = { name: 'Люстра', z: 6, light: 20 }
const candle: Look = { name: 'Свечи', z: 4, light: 10 }

/** стулья по обе стороны длинного стола, стоящего вдоль y */
const chairs = (ref: string, x: number, dx: number, ys: number[]): Item[] =>
  ys.flatMap((y): Item[] => [
    [ref, x - dx, y, 270, { name: 'Стул', ft: 2 }],
    [ref, x + dx, y, 90, { name: 'Стул', ft: 2 }],
  ])
/** стеллаж с книгами вдоль стены: полка и ряды корешков; rot — куда спинкой */
const books = (x: number, y: number, rot: number): Item[] => [
  ['D:shelf_3b', x, y, rot, tall('Книжный шкаф')],
  ...[-1.05, -0.5, 0.05, 0.6, 1.1].map((d, i): Item => [`D:books_side_${(i % 3) + 1}a`, x, y + d, rot, { name: 'Книги', z: 4, scale: 0.85 }]),
]

export const GROUND: Item[] = [
  // библиотека
  ['D:fireplace_4b', 4, 5.75, -14, fire([2.6, 1.7])],
  ['D:carpet_6a', 4, 9, 0, rug],
  ['D:desk_3b', 4, 9, 0, waist('Стол')],
  ['D:book_open_1b', 3.7, 9, 0, small('Книга')],
  ['D:candle_3a', 4.7, 8.9, 0, candle],
  ['D:chair_6a', 4, 9.9, 180, seat],
  ['D:sofa_2a', 1.8, 7.4, 230, seat],
  ['D:sofa_2a', 6.2, 6.6, 130, seat],
  ['D:globe_2b', 1.1, 11.1, 0, waist('Глобус')],
  ['D:side_table_1a', 6.9, 14.6, 90, waist('Пюпитр с летописью рода')],
  ['D:book_open_1a', 6.9, 14.6, 90, small('Летопись под замком')],
  ...books(0.45, 9.6, 270),
  ...books(7.55, 7, 90),
  ...books(7.55, 10.2, 90),
  // кабинет
  ['D:carpet_7a', 3, 14.2, 90, { ...rug, name: 'Борцовский мат', size: [2.4, 3.6] }],
  ['D:desk_2a', 1.7, 12.75, 0, waist('Стол, за которым не работают')],
  ['D:seat_2b', 5.3, 12.8, 45, seat],
  ['D:seat_2b', 0.8, 15.3, 225, seat],
  ['D:candle_3a', 1.7, 12.7, 0, candle],
  ['D:cabinet_1a', 3.9, 15.6, 180, tall('Шкаф с картонными книгами')],
  // комната трофеев
  ['D:animal_rug_1ba', 3, 19.7, 90, { ...rug, name: 'Шкура' }],
  ['D:knight_1a', 0.75, 18.75, 135, tall('Доспех')],
  ['D:knight_1b', 0.75, 20.3, 45, tall('Доспех')],
  ['D:knight_1a', 5.2, 18.75, 225, tall('Доспех')],
  ['D:mounted_head_5a', 2.4, 18.45, 0, small('Олень')],
  ['D:mounted_head_4a', 4, 18.5, 0, small('Волк')],
  ['D:table_2a', 4.7, 20.3, 0, waist('Стол')],
  ['D:cage_01a', 4.7, 20.3, 0, { name: 'Клетка с соколом', z: 4, scale: 0.6 }],
  ['D:candle_3a', 0.9, 19.5, 0, candle],
  // гостиная
  ['D:carpet_5a', 3, 24.2, 90, rug],
  ['D:sofa_double_1b', 3, 26.2, 180, waist('Кушетка')],
  ['D:sofa_double_1b', 0.9, 24, 270, waist('Кушетка')],
  ['D:table_round_1a', 3, 24.2, 0, waist('Столик')],
  ['D:bottle_1a', 3.1, 24.1, 0, small('Вино')],
  ['D:candle_3a', 2.7, 24.4, 0, candle],
  ['D:cabinet_13a', 4.2, 21.55, 0, tall('Винный шкаф')],
  ['B:Blood_08', 4.6, 23.6, 0, blood],
  ['D:body_3b', 4.7, 23.4, 20, body('Убитый охранник')],
  ['B:Blood_02', 1.7, 22.4, 0, blood],
  ['D:body_8a', 1.9, 22.5, 70, body('Убитый охранник')],
  // главный зал
  ['D:carpet_6a', 9, 21.4, 0, { ...rug, size: [4.6, 7.6] }],
  ['D:table_10b', 9, 19.6, 90, { ...waist('Длинный стол'), size: [2, 1.5] }],
  ['D:table_10b', 9, 21.5, 90, { ...waist('Длинный стол'), size: [2, 1.5] }],
  ['D:table_10b', 9, 23.4, 90, { ...waist('Длинный стол'), size: [2, 1.5] }],
  ...chairs('D:chair_6a', 9, 1.15, [19.2, 21.2, 22.3, 23.6]),
  ['D:chair_6a', 11, 18.2, 200, { name: 'Опрокинутый стул' }],
  ['D:broken_glass_2a', 7.5, 24.8, 0, { name: 'Осколки', flat: true }],
  ['D:plate_1a', 8.8, 20.4, 0, small('Тарелка')],
  ['D:plate_1a', 9.3, 22.6, 0, small('Тарелка')],
  ['D:candle_3a', 9, 21.5, 0, candle],
  ['D:chandelier_2aa', 9, 19.4, 0, lamp],
  ['D:chandelier_2aa', 9, 23.6, 0, lamp],
  ['D:fireplace_3b', 11.6, 22.5, 90, fire([2.8, 1.9])],
  ['D:cabinet_5b', 7.5, 26.45, 180, tall('Шкаф с серебром')],
  ['D:cabinet_5b', 10.6, 26.45, 180, tall('Шкаф с серебром')],
  ['D:stairs_1ca', 3.4, 17, 270, { name: 'Лестница', flat: true, z: 1, size: [1.9, 3.4] }],
  ['B:Blood_07', 7.4, 18.4, 30, blood],
  ['B:Blood_08', 10.6, 21, 0, blood],
  ['B:Blood_05', 7, 21.6, 80, blood],
  ['B:Blood_09', 10.4, 24.6, 0, blood],
  ['B:Blood_01', 8.3, 25.2, 0, blood],
  ['D:body_3b', 7.2, 18.5, 200, body('Убитый охранник')],
  ['D:body_8a', 11, 20.7, 80, body('Убитый охранник')],
  ['D:body_7a', 6.9, 21.8, 0, body('Убитый охранник')],
  ['D:body_14a', 10.4, 24.7, 100, body('Убитый охранник')],
  ['D:body_3b', 8.2, 25.4, 300, body('Убитый охранник')],
  ['D:body_11b', 5, 17.4, 0, body('Убитый охранник')],
  ['D:body_8a', 7, 24, 160, body('Убитый охранник')],
  ['D:body_14a', 11.2, 17.2, 30, body('Убитый охранник')],
  ['D:body_7b', 9.8, 17.4, 90, { ...body('Убитый человек Жентарима'), tint: '#6f6a78' }],
  ['D:body_7b', 6.9, 20, 220, { ...body('Убитый человек Жентарима'), tint: '#6f6a78' }],
  // лестница слуг и прачечная
  ['D:stairs_1ba', 12.5, 19, 0, { name: 'Лестница', flat: true, z: 1, size: [0.85, 3.4] }],
  ['D:tub_water_1a', 15.8, 17, 0, { ...waist('Чан'), scale: 1.2 }],
  ['D:tub_water_1b', 14.6, 17.1, 90, waist('Чан')],
  ['D:bucket_3b', 16.4, 18.6, 0, small('Ведро')],
  ['D:bucket_2a', 16.3, 19.3, 0, small('Ведро')],
  ['D:broom_1a', 13.5, 19.3, 15, small('Швабра')],
  ['B:Blood_02', 13.6, 17.8, 0, blood],
  ['D:body_15b', 13.7, 17.7, 40, body('Убитая горничная')],
  ['D:lantern_1c', 16.6, 16.5, 0, candle],
  // кухня
  ['D:fireplace_3b', 13, 22.5, 270, fire([2.6, 1.3])],
  ['D:table_10a', 15.2, 22.4, 90, waist('Кухонный стол')],
  ['D:bread_1a', 15.1, 22, 20, small('Хлеб')],
  ['D:cutting_board_1a', 15.3, 22.9, 0, small('Доска')],
  ['D:cabinet_3a', 14, 20.5, 0, tall('Буфет')],
  ['D:barrel_3a', 16.4, 23.4, 0, waist('Бочка')],
  // кладовая
  ['D:shelf_3a', 14.6, 26.65, 180, tall('Полка')],
  ['D:barrel_3a', 12.6, 24.6, 0, waist('Бочка эля')],
  ['D:barrel_3b', 13.4, 24.6, 0, waist('Бочка вина')],
  ['D:crate_2a', 16.5, 24.6, 0, waist('Ящик')],
  ['D:crate_2b', 16.5, 25.3, 10, waist('Ящик')],
  ['D:sack_1b', 15.8, 24.5, 0, small('Мешок')],
  ['D:sack_1c', 12.5, 26.4, 0, small('Мешок')],
  ['B:Blood_08', 13.7, 25.7, 0, blood],
  ['D:body_17a', 14.6, 25.5, 250, body('Убитый дворецкий')],
  ['D:body_5a', 13.2, 25.8, 0, body('Убитый повар-полурослик', 0.5)],
  ['D:candle_3a', 14.6, 26.6, 0, candle],
  // казарма
  ...[12, 13.6, 15.2, 16.8, 18.4, 20].map((y): Item => ['D:bed_5b', 21.8, y, 90, waist('Двухъярусная кровать')]),
  ...[17, 18.5, 20].map((y): Item => ['D:bed_5b', 18.15, y, 270, waist('Двухъярусная кровать')]),
  ['D:rack_1a', 18, 11.8, 0, waist('Пустая стойка для оружия')],
  ['D:rack_1a', 18, 15.2, 180, waist('Пустая стойка для оружия')],
  ['D:chest_4aa', 19.5, 12, 270, waist('Сундук')],
  ['D:chest_4aa', 19.5, 13, 270, waist('Сундук')],
  ['D:lantern_1c', 19.3, 16.4, 0, candle],
  // каретный сарай
  ['D:cart_1a', 30.3, 25, 0, { ...waist('Карета'), scale: 1.2 }],
  ...[22.6, 23.8, 25, 26.2].map((y, i): Item => [i % 2 ? 'B:Horse_01' : 'B:Horse_02', 34.5, y, 0, { name: 'Упряжная лошадь', ft: 5, scale: 0.95 }]),
  ['B:Horse_01', 34.5, 27.4, 0, { name: 'Маладар', ft: 5, scale: 0.95, tint: '#cfd4e6' }],
  ['D:bed_1b', 29, 18.3, 0, waist('Кровать конюха')],
  ['D:barrel_3b', 32, 17.7, 0, waist('Бочка')],
  ['D:sack_2b', 33.2, 17.6, 0, small('Овёс')],
  ['D:sack_2c', 34.1, 17.7, 20, small('Овёс')],
  ['D:lantern_1c', 28.4, 22.2, 0, candle],
]

export const UPPER: Item[] = [
  // танцевальный зал
  ['D:fireplace_4c', 3.7, 5.85, -14, fire([2.6, 1.7])],
  ['D:chandelier_2ba', 4, 8.6, 0, lamp],
  ['D:chandelier_2ba', 4, 12.6, 0, lamp],
  ['D:piano_2a', 6.6, 14.3, 330, { ...waist('Рояль'), scale: 0.95 }],
  ['D:pianoseat', 6, 15.5, 330, seat],
  ['D:sofa_double_4a', 0.7, 14.2, 270, waist('Кушетка')],
  ['D:sofa_double_4a', 0.7, 7.6, 270, waist('Кушетка')],
  ['B:Mirror_Upright', 0.35, 10.8, 270, { name: 'Зеркало', ft: 7, scale: 1.4 }],
  ['B:Mirror_Upright', 7.65, 10, 90, { name: 'Зеркало', ft: 7, scale: 1.4 }],
  ['B:Mirror_Upright', 7.65, 6.2, 90, { name: 'Зеркало', ft: 7, scale: 1.4 }],
  ['D:statue_1a', 4.6, 15.2, 90, waist('Статуя')],
  // верхний холл
  ['D:stairs_1ca', 3.5, 17, 270, { name: 'Лестница вниз', flat: true, z: 1, size: [1.7, 2.9] }],
  ['B:Blood_08', 2.9, 19.6, 0, { ...blood, scale: 1.8 }],
  ['B:Blood_07', 1.1, 20, 100, blood],
  ['B:Blood_05', 0.9, 17.2, 0, blood],
  ['D:body_8a', 0.8, 19.8, 10, body('Убитый охранник')],
  ['D:body_3b', 0.9, 17.3, 60, body('Убитый охранник')],
  ['D:body_14a', 3.1, 19.5, 95, body('Убитый охранник', 0.75)],
  ['D:body_7a', 1.5, 20.4, 150, body('Убитый охранник', 0.7)],
  ['D:body_7b', 2.1, 18.4, 270, { ...body('Убитый человек Жентарима', 0.7), tint: '#6f6a78' }],
  ['D:lantern_1c', 0.3, 18.4, 270, { ...candle, light: 15 }],
  // ванная
  ['D:bathtub_1aa', 3.7, 22, 90, waist('Ванна')],
  ['D:toilet_1a', 2.4, 21.5, 0, seat],
  ['D:candle_3a', 4.7, 21.4, 0, candle],
  ['B:Blood_10', 1.2, 22.2, 0, blood],
  // гостевая спальня
  ['D:sigil-003', 3.7, 24.9, 0, { name: 'Круг телепортации', flat: true, tint: '#9b7bff', size: [2, 2] }],
  ['D:bigbed_3b', 1.35, 26, 270, { ...waist('Кровать'), size: [1.8, 2.2] }],
  ['D:cabinet_3a', 1.7, 23.5, 0, tall('Комод у двери')],
  ['D:chair_1a', 0.6, 23.7, 40, seat],
  ['D:chest_2a', 2.6, 23.7, 20, waist('Сундук')],
  ['D:table_2a', 4.5, 23.6, 0, waist('Стол')],
  ['D:cage_01a', 4.5, 23.6, 0, { name: 'Клетка с летающими змеями', z: 4, scale: 0.6 }],
  ['D:candle_3a', 3.6, 26.7, 0, candle],
  // спальня хозяев
  ['B:Bath_Metal_01', 6.5, 17, 90, waist('Ванна в нише')],
  ['D:carpet_6a', 9, 21.3, 0, { ...rug, size: [3.6, 3.2] }],
  ['D:bigbed_2a', 6.35, 22.2, 270, { ...waist('Кровать с балдахином'), size: [2.6, 2.4] }],
  ['D:chest_4aa', 5.5, 20.75, 270, waist('Сундук с двойным дном')],
  ['D:fireplace_4b', 11.4, 22.3, 90, fire([2.4, 1.3])],
  ['D:sofa_2a', 9.5, 21.4, 280, seat],
  ['D:sofa_2a', 9.5, 22.8, 260, seat],
  ['D:armoire_1b', 10.6, 23.55, 180, tall('Шкаф')],
  ['D:side_table_1a', 11.5, 19.5, 45, waist('Столик')],
  ['D:candle_3a', 11.5, 19.5, 0, candle],
  ['D:candle_3a', 5.4, 23.7, 0, candle],
  // балкон
  ['D:seat_3b', 9.3, 17.3, 0, seat],
  ['D:seat_3b', 11.3, 17.3, 0, seat],
  ['D:table_round_1a', 10.3, 17.2, 0, waist('Столик')],
  ['D:flower_pot_1a', 16.4, 16.6, 0, small('Цветы')],
  ['D:flower_pot_1a', 16.4, 18.4, 0, small('Цветы')],
  ['D:flower_pot_1a', 8.6, 16.6, 0, small('Цветы')],
  // детская
  ['D:carpet_round_1a', 7.4, 25.6, 0, { ...rug, size: [2.2, 2.2] }],
  ['D:bed_5a', 5.8, 26, 180, waist('Кровать')],
  ['D:bed_5b', 9.2, 26, 180, waist('Кровать')],
  ['D:bed_1a', 6.1, 24.65, 270, { ...waist('Кроватка'), scale: 0.55 }],
  ['B:Horse_02', 7.7, 26.5, 20, { name: 'Игрушечная лошадка', scale: 0.2, z: 2 }],
  ['D:knight_1a', 7, 25, 0, { name: 'Игрушечный рыцарь', scale: 0.35, z: 2 }],
  ['D:candle_3a', 9.6, 24.4, 0, candle],
  // комнаты слуг
  ['D:stairs_1ba', 12.5, 20.5, 180, { name: 'Лестница вниз', flat: true, z: 1, size: [0.85, 2.8] }],
  ['D:bed_1b', 14, 20, 270, { ...waist('Кровать'), scale: 0.8 }],
  ['D:bed_1b', 16, 20, 90, { ...waist('Кровать'), scale: 0.8 }],
  ...[23.4, 24.8, 26.2].flatMap((y): Item[] => [
    ['D:bed_6b', 14.15, y, 270, { ...waist('Кровать'), scale: 0.9 }],
    ['D:bed_6b', 15.9, y, 90, { ...waist('Кровать'), scale: 0.9 }],
  ]),
  ['D:bed_6a', 10.7, 26, 180, { ...waist('Кровать'), scale: 0.85 }],
  ['D:armoire_1a', 12.3, 26.6, 180, tall('Шкаф')],
  ['D:lantern_1c', 16.6, 21.4, 90, candle],
]
