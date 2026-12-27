/** Стены монастыря: здание и скалы вокруг, под ними шахты. */
import type { Hole, Pts, WallRow } from '../plan'
import * as G from './shape'
import { ABBEY, MINES, box, read, round } from './shape'

const STONE = 'I:walls/stones1a'
const BRICK = 'B:walls/bricks'
const BARS = 'B:walls/metaldark'
const ROCK = 'N:paths/SEASON_rock_3'
const CLIFF = 'N:paths/SEASON_rock_4'
const STEPS = 'B:paths/stairsdark2'
const SAND = '#cbbba0'
const DEEP = '#9c9184'
const D = 0.95

const drawn = (on: string, pts: Pts, tex: string | null, w: number, tint?: string): WallRow => ({ on, tex, w, tint, ft: 0, see: true, pass: true, pts })
const wall = (pts: Pts, holes: Hole[] = [], w = 18): WallRow => ({ on: ABBEY, tex: STONE, w, pts, holes })
/** дверь поперёк прохода */
const pane = (on: string, pts: Pts, style: Hole[3], len = D, tex = STONE): WallRow => {
  const [a, b] = read(pts)
  return { on, tex, w: 13, see: style === 'bars', pts, holes: [[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, len, style]] }
}
const slit = (pts: Pts): WallRow => ({ on: ABBEY, tex: null, tint: '#8fb3bd', w: 7, see: true, pts })
/** перила вокруг спуска */
const rail = (pts: Pts): WallRow => ({ on: ABBEY, tex: 'B:walls/roofcastle', w: 12, ft: 3, see: true, pts })
/** каменная глыба: рисунок – предмет, стена спрятана под ним */
const core = (on: string, x: number, y: number, r: number): WallRow => ({ on, tex: null, tint: '#7d7359', w: 1, closed: true, pts: round(x, y).ring(r) })
/** окна лаборатории заложены кирпичом */
const bricked = (pts: Pts) => drawn(ABBEY, pts, BRICK, 16)
const glass = (x: number, y: number): Hole => [x, y, 0.75, 'glass']
const wood = (x: number, y: number): Hole => [x, y, D, 'wood']
const iron = (x: number, y: number): Hole => [x, y, D, 'iron']

const abbey: WallRow[] = [
  drawn(ABBEY, G.behind(G.CANYON, 0.75), CLIFF, 130, SAND),
  { on: ABBEY, tex: ROCK, w: 46, tint: SAND, pts: G.CANYON },
  core(ABBEY, 59.4, 12.6, 1.2),
  core(ABBEY, 62.4, 20.2, 1.1),
  core(ABBEY, 46.9, 38.8, 0.8),

  // святилище
  ...G.MASONRY.map((pts): WallRow => ({ on: ABBEY, tex: STONE, w: 14, closed: true, pts })),
  slit('20.7,8.4 21.3,8.4'),
  slit('26.5,8.4 27.1,8.4'),
  pane(ABBEY, '17,16 17,18', 'wood'),
  pane(ABBEY, '31,16 31,18', 'wood'),
  pane(ABBEY, '22,27 26,27', 'double', 2),
  ...G.COLUMNS.map(([x, y]) => core(ABBEY, x, y, 0.62)),
  rail('22,16 22,13.95 26,13.95 26,16'),

  // кухня, прачечная, трапезная
  wall('6,20 6,14 12,14 12,12 16,12', [wood(6, 17.6), glass(9, 14), wood(12, 13), glass(14.9, 12)]),
  wall('6,16 2,16 2,22 6,22', [glass(2, 18.9)]),
  wall('6,20 16,20', [wood(8.6, 20), wood(14.9, 20)]),
  wall('16,16 14,16 14,20'),
  wall('6,20 6,34', [glass(6, 22.9), glass(6, 25)]),
  // тяжёлые ставни спальни
  { on: ABBEY, tex: 'B:walls/wooddark', w: 12, ft: 8, pts: '6.1,30.2 6.1,31.2' },
  wall('6,28 16,28', [wood(10.9, 28)]),
  wall('10,28 10,34', [wood(10, 33.1)]),
  // южное крыло
  wall('6,34 20,34', [wood(12.9, 34), wood(15.1, 34)]),
  wall('8,34 8,38 40,38 40,34', [
    glass(11, 38),
    glass(17, 38),
    glass(21, 38),
    [24, 38, 2, 'double'],
    glass(27, 38),
    glass(30.9, 38),
    glass(34.9, 38),
    glass(38.9, 38),
  ]),
  wall('14,34 14,38'),
  wall('20,32 20,38', [wood(20, 33.1)]),
  wall('28,32 28,38', [wood(28, 33.1)]),
  wall('28,34 44,34', [wood(30.3, 34), wood(37.1, 34), glass(41, 34)]),
  // двор
  wall('12,28 12,32 36,32 36,28 32,28', [[12, 30, 2, 'double'], glass(15, 32), glass(22.9, 32), glass(25.1, 32), glass(33, 32), [36, 30, 2, 'double']]),
  // лестница в шахты, покои Хеленрей, кладовая
  wall('36,28 36,24', [iron(36, 25)]),
  wall('33.9,26 36,26'),
  wall('32,24 38,24 38,18', [wood(38, 22.4)]),
  wall('32,18 48,18', [glass(34.9, 18), wood(39, 18), glass(42.8, 18)]),
  wall('40,18 40,26 54,26 54,18 50,18', [wood(40, 25), iron(45.1, 26), wood(51, 26)]),
  wall('44,18 44,26'),
  bricked('54,20 54,21'),
  bricked('54,23 54,24'),
  bricked('51.6,18 52.6,18'),
  // додзё, покои лича
  wall('38,34 38,28 44,28 44,34', [wood(39.2, 28), wood(44, 30.4)]),
  wall('44,32 46,32', [iron(45, 32)]),
  wall('46,26 46,32 52,32 52,26'),
  // сад и спуск в склеп
  wall('32,10 48,10 48,18', [[48, 11.4, 1.4, 'double'], wood(48, 16.8)]),
  wall('48,14 50,14 50,18'),

  // ступени под открытым небом и внутри: ярус тот же
  drawn(ABBEY, '24,38.1 24,40', STEPS, 266, '#d8cdb8'),
  drawn(ABBEY, '11.9,13 10.2,13', STEPS, 118, '#d8cdb8'),
  drawn(ABBEY, '32.1,17 33.9,17', STEPS, 118, '#d8cdb8'),
  drawn(ABBEY, '45,32.1 45,34', STEPS, 118, '#d8cdb8'),
  drawn(ABBEY, '39,18.1 39,20', STEPS, 122, '#cfc8bd'),
  drawn(ABBEY, '49,18 49,19.9', STEPS, 122, '#cfc8bd'),
]

const ALL_CUTS = [G.TUNNELS, G.HIDDEN, G.HALL, G.CRYPT, G.GUARD, G.PENS, G.ANCIENT, G.WELLS].flat()
const EDGES = G.dig(ALL_CUTS)
const mines: WallRow[] = [
  ...EDGES.map(({ pts, closed }) => ({ pts: G.behind(pts, 0.6, closed), closed }))
    .filter(({ pts }) => pts.split(' ').length > 20)
    .map(({ pts, closed }) => ({ ...drawn(MINES, pts, CLIFF, 92, DEEP), closed })),
  { on: MINES, tex: ROCK, w: 34, tint: DEEP, closed: true, pts: G.PILLAR },
  { on: MINES, tex: STONE, w: 18, pts: '33.9,26 36.1,26' },

  // зал жаждущего камня
  pane(MINES, '16,7.4 16,10.6', 'iron'),
  pane(MINES, '30,7.4 30,10.6', 'iron'),
  { on: MINES, tex: BARS, w: 15, see: true, pts: '20,5.7 20,14.1', holes: [[20, 9, 1.8, 'bars']] },
  // склеп: бронзовые двери
  pane(MINES, '38,7.4 38,10.6', 'double', 1.8),
  pane(MINES, '43.5,14 46.1,14', 'iron'),
  pane(MINES, '47.9,14 50.5,14', 'iron'),
  // караулка
  pane(MINES, '43.4,22 46.6,22', 'wood'),
  pane(MINES, '40,25.4 40,28.6', 'wood'),
  pane(MINES, '41.4,30 44.6,30', 'wood'),
  // загоны и древняя лестница: решётки
  pane(MINES, '49.4,32 52.6,32', 'bars', D, BARS),
  pane(MINES, '56,33.7 56,36.1', 'bars', D, BARS),
  pane(MINES, '51.4,38 54.6,38', 'bars', D, BARS),
  pane(MINES, '11.9,8 14.4,8', 'bars', 1.8, BARS),

  // камень поверх концов дверных стенок
  ...EDGES.map(({ pts, closed }): WallRow => ({ on: MINES, tex: ROCK, w: 40, tint: DEEP, closed, pts })),
  // древняя лестница уходит вниз, к храму
  ...['12.98,7.9 13,6.1', '11.8,5 6.2,5', '5,6.2 5,11.8', '6.1,13 7.9,13', '9,11.8 9,10.1'].map((pts) => drawn(MINES, pts, STEPS, 122, '#9a938a')),
]

export const WALLS: WallRow[] = [...abbey, ...mines, ...[ABBEY, MINES].flatMap((on) => G.FLIGHTS.map(([pts, w]) => drawn(on, pts, STEPS, w * 66, '#cfc8bd')))]
export const GARDEN = box(32, 10, 48, 18)
