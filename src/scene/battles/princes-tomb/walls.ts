/**
 * Стены гробницы. Клетка книги – 10 футов, то есть две клетки карты.
 * Земляная часть (пещера, северный ход, лаз за потайной дверью) – слоистый край скалы, дварфийская – кладка.
 */
import type { Pts, WallRow } from '../plan'

export const TOMB = 'tomb'
export const join = (...parts: Pts[]): Pts => parts.join(' ').replace(/(\S+)(?: \1)+(?= |$)/g, '$1')

const earth = (pts: Pts): WallRow => ({ on: TOMB, tex: 'N:paths/SEASON_rock_3', w: 44, tint: '#a08c78', pts })
const stone = (pts: Pts, holes: WallRow['holes'] = [], closed = false): WallRow => ({ on: TOMB, tex: 'I:walls/stones1c', w: 26, pts, holes, closed })
/** рисунок на полу: ничему не мешает */
export const drawn = (pts: Pts, tex: string | null, w: number, tint?: string): WallRow => ({
  on: TOMB,
  tex,
  w,
  tint,
  ft: 0,
  see: true,
  pass: true,
  closed: true,
  pts,
})

export const TUNNEL_WEST: Pts =
  '18.4,0 17.1,2 17,4.5 16.6,5.7 15.6,6.8 15.3,8.5 14.9,9.8 15.1,11.2 15.6,12 15.6,13.8 14.7,15.9 13.6,17.2 11.9,18.7 10.6,20.2 10,21.8 9.8,22.9 10.1,24.4 10.2,26 9.8,27.6 9.6,30 9.8,32 9.8,34.2'
export const CAVE_WEST: Pts =
  '9.8,34.2 9,34.2 8,33.9 6.6,33.9 6,32.6 5.2,31.3 4.4,31 3.3,31.1 3.5,33 3.3,35.1 1.5,35.5 0.9,36.3 1.1,38 0.7,40 1.1,42 0.4,43.6 0.9,45 1.8,46 1.2,47.2 1.9,48.6 1.8,49.6 0.9,50.5 0.6,51.7 1.1,53 1.9,54.1 3.3,54.9 4.3,55.9 7,56.1 8.6,55.9 10.5,56.4 12.5,56.4 14.2,56.3 15,55.3 16,54 18.5,53.6 19,52.3 20.4,51.9 20.8,50.8 20.5,49.4 21,48.3 20.3,47 20,46'
export const CAVE_EAST: Pts = '20,44 20.4,43 20.5,41.2 19.6,40.5 18,40.5 17.7,39.7 18.1,38.2 17.5,37 16.2,36 14.2,34.5 13.2,33'
export const TUNNEL_EAST: Pts =
  '13.2,33 12.5,31 12.3,29 12.7,27 13.2,24.5 12.8,22.7 12.9,21 14.6,19.5 16.3,17.4 17.5,16 18.2,14 18.3,12.8 17.9,11 17.8,9 18.4,7.2 19.1,5.5 19.2,3 20.2,1.2 20.6,0'

/** северный ход: от барельефа к склепу, к парящему камню и вниз, к статуе */
export const NORTH_OUT: Pts =
  '33,44 33.2,41.5 33.1,38 34,36 34,27.6 34.6,26.6 36,26.1 38,26 50,26 50,22 54,22 54,18 62,18 62,16 68,16 68,22 68.6,23.2 69.5,24.4 71.2,25 72,26 72,40'
export const NORTH_IN: Pts = '35,44 35,38 36,36.3 36,28 56,28 56,20 62,20 62,22 66,22 66.6,23 67.6,24.6 69.3,25.9 70,27 70,40'
/** за южным барельефом: ход к отхожему месту */
export const PRIVY_WEST: Pts = '32,46 32,54.4 31.2,55.7 29,56.7 25.9,57'
export const PRIVY_EAST: Pts = '34,46 34,55 33.5,56.3 31.8,57.7 29.2,58.6 26,58.9'
/** лаз культа в сарай Вэльвура */
export const LAIR_WEST: Pts = '107.6,56 107.4,57.5 107,59.5 107.1,61.5 107.7,63.5 108.2,65 109.3,66.7 111,68.4'
export const LAIR_EAST: Pts = '109.5,56 109.4,58 109.1,60 109.1,62 109.7,63.6 110.3,64.8 111,65.7'

/** щели, через которые лезут крысы: узкие, жетон крысы пролезает, человек нет */
export const CRACKS: Pts[] = [
  '50,23.1 48.9,22.9 48.3,23.6 48.8,24.2 50,24',
  '56,24.6 57.1,24.4 57.8,25 57.2,25.7 56,25.5',
  '52.5,28 52.3,29.2 53,29.8 53.6,29.2 53.4,28',
]
const CRACK_HOLES: WallRow['holes'] = [
  [50, 23.55, 0.8, 'gap'],
  [56, 25.05, 0.8, 'gap'],
  [52.95, 28, 0.8, 'gap'],
]

const back = (pts: Pts): Pts => pts.split(' ').reverse().join(' ')
export const FLOORS = {
  tunnel: join(TUNNEL_WEST, TUNNEL_EAST),
  cave: join(CAVE_WEST, CAVE_EAST),
  north: join(NORTH_OUT, back(NORTH_IN)),
  privy: join(PRIVY_WEST, back(PRIVY_EAST)),
  lair: join(LAIR_WEST, back(LAIR_EAST)),
}

const DOOR = 1.8
export const WALLS: WallRow[] = [
  earth(join(TUNNEL_WEST, CAVE_WEST)),
  earth(join(CAVE_EAST, TUNNEL_EAST)),
  earth(LAIR_WEST),
  earth(LAIR_EAST),
  ...CRACKS.map(earth),

  stone('20,43.4 20,46.6', [[20, 45, DOOR, 'iron']]),
  // коридор: барельефы дварфов по обе стороны – двери
  stone('20,44 56,44', [[34, 44, DOOR, 'iron']]),
  stone('20,46 56,46', [[33, 46, DOOR, 'iron']]),
  stone(NORTH_OUT, [CRACK_HOLES[0]]),
  stone(NORTH_IN, CRACK_HOLES.slice(1)),
  stone(join(PRIVY_WEST, back(PRIVY_EAST))),
  stone(
    '56,40 66,40 66,50 56,50',
    [
      [56, 45, DOOR, 'iron'],
      [66, 45, DOOR, 'iron'],
    ],
    true,
  ),
  stone('66,40 76,40 76,50 66,50', [
    [71, 40, DOOR, 'iron'],
    [76, 45, DOOR, 'iron'],
  ]),
  stone('76,44 84,44'),
  stone('76,46 84,46'),
  stone(
    '84,34 110,34 110,56 84,56',
    [
      [84, 45, DOOR, 'iron'],
      [108.55, 56, 1.7, 'gap'],
    ],
    true,
  ),
  // потайная дверь: та же кладка, но сквозь неё проходят, как сквозь занавес. Игроки видят сплошную стену
  { ...stone('107.7,56 109.4,56'), pass: true },
]
