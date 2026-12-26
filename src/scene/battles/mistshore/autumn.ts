/** Осень: дроу прижаты к воде за кормой, через два раунда всплывёт «Большая Белчи» */
import { mistshore, PARTY, row, SHORE } from './place'

export default mistshore({
  title: 'Туманный Берег: железная черепаха',
  darkness: 0.25,
  sea: ['#5a7a80', 'B:terrain/ch_greenwater'],
  land: 'B:patterns/normal/Stone_Sidewalk_Dark',
  items: [],
  exits: [
    { on: SHORE, at: '34.8,15', label: 'Гавань', dir: 90 },
    { on: SHORE, at: '30.5,16.5', label: 'Белчи, раунд 2', dir: 90, secret: true },
  ],
  fighters: [...PARTY, ...row('Дроу', 'Дроу стрелок', 'enemies', '26.5,13.4 28.5,13.4'), ['Гринда Гарлот', 27.5, 9, 'neutral', { sheet: 'Гринда Гарлот' }]],
})
