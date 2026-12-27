/**
 * Пиковый Камень («Принцы Апокалипсиса», акт 1): овраг, вход и вся пещера некроманта, L1–L6.
 * Второй этаж – два уступа: над входом в пещеру с охраной ждут зомби с ящиком камней, над мастерской у смотровой щели – рычаг.
 */
import sheets from '../../../tools/quests/official/princes.sheets.json'
import type { BattlePlan, Fighter, Pts, RoomRow, WallRow } from '../plan'
import * as C from './cave'
import { CAVES, LEDGES } from './furniture'

const CAVE = 'caves'
const LEDGE = 'ledges'
const { join, back } = C

/** край скалы: слоистый камень, а не кладка */
const STONE = 'N:paths/SEASON_rock_3'
const rock = (on: string, pts: Pts, closed = false): WallRow => ({ on, tex: STONE, w: 44, closed, pts, tint: '#a39a90' })
/** рисунок на полу: ничему не мешает */
const drawn = (on: string, pts: Pts, tex: string | null, w: number, tint?: string): WallRow => ({ on, tex, w, tint, ft: 0, see: true, pass: true, pts })

const CLIFF_ART = 'N:paths/SEASON_rock_4'
const SLATE = '#b0a496'

const FLOOR = {
  valley: join(C.CLIFF, C.LIP, '-1,89'),
  entrance: join(C.L1_WEST, C.L1_EAST),
  creep: join(C.CREEP_WEST, C.CREEP_EAST),
  guards: join(C.L2_SOUTH, C.L2_NORTH, C.L2_EAST),
  hall: join(C.HALL_LOW, C.HALL_TOP),
  stage: join(C.L4_LOW, C.L4_WEST, C.L4_NORTH),
  trap: join(C.TRAP_SOUTH, C.TRAP, C.TRAP_NORTH),
  pass: join(C.PASS_LOW, C.PASS_TOP),
  shop: join(C.L5_WEST, C.L5_EAST, C.STAIR_OUT, C.LEDGE_END, C.L5_LOW),
  west: C.WEST_FLOOR,
}
/** ступени и площадка наверху */
const STAIR = join(C.STAIR_OUT, C.LEDGE_END, back(C.RAIL))
const LANDING: Pts = '12.3,34.2 13.2,34.9 13.8,35.1 14,36.3 12.1,36.3 11,35.1'
const OVER_CREEP: Pts = '43.7,59.3 46.1,59.3 45.9,60.6 45.8,62.1 43.9,62.1 43.7,60.6'

/** карниз вдоль стены: по приставной лестнице на него влезают снизу. В книге подъёма нет, только сам уступ */
const SHELF_EDGE: Pts = '41.5,57.55 41.9,56.7 43.1,56.6 43.7,57.4 43.9,59.3'
const SHELF = join('43.7,59.3 42.7,58.6 42.1,57.7', SHELF_EDGE)
const SHELF_LINE: Pts = '43.7,59.3 42.7,58.6 42.1,57.7 41.5,57.55 41.9,56.7 43.1,56.6 43.7,57.4 43.9,59.3'
const LADDER: Pts = '42.2,56.8 43.2,56.8 43.2,57.7 42.2,57.7'
/** начала проходов, видные сверху, и чем они кончаются */
const MOUTHS: Pts[] = [
  '39.62,54.35 37.89,54.32 36.62,52.32 39.5,52.65 40.3,52.2 40.1,54.5',
  '49.6,52.1 52,51.9 51.7,53.3 50.4,53.9',
  '9.24,54.88 10.25,56.66 11.28,54.9 10.21,53.28 10.1,52.2',
  '10,9.5 11.7,9.9 12.8,9.3 13.3,11.7 11.5,11.8 10.1,12.6',
]
const DARK_ENDS: Pts[] = ['37.89,54.32 36.62,52.32', '52,51.9 51.7,53.3', '10.25,56.66 11.28,54.9', '12.8,9.3 13.3,11.7']

/** та же ломаная, сдвинутая в скалу (влево по ходу) на d клеток */
const beside = (pts: Pts, d: number): Pts => {
  const all = pts.split(' ').map((p) => p.split(',').map(Number))
  const normal = (i: number) => {
    const [a, b] = [all[i], all[i + 1]]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    return [(b[1] - a[1]) / len, (a[0] - b[0]) / len]
  }
  return all
    .map(([x, y], i) => {
      const [p, q] = [normal(Math.max(0, i - 1)), normal(Math.min(all.length - 2, i))]
      const k = d / Math.max(0.6, 1 + p[0] * q[0] + p[1] * q[1])
      return `${(x + (p[0] + q[0]) * k).toFixed(2)},${(y + (p[1] + q[1]) * k).toFixed(2)}`
    })
    .join(' ')
}

/** драпировка по кругу кабинета, складками; вход с запада открыт, на севере за ней убежище */
const DRAPE = '39.7,9.7 40.5,8.4 42.3,7.2 44.5,7.4 46.2,7.3 47.3,8.7 47.7,10.6 47.3,12.4 45.9,13 44.2,13.1 43,14 41.5,14.6 40.4,14.7 39.6,13.9'
const folds = (pts: Pts): Pts =>
  pts
    .split(' ')
    .map((p) => p.split(',').map(Number))
    .flatMap(([x, y], i, all) => {
      const next = all[i + 1]
      if (!next) return [`${x},${y}`]
      const len = Math.hypot(next[0] - x, next[1] - y)
      const n = Math.round(len * 3)
      return Array.from({ length: n }, (_, k) => {
        const side = k % 2 ? 0.09 : -0.09
        return `${(x + ((next[0] - x) * k) / n + ((next[1] - y) / len) * side).toFixed(2)},${(y + ((next[1] - y) * k) / n - ((next[0] - x) / len) * side).toFixed(2)}`
      })
    })
    .join(' ')

const WALLS: WallRow[] = [
  // скала над оврагом и по бокам входа идёт по самой стене: сдвиг меньше половины ширины, поэтому щели нет
  drawn(CAVE, beside(join(C.CLIFF, C.L1_WEST), 0.72), CLIFF_ART, 120, SLATE),
  drawn(CAVE, beside(join(C.L1_EAST, C.LIP), 0.72), CLIFF_ART, 120, SLATE),
  rock(
    CAVE,
    join(
      C.CLIFF,
      C.L1_WEST,
      C.CREEP_WEST,
      C.L2_SOUTH,
      C.HALL_LOW,
      C.L4_LOW,
      C.PASS_LOW,
      C.L5_WEST,
      C.WEST_TOP,
      C.L6,
      C.WEST_LOW,
      C.L5_EAST,
      C.STAIR_OUT,
      C.LEDGE_END,
      C.L5_LOW,
      C.PASS_TOP,
      C.L4_WEST,
      C.TRAP_SOUTH,
      C.TRAP,
      C.TRAP_NORTH,
      C.L4_NORTH,
      C.HALL_TOP,
      C.L2_NORTH,
      C.L3,
      C.L2_EAST,
      C.CREEP_EAST,
      C.L1_EAST,
      C.LIP,
    ),
  ),
  rock(CAVE, C.ISLE_SMALL, true),
  rock(CAVE, C.ISLE_BIG, true),
  // каменная плита-верстак: по пояс, за ней стоит охрана
  { on: CAVE, tex: null, tint: '#5d5850', w: 8, ft: 3, see: true, closed: true, pts: C.SLAB },
  // край уступа над головой
  drawn(CAVE, '43.7,59.3 46.1,59.3', null, 5, '#2f2924'),
  { on: CAVE, tex: null, tint: '#4a2358', w: 22, ft: 20, pass: true, pts: folds(DRAPE) },
  // знак над сферой: вертикальный зрачок
  { ...drawn(CAVE, '43.5,7.9 43.75,8.3 43.85,8.7 43.75,9.1 43.5,9.5 43.25,9.1 43.15,8.7 43.25,8.3', null, 6, '#0d0812'), closed: true },
  drawn(CAVE, '43.5,8.1 43.5,9.3', null, 15, '#0d0812'),

  ...[CAVE, LEDGE].flatMap((on): WallRow[] => [
    drawn(on, C.FLIGHT, 'B:paths/stairsdark2', 112),
    { on, tex: null, tint: '#5d5850', w: 8, ft: 3, see: true, pts: C.RAIL },
  ]),

  // уступы: стены тех же пещер выше проходов; начало каждого прохода видно, дальше темно
  rock(LEDGE, join(C.CREEP_WEST, C.L2_SOUTH, '37.89,54.32')),
  rock(LEDGE, join('36.62,52.32 39.5,52.65', C.L2_NORTH, '52,51.9')),
  rock(LEDGE, join('51.7,53.3', C.L2_EAST, C.CREEP_EAST, '43.9,62.1')),
  rock(LEDGE, join('10.25,56.66', C.L5_WEST, '11.7,9.9 12.8,9.3')),
  rock(
    LEDGE,
    join(
      '13.3,11.7 11.5,11.8',
      C.L5_EAST,
      C.STAIR_OUT,
      '14.4,33.8 15.5,33 17.1,33.3 18,34.3 17.7,35.5 17.62,36.12 15.8,36.3',
      back(C.LEDGE_END).split(' ').slice(1, 2).join(' '),
      C.L5_LOW,
      '10.21,53.28 11.28,54.9',
    ),
  ),
  ...DARK_ENDS.map((pts): WallRow => ({ on: LEDGE, tex: null, tint: '#141016', w: 12, pts })),
  drawn(LEDGE, '43.9,59.3 46.1,59.3', null, 8, '#4a423a'),
  drawn(LEDGE, SHELF_EDGE, null, 8, '#4a423a'),
  // смотровая щель: видно, но не пролезть
  { on: LEDGE, tex: null, tint: '#6f6a62', w: 8, ft: 5, see: true, pts: '13.8,35.1 14,36.3' },
]

const F = {
  cave: 'N:terrain/ch_stone_base',
  rough: 'N:terrain/ch_stone_detail',
  slab: 'I:patterns/normal/concrete_1d',
  dim: 'S:terrain/ch_dirtdark_detail',
}
const DIM = 0.55
const room = (name: string, on: string, pts: Pts, floor: string, light = DIM): RoomRow => [name, on, pts, floor, light]
/** пол далеко внизу: камень под двумя слоями тени, чтобы уступ был светлее */
const below = (name: string, pts: Pts): RoomRow[] => [F.rough, F.dim, F.dim].map((floor) => room(name, LEDGE, pts, floor, 0.8))

const ROOMS: RoomRow[] = [
  ['Овраг', CAVE, FLOOR.valley, 'N:terrain/ch_grass_base', 1, false],
  [
    'Тропа',
    CAVE,
    '14.5,89 16.5,85.6 20.5,82.4 25,79.6 30,78.6 35,80.2 38.6,80.4 41.6,79.8 41,81.7 38,82.6 34.6,82.2 30.4,80.8 26.2,81.8 22,84.6 18.6,87.4 17.6,89',
    'N:terrain/ch_dirty',
    1,
    false,
  ],
  room('Вход в пещеру', CAVE, FLOOR.entrance, F.cave, 0.9),
  room('Лаз', CAVE, FLOOR.creep, F.cave, 0.65),
  room('Пещера с охраной', CAVE, FLOOR.guards, F.cave),
  room('Пещера с трупами', CAVE, C.L3, F.rough, 0.4),
  room('Проход', CAVE, FLOOR.hall, F.rough),
  room('Танцующие мертвецы', CAVE, FLOOR.stage, F.cave),
  room('Проход к сундукам', CAVE, FLOOR.trap, F.rough),
  room('Проход', CAVE, FLOOR.pass, F.rough),
  room('Мастерская', CAVE, FLOOR.shop, F.cave, 0.5),
  room('Каменная плита', CAVE, C.SLAB, F.slab, 0.5),
  room('Лестница', CAVE, STAIR, F.rough, 0.5),
  // площадка высоко над полом: внизу она темнее, прохода к сундукам с неё нет, только щель
  room('Площадка у щели', CAVE, LANDING, F.dim, 0.5),
  room('Развилка', CAVE, FLOOR.west, F.rough),
  room('Кабинет', CAVE, C.L6, F.cave),

  ...below('Пещера внизу', FLOOR.guards),
  ...below('Мастерская внизу', FLOOR.shop),
  ...below('Сундуки внизу', C.TRAP),
  ...MOUTHS.flatMap((pts) => [...below('Проход внизу', pts), room('Проход внизу', LEDGE, pts, F.dim, 0.8)]),
  room('Каменная плита внизу', LEDGE, C.SLAB, F.slab, 0.8),
  room('Каменная плита внизу', LEDGE, C.SLAB, F.dim, 0.8),
  room('Лестница', LEDGE, STAIR, F.rough, 0.9),
  room('Площадка у щели', LEDGE, LANDING, F.cave, 1),
  room('Уступ над входом', LEDGE, OVER_CREEP, F.cave, 1),
  room('Карниз', LEDGE, SHELF, F.cave, 1),
]

const FIGHTERS: Fighter[] = [
  ['Воин', 35.5, 81.5, 'party'],
  ['Плут', 34.5, 82.5, 'party'],
  ['Жрица', 33.5, 81.5, 'party'],
  ['Волшебник', 32.5, 82.5, 'party'],
  // встанет, если его тронуть
  ['Мертвец', 44.8, 63.1, 'enemies', { sheet: 'Зомби' }],
  ['Зомби 1', 44.4, 60.9, 'enemies', { on: LEDGE, sheet: 'Зомби', hidden: true }],
  ['Зомби 2', 45.3, 60.9, 'enemies', { on: LEDGE, sheet: 'Зомби', hidden: true }],
  ['Скелет 1', 56.4, 46.7, 'enemies', { sheet: 'Скелет', size: 0.8 }],
  ['Скелет 2', 57.2, 49.5, 'enemies', { sheet: 'Скелет', size: 0.8 }],
  ['Скелет 3', 54.4, 48.5, 'enemies', { sheet: 'Скелет', size: 0.8 }],
  ['Медведь', 24.5, 53.2, 'enemies', { sheet: 'Зомби' }],
  ['Дама', 26.1, 53.4, 'enemies', { sheet: 'Зомби' }],
  ['Шут', 25.3, 55.2, 'enemies', { sheet: 'Зомби' }],
  ['Зомби с иглой', 7, 44.2, 'enemies', { sheet: 'Зомби' }],
  ['Рука 1', 9.7, 45.7, 'enemies', { sheet: 'Ползающая рука', size: 0.5, hidden: true }],
  ['Рука 2', 9.8, 47.7, 'enemies', { sheet: 'Ползающая рука', size: 0.5, hidden: true }],
  ['Рука 3', 9.7, 49.8, 'enemies', { sheet: 'Ползающая рука', size: 0.5, hidden: true }],
  ['Рука 4', 4.2, 47, 'enemies', { sheet: 'Ползающая рука', size: 0.5, hidden: true }],
  ['Рука 5', 5.4, 48.8, 'enemies', { sheet: 'Ползающая рука', size: 0.5, hidden: true }],
  ['Орейот', 4.4, 21.6, 'enemies', { sheet: 'Орейот' }],
  ['Скелет 4', 2.6, 23.2, 'enemies', { sheet: 'Скелет' }],
  ['Скелет 5', 4.4, 23.2, 'enemies', { sheet: 'Скелет' }],
  ['Скелет 6', 6.2, 23.2, 'enemies', { sheet: 'Скелет' }],
  ['Скелет 7', 8.4, 24, 'enemies', { sheet: 'Скелет' }],
]

const plan: BattlePlan = {
  title: 'Пиковый Камень',
  scene: { campaign: 'princes', act: 1 },
  cols: 62,
  rows: 89,
  offset: [1, 0],
  levels: [
    { id: CAVE, name: 'Пещеры', bottom_ft: 0, top_ft: 10 },
    { id: LEDGE, name: 'Уступы', bottom_ft: 10, top_ft: 40 },
  ],
  underground: true,
  darkness: 0.35,
  ground: ['I:patterns/normal/rock_3a', '#5b5560'],
  seed: 1491,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [CAVE]: CAVES, [LEDGE]: LEDGES },
  fighters: FIGHTERS,
  sheets,
  stairs: [
    ['Наверх, к смотровой щели', '10.9,33.6 12.3,33.6 12.3,34.6 10.9,34.6', CAVE, LEDGE],
    ['Вниз, в мастерскую', '14,24.7 15.6,25.6 14.6,26.6 13.4,25.6', LEDGE, CAVE],
    ['Наверх, на уступ', LADDER, CAVE, LEDGE],
    ['Вниз, в пещеру с охраной', LADDER, LEDGE, CAVE],
    ['Прыжок с уступа', '43.9,58.2 45.9,58.2 45.9,59.2 43.9,59.2', LEDGE, CAVE],
  ],
  exits: [
    { on: CAVE, at: '0.4,77', label: 'Овраг', dir: 270 },
    { on: CAVE, at: '16.4,87.9', label: 'Тропа', dir: 180 },
    { on: CAVE, at: '44.9,57.9', label: 'Ящик камней', dir: 180, secret: true },
    { on: CAVE, at: '16.2,34.1', label: 'Камни сверху', dir: 0, secret: true },
  ],
  open: [
    { lower: CAVE, upper: LEDGE, hole: FLOOR.guards, gallery: join('43.9,62.1 43.7,60.6', SHELF_LINE, '46.1,59.3 45.9,60.6 45.8,62.1') },
    { lower: CAVE, upper: LEDGE, hole: FLOOR.shop, gallery: STAIR },
    { lower: CAVE, upper: LEDGE, hole: C.TRAP, gallery: '0,0 0,0.1 0.1,0' },
  ],
}
export default plan
