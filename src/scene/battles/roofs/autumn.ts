/** Осень: двое дроу в 40 футах впереди перебрасывают друг другу Камень */
import { TILED } from '../alley/houses'
import { chase } from './place'

export default chase({
  title: 'По крышам: осень',
  darkness: 0.3,
  street: ['I:patterns/normal/cobbles_1c'],
  roofs: TILED,
  thrown: 'Камень с улицы',
  slippery: 'Мокрые листья',
  goal: 'Туманный Берег',
  fighters: [
    ['Фелрект Лафин', 12.6, 2.4, 'enemies', { sheet: 'Дроу стрелок' }],
    ['Креббиг Маскилир', 12.6, 4.2, 'enemies', { sheet: 'Дроу стрелок' }],
  ],
})
