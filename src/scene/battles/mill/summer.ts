/** Лето: в запертой комнате два фанатика, за окном ждут три игольчатых дьявола; бездомные сидят на улице */
import { CAMPS, LOCKED_ROOM, PENTAGRAM, RUIN_GROUND, RUIN_UPPER } from './furniture'
import { mill, PARTY, squatters, UPPER } from './place'
import { green, STREET, yard } from './yard'

export default mill({
  title: 'Мельница культистов',
  darkness: 0,
  land: STREET,
  outside: [...yard, ...green],
  ground: [...RUIN_GROUND, ...CAMPS],
  upper: [...RUIN_UPPER, ...LOCKED_ROOM, ...PENTAGRAM],
  fighters: [
    ...PARTY,
    // Камень уходит в окно, когда герои врываются
    ['Эрн', 4.8, 2.1, 'enemies', { on: UPPER, sheet: 'Фанатик культа' }],
    ['Сефия', 2.5, 1.55, 'enemies', { on: UPPER, sheet: 'Фанатик культа' }],
    ['Дьявол 1', 6.4, 3.4, 'enemies', { on: UPPER, sheet: 'Игольчатый дьявол (Спинагон)' }],
    ['Дьявол 2', 7.6, 3.6, 'enemies', { on: UPPER, sheet: 'Игольчатый дьявол (Спинагон)' }],
    ['Дьявол 3', 6.8, 4.6, 'enemies', { on: UPPER, sheet: 'Игольчатый дьявол (Спинагон)' }],
    ...squatters('-9.5,6.5 -8.5,6.9 -7.4,6.4 -10.6,6.9 -6.4,7 -11.5,6.2'),
  ],
})
