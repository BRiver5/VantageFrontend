/** Кража чардалина: двое дуэргаров крушат фигуру, двое стоят у дверей; стража ещё внизу */
import type { Item } from '../plan'
import { GUARDS, hall, PARTY } from './place'

const shard = (n: number, x: number, y: number, rot: number): Item => [
  `W:rock_stone_${n}`,
  x,
  y,
  rot,
  { name: 'Осколок чардалина', flat: true, z: 2, scale: 1.1, tint: '#3b3647' },
]
const sack = (x: number, y: number, rot: number): Item => ['D:sack_1c', x, y, rot, { name: 'Мешок для чардалина', z: 3 }]

export default hall({
  title: 'Ратуша: кража чардалина',
  darkness: 0.65,
  ground: [shard(24, 25.6, 13.6, 0), shard(22, 26.4, 14, 60), shard(17, 28.2, 13.7, 120), shard(24, 28.9, 13, 200), sack(25, 12.9, 0), sack(28.6, 14.5, 50)],
  fighters: [
    ...PARTY,
    ['Дурт Санблайт', 21, 13.5, 'enemies', { sheet: 'Дуэргар повелитель разума' }],
    ['Класка', 26.2, 13.2, 'enemies', { sheet: 'Дуэргар' }],
    ['Оссил', 27.9, 10.6, 'enemies', { sheet: 'Дуэргар' }],
    ['Зублор', 21, 2.5, 'enemies', { sheet: 'Дуэргар' }],
    ...GUARDS,
  ],
})
