/** Весна: люди Носки ломятся к Гринде, с палубы через два раунда спрыгнут восемь разбойников */
import { mistshore, PARTY, row } from './place'
import { barricade } from './furniture'

export default mistshore({
  title: 'Туманный Берег: осада дома Гринды',
  darkness: 0.3,
  sea: ['#4a6a74', 'B:terrain/ch_greenwater_dark'],
  land: 'B:patterns/normal/Stone_Sidewalk_Dark',
  items: barricade,
  fighters: [
    ...PARTY,
    ['Гринда Гарлот', 27.5, 9, 'neutral', { sheet: 'Гринда Гарлот' }],
    ['Носка Ургрей', 23.5, 9.2, 'enemies', { sheet: 'Носка Ур’грей' }],
    ...row('Разбойник', 'Разбойник', 'enemies', '24.5,8.8 24.5,9.8 27.8,10.6 28.8,10.6'),
    ['Мерроу', 21.4, 6, 'enemies', { sheet: 'Мерроу', size: 2, hidden: true }],
    ...row('С палубы', 'Разбойник', 'enemies', '19,12 20,12 21,12 22,12 19,14.6 20,14.6 21,14.6 22,14'),
  ],
})
