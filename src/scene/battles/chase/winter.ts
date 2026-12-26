/** Зима: Веветта в 30 футах впереди, перепрыгнула сани. За спиной у театра тихо трогается карета */
import { flat, waist } from '../alley/furniture'
import { SNOWY } from '../alley/houses'
import type { Item } from '../plan'
import { carriage } from './furniture'
import { chase, people } from './place'

const drift = (n: string, x: number, y: number, w: number, h: number): Item => [
  `S:tree_snow_${n}`,
  x,
  y,
  (x * 37) % 360,
  { name: 'Сугроб', z: 2, ft: 2, size: [w, h] },
]

export default chase({
  title: 'По снегу за Веветтой',
  darkness: 0.35,
  street: ['S:terrain/ch_snow_base', 'S:terrain/ch_snow_detail'],
  far: 'S:terrain/ch_snow_stonepath',
  roofs: SNOWY,
  slick: ['I:patterns/normal/carpet_1a', 'B:terrain/ch_greenwater'],
  slippery: 'Лёд',
  goal: 'Улица',
  start: 'Театр',
  crowdAt: '32.6,11.4',
  items: [
    ...carriage(3.9, 13.05, 180, 'Карета у бокового входа'),
    // сани: кузов тележки без колёс
    ['D:carriage', 10.2, 12.2, 100, { ...waist('Сани'), size: [1.3, 2.3] }],
    drift('01', 17.4, 10.8, 1.4, 1),
    drift('05', 13, 10.7, 1.3, 1),
    drift('01', 22.4, 13.7, 1.6, 1.2),
    drift('05', 23, 16.6, 1.4, 1),
    drift('01', 29.8, 16.4, 1.8, 1.5),
    drift('05', 40.9, 13.4, 1.7, 1.6),
    drift('01', 38.8, 17.8, 1.8, 1.5),
    drift('05', 48.2, 11.5, 1.3, 1),
    drift('01', 55.2, 13.4, 1.7, 1.2),
    drift('05', 64.4, 11, 1.4, 1.2),
    drift('01', 28.4, 4.9, 1.6, 1.2),
    drift('05', 16.4, 4.6, 1.3, 1),
    drift('01', 41.8, 20.8, 1.5, 1.2),
    drift('05', 55.2, 18.8, 1.3, 1.5),
    ['B:Bucket_Water_01', 37.9, 12.6, 0, { ...flat('Вода замёрзла в ведре'), scale: 0.8 }],
  ],
  party: '6.6,10.8 6.6,11.8 5.6,10.8 5.6,11.7',
  fighters: [
    ['Веветта Черноводная', 12.6, 11.9, 'enemies', { sheet: 'Сорвиголова' }],
    ['Возчик', 10.4, 10.9, 'neutral', { sheet: 'Обыватель' }],
    ...people('Прохожий', '33.4,10 34.4,9.4 38,11.2 31.4,14.2'),
  ],
})
