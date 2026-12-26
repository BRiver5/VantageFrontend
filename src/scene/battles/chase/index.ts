/** Весна: Нашествие Троллей, дождь и маски. Кенку с Камнем в 60 футах впереди, второй ждёт на балконе */
import { flat } from '../alley/furniture'
import { TILED } from '../alley/houses'
import type { Item, Pts, WallRow } from '../plan'
import { awning } from './furniture'
import { chase, people, ROOFS, STREET } from './place'

const garland = (color: 'red' | 'green', pts: Pts): WallRow[] =>
  [STREET, ROOFS].map((on) => ({ on, tex: `B:paths/flags_${color}`, w: 26, ft: 0, see: true, pass: true, pts }))
/** картонные и соломенные тролли */
const troll = (kind: 1 | 2, x: number, y: number, rot: number): Item => [
  `D:scarecrow_${kind}a`,
  x,
  y,
  rot,
  { name: 'Соломенный тролль', ft: 6, move: true, scale: kind === 1 ? 1.2 : 1, tint: '#9fc27a' },
]

export default chase({
  title: 'Погоня за кенку',
  darkness: 0.25,
  street: ['I:patterns/normal/cobbles_1c'],
  roofs: TILED,
  slick: ['S:terrain/ch_dirtdark_base', 'B:terrain/ch_greenwater_dark'],
  slippery: 'Лужа, скользко',
  goal: 'Старая башня',
  start: 'Улица',
  crowdAt: '32.6,11.4',
  walls: [
    ...garland('red', '6,10.1 9.4,14.1'),
    ...garland('green', '16.6,10 14.6,14'),
    ...garland('red', '29,9 35.6,13 42,13.6'),
    ...garland('green', '38,8 35.6,13 34,19.1'),
    ...garland('red', '47.7,8.1 47,12'),
    ...garland('green', '57,9.4 58.6,14'),
  ],
  items: [
    troll(1, 11.2, 10.8, 10),
    troll(2, 23.4, 13.5, 0),
    troll(1, 31, 9, 40),
    troll(2, 39.4, 14.6, 20),
    troll(1, 41.2, 11, 80),
    troll(2, 49.4, 11.6, 180),
    troll(1, 61.6, 13.3, 90),
    ['D:tent_3aa', 32.6, 17, 0, { name: 'Шатёр ряженых', ft: 8, z: 6, move: true, sight: true, size: [3, 3] }],
    ['B:Instrument_Drum', 34.8, 16.6, 30, { name: 'Барабан', z: 3 }],
    awning(4, 40.3, 8.6),
    ['B:Cloth_Fall_Triangle_01', 17.2, 12.9, 60, { ...flat('Растоптанная маска'), scale: 0.4, tint: '#8fb96a' }],
    ['B:Cloth_Fall_Triangle_01', 43.4, 9.6, 200, { ...flat('Растоптанная маска'), scale: 0.4, tint: '#b5a35a' }],
  ],
  party: '3.2,11.6 3.2,12.6 2.2,11.6 2.2,12.6',
  fighters: [
    ['Кенку с Камнем', 15.4, 11.6, 'enemies', { sheet: 'Кенку' }],
    ['Второй кенку', 50.4, 8.8, 'enemies', { on: ROOFS, sheet: 'Кенку' }],
    ['Ребёнок в маске', 17.2, 11, 'neutral', { sheet: 'Обыватель', size: 0.7 }],
    ['Тролль на ходулях', 37.6, 15.6, 'neutral', { sheet: 'Обыватель' }],
    ...people('Ряженый', '33.6,10 34.6,9.2 31.6,12.6 32.8,14.4 37.8,11.4 38.4,12.6'),
  ],
})
