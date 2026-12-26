/** Обстановка переулка, дома и лавки, одинаковая весь год. 0° — спинка вверх, 90 — вправо, 180 — вниз, 270 — влево. */
import type { Item, Look, Pts } from '../plan'

export const flat = (name: string): Look => ({ name, flat: true, z: 1 })
export const waist = (name: string): Look => ({ name, ft: 3, move: true })
export const tall = (name: string): Look => ({ name, ft: 7, move: true })
export const small = (name: string): Look => ({ name, z: 4 })

/** через хлам можно перелезть: укрытие есть, прохода не закрывает */
export const junk = (ref: string, x: number, y: number, rot: number, size: number, name = 'Ящики'): Item => [
  ref,
  x,
  y,
  rot,
  { name, ft: 3, size: [size, size] },
]
export const lamp = (x: number, y: number, rot: number): Item => ['B:Lantern_Wall_02', x, y, rot, { name: 'Уличный фонарь', z: 5, light: 15, steady: true }]

/** приставные лестницы на крыши: клетка одна на обоих этажах */
export const square = (x: number, y: number, half: number, deg: number): Pts =>
  [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]
    .map(([a, b]) => {
      const r = (deg * Math.PI) / 180
      return `${(x + half * (a * Math.cos(r) - b * Math.sin(r))).toFixed(2)},${(y + half * (a * Math.sin(r) + b * Math.cos(r))).toFixed(2)}`
    })
    .join(' ')
const SPOTS: [x: number, y: number, rot: number][] = [
  [5.3, 9.5, 0],
  [14.5, 5.5, 0],
  [26.4, 6.42, -33.5],
]
export const LADDERS = SPOTS.map(([x, y, rot]) => ({ zone: square(x, y, 0.4, rot), deck: square(x, y, 0.55, rot) }))

export const STREET: Item[] = [
  ...SPOTS.map(([x, y, rot]): Item => ['I:ladder_1b', x, y, rot, { name: 'Приставная лестница', z: 3, size: [0.75, 1] }]),
  lamp(3.4, 9.3, 0),
  lamp(21.3, 8.35, 0),
  lamp(29.35, 7.4, 135),
  // решётка в конце тупика, в неё уходят стоки
  ['M:grate_r_2d', 11.4, 19.45, 0, { ...flat('Решётка канализации'), size: [0.8, 0.8] }],
  junk('B:Crate_Mid_01', 10.95, 19.65, 4, 0.4, 'Ящик'),
  junk('B:Crate_Mid_02', 12.15, 19.35, 5, 0.6),
  // завал за домом
  junk('B:Crate_Closed', 12.35, 7.4, 90, 0.65),
  junk('B:Crate_Small_01', 12.7, 7.8, 10, 0.4),
  junk('B:Crate_02', 12.35, 8.35, 8, 0.65),
  junk('B:Crate_Small_02', 12.8, 8.4, 30, 0.4),
  junk('B:Broken_Crate_02', 12.35, 9.05, 0, 0.6, 'Разбитый ящик'),
  junk('B:Crate_Mid_04', 12.75, 9.4, 20, 0.55),
  // у стен переулка
  junk('B:Crate_Mid_03', 3.5, 11.6, 12, 0.6),
  junk('B:Crate_02', 6.55, 9.35, 30, 0.45),
  junk('I:barrel_4d', 6.35, 12.55, 0, 0.6, 'Бочка'),
  junk('B:Crate_Small_02', 6.95, 12.6, 15, 0.4),
  junk('B:Crate_Closed', 18.55, 10.6, 90, 0.7),
  junk('B:Crate_Small_01', 19.15, 10.45, 5, 0.4),
  junk('B:Crate_Cloth_Covered_01', 27.5, 8.75, 25, 0.8, 'Укрытые ящики'),
  junk('B:Crate_Mid_02', 30.2, 6.3, 45, 0.5),
  junk('B:Crate_Mid_01', 31.3, 5.35, 45, 0.5),
  // большая куча в юго-восточном углу
  junk('B:Crate_Large_01', 20.55, 14.4, 0, 0.85),
  junk('B:Crate_02', 20.75, 15.25, 0, 0.6),
  junk('B:Crate_Mid_04', 20.2, 15.55, 6, 0.5),
  junk('B:Crate_Mid_01', 20.7, 15.95, 25, 0.55),
  junk('B:Broken_Crate_05', 20.4, 16.55, 0, 0.75, 'Разбитый ящик'),
  junk('I:barrel_4d', 20.6, 17.25, 0, 0.6, 'Бочка'),
  ['B:Sack_Pile_01', 19.75, 16.8, 20, { name: 'Мешки с мусором', z: 2, scale: 0.7 }],
  ['B:Debris_Wood_Pile_10', 12.5, 6.1, 30, { ...flat('Мусор'), scale: 0.7 }],
  ['B:Debris_Wood_Pile_10', 13.3, 17.6, 110, { ...flat('Мусор'), scale: 0.6 }],
  ['B:Debris_Stone_Pile_03', 8.3, 10.4, 0, { ...flat('Камни'), scale: 0.6 }],
  ['B:Debris_Stone_Pile_03', 23.6, 12.6, 60, { ...flat('Камни'), scale: 0.6 }],
  ['B:Rat_01', 12.6, 6.6, 60, { name: 'Крыса', z: 2, scale: 0.6 }],
  ['B:Shop_Sign', 21.65, 9.75, 0, { name: 'Вывеска лавки', z: 5, scale: 0.8 }],
]

export const PLACE: Item[] = [
  // кухня: очаг спиной к трубе
  ['D:fireplace_4b', 16.1, 8.15, 270, { name: 'Очаг', size: [1.55, 0.95], ft: 5, move: true, light: 15, steady: true }],
  // прихожая: одежда гостей
  ['B:Shelf_Wall_Small', 18.62, 8.95, 270, { ...waist('Вешалка'), scale: 0.85 }],
  ['I:cloth_gr_2d', 18.65, 8.75, 0, { ...small('Плащ'), scale: 0.4 }],
  ['I:cloth_gr_2b', 18.65, 9.2, 10, { ...small('Плащ'), scale: 0.4 }],
  // лавка: прилавок с проходом у южной стены
  ['B:Counter_01', 21, 5.35, 90, { ...waist('Прилавок'), size: [1.8, 0.7] }],
  ['D:lantern_1c', 21, 4.8, 0, { name: 'Лампа', z: 5, light: 15, steady: true }],
  ['D:shelf_4a', 18.62, 5.9, 270, { ...tall('Полка'), size: [1.9, 0.45] }],
  ['D:shelf_4a', 22.45, 6.2, 90, { ...tall('Полка'), size: [1.9, 0.45] }],
  // склад и мастерская
  ['B:Table_Workbench', 20.2, -0.2, 0, { ...waist('Верстак'), scale: 0.85 }],
  ['D:shelf_4a', 22.45, 1.2, 90, { ...tall('Полка'), size: [2, 0.45] }],
  ['B:Crate_02', 18.85, 0.2, 0, { ...waist('Ящик'), size: [0.75, 0.75] }],
  ['B:Crate_Mid_04', 18.8, 1.05, 6, { ...waist('Ящик'), size: [0.6, 0.6] }],
  ['I:barrel_4d', 18.8, 3.7, 0, { ...waist('Бочка'), size: [0.65, 0.65] }],
  ['D:sack_4b', 19.6, 3.75, 10, { name: 'Мешок', z: 3 }],
  ['D:lantern_1c', 22.4, 2.6, 0, { name: 'Лампа', z: 5, light: 10, steady: true }],
]

/** жилой дом в порядке: спальня и кухонный стол */
export const TIDY: Item[] = [
  ['D:bed_5c', 13.95, 8.3, 0, { ...waist('Кровать'), size: [0.95, 1.6] }],
  ['D:chest_7a', 13.8, 10.4, 180, { ...waist('Сундук'), scale: 0.75 }],
  ['D:table_2a', 17.2, 9.7, 0, { ...waist('Кухонный стол'), size: [0.8, 0.8] }],
  ['D:chair_2a', 16.5, 9.75, 270, { name: 'Стул', scale: 0.75 }],
  ['D:chair_2a', 17.2, 10.4, 180, { name: 'Стул', scale: 0.75 }],
  ['D:plate_1a', 17.2, 9.6, 0, small('Тарелка')],
]
/** дом Фенеруса после обыска */
export const RANSACKED: Item[] = [
  ['D:bed_4c', 14.1, 8.3, 12, { ...waist('Сдвинутая кровать'), size: [1, 1.6] }],
  ['D:chest_7a', 13.9, 10.3, 130, { ...waist('Выпотрошенный сундук'), scale: 0.75 }],
  ['D:clothing_rubble_1a', 13.75, 9.4, 30, { ...flat('Разбросанная одежда'), scale: 0.8 }],
  ['B:Table_Broken_Side_01', 17.2, 10.1, 20, { ...waist('Опрокинутый стол'), scale: 0.55 }],
  ['B:Chair_Basic_Laying_01', 16.3, 10.3, 60, { name: 'Опрокинутый стул', scale: 0.75 }],
  ['D:broken_plates_11aa', 17, 9.1, 0, { ...flat('Битая посуда'), scale: 0.7 }],
  ['B:Blood_03', 16.6, 9.6, 0, { ...flat('Свежая кровь'), z: 2, scale: 0.8 }],
]
