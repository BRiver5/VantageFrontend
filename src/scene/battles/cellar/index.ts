/** Весна: логово Лоссера Мирклава. Кенку уже внутри, некромант забился в угол обвалившегося подвала */
import type { Fighter, Item } from '../plan'
import { blood, candle, cot, flat, lantern, small, waist } from './furniture'
import { cellar, party } from './place'

const body = (name: string, ref: string, x: number, y: number, rot: number, tint = '#8f7f96'): Item => [ref, x, y, rot, { name, z: 2, scale: 0.75, tint }]
const bones = (x: number, y: number, rot: number, scale = 1): Item => ['B:Skeleton_19', x, y, rot, { name: 'Кости из Города Мёртвых', flat: true, z: 2, scale }]

/** двенадцать скелетов рядами между колоннами */
const GUARD: Fighter[] = '1.5,1.5 4.5,1.5 7.5,1.5 1.5,4.5 4.5,4.5 6.5,4.5 1.5,6.5 4.5,6.5 6.5,6.5 10.5,1.5 10.5,5.5 12.5,5.5'.split(' ').map((p, i) => {
  const [x, y] = p.split(',').map(Number)
  return [`Скелет ${i + 3}`, x, y, 'enemies', { sheet: 'Скелет' }]
})

export default cellar({
  title: 'Логово некроманта',
  darkness: 0.35,
  open: ['alley'],
  items: [
    // спальня: две обычные кровати и одна маленькая
    cot(18.45, 12.95),
    cot(19.45, 12.95),
    cot(19.35, 14.5, 90, [0.6, 1]),
    candle(18.95, 12.35),
    // обвалившийся подвал: бой уже шёл
    body('Мёртвый кенку', 'D:body_3b', 9.4, 11.7, 40),
    body('Мёртвый кенку', 'D:body_17a', 8.4, 12.3, 200),
    body('Мёртвый кенку', 'D:body_1a', 11.7, 13.6, 120),
    body('Мёртвый кенку', 'D:body_4a', 12.3, 12.5, 300),
    ['B:Skeleton_12', 7.4, 12.3, 30, { name: 'Разбитый скелет', flat: true, z: 2, scale: 0.8 }],
    ['B:Skeleton_16', 9.2, 14.4, 80, { name: 'Разбитый скелет', flat: true, z: 2, scale: 0.6 }],
    blood(9.3, 11.9),
    blood(11.7, 13.7, 90),
    lantern(6.5, 12.6),
    ['D:book_1a', 6.9, 14.75, 20, { ...small('Книга в переплёте из кожи'), scale: 0.8 }],
    // затопленная комната: ученики
    body('Ретчин', 'D:body_7a', 10.4, 16.8, 70, '#b9b3c4'),
    body('Клира', 'D:body_8a', 11.3, 17.6, 200, '#b9b3c4'),
    blood(10.5, 16.9),
    // рабочее место и груда костей
    ['D:desk_1b', 12.6, 7.3, 180, { ...waist('Стол некроманта'), scale: 0.7 }],
    ['D:skull_01', 12.4, 7.25, 0, { ...small('Череп'), scale: 0.6 }],
    candle(13, 7.25),
    lantern(3.5, 3.5, 5),
    bones(16.6, 5.5, 0),
    bones(17.35, 6.3, 120, 0.9),
    bones(16.65, 6.4, 220, 0.8),
    ['D:skulls_1a', 17.4, 4.9, 0, { ...flat('Черепа'), z: 2, scale: 0.8 }],
    candle(16.35, 4.4),
  ],
  fighters: [
    ...party('-5.5,4.5 -4.5,4.5 -5.5,5.5 -4.5,5.5'),
    ['Лоссер', 6.5, 14.5, 'neutral', { sheet: 'Лоссер Мирклав', size: 0.8 }],
    ['Скелет 1', 6.5, 13.5, 'enemies', { sheet: 'Скелет' }],
    ['Скелет 2', 7.5, 14.5, 'enemies', { sheet: 'Скелет' }],
    ['Кенку 1', 7.5, 13.4, 'enemies', { sheet: 'Кенку' }],
    ['Кенку 2', 8.5, 13.5, 'enemies', { sheet: 'Кенку' }],
    ['Кенку 3', 8.5, 14.5, 'enemies', { sheet: 'Кенку' }],
    ['Кенку 4', 9.5, 17.4, 'enemies', { sheet: 'Кенку' }],
    ['Смотрящий', 8.5, 16.5, 'enemies', { sheet: 'Смотрящий', size: 0.6 }],
    ...GUARD,
  ],
})
