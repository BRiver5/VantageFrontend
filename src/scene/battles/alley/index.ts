/** Весна: по пятам идут кобольды в масках троллей, Морга ждёт за дверью лавки, в лужах спрятаны капканы */
import type { BattlePlan, Item, RoomRow } from '../plan'
import { flat, small, TIDY, waist } from './furniture'
import { alley, GROUND, MIDDLE, row, TILED } from './place'

/** лужи одинаковые; в первых пяти капканы, их видит только мастер */
const PUDDLES: [x: number, y: number][] = [
  [13.5, 12.5],
  [16.5, 11.6],
  [18.5, 13.5],
  [22.5, 9.5],
  [24.5, 10.5],
  [15.5, 14.2],
  [20.5, 12.4],
]
const blob = (x: number, y: number, k: number) =>
  Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2
    const r = 0.47 + 0.05 * Math.sin(3 * a + k) + 0.03 * Math.cos(5 * a + k)
    return `${(x + r * Math.cos(a)).toFixed(2)},${(y + r * 0.85 * Math.sin(a)).toFixed(2)}`
  }).join(' ')
const puddles: RoomRow[] = PUDDLES.flatMap(([x, y], k) =>
  ['S:terrain/ch_dirtdark_base', 'B:terrain/ch_greenwater_dark'].map((f): RoomRow => ['Грязная лужа', GROUND, blob(x, y, k), f, 1, false]),
)

/** винная лавка */
const wine: Item[] = [
  ['M:bottle_rack_a_1b', 18.62, 5.4, 270, { ...small('Вино'), scale: 0.7 }],
  ['M:bottle_rack_a_2b', 18.62, 6.4, 270, { ...small('Вино'), scale: 0.7 }],
  ['M:bottle_rack_a_1c', 22.45, 6.2, 90, { ...small('Вино'), scale: 0.7 }],
  ['I:bottle_1a', 21, 5.4, 0, small('Бутылка')],
  ['I:bottle_1b', 20.95, 5.9, 0, small('Бутылка')],
  ['D:barrel_side_2a', 20.8, 1.7, 0, { ...waist('Бочка вина'), scale: 0.75 }],
  ['D:barrel_side_2a', 21.4, 1.7, 0, { ...waist('Бочка вина'), scale: 0.75 }],
  ['I:carpet_woven_1a', 19.6, 6.4, 90, { ...flat('Циновка'), scale: 0.45 }],
]

const plan: BattlePlan = alley({
  title: 'Засада в переулке',
  darkness: 0.25,
  street: ['I:patterns/normal/cobbles_1c'],
  roofs: TILED,
  rooms: puddles,
  items: [...TIDY, ...wine],
  fighters: [
    ...MIDDLE,
    ...row('Кобольд', 'Кобольд', 'enemies', '4.5,10.4 4.5,11.3 3.5,10.4 2.5,10.4 2.5,11.3 1.5,10.4 1.5,11.3 0.4,11.4'),
    ['Морга', 20.2, 9.15, 'enemies', { sheet: 'Багбир', hidden: true }],
    ['Пожиратель интеллекта', 19.4, 8.6, 'enemies', { sheet: 'Пожиратель интеллекта', hidden: true }],
    ['Виноторговец', 21.85, 5.3, 'neutral', { sheet: 'Обыватель' }],
  ],
  exits: PUDDLES.slice(0, 5).map(([x, y]) => ({ on: GROUND, at: `${x},${y}`, label: 'Капкан', dir: 180, secret: true })),
})
export default plan
