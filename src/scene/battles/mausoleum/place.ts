/**
 * Мавзолей в Городе Мёртвых («Драконий Куш», акт 4): зал с четырьмя саркофагами и усыпальница под ним.
 * Место одно на три сезона, меняются род, погода и бойцы: index.ts (весна), summer.ts, winter.ts.
 * Клетки плана: (0, 0) — северо-западный угол мавзолея, x вправо, y вниз. На плане книги этажи нарисованы рядом;
 * здесь они совмещены по лестнице: сверху и снизу это одни и те же клетки.
 */
import sheets from '../../../tools/quests/official/heist.sheets.json'
import type { BattlePlan, Fighter, Item, RoomRow, WallRow } from '../plan'
import { groves, PLACE_CRYPT, PLACE_GROUND } from './furniture'

export const YARD = 'yard'
export const CRYPT = 'crypt'

const OUTSIDE = '6,8 7.6,6.3 7.6,5.5 7.9,5.5 7.9,0.4 7.5,0.4 7.5,0 0.5,0 0.5,0.4 0,0.4 0,5.5 0.4,5.5 0.4,6.5 2,8'
const INSIDE = '3,7 2,7 1,6 1,5 0.6,5 0.6,4 1,4 1,3 0.6,3 0.6,2 1,2 1,1 7,1 7,2 7.4,2 7.4,3 7,3 7,4 7.4,4 7.4,5 7,5 7,6 6,7 5,7'
/** усыпальница и потайной склеп за дверью: стены вокруг одним контуром */
const TOMB = '12,-9 12,-11.4 12.25,-11.85 12.75,-11.85 13,-11.4 13,-9'
const HALLS = `3,3 3,0 2,0 2,-3 3,-3 3,-4 2,-4 2,-5 3,-5 3,-6 2,-6 2,-8 3,-8 3,-9 5,-9 5,-8 7,-8 7,-10 8,-10 8,-8 9,-8 9,-10 10,-10 10,-8 11,-8
  11.6,-8.2 12,-9 ${TOMB} 13,-9 13.4,-8.3 13.3,-7.5 12.9,-7 12.3,-6.4 11.6,-6.4 11,-6.1 11,-4 10,-4 10,-6 9,-6 9,-4 8,-4 8,-6 5,-6
  5,-5 6,-5 6,-4 5,-4 5,-3 7,-3 7,-2 5,-2 5,-1.1 7,-1.1 7,-0.1 5,-0.1 5,3`

const STONE = 'I:walls/stones1c'
const walls = (open: boolean): WallRow[] => [
  { on: YARD, tex: 'I:walls/bricks1e', w: 14, closed: true, pts: `5,8 ${OUTSIDE} 3,8 ${INSIDE}` },
  { on: YARD, tex: STONE, w: 16, pts: '3,7.5 5,7.5', holes: [[4, 7.5, 1.7, 'double', open]] },
  // края лестницы: сбоку на неё не зайти
  { on: YARD, tex: null, tint: '#5d5850', w: 8, ft: 3, see: true, pts: '3,1 3,3' },
  { on: YARD, tex: null, tint: '#5d5850', w: 8, ft: 3, see: true, pts: '5,1 5,3' },
  { on: CRYPT, tex: STONE, w: 20, closed: true, pts: HALLS },
  { on: CRYPT, tex: STONE, w: 16, pts: '12,-9 13,-9', holes: [[12.5, -9, 0.75, 'iron']] },
]

export interface Season {
  title: string
  darkness: number
  /** двери распахнуты */
  open?: boolean
  /** земля кладбища и аллея, снизу вверх */
  land: string[]
  alley: string[]
  trees: string[]
  yard: Item[]
  crypt: Item[]
  fighters: Fighter[]
  exits?: BattlePlan['exits']
}

const MAP = '-5,-14 16,-14 16,13 -5,13'
/** аллея южнее пунктира плана, с заходом к дверям */
const ALLEY = `-5,7.4 -4.4,7.6 -3.6,8.3 -2.7,8.8 -1.6,9.1 -0.6,9.5 -0.2,10 0,10.4 0.6,10.7 1.2,10.8 1.8,10.7 2.3,10.3 2.8,9.7 3,9 3,7.9 5,7.9 5,9.2 5.1,10
  5.7,10.7 6.6,10.9 8.3,11 10,10.9 12,10.7 13.8,10.2 15,9.2 16,8.8 16,13 -5,13`
const F = {
  hall: 'I:patterns/normal/stone_tiles_1b',
  step: 'I:patterns/normal/stone_tiles_1c',
  dais: 'I:patterns/normal/stone_tiles_1a',
  wall: 'I:patterns/normal/concrete_1d',
  rough: 'I:patterns/normal/rocks_2c',
}

const rooms = (s: Season): RoomRow[] => [
  ...s.land.map((f): RoomRow => ['Кладбище', YARD, MAP, f, 1, false]),
  ...s.alley.map((f): RoomRow => ['Аллея', YARD, ALLEY, f, 1, false]),
  ['Стены мавзолея', YARD, OUTSIDE, F.wall, 0.8],
  ['Мавзолей', YARD, `${INSIDE} 5,8 3,8`, F.hall, 0.8],
  // помосты у дальних саркофагов, ступенями
  ['Ступени помоста', YARD, '1,1 2.6,1 2.6,3.3 1.35,4.55 1,4.55 1,4 0.6,4 1,4 1,3 0.6,3 0.6,2 1,2', F.step, 0.8],
  ['Ступени помоста', YARD, '7,1 5.4,1 5.4,3.3 6.65,4.55 7,4.55 7,4 7,3 7.4,3 7.4,2 7,2', F.step, 0.8],
  ['Помост', YARD, '1,1 2.3,1 2.3,3.15 1.2,4.2 1,4.2 1,3 0.6,3 0.6,2 1,2', F.dais, 0.8],
  ['Помост', YARD, '7,1 5.7,1 5.7,3.15 6.8,4.2 7,4.2 7,3 7.4,3 7.4,2 7,2', F.dais, 0.8],
  ['Подземная усыпальница', CRYPT, HALLS, F.step, 0.65],
  ['Обвал', CRYPT, '11,-8 11.6,-8.2 12,-9 13,-9 13.4,-8.3 13.3,-7.5 12.9,-7 12.3,-6.4 11.6,-6.4 11,-6.1', F.rough, 0.55],
  ['Потайной склеп', CRYPT, TOMB, F.hall, 0.5],
]

export const mausoleum = (s: Season): BattlePlan => ({
  title: s.title,
  scene: { campaign: 'heist', act: 4 },
  cols: 21,
  rows: 27,
  offset: [5, 14],
  levels: [
    { id: CRYPT, name: 'Усыпальница', bottom_ft: -10, top_ft: 0 },
    { id: YARD, name: 'Мавзолей', bottom_ft: 0, top_ft: 10 },
  ],
  darkness: s.darkness,
  ground: ['I:patterns/normal/rock_3a', '#5b5560'],
  seed: 1492,
  walls: walls(!!s.open),
  rooms: rooms(s),
  paths: [],
  trees: '',
  bushes: '',
  items: { [YARD]: [...PLACE_GROUND, ...groves(s.trees), ...s.yard], [CRYPT]: [...PLACE_CRYPT, ...s.crypt] },
  fighters: s.fighters,
  sheets,
  exits: [{ on: YARD, at: '-4.1,11', label: 'Аллея', dir: 270 }, { on: YARD, at: '15.1,11.5', label: 'К воротам', dir: 90 }, ...(s.exits ?? [])],
  // лестница спускается на север: вниз переносит северная ступень, вверх — южная
  stairs: [
    ['Вниз, в усыпальницу', '3.1,1.05 4.9,1.05 4.9,1.95 3.1,1.95', YARD, CRYPT],
    ['Наверх, в мавзолей', '3.1,2.05 4.9,2.05 4.9,2.95 3.1,2.95', CRYPT, YARD],
  ],
})

/** герои подходят к дверям по аллее; отсюда мавзолей закрывает угол, где в комнате ждут NPC */
export const PARTY: Fighter[] = [
  ['Воин', 2.5, 11.5, 'party'],
  ['Плут', 3.5, 11.5, 'party'],
  ['Жрица', 2.5, 12.5, 'party'],
  ['Волшебник', 3.5, 12.5, 'party'],
]
export const GREEN = 'D:tree_11a D:tree_1a D:tree_12a D:tree_31a D:tree_2a'.split(' ')
