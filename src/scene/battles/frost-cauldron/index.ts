/**
 * Пещеры Котла («Иней Морозной Девы», акт 1): логово озёрной карги в утёсе у озера Лак Диннешер.
 * Внизу замёрзшая река, водопад, источник, пещера с костями и котёл; в 20–30 футах над льдом три зева,
 * логово волка, рисунки, колонны, старый лагерь и мост через ущелье. Клетка плана книги — 10 футов, здесь 5.
 */
import sheets from '../../../tools/quests/official/frost.sheets.json'
import type { BattlePlan, Pts, RoomRow, WallRow } from '../plan'
import { LOW_ITEMS, UP_ITEMS } from './furniture'
import * as R from './rock'

const LOW = 'low'
const UP = 'up'
const { join, back } = R

const rock = (on: string, pts: Pts, closed = false): WallRow => ({ on, tex: 'S:walls/rocks02', w: 30, closed, pts })
/** линия на полу: край льда, ступени, рисунок. Видно всем, никому не мешает */
const line = (on: string, pts: Pts, tint = '#6d7f92', w = 4): WallRow => ({ on, tex: null, tint, w, ft: 0, see: true, pass: true, pts })
/** ступени от кромки a до кромки b: по n линий */
const steps = (a: Pts, b: Pts, n: number): WallRow[] => {
  const [[p, q], [r, s]] = [a, b].map((e) => e.split(' ').map((t) => t.split(',').map(Number)))
  const mix = (u: number[], v: number[], k: number) => u.map((c, i) => (c + (v[i] - c) * k).toFixed(2)).join()
  return Array.from({ length: n + 1 }, (_, i) => line(LOW, `${mix(p, r, i / n)} ${mix(q, s, i / n)}`, '#333c47', 5))
}

// ступени к костям и ступени из логова: нижняя и верхняя кромки
const STAIRS_1: [Pts, Pts] = ['42,42 41.9,44', '45.6,40 45,42.2']
const STAIRS_2: [Pts, Pts] = ['59.9,34.7 60,38.1', '57.9,34 56.4,36.3']

/** великан с палицей в руке, одной ломаной; k — рост в клетках */
const giant = (x: number, y: number, k: number): WallRow => {
  const at = (...pts: [number, number][]) => pts.map(([a, b]) => `${(x + a * k).toFixed(2)},${(y + b * k).toFixed(2)}`).join(' ')
  const head: [number, number][] = [
    [0, 0.3],
    [-0.12, 0.2],
    [-0.1, 0.04],
    [0.1, 0.04],
    [0.12, 0.2],
    [0, 0.3],
  ]
  return line(
    UP,
    at(...head, [0, 0.4], [-0.25, 0.55], [0, 0.4], [0.22, 0.52], [0.34, 0.2], [0.22, 0.52], [0, 0.4], [0, 0.68], [-0.18, 1], [0, 0.68], [0.18, 1]),
    '#9c4a34',
  )
}

const F = {
  lake: 'A:terrain/ch_bluewater_dark',
  ice: 'W:terrain/ice_texture',
  snow: 'W:terrain/ch_grass_base',
  frost: 'W:terrain/ch_grass_detail',
  slope: 'W:terrain/ch_stone_detail',
}
const DIM = 0.5
const MOON = 0.59
const cave = (name: string, on: string, pts: Pts, floor: string, light = DIM): RoomRow => [name, on, pts, floor, light]
const open = (name: string, on: string, pts: Pts, floor: string): RoomRow => [name, on, pts, floor, 1, false]

/** плавное неровное пятно с полуосями a и b */
const blot = (name: string, x: number, y: number, a: number, b: number, floor: string, light: number): RoomRow => {
  const pts = Array.from({ length: 28 }, (_, i) => {
    const t = (i * Math.PI) / 14
    const k = 1 + 0.11 * Math.sin(3 * t + x) + 0.07 * Math.sin(5 * t + y)
    return `${(x + a * k * Math.cos(t)).toFixed(2)},${(y + b * k * Math.sin(t)).toFixed(2)}`
  })
  return [name, LOW, pts.join(' '), floor, light]
}
/** наметённый снег на льду */
const SNOW: [x: number, y: number, a: number, b: number][] = [
  [8.6, 37.1, 1.5, 0.45],
  [17.2, 46, 1, 0.5],
  [20.8, 45, 1.2, 0.5],
  [31, 38.4, 0.8, 1],
  [35, 32.4, 0.9, 1.1],
  [29, 29, 0.6, 0.9],
  [28.4, 20.8, 1.1, 1.5],
  [33.4, 14, 1.6, 0.6],
  [45.2, 11.2, 1.5, 0.7],
  [40.4, 17.2, 1.7, 0.5],
  [51.8, 16.2, 1.2, 0.6],
  [66.6, 14.4, 0.9, 1.1],
  [60.2, 24.6, 1.2, 0.6],
]
/** трещины во льду */
const CRACKS: Pts[] = [
  '10,37.6 11.2,38.4 11,39.2 12.2,39.8',
  '18.6,44.4 19.6,45.4 19.4,46.4 20.4,47.2',
  '30.4,36.6 31.6,36.2 32.2,35 33.4,34.8',
  '31,33 32.2,32.6 32.8,31.4',
  '27.6,41.2 28.6,40.4 28.4,39.4 29.8,38.8',
  '34.6,16 36,15.6 36.8,16.2 38.2,15.6',
  '43.4,14.8 44.6,14 44.4,12.8 45.6,12.4',
  '52,21.6 53.6,22 54.6,21.2 55.8,21.8',
  '56.8,14.8 58,14.2 58.6,13 60.2,12.8 60.8,11.6',
  '64.6,12.8 65.8,12.2 66,11 67,10.8',
]

const LAKE: Pts = join(R.FOOT, '4,38.5', back(R.SOUTH_FOOT))
/** припай у берега; западнее открытая вода */
const SHORE_ICE: Pts = join(
  R.FOOT,
  '4,38.5',
  back(R.SOUTH_FOOT),
  '-4.6,34.95 -3.9,33.6 -2.4,32.6 -1.8,30.9 -2.6,29.4 -2.2,27.2 -3.2,25.1 -2.9,22.4 -3.7,20 -2.8,17.5 -3.4,14.6 -3,12 -4.1,10 -5.6,8.9 -7,8.6',
)
const STEPS_1: Pts = join(back(R.STEPS_1N), R.STEPS_1S)
const STEPS_2: Pts = join(R.STEPS_2S, back(R.STEPS_2N))

const SHORE = (on: string): RoomRow[] => [
  open('Озеро Лак Диннешер', on, LAKE, F.lake),
  open('Склон утёса', on, join(R.FOOT, back(R.CLIFF)), F.slope),
  open('Склон утёса', on, join(R.SOUTH_FOOT, R.SOUTH_CLIFF), F.slope),
]

const ROOMS: RoomRow[] = [
  ...SHORE(LOW),
  open('Припай', LOW, SHORE_ICE, F.frost),
  cave('Замёрзшая река', LOW, join(R.RIVER_N, R.FALL, R.RIVER_S), F.ice, 0.55),
  cave('Священный источник', LOW, R.ICE, F.ice, MOON),
  ...SNOW.map(([x, y, a, b]) => blot('Снег', x, y, a, b, F.snow, 0.7)),
  cave('Подземная река', LOW, join(R.SOURCE, back(R.SOURCE_FALL)), F.ice, 0.4),
  cave('Ниша у источника', LOW, join(R.ALCOVE, back(R.ALCOVE_EDGE)), F.snow),
  cave('Ход от водопада', LOW, join(R.TUNNEL_N, '32,40.3 31.9,41 31,41.4 31,41.9', back(R.TUNNEL_S)), F.snow),
  cave('Ступени к костям', LOW, STEPS_1, F.slope),
  cave('Пещера с костями', LOW, join(R.BONES_W, back(R.BONES_S), R.BONES_E), F.snow, MOON),
  blot('Лёд вокруг скелета', 48.4, 37.4, 2.3, 2.3, F.ice, MOON),
  cave('Ступени из логова', LOW, STEPS_2, F.slope),
  cave('Логово Мод', LOW, join(R.LAIR_E, back(R.LAIR_W), back(R.LAIR_EDGE)), F.slope),
  // дальше от огня пол снова в снегу
  cave('Холодный угол логова', LOW, join(R.LAIR_E1, '69.2,27.5 68.2,28 67,27.6 65.9,27.9', back(R.LAIR_W1), back(R.LAIR_EDGE)), F.snow),

  ...SHORE(UP),
  // ущелье под мостом: тот же лёд, но в 20 футах внизу
  cave('Река внизу', UP, R.GORGE, F.ice, 0.3),
  cave('Первый ход и рисунки', UP, join(R.UP_NORTH_1, back(R.UP_ISLE_1), back(R.MOUTH_1)), F.snow),
  cave('Грот стенаний', UP, join(R.UP_NORTH_2, back(R.UP_ISLE_2)), F.snow),
  cave('Второй ход', UP, join(R.UP_NORTH_3, back(R.UP_SOUTH), back(R.MOUTH_2), back(R.UP_ISLE_3)), F.snow),
  cave('Ледяной мост', UP, R.BRIDGE, F.frost),
  cave('Старый лагерь', UP, R.CAMP, F.snow),
  cave('Логово лютого волка', UP, join(R.WOLF, back(R.MOUTH_3)), F.snow),
]

const WALLS: WallRow[] = [
  line(LOW, R.FOOT),
  line(LOW, R.SOUTH_FOOT),
  line(LOW, R.ALCOVE_EDGE),
  line(LOW, R.LAIR_EDGE),
  ...CRACKS.map((pts) => line(LOW, pts, '#c9ecf7', 3)),
  line(LOW, '52.1,24.3 53,24 54.1,24.3'),
  line(LOW, '32.9,40.2 32,40.3 31.9,41 31,41.4 31,41.9 30.1,42.5'),
  ...steps(...STAIRS_1, 6),
  ...steps(...STAIRS_2, 7),
  rock(LOW, R.LOW_ROCK),
  ...R.LOW_ISLANDS.map((pts) => rock(LOW, pts, true)),
  // водопад и такой же уступ, с которого падала подземная река: лёд в 10 футов, взобраться можно
  { on: LOW, tex: 'W:paths/ice_edge', w: 84, ft: 0, see: true, pass: true, pts: R.FALL },
  { on: LOW, tex: 'W:paths/ice_edge', w: 70, ft: 0, see: true, pass: true, pts: R.SOURCE_FALL },

  line(UP, R.FOOT),
  line(UP, R.SOUTH_FOOT),
  rock(UP, R.UP_ROCK),
  rock(UP, R.UP_ISLAND, true),
  // край моста: сорваться можно
  { on: UP, tex: null, tint: '#5b6b7d', w: 7, ft: 0, see: true, pass: true, closed: true, pts: R.BRIDGE },
  // рисунки на северной стене: великаны идут вверх по реке и ложатся в источник
  giant(13.7, 4.75, 0.85),
  giant(14.7, 4.6, 0.95),
  giant(15.8, 4.55, 1),
  line(UP, '13.2,5.85 13.8,5.7 14.4,5.85 15,5.7 15.6,5.85 16.2,5.7 16.8,5.85 17,5.4 17.4,5.2 17.9,5.3 18,5.7 17.6,6 17,5.95 16.8,5.85', '#3f7fae'),
]

const plan: BattlePlan = {
  title: 'Пещеры Котла',
  scene: { campaign: 'frost', act: 1 },
  cols: 84,
  rows: 52,
  offset: [7, 0],
  levels: [
    { id: LOW, name: 'Река', bottom_ft: 0, top_ft: 20 },
    { id: UP, name: 'Верхние ходы', bottom_ft: 20, top_ft: 50 },
  ],
  // берег под небом, но солнце над долиной не встаёт: тени от утёса на породу не нужны
  underground: true,
  darkness: 0.35,
  ground: ['W:terrain/ch_stone_detail', '#5d6675'],
  seed: 1489,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [LOW]: LOW_ITEMS, [UP]: UP_ITEMS },
  fighters: [
    ['Воин', -0.5, 32.5, 'party'],
    ['Плут', 0.5, 34.5, 'party'],
    ['Жрица', -1.5, 33.5, 'party'],
    ['Волшебник', -0.5, 34.5, 'party'],
    ['Гарпия 1', -0.5, 23.5, 'enemies', { sheet: 'Гарпия' }],
    ['Гарпия 2', -4.5, 21.5, 'enemies', { sheet: 'Гарпия' }],
    ['Водная аномалия', 27.3, 45.9, 'enemies', { sheet: 'Водная аномалия', size: 2, hidden: true }],
    ['Скелет великана', 48.5, 37.5, 'enemies', { sheet: 'Скелет ледяного великана', size: 3 }],
    ['Мод', 68.4, 33.5, 'enemies', { sheet: 'Морская карга' }],
    ['Огонёк', 65.5, 31.5, 'enemies', { sheet: 'Блуждающий огонёк', size: 0.6 }],
    ['Лютый волк', 18, 32, 'enemies', { on: UP, sheet: 'Лютый волк', size: 2 }],
  ],
  sheets,
  exits: [
    { on: LOW, at: '-6.2,34', label: 'Озеро', dir: 270 },
    { on: LOW, at: '-5.2,7.8', label: 'К сундуку', dir: 0, secret: true },
    { on: LOW, at: '59.1,4.6', label: 'Подземная река', dir: 0 },
    { on: LOW, at: '25.4,45.3', label: 'Атлетика 10', dir: 0, secret: true },
    { on: UP, at: '29.6,25.2', label: 'Акробатика 10', dir: 90, secret: true },
  ],
  stairs: [
    // склон утёса: вверх переносит верхняя половина, вниз — подножие
    ['По уступам в первый зев', '2.7,12.2 3.6,12.2 3.9,13.9 2.7,13.9', LOW, UP],
    ['Вниз на лёд', '1.2,12.2 2.5,12.2 2.5,13.9 1.2,13.9', UP, LOW],
    ['По уступам во второй зев', '4.2,19 5,19 5.3,21.2 4.2,21.2', LOW, UP],
    ['Вниз на лёд', '2.8,19.2 4,19.2 4,21.2 2.8,21.2', UP, LOW],
    ['По уступам к волку', '3.6,28 4.7,28 5,30 3.6,30', LOW, UP],
    ['Вниз на лёд', '2.1,28 3.4,28 3.4,30 2.1,30', UP, LOW],
    // шаг с моста: 20 футов, 2к6
    ['Срыв с моста', '27.2,22.6 31.2,22.6 31.8,24.1 27.2,24', UP, LOW],
    ['Срыв с моста', '27.6,26.4 31.9,26.3 31.9,27.8 27.7,27.8', UP, LOW],
  ],
  open: [{ lower: LOW, upper: UP, hole: R.GORGE, gallery: R.BRIDGE }],
}
export default plan
