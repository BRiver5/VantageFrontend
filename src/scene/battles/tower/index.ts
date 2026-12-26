/** Весна: кенку утащил наверх Сквидли, внизу плачут его друзья, к бойницам подлетают смотрящие */
import { PARTY, tower, UPPER } from './place'
import { COBBLES, GRASS, green, yard } from './yard'

export default tower({
  title: 'Старая башня',
  darkness: 0.3,
  stone: { tex: 'I:walls/bricks1e', fill: 'I:patterns/normal/concrete_1d' },
  land: GRASS,
  street: COBBLES,
  roof: ['D:patterns/normal/roof_blue'],
  outside: [...yard, ...green],
  cellar: [],
  ground: [],
  upper: [],
  fighters: [
    ...PARTY,
    ['Нэт', -1.4, -1.2, 'neutral', { sheet: 'Обыватель' }],
    ['Дженкс', -1.9, -0.3, 'neutral', { sheet: 'Обыватель' }],
    ['Кенку', -0.35, -1.75, 'enemies', { on: UPPER, sheet: 'Кенку' }],
    ['Сквидли', -1.5, -1.3, 'neutral', { on: UPPER, sheet: 'Обыватель' }],
    ['Смотрящий 1', -5, -5.2, 'enemies', { on: UPPER, sheet: 'Смотрящий' }],
    ['Смотрящий 2', 5.9, -3.8, 'enemies', { on: UPPER, sheet: 'Смотрящий' }],
    ['Смотрящий 3', 4.6, 5.4, 'enemies', { on: UPPER, sheet: 'Смотрящий' }],
  ],
})
