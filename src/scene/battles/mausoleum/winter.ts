/** Зима: склеп Брандатов в снегу, у дверей трент; в саркофаге Ульда шесть рук, обвал на востоке — иллюзия */
import { crest, SEALED_CRYPT, SEALED_GROUND } from './furniture'
import { CRYPT, mausoleum, PARTY, YARD } from './place'

const hand = (x: number, y: number, i: number): (typeof PARTY)[number] => [
  `Рука ${i + 1}`,
  x,
  y,
  'enemies',
  { on: CRYPT, sheet: 'Ползающая рука', size: 0.6, hidden: true },
]

export default mausoleum({
  title: 'Склеп Брандатов',
  darkness: 0.1,
  land: ['S:terrain/ch_snow_base'],
  alley: ['S:terrain/ch_snow_detail', 'S:terrain/ch_snow_stonepath'],
  trees: ['S:tree_snow_10', 'S:dead_snow_tree_07', 'S:tree_snow_13', 'S:dead_snow_tree_10', 'S:tree_snow_05'],
  yard: [
    ...SEALED_GROUND,
    crest('D:shield_6a'),
    ['S:terrain_snowpatch3', 1.2, 8.15, 0, { name: 'Сугроб', flat: true, z: 4, scale: 1.5 }],
    ['S:terrain_snowpatch3', 6.9, 7.8, 0, { name: 'Сугроб', flat: true, z: 4, scale: 1.4 }],
  ],
  crypt: SEALED_CRYPT,
  fighters: [
    ...PARTY,
    // самое большое дерево у входа; двух соседей оживит, если дверь тронет чужой
    ['Трент', 7.4, 10.8, 'enemies', { sheet: 'Трент', size: 3 }],
    ['Дерево 1', -1.4, 9.6, 'enemies', { sheet: 'Пробужденное дерево', size: 3, hidden: true }],
    ['Дерево 2', 11.2, 10.9, 'enemies', { sheet: 'Пробужденное дерево', size: 3, hidden: true }],
    ['Ренаэр', 1.3, 12.4, 'neutral', { sheet: 'Ренейр Неверембер' }],
    // выскочат из саркофага Ульда, когда сдвинут крышку
    ...[3.1, 4, 4.9].flatMap((x, i) => [hand(x, -7.6, i), hand(x, -6.7, i + 3)]),
  ],
  exits: [
    { on: CRYPT, at: '12.7,-7.6', label: 'К Хранилищу', dir: 90, secret: true },
    { on: YARD, at: '4,3.15', label: 'Руны', dir: 0, secret: true },
  ],
})
