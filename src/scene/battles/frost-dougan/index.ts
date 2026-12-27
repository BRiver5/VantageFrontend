/**
 * Прорубь Дугана («Иней Морозной Девы», акт 2): южная окраина – последние дома, Двадцать камней Трууна, берег Красных Вод.
 * План книги – весь город в мелком масштабе; здесь его юго-западный угол, расстояния сжаты примерно втрое, чтобы дома
 * получились обычными, а между камнями можно было драться.
 */
import sheets from '../../../tools/quests/official/frost.sheets.json'
import { roofEdge, type BattlePlan, type Fighter, type Hole, type Pts, type RoomRow, type WallRow } from '../plan'
import { ITEMS } from './furniture'
import * as P from './place'

const ON = 'town'
const { blob, HOUSES, inside, join, outline, put, read, ribbon, smooth } = P
type House = P.House

const line = (pts: Pts, tint: string, w = 3, closed = false): WallRow => ({ on: ON, tex: null, tint, w, ft: 0, see: true, pass: true, closed, pts })
const trim = (tex: string, pts: Pts, w: number, tint?: string, closed = false): WallRow => ({ ...line(pts, '#fff', w, closed), tex, tint })

const F = {
  snow: 'S:terrain/ch_snow_base',
  trod: 'S:terrain/ch_snow_detail',
  path: 'S:terrain/ch_dirtdark_to_snow',
  ice: 'W:terrain/ice_texture',
  water: 'A:terrain/ch_bluewater_dark',
  boards: 'S:terrain/ch_dirty',
  roof: 'S:terrain/ch_snow_detail',
  slate: 'S:terrain/ch_stone_base',
}
const open = (name: string, pts: Pts, floor: string): RoomRow => [name, ON, pts, floor, 1, false]

/** половицы поперёк дома: сам рисунок пола с домом не повернуть */
const boards = (h: House): WallRow[] => {
  const n = Math.round(h.h / 0.62)
  return Array.from({ length: n - 1 }, (_, i) => {
    const y = -h.h / 2 + ((i + 1) * h.h) / n
    return line(inside(h, `${-h.w / 2},${y} ${h.w / 2},${y}`), '#3d2c22', 3)
  })
}
type Opening = [x: number, y: number, len: number, style: Hole[3], open?: boolean]
const house = (h: House, holes: Opening[], extra: WallRow[] = []): WallRow[] => [
  ...boards(h),
  ...extra,
  {
    on: ON,
    tex: 'I:walls/woodlog1c',
    w: 30,
    ft: 12,
    closed: true,
    pts: outline(h),
    holes: holes.map(([x, y, len, style, ajar]): Hole => [...put(h, x, y), len, style, ajar]),
  },
]
const inner = (h: House, pts: Pts, door?: Opening): WallRow => ({
  on: ON,
  tex: 'I:walls/wood2a',
  pts: inside(h, pts),
  holes: door && [[...put(h, door[0], door[1]), door[2], door[3]]],
})
const homely = (h: House, light = 0.45): RoomRow => [h.name, ON, outline(h), F.boards, light]

/** лунки рыбаков во льду */
const HOLES: P.XY[] = [
  [67.6, 37.6],
  [72.8, 33.4],
  [70.4, 45.6],
  [63.6, 50.6],
  [75.2, 41.4],
]
/** снег, наметённый на лёд */
const DRIFTS = [
  [66, 27, 3.2],
  [73.6, 31, 2.2],
  [64, 41.8, 3],
  [76, 37, 1.6],
  [69, 52, 3.4],
  [75.4, 48.6, 2.2],
  [62.6, 33.6, 1.8],
] as const
const LAKE = join(P.SHORE, '78,56')

const PATHS: [Pts, number][] = [
  ['30.4,0 30.6,4 30.2,8.4 31,12.6 31.2,17 29.6,21.6 26,26.4 22.4,31.6 19.6,36.6 18.8,40.4', 0.95],
  ['31,13 27.2,19.6 22.8,19.9', 0.7],
  ['31,12.6 34,14.8 38.6,17.6 42.4,21 46,23.6 50,25 55,25.8 60.6,26', 0.85],
  ['30.4,8.6 25,9.8 17,9.4 12.4,9', 0.7],
  ['34,14.8 35.6,14.4', 0.6],
  ['42.4,21 43.8,20.2 46,18.6', 0.6],
  ['50.8,13.8 57.6,15.8 63,14.6 66,14.2', 0.8],
]

const ROOMS: RoomRow[] = [
  open('Снег', '0,0 78,0 78,56 0,56', F.snow),
  open('Озеро Красные Воды', LAKE, F.ice),
  // голый лёд издали похож на воду, иней делает его светлым
  open('Иней на льду', LAKE, F.trod),
  ...DRIFTS.map(([x, y, r], i) => open('Снег на льду', blob(x, y, r, i), F.snow)),
  ...HOLES.map(([x, y], i) => open('Лунка', blob(x, y, 0.7, i), F.water)),
  ...HOLES.map(([x, y], i) => open('Тёмная вода', blob(x, y, 0.7, i), 'D:patterns/normal/Shadow60')),
  // холм с камнями истоптан
  open('Площадка у камня', blob(...P.HEART, 4.2, 2), F.trod),
  ...PATHS.map(([pts, half]) => open('Тропа', ribbon(pts, half, 0.14), F.path)),
  open('Настил', P.DECK, F.boards),
  open('Крыша рыбного склада', P.STORE, F.roof),
  ...[HOUSES.hilda, HOUSES.nets, HOUSES.shore, HOUSES.smoke, HOUSES.lane, HOUSES.west, HOUSES.shed].map((h) => homely(h)),
]

/** доски настила: вдоль склада поперёк хода, у берега под углом */
const planks = (from: Pts, to: Pts, n: number): WallRow[] => {
  const [[[a, b], [c, d]], [[e, f], [g, h]]] = [read(from), read(to)]
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n
    return line(P.write([[a + (c - a) * t, b + (d - b) * t] as P.XY, [e + (g - e) * t, f + (h - f) * t] as P.XY]), '#4a3a2c', 3)
  })
}

const WALLS: WallRow[] = [
  ...[P.write(read(P.SHORE).filter(([, y]) => y < 8.95)), P.write(read(P.SHORE).filter(([, y]) => y > 16.2))].map((pts) =>
    trim('E:paths/snow_edge_slim', pts, 26),
  ),
  ...HOLES.map(([x, y], i) => trim('S:paths/terrain_snow_edge', blob(x, y, 0.72, i), 20, undefined, true)),
  ...DRIFTS.map(([x, y, r], i) => trim('S:paths/terrain_snow_edge', blob(x, y, r, i), 14, undefined, true)),
  // складки снега, как на плане
  ...[
    '38.6,33 42,30.4 46,29.8 51,30.6 54.4,29',
    '39.8,43 43.6,41.2 47.6,42 51.6,46',
    '33.6,54.6 38,48.6 42.8,49.2',
    '1,14.6 4.6,15.8 9,14.8 13,16.4',
    '17.4,22 21.4,23.4 26,22.8',
  ].map((pts) => trim('S:paths/terrain_snow_edge', smooth(pts), 14)),
  // подножие холма и площадка наверху
  trim('S:paths/terrain_snow_edge', smooth('0,33.4 3,30.2 8,28.2 14,26.9 20,26.1 27,25.7 33,26.6 36.2,30 36.4,35.4 35,41 33,46.6 30.6,51.6 28.4,56'), 22),
  trim('S:paths/terrain_snow_edge', blob(...P.HEART, 6.4, 1), 18, undefined, true),

  // настил и причал
  ...planks('57.9,0 68.2,11', '60.6,0 69.3,9.4', 22),
  ...planks('69.3,9.4 65.1,14.4', '72.6,11.1 67.3,16.2', 9),
  ...planks('70.6,8.2 73,5.9', '73.3,10.4 75.7,8.2', 5),
  ...planks('74,5.5 78,5.2', '76.2,7.8 78,7.6', 6),
  line(P.DECK, '#33261d', 6, true),
  trim('D:paths/bridge_1c_path', P.PIER, 168),
  {
    on: ON,
    tex: 'I:walls/woodlog1c',
    w: 30,
    ft: 15,
    pts: '60.6,0 69.3,9.4 73,5.9 66.6,0',
  },
  roofEdge(ON, P.STORE),
  // конёк крыши
  line('63.6,0 71.15,7.65', '#5d6b80', 8),
  ...planks('60.6,0 69.3,9.4', '63.6,0 71.15,7.65', 14),
  ...planks('63.6,0 71.15,7.65', '66.6,0 73,5.9', 14),

  // дома
  ...house(
    HOUSES.hilda,
    [
      [2.6, 2.8, 1.4, 'wood'],
      [-2.4, 2.8, 1.2, 'glass'],
      [4.2, -0.8, 1.1, 'glass'],
    ],
    [inner(HOUSES.hilda, '-1.1,-2.8 -1.1,2.8', [-1.1, 1.3, 1.3, 'wood'])],
  ),
  ...house(HOUSES.nets, [
    [-0.6, 4.2, 1.4, 'wood'],
    [-3, -1.4, 1.2, 'glass'],
  ]),
  ...house(HOUSES.shore, [
    [-2.9, 1.8, 1.4, 'wood'],
    [2.9, -1.6, 1.2, 'glass'],
  ]),
  ...house(HOUSES.smoke, [[0.6, 2.4, 1.5, 'wood', true]]),
  ...house(HOUSES.lane, [
    [-3, 1.6, 1.4, 'wood'],
    [0.8, 3.8, 1.2, 'glass'],
  ]),
  ...house(HOUSES.west, [
    [3.5, 1.4, 1.4, 'wood'],
    [0.4, 4, 1.2, 'glass'],
  ]),
  ...house(HOUSES.shed, [[0, 1.6, 1.3, 'wood']]),
]

const local = (label: string, x: number, y: number, sheet = 'Обыватель'): Fighter => [label, x, y, 'neutral', { sheet }]
const FIGHTERS: Fighter[] = [
  ['Воин', 29.4, 2.4, 'party'],
  ['Плут', 31.4, 2.4, 'party'],
  ['Жрица', 29.6, 4, 'party'],
  ['Волшебник', 31.2, 4, 'party'],
  local('Эдгра Дурмут', 29, 12.4, 'Разведчик'),
  local('Хильда Дежарр', 26.4, 20.4),
  local('Местный 1', 32.8, 11.2),
  local('Местный 2', 29.2, 16.2),
  local('Местный 3', 33.2, 16.4),
  local('Ополченец', 27.9, 14, 'Воитель племени'),
  ...HOLES.map(([x, y], i) => local(`Рыбак ${i + 1}`, x + (i % 2 ? 1.2 : -1.2), y + 0.3)),
  ['Коран', 27.6, 26, 'enemies', { sheet: 'Полярный волк', size: 2 }],
  ['Канан', 4.6, 32, 'enemies', { sheet: 'Полярный волк', size: 2, hidden: true }],
]

const plan: BattlePlan = {
  title: 'Прорубь Дугана',
  scene: { campaign: 'frost', act: 2 },
  cols: 78,
  rows: 56,
  offset: [0, 0],
  levels: [{ id: ON, name: 'Окраина', bottom_ft: 0, top_ft: 15 }],
  darkness: 0.35,
  ground: [F.snow, '#ffffff'],
  seed: 1489,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [ON]: ITEMS },
  fighters: FIGHTERS,
  sheets,
  stairs: [],
  exits: [
    { on: ON, at: '30.4,0.9', label: 'В город', dir: 0 },
    { on: ON, at: '59.6,1', label: 'Дом спикера', dir: 315 },
    { on: ON, at: '1.2,25', label: 'В тундру', dir: 270 },
    { on: ON, at: '76.8,30', label: 'Красные Воды', dir: 90 },
    { on: ON, at: '9,27', label: 'Дом великана', dir: 270, secret: true },
  ],
}
export default plan
