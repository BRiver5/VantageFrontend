/**
 * Церковь деревни Баровия («Проклятие Страда», E5): часовня, четыре комнаты вдоль коридора и подвал, где заперт Дору.
 * Клетки плана: (0, 0) – северо-западный угол часовни, x вправо, y вниз. Подвал сведён с церковью по люку.
 */
import sheets from '../../../tools/quests/official/strahd.sheets.json'
import { roofEdge, type BattlePlan, type Hole, type Pts, type RoomRow, type WallRow } from '../plan'
import { box, rail } from '../strahd-village/kit'
import { CELLAR_ITEMS, GROUND_ITEMS } from './furniture'

const CELLAR = 'cellar'
const GROUND = 'ground'
/** полукруглая апсида под звонницей */
const apse = Array.from({ length: 11 }, (_, i) => {
  const a = Math.PI + (Math.PI * i) / 10
  return `${(6 + 1.1 * Math.cos(a)).toFixed(2)},${(1.1 * Math.sin(a)).toFixed(2)}`
}).join(' ')
const CHAPEL: Pts = `0,0 ${apse} 12,0 12,5 0,5`
const CHURCH: Pts = `0,0 ${apse} 12,0 12,5 10,5 10,9 2,9 2,5 0,5`
const DUG: Pts =
  '0.3,1 3.2,1.05 6.4,0.95 9.5,1.03 11.7,1 11.98,1.4 12.05,3 11.95,4.7 11.6,5 10.4,5.05 10.05,5.4 9.95,7 10.05,8.8 9.7,9 7,9.05 4.6,8.95 2.4,9.03 2.05,8.7 1.95,7 2.05,5.4 1.7,5 0.4,5.03 0.02,4.6 -0.05,3 0.03,1.3'
const CRYPT: Pts = box(5.2, -4.2, 1.6, 1.8)

const puddle = (x: number, y: number, r: number): Pts =>
  Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2
    const k = r * (1 + 0.16 * Math.sin(3 * a + x) + 0.08 * Math.cos(5 * a + y))
    return `${(x + k * Math.cos(a)).toFixed(2)},${(y + 0.75 * k * Math.sin(a)).toFixed(2)}`
  }).join(' ')
const PUDDLES = [puddle(8, 7.9, 0.45), puddle(8.9, 7.55, 0.3), puddle(7.6, 8.5, 0.3), puddle(8.9, 8.65, 0.25)]

const WOOD = 'I:patterns/normal/wood_1b'
const DUSTY = 'D:patterns/normal/wood'
const ROOMS: RoomRow[] = [
  ...['S:terrain/ch_dirtdark_base', 'B:terrain/grassmix_dark'].map((f): RoomRow => ['Церковный холм', GROUND, box(-5, -12, 22, 29), f, 1, false]),
  ['Дорога в деревню', GROUND, '3.2,10.4 8.8,10.4 9,11.8 9.3,13.6 10.4,15.2 11.6,17 6.6,17 7,14.6 6.4,12.6 4.4,11.4', 'D:patterns/normal/pebbles_1b', 1, false],
  [
    'Тропа к могилам',
    GROUND,
    '-2.4,-2.5 1,-2.3 6,-2.4 11,-2.2 14.2,-2.6 13.6,-0.9 12.8,-0.9 11,-1.3 1,-1.3 -0.8,-1.1 -1.6,-1.1',
    'D:patterns/normal/pebbles_1b',
    1,
    false,
  ],
  ['Крыльцо', GROUND, box(3, 9, 6, 1.1), 'I:patterns/normal/stones_1a', 1, false],
  ['Склеп', GROUND, CRYPT, 'I:patterns/normal/stone_tiles_1a', 1, false],
  ['E5f. Часовня', GROUND, CHAPEL, WOOD, 0.4],
  ['E5a. Коридор', GROUND, box(5, 5, 2, 4), DUSTY, 0.3],
  ['E5b. Комната Дору', GROUND, box(2, 7, 3, 2), DUSTY, 0.3],
  ['E5c. Комната Донавича', GROUND, box(2, 5, 3, 2), DUSTY, 0.3],
  ['E5d. Люк', GROUND, box(7, 7, 3, 2), DUSTY, 0.55],
  ['E5e. Кабинет', GROUND, box(7, 5, 3, 2), DUSTY, 0.35],
  ...PUDDLES.map((pts): RoomRow => ['Лужа', GROUND, pts, 'B:terrain/ch_greenwater', 0.55]),
  ['E5g. Подвал', CELLAR, DUG, 'I:patterns/normal/concrete_2d', 0.35],
]

const inner = (pts: Pts, holes: Hole[] = []): WallRow => ({ on: GROUND, tex: 'I:walls/wallint2a', pts, holes })
/** кованая ограда кладбища: сквозь неё видно */
const fence = (pts: Pts, holes: Hole[] = []): WallRow => ({ on: GROUND, tex: 'D:walls/graveyard1a', w: 24, ft: 6, see: true, pts, holes })
const WALLS: WallRow[] = [
  fence('0,0 -2.4,-1.2 -4.4,-3.4', [[-1.2, -0.6, 1.8, 'bars']]),
  fence('-4.4,-3.4 -4.6,-12'),
  fence('12,0 14.2,-1 16.4,-3.6 16.6,-12', [[13.1, -0.5, 1.8, 'bars']]),
  roofEdge(GROUND, CRYPT),
  {
    on: GROUND,
    tex: 'I:walls/bricks1e',
    w: 24,
    closed: true,
    pts: CHURCH,
    holes: [
      [2.5, 0, 0.8, 'glass'],
      [9.5, 0, 0.8, 'glass'],
      [0, 1.5, 0.8, 'glass'],
      [0, 3.5, 0.8, 'glass'],
      [12, 1.5, 0.8, 'glass'],
      [12, 3.5, 0.8, 'glass'],
      [6, 9, 1.4, 'double'],
    ],
  },
  inner('2,5 5,5 5,9', [
    [5, 5.6, 0.85, 'wood'],
    [5, 7.65, 0.85, 'wood'],
  ]),
  inner('10,5 7,5 7,9', [
    [7, 5.6, 0.85, 'wood'],
    [7, 7.65, 0.85, 'wood'],
  ]),
  inner('2,7 5,7'),
  inner('7,7 10,7'),
  { on: CELLAR, tex: 'I:walls/stones1c', w: 24, closed: true, pts: DUG },
  rail(CELLAR, '9,6 9,9'),
]

const HATCH = box(9.05, 8.05, 0.9, 0.9)
const plan: BattlePlan = {
  title: 'Церковь деревни Баровия',
  scene: { campaign: 'strahd', act: 2 },
  cols: 22,
  rows: 29,
  offset: [5, 12],
  levels: [
    { id: CELLAR, name: 'Подвал', bottom_ft: -15, top_ft: 0 },
    { id: GROUND, name: 'Церковь', bottom_ft: 0, top_ft: 20 },
  ],
  darkness: 0.5,
  ground: ['I:patterns/normal/rock_3a', '#5b5560'],
  seed: 1492,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [GROUND]: GROUND_ITEMS, [CELLAR]: CELLAR_ITEMS },
  fighters: [
    ['Воин', 5.5, 11.4, 'party'],
    ['Плут', 6.6, 11.4, 'party'],
    ['Жрица', 7.7, 11.6, 'party'],
    ['Волшебник', 7.2, 12.7, 'party'],
    ['Донавич', 6, 0.1, 'neutral', { sheet: 'Донавич' }],
    ['Дору', 0.8, 1.8, 'enemies', { on: CELLAR, sheet: 'Порождение вампира' }],
  ],
  sheets,
  stairs: [
    ['Вниз, в подвал', HATCH, GROUND, CELLAR],
    ['Наверх, в церковь', HATCH, CELLAR, GROUND],
  ],
  exits: [
    { on: GROUND, at: '9.2,16.2', label: 'В деревню', dir: 180 },
    { on: GROUND, at: '-1.9,-2', label: 'Кладбище', dir: 0 },
    { on: GROUND, at: '13.9,-2.4', label: 'Кладбище', dir: 0 },
  ],
}
export default plan
