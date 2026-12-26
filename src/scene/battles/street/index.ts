/**
 * Аллея Черепа Тролля («Драконий Куш», акт 2, «Эммек Фрун»): весь квартал с карты 2.1 и веркрысы на задворках.
 * Клетка плана — 1/12 длины особняка: так он совпадает с поэтажным планом из приложения C (в книге масштабы расходятся).
 * (0, 0) — левый верхний угол рисунка. Открыты особняк героев и пивная Эммека; под решёткой T7 отрезок стоков.
 */
import sheets from '../../../tools/quests/official/heist.sheets.json'
import type { BattlePlan, Hole, Pts, RoomRow, WallRow } from '../plan'
import trollskull from '../trollskull'
import { SEWER_ITEMS, STREET_ITEMS } from './furniture'
import { houseWalls, STREET, streetRooms } from './houses'

const SEWER = 'sewer'

/** где на этой карте северо-западный угол особняка */
export const HOME: [number, number] = [51, 17]
const move = (pts: Pts): Pts =>
  pts
    .trim()
    .split(/\s+/)
    .map((p) => p.split(',').map((v, i) => Number(v) + HOME[i]))
    .join(' ')
// первый этаж берём с карты особняка: правка там изменит и здесь
const homeWalls: WallRow[] = trollskull.walls
  .filter((w) => w.on === 'first' && !w.pts.startsWith('9,1'))
  .map((w) => ({ ...w, on: STREET, pts: move(w.pts), holes: w.holes?.map(([x, y, ...rest]): Hole => [x + HOME[0], y + HOME[1], ...rest]) }))
const homeRooms: RoomRow[] = trollskull.rooms
  .filter(([name, on]) => on === 'first' && ['Веранда', 'Пивная', 'Буфетная', 'Кухня'].includes(name))
  .map(([name, , pts, ...rest]) => [name, STREET, move(pts), ...rest])

const BREW = { on: STREET, tex: 'I:walls/bricks1e' }
const brewWalls: WallRow[] = [
  {
    ...BREW,
    w: 26,
    closed: true,
    pts: '56.95,32.45 62.35,32.7 60.3,46.9 54.8,46 54.45,38.65 56.35,38.65',
    holes: [
      [59.6, 32.6, 1.6, 'double'],
      [57.9, 32.5, 0.8, 'glass'],
      [61.4, 32.65, 0.8, 'glass'],
      [61.8, 36.6, 1, 'glass'],
      [56.65, 35.6, 1, 'glass'],
      [60.75, 43.8, 0.9, 'wood'],
      [57.6, 46.46, 0.9, 'glass'],
    ],
  },
  { ...BREW, pts: '54.55,40.8 61.18,40.8', holes: [[58.2, 40.8, 0.9, 'wood']] },
]

const TUNNEL: Pts = '72,39.5 91,39.5 91,43.6 87,43.6 87,46 80,46 80,43.6 72,43.6'
const CANAL: Pts = '72,41.4 91,41.4 91,42.6 72,42.6'
const sewerWall = (pts: Pts): WallRow => ({ on: SEWER, tex: 'I:walls/stones1c', w: 22, pts })

const F = {
  planks: 'I:patterns/normal/wood_1b',
  dark: 'I:patterns/normal/wood_1c',
  tiles: 'I:patterns/normal/stone_tiles_1c',
  bed: 'I:patterns/normal/rocks_4a',
  water: 'B:terrain/ch_greenwater',
}

const GRATE: Pts = '83.05,39.7 83.85,39.7 83.85,40.5 83.05,40.5'

const plan: BattlePlan = {
  title: 'Крысы на задворках',
  scene: { campaign: 'heist', act: 2 },
  cols: 91,
  rows: 63,
  offset: [0, 0],
  levels: [
    { id: SEWER, name: 'Стоки', bottom_ft: -20, top_ft: 0 },
    { id: STREET, name: 'Аллея', bottom_ft: 0, top_ft: 30 },
  ],
  darkness: 0.55,
  ground: ['I:patterns/normal/rock_3a', '#5b5560'],
  seed: 1492,
  walls: [
    ...houseWalls,
    ...homeWalls,
    ...brewWalls,
    sewerWall('91,39.5 72,39.5 72,43.6 80,43.6 80,46 87,46 87,43.6 91,43.6'),
    { on: SEWER, tex: null, tint: '#4d4a44', w: 7, ft: 0, see: true, pass: true, closed: true, pts: CANAL },
  ],
  rooms: [
    ...streetRooms,
    ...homeRooms,
    ['«Варево Фруна»', STREET, '56.95,32.45 62.35,32.7 61.18,40.8 54.55,40.8 54.45,38.65 56.35,38.65', F.planks, 0.45],
    ['Пивоварня', STREET, '54.55,40.8 61.18,40.8 60.3,46.9 54.8,46', F.tiles, 0.4],
    ['Крыльцо пивной', STREET, '57.6,30.9 61.6,30.9 61.6,32.66 57.6,32.48', F.dark, 1, false],
    ['Туннель', SEWER, TUNNEL, F.tiles, 0.35],
    ['Сток', SEWER, CANAL, F.bed, 0.35],
    ['Сток', SEWER, CANAL, F.water, 0.35],
    ['Мостик', SEWER, '85,41.25 86.2,41.25 86.2,42.75 85,42.75', F.tiles, 0.35],
  ],
  paths: [],
  trees: '',
  bushes: '',
  items: { [STREET]: STREET_ITEMS, [SEWER]: SEWER_ITEMS },
  fighters: [
    ['Воин', 55.5, 29.8, 'party'],
    ['Плут', 54.4, 29.8, 'party'],
    ['Жрица', 55.5, 30.9, 'party'],
    ['Волшебник', 54.4, 30.9, 'party'],
    ['Келсо', 62.6, 30.2, 'enemies', { sheet: 'Веркрыса', size: 0.8 }],
    ['Дэшер', 60.2, 29.6, 'enemies', { sheet: 'Веркрыса', size: 0.8 }],
    ['Даника', 64.2, 31.6, 'enemies', { sheet: 'Веркрыса', size: 0.8 }],
    ['Брин', 65.4, 34.4, 'enemies', { sheet: 'Веркрыса', size: 0.8 }],
    ['Эммек Фрун', 59.6, 34.4, 'neutral', { sheet: 'Обыватель' }],
  ],
  sheets,
  stairs: [
    ['Вниз, в стоки', GRATE, STREET, SEWER],
    ['Наверх, на аллею', GRATE, SEWER, STREET],
  ],
  exits: [
    { on: STREET, at: '0.9,14.2', label: 'Улица', dir: 270 },
    { on: STREET, at: '90.1,13.8', label: 'Улица', dir: 90 },
    { on: STREET, at: '0.9,55', label: 'Улица', dir: 270 },
    { on: STREET, at: '90.1,57.5', label: 'Улица', dir: 90 },
    { on: STREET, at: '20.6,0.9', label: 'Улица', dir: 0 },
    { on: STREET, at: '49.3,0.9', label: 'Улица', dir: 0 },
    { on: STREET, at: '12.8,62', label: 'Улица', dir: 180 },
    { on: STREET, at: '58.5,62', label: 'Улица', dir: 180 },
    { on: SEWER, at: '90.1,42', label: 'Стоки', dir: 90 },
  ],
}
export default plan
