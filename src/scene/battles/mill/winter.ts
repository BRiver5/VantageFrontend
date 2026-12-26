/** Зима: мясная лавка Траккуса в крайней западной комнате, рядом запертая кладовая с телами */
import { BUTCHER, CLOSET_RUBBLE, LOCKED_ROOM, RUIN_GROUND, RUIN_UPPER, WINTER_CAMPS } from './furniture'
import { mill, PARTY, squatters } from './place'
import { snowy, yard } from './yard'

export default mill({
  title: 'Мясник Траккус',
  darkness: 0.15,
  land: ['S:terrain/ch_snow_base', 'S:terrain/ch_snow_detail'],
  // снег на черепице полупрозрачный, под ним белая основа
  roof: ['I:patterns/normal/carpet_1a', 'D:patterns/normal/roof_scale_1snow'],
  outside: [...yard, ...snowy],
  ground: [...RUIN_GROUND, ...WINTER_CAMPS, ...BUTCHER],
  upper: [...RUIN_UPPER, ...LOCKED_ROOM, ...CLOSET_RUBBLE],
  fighters: [
    ...PARTY,
    ['Траккус', -8.4, 11.9, 'enemies', { sheet: 'Траккус' }],
    ...squatters('1.5,-2.9 4,-1.4 3.5,2.3 2.4,8.2 3,7 2.4,12.3 0.6,14.7 2.4,14.5'),
  ],
})
