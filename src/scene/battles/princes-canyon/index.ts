/**
 * Долина Вздохов («Принцы Апокалипсиса», акт 3): весь каньон, V1–V9. Местность сжата примерно в восемь раз, см. land.ts.
 * Второй ярус – в 150 футах над дном: гнездо грифонов и вершина Воющего плато. Небо открыто, поэтому каждый ярус виден с другого.
 */
import sheets from '../../../tools/quests/official/princes.sheets.json'
import type { BattlePlan, Fighter } from '../plan'
import { ABOVE, BELOW } from './furniture'
import { FLOOR, HEIGHTS, OPEN, ROOMS, STAIRS, WALLS, px } from './land'

const spot = (x: number, y: number) => px(x, y).join(',')
type Spot = [x: number, y: number]
/** стая с одним листом: места в точках рисунка */
const pack = (label: string, sheet: string, spots: Spot[], size = 1, on = FLOOR): Fighter[] =>
  spots.map(([x, y], i) => [spots.length > 1 ? `${label} ${i + 1}` : label, ...px(x, y), 'enemies', { on, sheet, size }])
const lurk = ([label, x, y, side, more]: Fighter): Fighter => [label, x, y, side, { ...more, hidden: true }]

const FIGHTERS: Fighter[] = [
  ['Воин', ...px(240, 400), 'party'],
  ['Плут', ...px(216, 414), 'party'],
  ['Жрица', ...px(218, 382), 'party'],
  ['Волшебник', ...px(194, 394), 'party'],

  ...pack('Гигантский гриф', 'Гигантский гриф', [[580, 392]], 2),
  ...pack('Ястреб', 'Кровавый ястреб', [
    [505, 385],
    [520, 455],
    [590, 465],
    [655, 420],
    [690, 380],
    [600, 340],
  ]),
  ...pack('Ураган', 'Ураган', [
    [1258, 312],
    [1335, 255],
    [1370, 232],
  ]),
  // засада в камнях западного берега: вожак и трое гноллов
  ...pack('Вожак', 'Вожак стаи гноллов', [[160, 964]]).map(lurk),
  ...pack('Гнолл', 'Гнолл', [
    [144, 886],
    [186, 962],
    [222, 1021],
    [905, 1125],
    [1010, 1140],
    [1010, 1215],
    [920, 1235],
  ]).map((f, i) => (i < 3 ? lurk(f) : f)),
  ...pack('Гиена', 'Гиена', [
    [1060, 1155],
    [1062, 1275],
    [985, 1250],
    [885, 1210],
  ]),
  ...pack('Ааракокра', 'Ааракокра', [
    [640, 1400],
    [668, 1424],
    [640, 1440],
    [672, 1458],
    [608, 1435],
  ]),
  ...pack('Мантикора', 'Мантикора', [[1378, 1510]], 2),
  ...pack(
    'Грифон',
    'Грифон',
    [
      [160, 1230],
      [262, 1245],
    ],
    2,
    HEIGHTS,
  ),
]

const plan: BattlePlan = {
  title: 'Долина Вздохов',
  scene: { campaign: 'princes', act: 3 },
  cols: 79,
  rows: 97,
  offset: [-2, -3],
  levels: [
    { id: FLOOR, name: 'Дно каньона', bottom_ft: 0, top_ft: 150 },
    { id: HEIGHTS, name: 'Кручи', bottom_ft: 150, top_ft: 400 },
  ],
  darkness: 0,
  // верх каньона, в сотнях футов над рекой
  ground: ['N:terrain/ch_stone_detail', '#d8c6a4'],
  seed: 54,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [FLOOR]: BELOW, [HEIGHTS]: ABOVE },
  fighters: FIGHTERS,
  sheets,
  stairs: STAIRS,
  open: OPEN,
  exits: [
    { on: FLOOR, at: spot(150, 358), label: 'К Шпилю', dir: 315 },
    { on: FLOOR, at: spot(560, 90), label: 'На север', dir: 0 },
    { on: FLOOR, at: spot(1402, 208), label: 'В храм', dir: 180 },
    { on: FLOOR, at: spot(690, 1775), label: 'Вниз по реке', dir: 180 },
  ],
}
export default plan
