/**
 * Застава дуэргаров («Иней Морозной Девы», акт 2): крепость-полумесяц в подножии Пирамиды Кельвина,
 * снежный склон с замёрзшим ручьём, бункер и туннель под ним. Уступы склона (−10…−40 футов) лежат на одном этаже.
 */
import sheets from '../../../tools/quests/official/frost.sheets.json'
import type { BattlePlan, Fighter, Pts, RoomRow, WallRow } from '../plan'
import { DEEP_ITEMS, POST_ITEMS } from './furniture'
import * as P from './place'

const POST = 'post'
const DEEP = 'deep'
const { back, box, G, gate, join, ribbon } = P

const masonry = (pts: Pts, holes?: WallRow['holes'], more: Partial<WallRow> = {}): WallRow => ({
  on: POST,
  tex: 'I:walls/stones1b',
  w: 28,
  tint: '#aebbcd',
  pts,
  holes,
  ...more,
})
const rock = (on: string, pts: Pts): WallRow => ({ on, tex: 'S:walls/rocks02', w: 30, tint: '#a9b4c6', pts })
const line = (on: string, pts: Pts, tint = '#3b4553', w = 4): WallRow => ({ on, tex: null, tint, w, ft: 0, see: true, pass: true, pts })
/** рисунок вдоль линии, сквозь который ходят и смотрят */
const trim = (tex: string, pts: Pts, w: number, tint?: string): WallRow => ({ ...line(POST, pts), tex, tint, w })
const steps = (x0: number, y0: number, x1: number, y1: number, n: number): WallRow[] =>
  Array.from({ length: n + 1 }, (_, i) => line(POST, `${x0 + ((x1 - x0) * i) / n},${y0} ${x0 + ((x1 - x0) * i) / n},${y1}`, '#2f3844', 5))
/** прутья поперёк окна шириной len с серединой (x, y); turn — направление стены */
const bars = (x: number, y: number, len: number, turn = 0): WallRow[] => {
  const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)]
  const n = Math.round(len / 0.24)
  return Array.from({ length: n }, (_, i) => {
    const k = ((i + 0.5) / n - 0.5) * len
    const [u, v] = [x + c * k, y + s * k]
    return line(POST, `${(u - s * 0.2).toFixed(2)},${(v + c * 0.2).toFixed(2)} ${(u + s * 0.2).toFixed(2)},${(v - c * 0.2).toFixed(2)}`, '#15181d', 5)
  })
}
/** уступ: тень ложится и на лёд, поэтому видно, что ручей тоже падает; камень у ручья прерывается */
const ledge = (pts: Pts): WallRow[] => [
  trim('D:paths/Doubleshadowpath2x605', pts, 90),
  ...P.offStream(pts).map((p) => trim('S:paths/terrain_stonecold_low2', back(p), 64, '#dfe9f7')),
]

const F = {
  snow: 'S:terrain/ch_snow_base',
  ice: 'W:terrain/ice_texture',
  slab: 'I:patterns/normal/stone_tiles_1e',
  flags: 'I:patterns/normal/stone_tiles_1b',
  mass: 'I:patterns/normal/stones_1c',
  pit: 'I:patterns/normal/bricks_1e',
  stone: 'W:terrain/ch_stone_detail',
}

const open = (name: string, pts: Pts, floor: string): RoomRow => [name, POST, pts, floor, 1, false]
const room = (name: string, pts: Pts, floor = F.slab, light = 0.4): RoomRow => [name, POST, pts, floor, light]
const deep = (name: string, pts: Pts, floor: string, light: number): RoomRow => [name, DEEP, pts, floor, light]

// яма под мостом: мост 20 на 20 футов, по бокам от него провал
const PIT = G([6.25, 0], [6.25, -3.9], [12.15, -3.9], [12.15, 0])
const GAP_N = G([6.3, -0.1], [6.3, -3.8], [7.05, -3.8], [7.05, -0.1])
const GAP_S = G([11.35, -0.1], [11.35, -3.8], [12.1, -3.8], [12.1, -0.1])
const BRIDGE = G([7.15, 0], [7.15, -3.95], [11.25, -3.95], [11.25, 0])

/** три клетки у северо-западной стены зала */
const CAGES = [0, 1, 2].map((i) => G([1.75 + i * 2.05, -7.15], [3.7 + i * 2.05, -7.15], [3.7 + i * 2.05, -5.2], [1.75 + i * 2.05, -5.2]))
const cage = (i: number): WallRow => ({
  on: POST,
  tex: null,
  tint: '#1d2127',
  w: 7,
  see: true,
  closed: true,
  pts: CAGES[i],
  holes: [[...gate(2.72 + i * 2.05, -5.2), 1.5, 'bars']],
})

const FACE_BAY = '32,6.3 38,6.3'
const [STREAM_L, STREAM_R] = ribbon(P.STREAM, 0.5, 0.06)
const [DRAIN_L, DRAIN_R] = ribbon(P.DRAIN, 0.92)
const [ICE_L, ICE_R] = ribbon(P.DRAIN, 0.6, 0.12)

const SLOPE = join('61,40', back(P.CLIFF_W), back(P.FACE_S), back(P.FACE_N), FACE_BAY, P.CLIFF_E)
const below = (edge: Pts): Pts => join(edge, edge === P.EDGE_30 ? '' : '61,40').trim()

const ROOMS: RoomRow[] = [
  open('Снежный склон', SLOPE, F.snow),
  ['Уступ −10 футов', POST, below(P.EDGE_10), F.snow, 0.86, false],
  ['Уступ −20 футов', POST, below(P.EDGE_20), F.snow, 0.72, false],
  ['Уступ −30 футов', POST, below(P.EDGE_30), F.snow, 0.58, false],
  open('Замёрзший ручей', join('24.1,7.3', STREAM_L, back(STREAM_R), '24.7,6.6'), F.ice),

  // толща крепости между лицом и комнатами
  room('Толща стены', join(G([0, 0], [16.2, 0]), '16.05,20 20,20 22,22 22,28 24.7,28', back(P.FACE_S), back(P.FACE_N), '30,6 30,4'), F.mass, 0.35),
  room('Главный зал', join(P.HALL_N, P.HALL_GATE, P.HALL_W, '6.05,0'), F.slab, 0.42),
  room('Яма: до дна 30 футов', PIT, F.pit, 0.12),
  room('Подъёмный мост', BRIDGE, F.pit, 0.4),
  ...CAGES.map((pts) => room('Клетка', pts, F.mass, 0.3)),
  room('Смотровая площадка', box(30, 0, 40, 6.3)),
  room('Лестница', box(40, 2, 44, 4), F.flags, 0.35),
  room('Оружейная', '44,0 50,0 50,4 48,4 48,4.4 50,5.2 50,8 44,8 44,5.2 46,4.4 46,4 44,4'),
  room('Узкий проход', box(0, 0, 12, 6), F.slab, 0.38),
  room('Коридор', box(2, 6, 4, 8), F.slab, 0.35),
  room('Покои командира', '0,8 6,8 6,11 4.9,12 1.1,12 0,11', F.flags, 0.42),
  room('Темница', '12,20 20,20 22,22 22,28 12,28', F.slab, 0.4),
  ...[20, 22, 26].map((y) => room('Камера', box(10.1, y, 12, y + 2), F.flags, 0.35)),
  ...[12, 14, 16, 18, 20].map((x) => room('Камера', box(x, 28, x + 2, 30), F.flags, 0.35)),
  room('Лестница', box(8, 24, 12, 26), F.flags, 0.35),
  room('Общая комната дуэргаров', box(0, 20, 8, 28)),
  ...[0, 4].flatMap((x) => [room('Спальня', box(x, 16.2, x + 4, 20), F.flags, 0.36), room('Спальня', box(x, 28, x + 4, 31.8), F.flags, 0.36)]),
  room('Бункер', P.BUNKER, F.flags, 0.42),

  deep('Туннель', box(46, 6.2, 48, 18.3), F.stone, 0.4),
  deep('Русло под горой', join(DRAIN_L, back(DRAIN_R)), F.stone, 0.4),
  deep('Замёрзший ручей', join(ICE_L, back(ICE_R)), F.ice, 0.45),
  deep('Дно ямы', PIT, F.stone, 0.35),
]

const loop = (x: number, y: number): [number, number, number, 'glass'] => [x, y, 0.6, 'glass']
const outer = (pts: Pts, holes?: WallRow['holes']) => masonry(pts, holes, { w: 36 })

const WALLS: WallRow[] = [
  // склон
  ...[P.EDGE_10, P.EDGE_20, P.EDGE_30].flatMap(ledge),
  trim('S:paths/terrain_stonecold_steep', P.CLIFF_TOP, 80, '#8d99ab'),
  trim('S:paths/terrain_snow_edge', STREAM_L, 16),
  trim('S:paths/terrain_snow_edge', STREAM_R, 16),
  rock(POST, P.CLIFF_W),
  rock(POST, P.CLIFF_E),

  // мост и яма
  trim('D:paths/Doubleshadowpath1x60', G([6.25, -3.9], [12.15, -3.9]), 40),
  line(POST, G([6.25, 0], [6.25, -3.9], [12.15, -3.9], [12.15, 0]), '#8b97a8', 6),
  trim('B:paths/Drawbridge_Path', G([9.2, 0], [9.2, -3.95]), 287),
  ...[7.4, 11].map((s) => trim('D:paths/chain_1a', G([s, -0.25], [s, -3.8]), 11)),

  // лестницы
  ...steps(40.2, 2, 43.8, 4, 8),
  ...steps(8.2, 24, 11.8, 26, 8),

  // лицо крепости
  outer(P.FACE_N),
  outer(P.FACE_S, [[21.9, 20.2, 1.6, 'glass']]),
  ...bars(21.9, 20.2, 1.5, 45),
  outer(
    FACE_BAY,
    [32.95, 35, 37.05].map((x) => [x, 6.3, 1.5, 'glass']),
  ),
  ...[32.95, 35, 37.05].flatMap((x) => bars(x, 6.3, 1.4)),

  // главный зал
  masonry(join('6.05,0', P.HALL_N), undefined),
  outer(P.HALL_GATE, [[...gate(9.2, 0), 3.2, 'double']]),
  masonry(P.HALL_W),
  cage(0),
  cage(1),
  cage(2),

  // смотровая площадка и оружейная
  masonry('30,6.3 30,0 34.2,0 34.2,0.8 35.8,0.8 35.8,0 40,0 40,2 44,2 44,0 50,0 50,4 48,4 48,4.4 50,5.2 50,8 44,8 44,5.2 46,4.4 46,4 40,4 40,6.3', [
    [30, 3, 1.5, 'iron'],
  ]),
  masonry('30,6.3 32,6.3'),
  masonry('38,6.3 40,6.3'),

  // узкий проход: в арках поднимаются шипы
  masonry('6.05,0 0,0 0,6 2,6 2,8'),
  masonry('4,8 4,6 6.05,6'),
  masonry(
    '6.05,0 6.05,6',
    [
      [6.05, 1.95, 1.3, 'bars', true],
      [6.05, 3.95, 1.3, 'bars', true],
    ],
    { w: 22 },
  ),
  masonry('0,8 6,8 6,11 4.9,12 1.1,12 0,11', [[3, 8, 1.4, 'iron']], { closed: true }),

  // темница; окно насквозь через толщу стены
  masonry(
    '12,20 20,20 22,22 22,28 12,28',
    [
      [15.05, 20, 1.4, 'iron'],
      [12, 21.1, 1.2, 'iron'],
      [12, 23, 1.2, 'iron'],
      [12, 25, 1.7, 'gap'],
      [12, 27, 1.2, 'iron'],
      [21, 21, 1.6, 'gap'],
      ...[13, 15, 17, 19, 21].map((x): [number, number, number, 'iron'] => [x, 28, 1.2, 'iron']),
    ],
    { closed: true },
  ),
  masonry('12,20 10.1,20 10.1,24 8,24', undefined, { w: 20 }),
  masonry('10.1,22 12,22', undefined, { w: 20 }),
  masonry('10.1,24 12,24', undefined, { w: 20 }),
  masonry('8,26 12,26', undefined, { w: 20 }),
  masonry('10.1,26 10.1,28 12,28', undefined, { w: 20 }),
  masonry('12,28 12,30 22,30 22,28', undefined, { w: 20 }),
  ...[14, 16, 18, 20].map((x) => masonry(`${x},28 ${x},30`, undefined, { w: 20 })),
  masonry('22,28 24.7,28'),
  masonry('20.45,20.45 21.35,19.65', undefined, { w: 14 }),
  masonry('21.55,21.55 22.45,20.75', undefined, { w: 14 }),

  // комнаты дуэргаров
  masonry(
    box(0, 20, 8, 28),
    [
      [2.6, 20, 1.4, 'iron'],
      [5.4, 20, 1.4, 'iron'],
      [2.6, 28, 1.4, 'iron', true],
      [5.4, 28, 1.4, 'iron', true],
      [8, 25, 1.7, 'gap'],
    ],
    { closed: true },
  ),
  masonry('0,20 0,16.2 8,16.2 8,20'),
  masonry('4,16.2 4,20', undefined, { w: 20 }),
  masonry('0,28 0,31.8 8,31.8 8,28'),
  masonry('4,28 4,31.8', undefined, { w: 20 }),

  // бункер
  masonry(P.BUNKER, [loop(44, 18.2), loop(44, 19.8), loop(44.65, 21.35), loop(45.9, 22), loop(47, 22), loop(48.1, 22), loop(49.35, 21.35), loop(50, 19.8)], {
    closed: true,
    w: 40,
    ft: 15,
  }),

  // под землёй
  { ...rock(DEEP, box(46, 6.2, 48, 18.3)), closed: true },
  rock(DEEP, DRAIN_L),
  rock(DEEP, DRAIN_R),
  { ...masonry(PIT, undefined, { closed: true }), on: DEEP },
  // устье: дальше дневной свет
  { on: DEEP, tex: 'S:paths/terrain_snow_edge', w: 30, pts: `${DRAIN_L.split(' ')[0]} ${DRAIN_R.split(' ')[0]}` },
  { on: DEEP, tex: null, tint: '#15181d', w: 8, pts: '24.55,8.4 25.75,7.1', holes: [[25.15, 7.75, 1.7, 'bars']] },
]

const at = (label: string, x: number, y: number, side: Fighter[3], sheet?: string, more: Partial<Fighter[4]> = {}): Fighter => [
  label,
  x,
  y,
  side,
  { on: POST, sheet, ...more },
]

const plan: BattlePlan = {
  title: 'Застава дуэргаров',
  scene: { campaign: 'frost', act: 2 },
  cols: 63,
  rows: 42,
  offset: [2, 2],
  levels: [
    { id: DEEP, name: 'Под землёй', bottom_ft: -20, top_ft: -10 },
    { id: POST, name: 'Застава', bottom_ft: 0, top_ft: 15 },
  ],
  // крепость в толще горы: её стены не должны бросать тень на скалу
  underground: true,
  darkness: 0.35,
  ground: ['W:terrain/ch_stone_detail', '#5d6675'],
  seed: 1489,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [POST]: POST_ITEMS, [DEEP]: DEEP_ITEMS },
  fighters: [
    at('Воин', 56, 23.7, 'party'),
    at('Плут', 57.2, 24, 'party'),
    at('Жрица', 56.4, 25, 'party'),
    at('Волшебник', 57.7, 25.3, 'party'),
    at('Бройк', 47, 20.6, 'enemies', 'Дуэргар'),
    at('Урфильд', 35, 5, 'enemies', 'Дуэргар'),
    at('Рувик', 1.2, 17.8, 'enemies', 'Дуэргар'),
    at('Скорн', 6.8, 17.8, 'enemies', 'Дуэргар'),
    at('Нильдар', 3, 10.9, 'enemies', 'Дуэргар повелитель разума'),
    at('Огр-зомби', ...gate(6.82, -6.17), 'enemies', 'Огр зомби', { size: 2 }),
    ...[13, 15, 17, 19, 21].map((x, i) => at(`Споровый ${i + 1}`, x, 29.1, 'enemies', 'Воитель племени споровый слуга', { hidden: true })),
  ],
  sheets,
  stairs: [
    ['Люк в туннель', box(46.5, 6.6, 47.5, 7.6), POST, DEEP],
    ['Наверх, в оружейную', box(46.5, 6.6, 47.5, 7.6), DEEP, POST],
    ['Люк в туннель', box(46.5, 16.9, 47.5, 17.9), POST, DEEP],
    ['Наверх, в бункер', box(46.5, 16.9, 47.5, 17.9), DEEP, POST],
    ['Водосток', box(25.3, 7.7, 26.3, 8.7), POST, DEEP],
    ['Наружу, на склон', box(25.3, 7.7, 26.3, 8.7), DEEP, POST],
    ['Колодец', box(22, 4.5, 23, 5.5), POST, DEEP],
    ['Наверх, в зал', box(22, 4.5, 23, 5.5), DEEP, POST],
    ['Упасть в яму', GAP_N, POST, DEEP, true],
    ['Упасть в яму', GAP_S, POST, DEEP, true],
    ['Вылезти из ямы', GAP_N, DEEP, POST],
    ['Вылезти из ямы', GAP_S, DEEP, POST],
  ],
  exits: [
    { on: POST, at: '59.8,25.6', label: 'К Каэр-Конигу', dir: 90 },
    { on: POST, at: '51.4,17.9', label: 'Тихий путь', dir: 315, secret: true },
    { on: POST, at: '1.4,5', label: 'Рычаг шипов', dir: 90, secret: true },
    { on: DEEP, at: '25.2,-1.1', label: 'Исток ручья', dir: 0 },
  ],
  open: [
    { lower: DEEP, upper: POST, hole: GAP_N, gallery: BRIDGE },
    { lower: DEEP, upper: POST, hole: GAP_S, gallery: BRIDGE },
  ],
}
export default plan
