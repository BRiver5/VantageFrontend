/** Зима: из решётки в тупике лезут багбиры за пленником людей Жентарима; Сора печёт пироги, Веветта уходит на крыши */
import type { Item, RoomRow } from '../plan'
import { small, TIDY, waist } from './furniture'
import { alley, GROUND, row, SNOWY, WEST } from './place'

/** колея телеги: с запада к лавке, к дому и на восток */
const rut = (dy: number): RoomRow => {
  const line = [
    [-1, 10.3],
    [6, 10.8],
    [11, 11.7],
    [18, 11.9],
    [22, 10.8],
    [26, 8.4],
    [30, 5.4],
    [32, 4.2],
  ]
  const edge = (d: number) => line.map(([x, y]) => `${x},${(y + dy + d).toFixed(2)}`)
  return ['Колея телеги', GROUND, [...edge(0), ...edge(0.16).reverse()].join(' '), 'I:patterns/normal/concrete_1d', 1, false]
}
const meat = (ref: string, x: number, y: number, rot = 0): Item => [ref, x, y, rot, { ...small('Мясо'), scale: 0.8 }]
/** «Мясные пироги Каракатицы» */
const pies: Item[] = [
  ...[5.2, 5.6, 6, 6.4].map((y): Item => ['I:bread_1b', 18.62, y, 0, { ...small('Мясной пирог'), scale: 0.8 }]),
  ['I:bread_1a', 21, 5.35, 0, { ...small('Мясной пирог'), scale: 0.8 }],
  ['I:bread_1b', 21, 5.85, 0, { ...small('Мясной пирог'), scale: 0.8 }],
  meat('I:sausage_3a', 22.45, 5.7, 90),
  meat('I:meat_slab_3a', 22.45, 6.6, 90),
  // мастерская: печь и разделочный стол с мясом Траккуса
  ['I:stove_1a', 21.1, 2.5, 0, { name: 'Печь', ft: 3, move: true, scale: 0.8, light: 10, steady: true }],
  ['D:table_2a', 19.7, 1.6, 0, { ...waist('Разделочный стол'), size: [1, 0.8] }],
  meat('I:meat_slab_2a', 19.6, 1.5),
  meat('I:meat_2a', 19.95, 1.75, 40),
  meat('I:meat_slab_1a', 22.45, 0.8, 90),
  meat('I:sausage_2a', 22.45, 1.5, 0),
]

export default alley({
  title: 'Мясные пироги',
  darkness: 0.4,
  street: ['S:terrain/ch_snow_base', 'S:terrain/ch_snow_detail'],
  far: 'S:terrain/ch_snow_stonepath',
  roofs: SNOWY,
  rooms: [rut(0), rut(0.95)],
  items: [...TIDY, ...pies, ['D:chair_2b', 14.5, 9.6, 0, { name: 'Стул пленника', scale: 0.8 }]],
  fighters: [
    ...WEST,
    ...row('Багбир', 'Багбир', 'enemies', '13.4,15.7 12.6,16.7 13.5,16.7 12,17.8 12.95,17.8'),
    ['Аварин Виндриввер', 17.1, 6.4, 'enemies', { sheet: 'Шпион' }],
    ['Веветта Черноводная', 16, 6, 'enemies', { sheet: 'Сорвиголова' }],
    ['Зорбог Джаркос', 17.1, 8.4, 'enemies', { sheet: 'Головорез' }],
    ['Отт Стальные Пальцы', 14.5, 9.6, 'neutral', { sheet: 'Отт Стилтоз' }],
    ['Сора Каракатица', 21.85, 5.3, 'neutral', { sheet: 'Обыватель' }],
  ],
})
