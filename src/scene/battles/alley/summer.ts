/** Лето: карета Кассалантеров перегородила переулок; дьявол в пальто у дверцы, на крыше три беса */
import type { Item } from '../plan'
import { small, TIDY, waist } from './furniture'
import { alley, EAST, row, TILED } from './place'

/** карета смотрит на запад, упряжка в два ряда */
const carriage: Item[] = [
  ['M:caravan_undercarriage_1d', 17.1, 12.75, 270, { name: 'Колёса', z: 2, size: [2.05, 2.7] }],
  ['M:caravan_lead_3d', 14.7, 12.75, 270, { name: 'Дышло', z: 2, size: [1.2, 1.7] }],
  ['M:caravan_3d', 17.1, 12.75, 270, { name: 'Карета: КД 14, 45 хитов', z: 3, size: [1.6, 2.5], ft: 4, tint: '#7d7488' }],
  ['B:Horse_01', 14, 12.4, 0, { name: 'Упряжная лошадь', z: 4, size: [2.4, 0.6], ft: 4, move: true }],
  ['B:Horse_02', 14, 13.1, 0, { name: 'Упряжная лошадь', z: 4, size: [2.4, 0.6], ft: 4, move: true }],
]
/** зеленная лавка */
const greens: Item[] = [
  ...['fruit_basket_1a', 'fruit_basket_2a', 'fruit_basket_4a'].map((f, i): Item => [
    `D:${f}`,
    18.62,
    5.3 + i * 0.6,
    270,
    { ...small('Овощи и фрукты'), scale: 0.6 },
  ]),
  ...['fruit_basket_6a', 'fruit_basket_7a', 'fruit_basket_3b'].map((f, i): Item => [
    `D:${f}`,
    22.45,
    5.6 + i * 0.6,
    90,
    { ...small('Овощи и фрукты'), scale: 0.6 },
  ]),
  ['D:fruit_basket_2b', 21, 5.75, 90, { ...small('Яблоки'), scale: 0.7 }],
  ['B:Sack_Fruit_01', 20.7, 1.7, 0, waist('Мешок апельсинов')],
  ['B:Sack_Fruit_02', 21.4, 1.8, 40, waist('Мешок яблок')],
  // лоток под навесом у входа
  ['D:fruit_basket_4a', 22.2, 8.4, 0, { ...waist('Лоток'), scale: 0.8 }],
]

export default alley({
  title: 'Карета в переулке',
  darkness: 0,
  street: ['I:patterns/normal/cobbles_1a'],
  roofs: TILED,
  items: [...TIDY, ...carriage, ...greens],
  fighters: [
    ...EAST,
    ['Вилфорт', 17.1, 12.75, 'enemies', { sheet: 'Виллифорт Кровелл' }],
    ['Некто в пальто', 17.5, 11.5, 'enemies', { sheet: 'Бородатый дьявол (Барбазу)' }],
    ...row('Бес', 'Бес', 'enemies', '16.2,13.9 17.2,14 18.4,13.7'),
    ['Хам Хаматори', 15.6, 12.75, 'neutral', { sheet: 'Обыватель' }],
    ['Зеленщик', 21.85, 5.3, 'neutral', { sheet: 'Обыватель' }],
  ],
})
