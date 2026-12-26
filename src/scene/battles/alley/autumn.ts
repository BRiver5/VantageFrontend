/** Осень: на героев летит тележка с яблоками, дом Фенеруса разгромлен, в стороне ждёт «Лаэраль» */
import type { Item } from '../plan'
import { flat, RANSACKED, small } from './furniture'
import { alley, MIDDLE, TILED } from './place'

const apple = (x: number, y: number): Item => ['I:barrel_apples_1b', x, y, 0, { ...small('Яблоки'), scale: 0.75 }]
/** знак Занатара: круг с десятью лучами на полу у стены спальни: рисунков на стене в паках нет */
const SIGN: [number, number] = [14.5, 9.75]
const sign: Item[] = [
  ['B:Blood_01', ...SIGN, 0, { ...flat('Знак Занатара кровью'), z: 2, size: [0.45, 0.4] }],
  ...Array.from({ length: 10 }, (_, i): Item => {
    const a = (i * Math.PI) / 5
    return ['B:Blood_11', SIGN[0] + 0.4 * Math.cos(a), SIGN[1] + 0.4 * Math.sin(a), i * 36, { ...flat('Луч знака'), z: 2, size: [0.42, 0.2] }]
  }),
]
/** книжная лавка */
const books: Item[] = [
  ['D:books_side_1a', 18.62, 5.45, 270, { ...small('Книги'), scale: 0.8 }],
  ['D:books_side_2a', 18.62, 6.35, 270, { ...small('Книги'), scale: 0.8 }],
  ['D:books_side_3a', 22.45, 5.8, 90, { ...small('Книги'), scale: 0.8 }],
  ['D:books_side_4a', 22.45, 6.7, 90, { ...small('Книги'), scale: 0.8 }],
  ['D:book_open_1a', 21, 5.5, 90, small('Раскрытая книга')],
  ['D:book_2a', 21, 6, 20, small('Книга')],
]
const leaves = (ref: string, x: number, y: number, rot: number): Item => [ref, x, y, rot, { ...flat('Сухая трава у стены'), scale: 0.8 }]

export default alley({
  title: 'Дом фонарщика',
  darkness: 0.2,
  street: ['I:patterns/normal/cobbles_1b', 'S:terrain/ch_dirt_to_grassautumn'],
  roofs: TILED,
  open: true,
  items: [
    ...RANSACKED,
    ...sign,
    ...books,
    // тележка несётся на запад, оглобли волочатся сзади
    ['D:cart_1b', 22.6, 10.9, 270, { name: 'Тележка с яблоками', ft: 3, size: [1.5, 2.7] }],
    apple(21.7, 10.6),
    apple(22.1, 11.1),
    apple(22.4, 10.6),
    leaves('S:terrain_grassautumnpatch3', 8.4, 12.6, 0),
    leaves('S:terrain_grassautumnpatch3', 15.7, 15, 25),
    leaves('S:terrain_grassautumnpatch1', 13.4, 6.7, 180),
    leaves('S:terrain_grassautumnpatch3', 25.4, 12.7, 0),
  ],
  fighters: [
    ...MIDDLE,
    ['Сквидли', 22, 10.85, 'neutral', { sheet: 'Обыватель' }],
    ['Нэт', 26.4, 8.6, 'neutral', { sheet: 'Обыватель' }],
    ['Дженкс', 27.4, 7.5, 'neutral', { sheet: 'Обыватель' }],
    ['Лаэраль Сильверхэнд', 1.5, 10.5, 'neutral', { sheet: 'Лаэраль Сильверхенд' }],
    ['Книготорговец', 21.85, 5.3, 'neutral', { sheet: 'Обыватель' }],
  ],
})
