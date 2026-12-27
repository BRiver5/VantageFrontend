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
  // обрыв над оврагом: слоистый камень за линией стены
  drawn(
    CAVE,
    '-1,62.7 2,63.1 3.4,61.2 6.2,60.5 8.2,61.6 10.4,62.7 14.4,63.9 19.5,63.2 22.3,63.8 23.6,65.6 24.3,67.4 25.9,67.8 27.8,69.8 30.2,72.7 31.7,72.9 35.4,72.3 37.5,74 38.7,75.9 40.3,77.3 41.6,77.6',
    CLIFF_ART,
    140,
    SLATE,
  ),
  // борта входа – той же породы
  drawn(CAVE, '41.8,77.1 42.6,76 42.9,73.6 43.3,70.9 42.5,69.1 43.1,66.3 43.1,62.2', CLIFF_ART, 110, SLATE),
  drawn(
    CAVE,
    '46.8,62.5 47.3,65.6 48.8,66.9 49,69.6 48.6,72.2 50,73.2 51.7,75.8 51.9,77.2 51.3,79 52,80.3 50.8,82.2 47.4,84.3 45.9,85.2 44.3,84.2 41.6,83.6 42.1,87 42.1,89',
    CLIFF_ART,
    110,
    SLATE,
  ),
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

  // уступы: стены тех же пещер выше проходов
  rock(LEDGE, join(C.L2_SOUTH, C.L2_NORTH, C.L2_EAST, C.CREEP_EAST, C.CREEP_WEST), true),
  drawn(LEDGE, '43.7,59.3 46.1,59.3', null, 8, '#4a423a'),
  rock(
    LEDGE,
    join(
      C.L5_WEST,
      C.L5_EAST,
      C.STAIR_OUT,
      '14.1,35.1 14.4,33.8 15.5,33 17.1,33.3 18,34.3 17.7,35.5 17.4,36.3 15.9,36.3 14.4,36.1',
      back(C.LEDGE_END).split(' ').slice(1, 2).join(' '),
      C.L5_LOW,
    ),
    true,
  ),
  // смотровая щель: видно, но не пролезть
  { on: LEDGE, tex: null, tint: '#6f6a62', w: 8, ft: 5, see: true, pts: '13.95,35.1 14.2,36.2' },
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
  room('Развилка', CAVE, FLOOR.west, F.rough),
  room('Кабинет', CAVE, C.L6, F.cave),

  ...below('Пещера внизу', FLOOR.guards),
  ...below('Мастерская внизу', FLOOR.shop),
  ...below('Сундуки внизу', C.TRAP),
  room('Каменная плита внизу', LEDGE, C.SLAB, F.slab, 0.8),
  room('Каменная плита внизу', LEDGE, C.SLAB, F.dim, 0.8),
  room('Лестница', LEDGE, STAIR, F.rough, 0.9),
  room('Площадка у щели', LEDGE, LANDING, F.cave, 1),
  room('Уступ над входом', LEDGE, OVER_CREEP, F.cave, 1),
]

const FIGHTERS: Fighter[] = [
  ['Воин', 35.5, 81.5, 'party'],
  ['Плут', 34.5, 82.5, 'party'],
  ['Жрица', 33.5, 81.5, 'party'],
  ['Волшебник', 32.5, 82.5, 'party'],
  // встанет, если его тронуть
  ['Мертвец', 44.8, 63.1, 'enemies', { sheet: 'Зомби' }],
  ['Зомби 1', 44.4, 60.9, 'enemies', { on: LEDGE, sheet: 'Зомби' }],
  ['Зомби 2', 45.3, 60.9, 'enemies', { on: LEDGE, sheet: 'Зомби' }],
  ['Скелет 1', 56.4, 46.7, 'enemies', { sheet: 'Скелет', size: 0.8 }],
  ['Скелет 2', 57.2, 49.5, 'enemies', { sheet: 'Скелет', size: 0.8 }],
  ['Скелет 3', 54.4, 48.5, 'enemies', { sheet: 'Скелет', size: 0.8 }],
  ['Медведь', 24.5, 53.2, 'enemies', { sheet: 'Зомби' }],
  ['Дама', 26.1, 53.4, 'enemies', { sheet: 'Зомби' }],
  ['Шут', 25.3, 55.2, 'enemies', { sheet: 'Зомби' }],
  ['Зомби с иглой', 7, 44.2, 'enemies', { sheet: 'Зомби' }],
  ['Рука 1', 9.7, 45.7, 'enemies', { sheet: 'Ползающая рука', size: 0.5 }],
  ['Рука 2', 9.8, 47.7, 'enemies', { sheet: 'Ползающая рука', size: 0.5 }],
  ['Рука 3', 9.7, 49.8, 'enemies', { sheet: 'Ползающая рука', size: 0.5 }],
  ['Рука 4', 4.2, 47, 'enemies', { sheet: 'Ползающая рука', size: 0.5 }],
  ['Рука 5', 5.4, 48.8, 'enemies', { sheet: 'Ползающая рука', size: 0.5 }],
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
    ['Прыжок с уступа', '43.9,58.2 45.9,58.2 45.9,59.2 43.9,59.2', LEDGE, CAVE],
  ],
  exits: [
    { on: CAVE, at: '0.4,77', label: 'Овраг', dir: 270 },
    { on: CAVE, at: '16.4,87.9', label: 'Тропа', dir: 180 },
    { on: CAVE, at: '44.9,57.9', label: 'Ящик камней', dir: 180, secret: true },
    { on: CAVE, at: '16.2,34.1', label: 'Камни сверху', dir: 0, secret: true },
  ],
  open: [
    { lower: CAVE, upper: LEDGE, hole: FLOOR.guards, gallery: OVER_CREEP },
    { lower: CAVE, upper: LEDGE, hole: FLOOR.shop, gallery: STAIR },
    { lower: CAVE, upper: LEDGE, hole: C.TRAP, gallery: '0,0 0,0.1 0.1,0' },
  ],
}
export default plan
