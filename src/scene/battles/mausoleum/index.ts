/** Весна: мавзолей Гарлотов разграблен, у выхода ждут невидимые дуэргары */
import type { Item } from '../plan'
import { crest, ROBBED_CRYPT, ROBBED_GROUND, TUFTS } from './furniture'
import { GREEN, mausoleum, PARTY } from './place'

const key: Item = ['I:key_1a', 4.3, -5.4, 30, { name: 'Металлический ключ', flat: true, z: 4, tint: '#f2e6b0' }]
const bones = (ref: string, x: number, y: number, rot: number): Item => [ref, x, y, rot, { name: 'Обронённая кость', flat: true, z: 2 }]

export default mausoleum({
  title: 'Мавзолей Гарлотов',
  darkness: 0.4,
  open: true,
  land: ['N:terrain/ch_grass_base'],
  alley: ['N:terrain/ch_dirty', 'N:terrain/ch_dirty_detail'],
  trees: GREEN,
  yard: [...ROBBED_GROUND, crest('D:shield_5a'), ...TUFTS, bones('B:Skeleton_03', 3.5, 6.2, 40)],
  crypt: [...ROBBED_CRYPT, key, bones('B:Skeleton_04', 6.2, -7.3, 60), bones('B:Skeleton_03', 3.6, -1.2, 0)],
  fighters: [
    ...PARTY,
    // невидимы, пока герои внутри
    ['Горас', 1.6, 9.5, 'enemies', { sheet: 'Дуэргар', hidden: true }],
    ['Дуэргар 1', 6.5, 9.7, 'enemies', { sheet: 'Дуэргар', hidden: true }],
    ['Дуэргар 2', -0.8, 7.7, 'enemies', { sheet: 'Дуэргар', hidden: true }],
    ['Дуэргар 3', 8.4, 10.3, 'enemies', { sheet: 'Дуэргар', hidden: true }],
    ['Смотрящий', 14.4, 2.8, 'neutral', { sheet: 'Смотрящий', size: 0.7 }],
    ['Амброуз', -3.6, 9.7, 'neutral', { sheet: 'Рыцарь' }],
  ],
})
