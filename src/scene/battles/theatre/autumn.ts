/** Осень: Театр Семи Масок, репетиция «Кормы Сапфирии»; в первом ряду Джарлакс под чужим именем, в тенях четыре дроу */
import type { Item } from '../plan'
import { flat, waist } from './furniture'
import { folk, HALL, party, theatre } from './place'
import { seat } from './walls'

/** слева палуба корабля, справа салон хозяйки */
const stern: Item[] = [
  ['D:ship_boat_4b', 18.75, 6.1, 180, { name: 'Корабль капитана: фанера и холст', z: 2, size: [1.5, 3.1] }],
  ['D:chest_5aa', 19.2, 8.4, 0, { ...waist('Сундук с сокровищами: пустой'), size: [0.8, 0.6] }],
  ['D:chest_5aa', 18.3, 4.4, 180, { ...waist('Сундук с сокровищами: пустой'), size: [0.7, 0.55] }],
  ['D:rope_1a', 20.1, 8.3, 0, { ...flat('Канат'), scale: 0.8 }],
  ['D:sofa_double_5c', 19.3, 13.3, 180, { ...waist('Диван Сапфирии'), size: [1.7, 0.7] }],
  ['D:sofa_1b', 19.4, 11.2, 0, { ...waist('Кресло'), scale: 0.7 }],
  ['D:carpet_19a', 19.4, 12.2, 90, { ...flat('Ковёр салона'), scale: 0.8 }],
  ['B:Candle_Quadstand_01', 20.2, 11.4, 0, { name: 'Канделябр', z: 5, light: 10, steady: true }],
  ['B:Candle_Quadstand_01', 18.4, 11.4, 0, { name: 'Канделябр', z: 5, light: 10, steady: true }],
]
const drow = (i: number, x: number, y: number) => [`Дроу ${i}`, x, y, 'enemies', { on: HALL, sheet: 'Элитный воитель дроу' }] as const

export default theatre({
  title: 'Театр Семи Масок',
  darkness: 0.3,
  street: ['I:patterns/normal/cobbles_1b'],
  items: stern,
  fighters: [
    // открыт только служебный вход
    ...party('22.5,-0.55 21.5,-0.5 23.5,-0.5 20.5,-0.5'),
    ['Ронгкван Мистери', ...seat(6, 8.5), 'neutral', { sheet: 'Джарлаксл Баэнр' }],
    [...drow(1, 17.1, 1.6)],
    [...drow(2, 17.1, 15.4)],
    [...drow(3, 8.7, 3.5)],
    [...drow(4, 8.7, 13.5)],
    folk('Вестра Мультимур', 19.4, 12.2),
    folk('Капитан', 18.8, 6),
    folk('Суфлёр', 17.3, 10),
    folk('Постановщик', 20.2, 8.7),
    folk('Драматург', 19.2, 9.9),
    folk('Импресарио', 22.5, 8),
  ],
})
