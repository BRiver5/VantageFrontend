/** Стены Ривергарда по ярусам: гавань и подземная река (река), двор с первыми этажами, стены и вторые этажи. */
import { roofEdge, type Hole, type Pts, type WallRow } from '../plan'
import * as G from './shape'
import { GATE, K, RIVER, TOP, YARD, back, beside, box } from './shape'

const STONE = 'I:walls/stones1a'
const ROCK = 'N:paths/SEASON_rock_3'
const CLIFF = 'N:paths/SEASON_rock_4'
const CREST = 'D:paths/crenelation_1a'
const STEPS = 'B:paths/stairsdark2'
const EARTH = '#a89c8a'
const ALL = [RIVER, YARD, TOP]
const HIGH = [YARD, TOP]

/** рисунок: ни движению, ни взгляду не мешает */
const drawn = (on: string, pts: Pts, tex: string | null, w: number, tint?: string): WallRow => ({ on, tex, w, tint, ft: 0, see: true, pass: true, pts })
const solid = (on: string, pts: Pts, holes: Hole[] = []): WallRow => ({ on, tex: STONE, w: 24, closed: true, pts, holes })
const inner = (on: string, pts: Pts, holes: Hole[] = []): WallRow => ({ on, tex: STONE, w: 15, pts, holes })
/** вставка в толстую стену: дверь или бойница */
const pane = (on: string, pts: Pts, style: Hole[3], len: number): WallRow => {
  const [a, b] = G.read(pts)
  return { on, tex: STONE, w: 12, pts, holes: [[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, len, style]] }
}
const slit = (on: string, pts: Pts): WallRow => ({ on, tex: null, tint: '#8fb3bd', w: 7, see: true, pts })
/** зубцы: из-за них стреляют */
const crest = (on: string, pts: Pts, closed = false): WallRow => ({ on, tex: CREST, w: 30, ft: 4, see: true, closed, pts })
/** край без зубцов: видно всё, спрыгнуть можно */
const brink = (on: string, pts: Pts): WallRow => ({ on, tex: null, tint: '#4d4943', w: 5, ft: 1, see: true, pass: true, pts })
/** потайная дверь: выглядит стеной, но пройти сквозь неё можно */
const secret = (on: string, pts: Pts): WallRow => ({ on, tex: STONE, w: 15, pass: true, pts })
const cliff = (on: string, pts: Pts, side = 1): WallRow[] => [drawn(on, beside(pts, 0.7 * side), CLIFF, 110, EARTH), { on, tex: ROCK, w: 44, tint: EARTH, pts }]

const D = 0.95
const HALL_RAIL = '18.2,11.2 18.2,16.8'
export const STAIR_K2 = GATE.arc(2.15, 72, 18)

/** лестницы: рисунок один и тот же на обоих ярусах */
const FLIGHTS: [levels: string[], pts: Pts, w: number][] = [
  [[RIVER, YARD, TOP], G.CUT, 168],
  // со стены у северной башни на пирс
  [[RIVER, YARD, TOP], '48.4,18 48.8,21.7', 126],
  // уступы южной стены
  [[RIVER, YARD, TOP], '26,45 30,45', 128],
  [[RIVER, YARD, TOP], '33,42.2 33,44', 126],
  [[YARD, TOP], '43.9,17 46,17', 124],
  [[YARD, TOP], '14,21 16,21', 130],
  [[YARD, TOP], '28.7,12 28.7,14', 104],
  [[YARD, TOP], '18.2,10.55 20,10.55', 72],
  [[YARD, TOP], '18.2,17.45 20,17.45', 72],
  [[YARD, TOP], STAIR_K2, 92],
  [[RIVER, YARD], '14.05,15 15.8,15', 118],
]

const riverside: WallRow[] = [
  ...cliff(RIVER, G.FOOT_EAST, 1),
  ...cliff(RIVER, `${G.FOOT_NORTH} ${back(G.BANK_NORTH).split(' ').slice(1).join(' ')}`, -1),
  ...cliff(RIVER, G.BANK_WEST, 1),
  // острый угол у лестницы – только узкой кромкой: широкая скала торчала бы клином
  { on: RIVER, tex: ROCK, w: 44, tint: EARTH, pts: G.SHORE_WALL },
  ...G.SHORE_WALL.split(' 36,31.2 35.1,31.55 ').map((pts) => drawn(RIVER, beside(pts, -0.7), CLIFF, 110, EARTH)),
  { on: RIVER, tex: STONE, w: 24, pts: G.LAIR_WALL },
  // решётка в устье пещеры, в ней откидные ворота
  { on: RIVER, tex: 'B:walls/metaldark', w: 16, see: true, pts: '41,23.4 37,27', holes: [[39, 25.2, 1.9, 'bars']] },
  // спуск со стены на пирс, пирс и низкая часть южной стены
  { on: RIVER, tex: ROCK, w: 44, tint: EARTH, pts: '47.4,21.8 47.1,18 49.75,18 49.8,21.6' },
  crest(RIVER, '49.65,21.4 49.65,34.3 48.9,35.6 47.4,34.2'),
  { on: RIVER, tex: STONE, w: 12, ft: 5, see: true, pts: '47.9,21.6 47.9,33.6 47.3,34.3', holes: [[47.9, 26.3, 1.1, 'gap']] },
  crest(RIVER, '30,45.85 36.2,45.85'),
  { on: RIVER, tex: STONE, w: 12, ft: 5, see: true, pts: '30,44.05 36.2,44.05', holes: [[33, 44.05, 1.8, 'gap']] },
  // башня у воды
  pane(RIVER, '37.95,41.9 37.95,44', 'iron', D),
  slit(RIVER, '45.5,44.75 45.5,45.25'),
  slit(RIVER, '40.75,49.4 41.25,49.4'),
  { on: RIVER, tex: null, tint: '#4a4640', w: 5, see: true, pts: '44.55,39.35 44.75,39.55' },
  // занавеска Риша: взгляд не пускает, пройти можно
  { on: RIVER, tex: null, tint: '#3f6f73', w: 9, ft: 7, pass: true, pts: '41.85,42.2 41.75,43.4 41.95,44.6 41.75,45.8 41.9,46.9 41.8,47.8' },
  // рубка «Речной девы»
  {
    on: RIVER,
    tex: 'A:paths/shipwoodslim2',
    w: 14,
    ft: 8,
    closed: true,
    pts: G.CABIN,
    holes: [
      [46.05, 26.1, 0.85, 'wood'],
      [46.05, 28.9, 0.85, 'wood'],
      [45.2, 27.5, 0.8, 'glass'],
    ],
  },
]

const yard: WallRow[] = [
  solid(YARD, G.WEST_WALK),
  solid(YARD, G.NORTH_WALK),
  solid(YARD, box(17.8, 44, 26, 46)),
  { on: YARD, tex: STONE, w: 24, pts: '26,44 30,44 30,46 26,46' },
  // парапет площадки и спуска на пирс
  crest(YARD, '49.6,16.5 49.65,21.4'),
  { on: YARD, tex: STONE, w: 12, ft: 3, see: true, pts: '47.1,18.2 47.7,21.6' },

  // главная башня
  pane(YARD, '25.85,12.9 25.85,15.1', 'double', 2),
  slit(YARD, '16.75,8.5 17.25,8.5'),
  slit(YARD, '16.75,19.5 17.25,19.5'),
  slit(YARD, `${K.at(5.5, 222.5)} ${K.at(5.5, 227.5)}`),
  slit(YARD, `${K.at(5.5, 132.5)} ${K.at(5.5, 137.5)}`),
  inner(YARD, '15.95,10 15.95,18', [
    [15.95, 10.7, D, 'wood'],
    [15.95, 15, 1.2, 'gap'],
    [15.95, 17.2, D, 'wood'],
  ]),
  secret(YARD, '15.95,14.4 15.95,15.6'),
  inner(YARD, '8,14 15.95,14', [[13, 14, D, 'wood']]),
  inner(YARD, '13.9,14 13.9,16.05 15.95,16.05'),

  // ворота: створки на запад, решётка на восток
  pane(YARD, '9.95,37.9 9.95,40', 'double', 2),
  pane(YARD, '15.75,37.9 15.75,40', 'bars', 2),
  pane(YARD, '15.75,42.6 15.75,44', 'iron', D),
  slit(YARD, '12.65,40.5 13.15,40.5'),
  slit(YARD, '8.45,44.75 8.45,45.25'),
  slit(YARD, '12.65,49.4 13.15,49.4'),

  // северная башня
  pane(YARD, '42.05,12 42.05,13.9', 'iron', D),
  slit(YARD, '44.65,6.5 45.15,6.5'),
  slit(YARD, '49.3,10.7 49.3,11.2'),

  // часовня
  solid(YARD, G.CHAPEL, [
    [37.9, 15, 1.8, 'double'],
    [29.9, 17, D, 'iron'],
    [31.3, 18, 0.8, 'glass'],
    [36.3, 18, 0.8, 'glass'],
    [37.9, 12.9, 0.7, 'glass'],
    [37.9, 17.2, 0.7, 'glass'],
  ]),
  // баня, арсенал и казармы под одной крышей
  solid(YARD, G.BARRACKS, [
    [23.1, 24, D, 'iron'],
    [21.4, 24, 0.7, 'glass'],
    [26.5, 24, D, 'iron'],
    [25.2, 24, 0.7, 'glass'],
    [29.9, 29.3, D, 'iron'],
    [29.9, 25.6, 0.7, 'glass'],
    [29.9, 28.3, 0.6, 'glass'],
    [26.7, 32, 0.7, 'glass'],
    [19.9, 28.8, D, 'iron'],
  ]),
  inner(YARD, '23.9,24 23.9,32', [[23.9, 28.8, D, 'wood']]),
  inner(YARD, '19.9,28 23.9,28'),
  // конюшня
  solid(YARD, G.STABLE, [
    [21.9, 33.2, 1.8, 'double'],
    [21.9, 42.6, 1.8, 'double'],
  ]),
  ...[34, 36, 38, 40, 42].map((y): WallRow => ({ on: YARD, tex: 'B:walls/woodslim', w: 12, ft: 4, see: true, pts: `23.9,${y} 25.9,${y}` })),
]

const top: WallRow[] = [
  // парапеты
  crest(TOP, '12.2,20 12.2,36'),
  crest(TOP, '26,10.2 40.1,10.2'),
  crest(TOP, '18,45.8 30,45.8'),
  brink(TOP, '14,20 14,36'),
  brink(TOP, '26,12 40.1,12'),
  brink(TOP, '17.8,44 26,44'),
  crest(TOP, '49.6,16.5 49.65,34.3 48.9,35.6 47.4,34.2'),
  crest(TOP, '30,45.85 36.2,45.85'),

  // второй этаж главной башни
  ...[180, 216, 144].map((a) => slit(TOP, `${K.at(5.5, a - 2.5)} ${K.at(5.5, a + 2.5)}`)),
  ...['15.05,8.5 15.55,8.5', '17.05,8.5 17.55,8.5', '15.05,19.5 15.55,19.5', '17.05,19.5 17.55,19.5'].map((p) => slit(TOP, p)),
  pane(TOP, '12.4,19.6 13.7,19.6', 'iron', D),
  inner(TOP, '12,9 12,19', [
    [12, 10, 1.2, 'gap'],
    [12, 13.6, D, 'wood'],
  ]),
  secret(TOP, '12,9.4 12,10.6'),
  inner(TOP, '12,12.4 16.2,12.4 16.2,9', [[14.6, 12.4, D, 'wood']]),
  inner(TOP, '12,14.8 16.2,14.8 16.2,19', [[14.6, 14.8, D, 'wood']]),
  { on: TOP, tex: 'B:walls/roofcastle', w: 14, ft: 3, see: true, pts: HALL_RAIL },
  { on: TOP, tex: null, tint: '#4a4640', w: 6, ft: 3, see: true, pts: '18.2,11.15 20,11.15' },
  { on: TOP, tex: null, tint: '#4a4640', w: 6, ft: 3, see: true, pts: '18.2,16.85 20,16.85' },

  // верхняя сторожка: комната с воротами и башня
  {
    on: TOP,
    tex: STONE,
    w: 24,
    pts: '9.9,40.1 9.9,36.2 15.7,36.2 15.7,40.1',
    holes: [
      [12.95, 36.2, D, 'iron'],
      [9.9, 39, 0.6, 'glass'],
      [11, 36.2, 0.6, 'glass'],
      [14.9, 36.2, 0.6, 'glass'],
    ],
  },
  pane(TOP, '17.6,44.05 17.6,45.95', 'iron', D),
  slit(TOP, `${GATE.at(4.5, 92.5)} ${GATE.at(4.5, 97.5)}`),
  slit(TOP, `${GATE.at(4.5, 147.5)} ${GATE.at(4.5, 152.5)}`),

  // дыры-убийцы над проходом ворот
  ...[11.2, 12.9, 14.6].map((x) => drawn(TOP, `${x - 0.02},39.2 ${x + 0.02},39.2`, null, 28, '#15110e')),

  // крыши
  roofEdge(TOP, G.CHAPEL),
  roofEdge(TOP, G.BARRACKS),
  roofEdge(TOP, G.STABLE),
  roofEdge(TOP, G.NORTH_TOWER),
  crest(TOP, G.NORTH.ring(4.75), true),
  drawn(TOP, '30,15 37.8,15', 'B:paths/roof_tilesblue', 30),
  drawn(TOP, '20,28 29.8,28', 'B:paths/roof_tilesblue', 30),
  drawn(TOP, '23.9,32.1 23.9,43.8', 'B:paths/roof_wooddarkedge', 26),
]

export const WALLS: WallRow[] = [
  ...Object.entries(G.PIERS).flatMap(([on, xs]) => xs.map((pts): WallRow => ({ on, tex: STONE, w: 13, closed: true, pts }))),
  ...riverside,
  ...yard,
  ...top,
  // обрыв сверху: бровка и подножие
  ...HIGH.flatMap((on) => [
    ...G.RIMS.flatMap((pts): WallRow[] => [drawn(on, pts, CLIFF, 90, EARTH), brink(on, pts)]),
    ...[G.FOOT_EAST, `${G.FOOT_NORTH} 39.4,23.7 37.8,25 37,27`, G.SHORE_WALL.slice(G.SHORE_WALL.indexOf('37,27'))].map((pts) =>
      drawn(on, pts, ROCK, 34, '#7d7468'),
    ),
  ]),
  // крыша башни у воды
  ...HIGH.flatMap((on) => [roofEdge(on, G.WET_TOWER), crest(on, G.WET.ring(4.8), true)]),
  // борта «Речной девы», цепь через речные ворота
  ...ALL.flatMap((on): WallRow[] => [
    { ...drawn(on, G.HULL, 'A:paths/shipwood1', 20), closed: true, ft: on === RIVER ? 2 : 0 },
    drawn(on, on === RIVER ? '41,42.7 42.4,41.9 44.65,39.45 47.8,35' : '44.65,39.45 47.8,35', 'D:paths/chain_1a', 11),
    drawn(on, '45.6,23.3 48,21.9', 'A:paths/rope2', 8),
    drawn(on, '45.6,31.6 48,33', 'A:paths/rope2', 8),
  ]),
  ...FLIGHTS.flatMap(([on, pts, w]) => on.map((l) => drawn(l, pts, STEPS, w, '#cfc8bd'))),
]
