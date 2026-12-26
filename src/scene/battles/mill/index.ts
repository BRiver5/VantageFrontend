/** Весна: внизу бездомные, наверху заперлись двое могильных воров с лопатами */
import { ATTIC_SHOVELS, CAMPS, CLOSET_RUBBLE, LOCKED_ROOM, RUIN_GROUND, RUIN_UPPER } from './furniture'
import { mill, PARTY, squatters, UPPER } from './place'
import { green, STREET, yard } from './yard'

export default mill({
  title: 'Старая мельница',
  darkness: 0.25,
  land: STREET,
  outside: [...yard, ...green],
  ground: [...RUIN_GROUND, ...CAMPS],
  upper: [...RUIN_UPPER, ...LOCKED_ROOM, ...ATTIC_SHOVELS, ...CLOSET_RUBBLE],
  fighters: [
    ...PARTY,
    ['Волькар', 4.8, 2.1, 'enemies', { on: UPPER, sheet: 'Обыватель' }],
    ['Урластер', 2.5, 1.55, 'enemies', { on: UPPER, sheet: 'Обыватель' }],
    ...squatters('1.5,-2.9 4,-1.4 3.5,2.3 2.4,8.2 2.4,12.3 0.6,14.7 -8.4,10.5 -10,11.4 -3.7,10.2 -4.4,12.6'),
  ],
})
