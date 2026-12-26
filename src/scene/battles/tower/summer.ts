/** Лето: башню купила Эсвель Рознар, она же Чёрная Гадюка; в зале трое мастеров гильдий, у дверей стража */
import { CELLAR, PARTY, tower } from './place'
import { COBBLES, GRASS, green, yard } from './yard'

export default tower({
  title: 'Башня леди Рознар',
  darkness: 0,
  // свежая побелка
  stone: { tex: 'I:walls/bricks1a', fill: 'I:patterns/normal/carpet_1a' },
  land: GRASS,
  street: COBBLES,
  roof: ['D:patterns/normal/roof_blue'],
  outside: [...yard, ...green],
  cellar: [],
  ground: [['D:map_scroll_3a', -1.1, -1.7, 20, { name: 'Чертёж башни', z: 2 }]],
  upper: [],
  fighters: [
    ...PARTY,
    ['Стражник 1', -1.3, -5.1, 'neutral', { sheet: 'Страж' }],
    ['Стражник 2', 2.3, -5.1, 'neutral', { sheet: 'Страж' }],
    ['Стражник 3', -1, -3.8, 'neutral', { sheet: 'Страж' }],
    ['Стражник 4', 1.7, -3.8, 'neutral', { sheet: 'Страж' }],
    ['Эсвель Рознар', -1.9, -0.6, 'neutral', { sheet: 'Чёрная гадюка' }],
    ['Сембра Вашир', -0.4, -2, 'neutral', { sheet: 'Обыватель' }],
    ['Пинта Умтроул', 1.7, -1.9, 'neutral', { sheet: 'Обыватель' }],
    ['Джарбоккен', 2.7, -0.7, 'neutral', { sheet: 'Обыватель' }],
  ],
  exits: [{ on: CELLAR, at: '0.55,-4.5', label: 'К Хранилищу', dir: 0, secret: true }],
})
