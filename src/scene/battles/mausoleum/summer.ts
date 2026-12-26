/** Лето: ухоженный мавзолей Кассалантеров заперт, внизу два убитых культиста и раненая Ваэль */
import type { Item } from '../plan'
import { crest, SEALED_CRYPT, SEALED_GROUND, TUFTS } from './furniture'
import { CRYPT, GREEN, mausoleum, PARTY } from './place'

const flowers = (ref: string, x: number, y: number, rot = 0): Item => [ref, x, y, rot, { name: 'Свежие цветы', z: 2, scale: 0.8 }]
const body = (name: string, ref: string, x: number, y: number, rot: number): Item => [ref, x, y, rot, { name, z: 2, scale: 0.75, tint: '#8f7f96' }]
const blood = (ref: string, x: number, y: number): Item => [ref, x, y, 0, { name: 'Кровь', flat: true, z: 1 }]

export default mausoleum({
  title: 'Склеп Кассалантеров',
  darkness: 0,
  land: ['N:terrain/ch_grass_base'],
  alley: ['N:terrain/ch_dirty', 'N:terrain/ch_dirty_detail'],
  trees: GREEN,
  yard: [
    ...SEALED_GROUND,
    crest('D:shield_4a'),
    ...TUFTS,
    flowers('B:Plant_Flower_Bunch_01', 2.7, 9.1),
    flowers('D:flowers_7a', 5.4, 9.1),
    flowers('B:Plant_Flower_Bunch_02', 1.9, 9.2, 30),
    flowers('I:flowers_1a', 6.1, 9.2, 60),
  ],
  crypt: [
    ...SEALED_CRYPT,
    body('Холивер Торнраддер', 'D:body_3b', 4.2, -2.6, 40),
    body('Кес Верлун', 'D:body_17a', 6.2, -7, 110),
    blood('B:Blood_07', 4.1, -2.4),
    blood('B:Blood_07', 6.1, -7.1),
  ],
  fighters: [...PARTY, ['Ваэль Ларвель', 3.6, -5.5, 'neutral', { on: CRYPT, sheet: 'Культист' }]],
})
