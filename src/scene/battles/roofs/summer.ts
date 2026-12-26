/** Лето: три игольчатых дьявола в 100 футах впереди, над самыми крышами */
import { TILED } from '../alley/houses'
import { chase } from './place'

const SPINED = 'Игольчатый дьявол (Спинагон)'
export default chase({
  title: 'По крышам: лето',
  darkness: 0,
  street: ['I:patterns/normal/cobbles_1a'],
  roofs: TILED,
  thrown: 'Камень с улицы',
  slippery: 'Скользкий мох',
  goal: 'В переулок',
  fighters: [
    ['Дьявол с Камнем', 25.4, 5.4, 'enemies', { sheet: SPINED }],
    ['Дьявол 2', 24.6, 1.6, 'enemies', { sheet: SPINED }],
    ['Дьявол 3', 25.4, 12.4, 'enemies', { sheet: SPINED }],
  ],
})
