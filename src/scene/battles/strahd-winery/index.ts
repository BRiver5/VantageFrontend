/**
 * «Винный Волшебник» («Проклятие Страда», W1–W20): шесть кучек зараз идут из виноградника, в доме четверо друидов.
 * План – place.ts, обстановка – furniture.ts.
 */
import sheets from '../../../tools/quests/official/strahd.sheets.json'
import type { BattlePlan, Fighter } from '../plan'
import { box } from '../strahd-village/kit'
import { ITEMS } from './furniture'
import { BALCONY, CELLAR, COLS, GROUND, HATCH, NORTH, RAMP, ROOMS, ROWS, SPIRAL, UPPER, VOID, WALLS, WEST, wedge } from './place'

type XY = [number, number]
const pack = (name: string, at: XY[], from: number, more: Fighter[4]): Fighter[] =>
  at.map(([x, y], i): Fighter => [`${name} ${from + i}`, x, y, 'enemies', more])
/** кучка из пяти игольчатых зараз: сидят в лозе, мастер показывает их, когда герои подошли к дому */
const HEAP: XY[] = [
  [0, 0],
  [1.3, 0.5],
  [-1.2, 0.8],
  [0.2, 1.4],
  [1.4, 1.8],
]
const HEAPS: XY[] = [
  [-8.8, 3],
  [2.4, 13],
  [12.8, 14.6],
  [23, 7],
  [23.2, -8],
  [1.6, -8.4],
]
/** ветвистые заразы сидят в треснувшем чане; здесь – клетки, куда они вылезут по зову друидки */
const TWIGS: XY[] = [
  ...[4.5, 5.5, 6.5, 7.5, 8.5, 9.5, 10.5, 11.5].map((x): XY => [x, 4.55]),
  ...[5.55, 6.55].flatMap((y) => [1.5, 4, 9, 11.4].map((x): XY => [x, y])),
  ...[2.5, 3.5, 4.5, 5.5, 8.4, 9.4, 10.4, 11.4].map((x): XY => [x, 7.4]),
]
const druid = (label: string, x: number, y: number, on: string): Fighter => [label, x, y, 'enemies', { on, sheet: 'Друид' }]

const [WEST_UP, WEST_DOWN] = [wedge(SPIRAL, 180, 250), wedge(SPIRAL, 30, 100)]
const [EAST_UP, EAST_DOWN] = [wedge(RAMP, -60, 20), wedge(RAMP, 70, 145)]
const NOOK = box(7.1, 3.1, 0.8, 0.8)

const plan: BattlePlan = {
  title: 'Винный Волшебник',
  scene: { campaign: 'strahd', act: 5 },
  cols: COLS,
  rows: ROWS,
  offset: [-WEST, -NORTH],
  levels: [
    { id: CELLAR, name: 'Погреб', bottom_ft: -10, top_ft: 0 },
    { id: GROUND, name: 'Первый этаж', bottom_ft: 0, top_ft: 10 },
    { id: UPPER, name: 'Второй этаж', bottom_ft: 10, top_ft: 30 },
  ],
  darkness: 0.3,
  ground: ['I:patterns/normal/rock_3a', '#5b5560'],
  seed: 170,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: ITEMS,
  fighters: [
    ['Воин', 13.5, -7.6, 'party'],
    ['Плут', 14.7, -7.9, 'party'],
    ['Жрица', 13.6, -9.1, 'party'],
    ['Волшебник', 14.9, -9.4, 'party'],
    ...HEAPS.flatMap(([x, y], i) =>
      pack(
        'Игольчатая',
        HEAP.map(([a, b]): XY => [x + a, y + b]),
        i * 5 + 1,
        { sheet: 'Игольчатая зараза', hidden: true },
      ),
    ),
    // W9
    druid('Друидка у чанов', 3, 7.4, UPPER),
    ...pack('Ветвистая', TWIGS, 1, { sheet: 'Ветвистая зараза', hidden: true }),
    // вороны на балках: на героев не нападут, рвут ветвистых зараз
    ...[2.6, 4.9, 8.2, 10.4].map((x, i): Fighter => [`Рой воронов ${i + 1}`, x, 4.6, 'neutral', { on: UPPER, sheet: 'Рой воронов' }]),
    // W14
    druid('Друид в погребе', 9.95, 5.35, CELLAR),
    ...pack(
      'Из погреба',
      [
        [8.8, 5.35],
        [11.15, 5.35],
        [10.5, 4.5],
        [11.7, 4.5],
        [12.5, 5.5],
      ],
      1,
      { on: CELLAR, sheet: 'Игольчатая зараза' },
    ),
    // W16, W20
    druid('Друид с посохом', 14.9, 1.1, UPPER),
    druid('Друидка в маске', 1.45, 1.4, UPPER),
    ['Вьющаяся 1', 0.52, 2.45, 'enemies', { on: UPPER, sheet: 'Вьющаяся зараза' }],
    ['Вьющаяся 2', 1.5, 2.45, 'enemies', { on: UPPER, sheet: 'Вьющаяся зараза' }],
  ],
  sheets,
  // виток делает полный круг, поэтому вверх и вниз ведёт одно и то же место обоих этажей
  stairs: [
    ['Наверх, в коридор', WEST_UP, GROUND, UPPER],
    ['Вниз, на первый этаж', WEST_UP, UPPER, GROUND],
    ['Вниз, в погреб', WEST_DOWN, GROUND, CELLAR],
    ['Наверх, на первый этаж', WEST_DOWN, CELLAR, GROUND],
    ['Вверх по спуску', EAST_UP, GROUND, UPPER],
    ['Вниз по спуску', EAST_UP, UPPER, GROUND],
    ['Вниз по спуску, в погреб', EAST_DOWN, GROUND, CELLAR],
    ['Вверх по спуску, из погреба', EAST_DOWN, CELLAR, GROUND],
    ['Наверх, к спальням', NOOK, GROUND, UPPER],
    ['Вниз, к бочкам', NOOK, UPPER, GROUND],
    ['Наверх, на балкон', box(6.05, 6.1, 0.9, 0.85), GROUND, UPPER],
    ['Вниз, в зал', box(6.05, 5.05, 0.9, 0.8), UPPER, GROUND],
    ['Вниз, в погреб', box(8.15, 8.08, 0.8, 0.84), GROUND, CELLAR],
    ['Наверх, к стеклодуву', box(7.1, 8.08, 0.8, 0.84), CELLAR, GROUND],
    ['Прыжок в фургон', box(13.2, 2.2, 1.6, 1.6), UPPER, GROUND],
  ],
  exits: [
    { on: GROUND, at: '14.2,-13.1', label: 'Дорога', dir: 0 },
    { on: GROUND, at: '18.3,17', label: 'Холм Былого', dir: 180 },
    { on: UPPER, at: '12.6,0.65', label: 'Тайная дверь', dir: 270, secret: true },
    { on: CELLAR, at: '6.5,7.55', label: 'Тайная дверь', dir: 0, secret: true },
    { on: CELLAR, at: '6.5,3.7', label: 'Плесень', dir: 0, secret: true },
  ],
  open: [
    { lower: GROUND, upper: UPPER, hole: VOID, gallery: BALCONY },
    { lower: GROUND, upper: UPPER, hole: HATCH, gallery: '12.4,1.65 15.6,1.65 15.6,4.6 13,4.6 13,4 15,4 15,2 13,2 13,4.6 12.4,4.6' },
  ],
}
export default plan
