/** Зима: Жёлтый Шпиль в обледеневших лесах; Амаса и прислужники Бейна ломают издателя, из круга в погребе придёт Мэншун */
import { BANE_CELLAR, BANE_GROUND, BANE_UPPER, CIRCLE, LADDER, LADDER_ITEM, POLES } from './furniture'
import { CELLAR, GROUND, PARTY, tower, UPPER } from './place'
import { arc, at, OUT, ring } from './walls'
import { snowy, yard } from './yard'

const EDGE = OUT + 1.15
const [x, y] = LADDER
const HATCH = `${x - 0.45},${y - 0.45} ${x + 0.45},${y - 0.45} ${x + 0.45},${y + 0.45} ${x - 0.45},${y + 0.45}`
const RAIL = { on: UPPER, tex: null, tint: '#6d5334', w: 7, ft: 3, see: true }

export default tower({
  title: 'Жёлтый Шпиль',
  darkness: 0.3,
  stone: { tex: 'I:walls/bricks1a', tint: '#f2cf7a', fill: 'I:patterns/normal/concrete_2a' },
  land: ['S:terrain/ch_snow_base'],
  street: ['S:terrain/ch_snow_detail', 'S:terrain/ch_snow_stonepath'],
  // снег на черепице полупрозрачный, под ним белая основа
  roof: ['I:patterns/normal/carpet_1a', 'D:patterns/normal/roof_scale_1snow'],
  outside: [...yard, ...snowy, ...POLES, LADDER_ITEM],
  cellar: BANE_CELLAR,
  ground: BANE_GROUND,
  upper: BANE_UPPER,
  // настил лесов на высоте второго этажа: с юга и востока, мимо прихожей и трубы
  rooms: [
    ['Леса', UPPER, ring(OUT - 0.3, EDGE, -30, 145), 'D:patterns/normal/planks_1d', 1, false],
    ['Леса', UPPER, `${EDGE},0 6.3,0 6.3,1 ${EDGE},1`, 'D:patterns/normal/planks_1d', 1, false],
  ],
  walls: [{ ...RAIL, pts: `${at(OUT, -30)} ${arc(EDGE, -30, -5.6)} 6.3,0 6.3,1 ${arc(EDGE, 5.6, 145)} ${at(OUT, 145)}` }],
  stairs: [
    ['Наверх, на леса', HATCH, GROUND, UPPER],
    ['Вниз, во двор', HATCH, UPPER, GROUND],
  ],
  fighters: [
    ...PARTY,
    ['Амаса Серсент', 2.75, -0.55, 'enemies', { on: UPPER, sheet: 'Священник' }],
    ...CIRCLE.map(([cx, cy], i): (typeof PARTY)[number] => [`Прислужник ${i + 1}`, cx, cy, 'enemies', { on: UPPER, sheet: 'Прислужник' }]),
    ['Шань Чиэнь', 0.5, -1.75, 'neutral', { on: UPPER, sheet: 'Обыватель' }],
    ['Летающая змея 1', -1.75, -0.35, 'enemies', { on: UPPER, sheet: 'Летающая змея' }],
    ['Летающая змея 2', -1.8, 1.9, 'enemies', { on: UPPER, sheet: 'Летающая змея' }],
    ['Летающая змея 3', -0.4, 2.85, 'enemies', { on: UPPER, sheet: 'Летающая змея' }],
    ['Мэншун', 1, -4, 'enemies', { on: CELLAR, sheet: 'Маншун' }],
  ],
})
