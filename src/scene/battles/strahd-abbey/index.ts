/**
 * Аббатство Святой Марковии («Проклятие Страда», S6–S24): Аббат с невестой в главном зале, шестьдесят полукровок в восточном крыле.
 * План – place.ts, обстановка – furniture.ts.
 */
import sheets from '../../../tools/quests/official/strahd.sheets.json'
import type { BattlePlan, Fighter } from '../plan'
import { box } from '../strahd-village/kit'
import { ITEMS } from './furniture'
import { CELLAR, CELLS, COLS, GROUND, NORTH, OPEN, ROOMS, ROWS, SHEDS, UPPER, WALLS, WEST } from './place'

type XY = [number, number]
const who = (label: string, x: number, y: number, side: Fighter[3], sheet: string, on = GROUND, hidden = false): Fighter => [
  label,
  x,
  y,
  side,
  { on, sheet, ...(hidden && { hidden }) },
]
/** полукровки палаты: места от её левого верхнего угла */
const ward = (cell: keyof typeof CELLS, name: string, side: Fighter[3], at: XY[]): Fighter[] =>
  at.map(([x, y], i) => who(`${name} ${i + 1}`, CELLS[cell][0] + x, CELLS[cell][1] + y, side, 'Полукровка'))
const grid = (xs: number[], ys: number[]): XY[] => ys.flatMap((y) => xs.map((x): XY => [x, y]))
const ring = (n: number, r: number): XY[] =>
  Array.from({ length: n }, (_, i) => [2 + r * Math.cos((i * 2 * Math.PI) / n - 1.57), 2 + r * Math.sin((i * 2 * Math.PI) / n - 1.57)])
const FOUR = [0.55, 1.5, 2.45, 3.4]

const [HALL_UP, HALL_DOWN, WING_UP] = [box(9.15, 20.15, 1.7, 1.5), box(17.15, 20.15, 1.7, 1.5), box(29.15, 38.15, 1.7, 1.5)]

const plan: BattlePlan = {
  title: 'Аббатство Святой Марковии',
  scene: { campaign: 'strahd', act: 5 },
  cols: COLS,
  rows: ROWS,
  offset: [-WEST, -NORTH],
  levels: [
    { id: CELLAR, name: 'Погреб', bottom_ft: -20, top_ft: 0 },
    { id: GROUND, name: 'Двор и первый этаж', bottom_ft: 0, top_ft: 15 },
    { id: UPPER, name: 'Стена и верхний этаж', bottom_ft: 15, top_ft: 45 },
  ],
  darkness: 0.25,
  ground: ['I:patterns/normal/rock_3a', '#5b5560'],
  seed: 144,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: ITEMS,
  fighters: [
    ['Воин', 19.4, 1, 'party'],
    ['Плут', 20.7, 1.2, 'party'],
    ['Жрица', 19.2, -0.4, 'party'],
    ['Волшебник', 20.5, -0.3, 'party'],
    // S6, S9
    who('Отто Белвью', 17.3, 2.9, 'neutral', 'Полукровка'),
    who('Зигфрек Белвью', 22.1, 2.9, 'neutral', 'Полукровка'),
    ...(
      [
        [55.6, 37.6],
        [58.4, 37.4],
        [55.2, 39.4],
        [58.8, 39.2],
        [56, 40.7],
        [57.9, 40.4],
        [57, 36.8],
      ] as XY[]
    ).map(([x, y], i) => who(`Умертвие ${i + 1}`, x, y, 'enemies', 'Умертвие', GROUND, true)),
    // S12
    who('Мишка Белвью', 20.1, 33.1, 'enemies', 'Полукровка', GROUND, true),
    who('Марзена Белвью', 23.5, 37.9, 'neutral', 'Полукровка'),
    ...SHEDS.map(([[x, y, w, h]], i) => who(`На цепи ${i + 1}`, x + w / 2, y + h / 2, 'neutral', 'Полукровка')),
    // S13, S17, S19
    who('Аббат', 13, 19.5, 'neutral', 'Аббат'),
    who('Василика', 11.8, 19.5, 'neutral', 'Василика'),
    who('Кловин Белвью', 17, 16.8, 'neutral', 'Полукровка', UPPER),
    who('Эсмеральда д’Авенир', 34, 41.8, 'neutral', 'Эсмеральда д’Авенир', UPPER),
    // S15
    who('Голем-сторож', 44, 39, 'enemies', 'Мясной голем'),
    ...ward('a', 'Напуганный', 'neutral', [[0.55, 3.4], [0.6, 2.4], [1.5, 3.2]]), // prettier-ignore
    ...ward('b', 'Спорщик', 'neutral', [[1.2, 1.7], [2.2, 1.6], [1.4, 2.7], [2.4, 2.6]]), // prettier-ignore
    ...ward('b', 'Хихикает', 'neutral', [[2.3, 0.5]]),
    ...ward('c', 'Поющий', 'neutral', ring(7, 1.3)),
    ...ward('d', 'Голодный', 'enemies', grid([1, 2, 3], [1, 2, 3])),
    ...ward('e', 'Из толпы', 'neutral', grid(FOUR, FOUR)),
    ...ward('f', 'Плясун', 'neutral', ring(8, 1.4)),
    ...ward('g', 'Из яслей', 'neutral', [[0.55, 0.6], [1.6, 0.6], [2.6, 0.8], [0.6, 1.7], [1.7, 1.8], [2.8, 1.9], [1.7, 3], [2.7, 3.4], [3.45, 2.5], [0.6, 2.7]]), // prettier-ignore
    ...ward('h', 'В форте', 'neutral', [[2, 3.3], [3.2, 3.2]]), // prettier-ignore
    // S21
    ...(
      [
        [38.7, 37.6],
        [39.7, 39.4],
        [43.4, 36.7],
        [45.8, 36.7],
        [44.5, 39.5],
        [48.3, 39.6],
      ] as XY[]
    ).map(([x, y], i) => who(`Тень ${i + 1}`, x, y, 'enemies', 'Тень', UPPER, true)),
  ],
  sheets,
  stairs: [
    ['Наверх, на чердак', HALL_UP, GROUND, UPPER],
    ['Вниз, в главный зал', HALL_UP, UPPER, GROUND],
    ['Вниз, в винный погреб', HALL_DOWN, GROUND, CELLAR],
    ['Наверх, в главный зал', HALL_DOWN, CELLAR, GROUND],
    ['Наверх, в кабинет', WING_UP, GROUND, UPPER],
    ['Вниз, в прихожую', WING_UP, UPPER, GROUND],
  ],
  exits: [
    { on: GROUND, at: '-9.8,0.8', label: 'Вниз, в Крезк', dir: 270 },
    { on: GROUND, at: '20.1,34.6', label: '80 футов вниз', dir: 180, secret: true },
    { on: UPPER, at: '16.1,21.3', label: 'Круг из K78', dir: 0, secret: true },
  ],
  open: OPEN,
}
export default plan
