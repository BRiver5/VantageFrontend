/** Осень: преграда магии, вечный огонь не горит; наверху трое дроу, на полу шесть спящих летающих мечей */
import { SWORDS_GROUND, SWORDS_UPPER } from './furniture'
import { PARTY, tower, UPPER } from './place'
import { COBBLES, golden, yard } from './yard'

export default tower({
  title: 'Башня без магии',
  darkness: 0.55,
  stone: { tex: 'I:walls/bricks1d', fill: 'I:patterns/normal/concrete_1c' },
  land: ['N:terrain/ch_grass_base', 'S:terrain/ch_grassautumn_detail'],
  street: COBBLES,
  roof: ['D:patterns/normal/roof_blue'],
  dark: true,
  outside: [...yard, ...golden],
  cellar: [],
  ground: SWORDS_GROUND,
  upper: SWORDS_UPPER,
  fighters: [
    ...PARTY,
    ['Солун Зебриндас', -0.7, -1.6, 'enemies', { on: UPPER, sheet: 'Солун Зебриндас' }],
    ['Фелрект', 2, -1.4, 'enemies', { on: UPPER, sheet: 'Дроу стрелок' }],
    ['Креббиг', -1.9, 1.7, 'enemies', { on: UPPER, sheet: 'Дроу стрелок' }],
  ],
})
