/**
 * Перекрёсток в канализации («Драконий Куш», акт 1, «По жёлтым знакам»): смотрящий сторожит дорогу к укрытию.
 * Плана в книге нет. Из текста: три туннеля, лестница в каменной шахте, люк в погреб «Разглагольствующей рыбы»,
 * знак мелом у верного хода. Укрытие на западе: к круглому залу карты hideout герои выходят с востока.
 */
import sheets from '../../../tools/quests/official/heist.sheets.json'
import type { BattlePlan, Pts, RoomRow, WallRow } from '../plan'
import { CELLAR_ITEMS, SEWER_ITEMS } from './furniture'

const SEWER = 'sewer'
const CELLAR = 'cellar'
const STONE = 'I:walls/stones1c'
const rock = (on: string, pts: Pts, closed = false, holes?: WallRow['holes']): WallRow => ({ on, tex: STONE, w: 22, closed, pts, holes })

/** знак Занатара: круг, от которого расходятся десять палочек; одна линия без разрывов */
const sign = (x: number, y: number): WallRow => ({
  on: SEWER,
  tex: null,
  tint: '#f2cf3a',
  w: 4,
  ft: 0,
  see: true,
  pass: true,
  closed: true,
  pts: Array.from({ length: 10 }, (_, i) => {
    const at = (r: number, turn: number) => `${(x + r * Math.sin(turn)).toFixed(3)},${(y - r * Math.cos(turn)).toFixed(3)}`
    const a = (i * Math.PI) / 5
    return [at(0.23, a), at(0.42, a), at(0.23, a), at(0.24, a + Math.PI / 10)].join(' ')
  }).join(' '),
})

// вода идёт посередине, по клетке уступа с каждой стороны
const CANAL = `0,7 3.59,7 7.59,11 13.5,11 13.5,9.62 14.62,8.5 19.38,8.5 20.5,9.62 20.5,11 24.76,11 28.76,7 34,7 34,9 29.59,9 25.59,13 20.5,13
  20.5,14.38 19.38,15.5 18,15.5 18,19.41 22,23.41 22,28 20,28 20,24.24 16,20.24 16,15.5 14.62,15.5 13.5,14.38 13.5,13 6.76,13 2.76,9 0,9`
const TUNNELS = `0,6 4,6 8,10 12,10 12,9 14,7 16.4,7 16.4,5.9 17.6,5.9 17.6,7 20,7 22,9 22,10 24.34,10 28.34,6 34,6 34,10 30,10 26,14 22,14 22,15 20,17
  19,17 19,19 23,23 23,28 19,28 19,24.66 15,20.66 15,17 14,17 12,15 12,14 6.34,14 2.34,10 0,10`
const SETTLER = '23,14 26,14 26,15 32,15 32,22 25,22 25,18.7 23,18.7'
const BASIN = '26.6,16.6 30.4,16.6 30.4,20.4 26.6,20.4'
const octagon = (r: number): Pts =>
  Array.from(
    { length: 8 },
    (_, i) => `${(17 + r * Math.cos(((i + 0.5) * Math.PI) / 4)).toFixed(2)},${(12 + r * Math.sin(((i + 0.5) * Math.PI) / 4)).toFixed(2)}`,
  ).join(' ')

const WALLS: WallRow[] = [
  { on: SEWER, tex: null, tint: '#4d4a44', w: 7, ft: 0, see: true, pass: true, closed: true, pts: CANAL },
  { on: SEWER, tex: null, tint: '#4d4a44', w: 7, ft: 0, see: true, pass: true, closed: true, pts: BASIN },
  // берега одной линией от края карты до края, щелей в стыках нет
  rock(SEWER, '0,6 4,6 8,10 12,10 12,9 14,7 16.4,7 16.4,5.9 17.6,5.9 17.6,7 20,7 22,9 22,10 24.34,10 28.34,6 34,6'),
  rock(SEWER, '0,10 2.34,10 6.34,14 8,14 8,16.5 9.6,16.5 9.6,14 12,14 12,15 14,17 15,17 15,20.66 19,24.66 19,28', false, [[15, 19, 0.9, 'wood']]),
  rock(SEWER, '34,10 30,10 26,14 26,15 32,15 32,22 25,22 25,18.7 19,18.7 19,19 23,23 23,28'),
  rock(SEWER, '19,17 20,17 22,15 22,14 23,14 23,17.5 19,17.5', true),
  // кладовая ассенизаторов
  rock(SEWER, '15,17.8 9.4,17.8 9.4,23 15,23 15,20.66'),
  { on: SEWER, tex: STONE, w: 14, pts: '23,14 26,14', holes: [[24.5, 14, 1.5, 'bars']] },
  rock(SEWER, octagon(0.95), true),
  sign(12.55, 10.45),
  sign(4.6, 7.4),
  sign(15.5, 17.6),

  // погреб таверны
  rock(CELLAR, '11,2 23,2 23,4 27,4 27,8.4 23,8.4 23,10 11,10', true),
  { on: CELLAR, tex: STONE, w: 16, pts: '23,4 23,8.4', holes: [[23, 6.2, 0.9, 'wood']] },
]

const F = {
  water: 'B:terrain/ch_greenwater',
  tiles: 'I:patterns/normal/stone_tiles_1c',
  slabs: 'I:patterns/normal/stone_tiles_1b',
  rough: 'I:patterns/normal/rocks_2c',
  bed: 'I:patterns/normal/rocks_4a',
}
const DIM = 0.35
const room = (name: string, on: string, pts: Pts, floor: string, light = DIM): RoomRow => [name, on, pts, floor, light]

const ROOMS: RoomRow[] = [
  room('Туннель', SEWER, TUNNELS, F.tiles),
  room('Сток', SEWER, CANAL, F.bed),
  room('Сток', SEWER, CANAL, F.water),
  room('Западный мостик', SEWER, '9,10.85 10.2,10.85 10.2,13.15 9,13.15', F.slabs),
  room('Южный мостик', SEWER, '15.85,17.4 18.15,17.4 18.15,18.7 15.85,18.7', F.slabs),
  room('Восточный мостик', SEWER, '23,10.85 24.2,10.85 24.2,13.15 23,13.15', F.slabs),
  room('Основание столба', SEWER, octagon(1.6), F.slabs),
  room('Обвалившийся сток', SEWER, '8,14 9.6,14 9.6,16.5 8,16.5', F.rough),
  room('Кладовая ассенизаторов', SEWER, '9.4,17.8 15,17.8 15,23 9.4,23', F.rough),
  room('Обходная труба', SEWER, '19,17.5 23,17.5 23,18.7 19,18.7', F.bed),
  room('Отстойник', SEWER, SETTLER, F.rough),
  room('Бассейн отстойника', SEWER, BASIN, F.bed),
  room('Бассейн отстойника', SEWER, BASIN, F.water),
  room('Погреб', CELLAR, '11,2 23,2 23,10 11,10', F.bed, 0.45),
  room('Ледник', CELLAR, '23,4 27,4 27,8.4 23,8.4', F.tiles, 0.45),
]

/** люк и лестница под ним: клетка одна на обоих этажах */
const HATCH: Pts = '16.55,6 17.45,6 17.45,6.75 16.55,6.75'

const plan: BattlePlan = {
  title: 'По жёлтым знакам',
  scene: { campaign: 'heist', act: 1 },
  cols: 34,
  rows: 28,
  offset: [0, 0],
  levels: [
    { id: SEWER, name: 'Стоки', bottom_ft: 0, top_ft: 15 },
    { id: CELLAR, name: 'Погреб', bottom_ft: 15, top_ft: 25 },
  ],
  underground: true,
  darkness: 0.45,
  ground: ['I:patterns/normal/rock_3a', '#5b5560'],
  seed: 1492,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [SEWER]: SEWER_ITEMS, [CELLAR]: CELLAR_ITEMS },
  fighters: [
    ['Воин', 19.5, 25.4, 'party'],
    ['Плут', 22.5, 25.4, 'party'],
    ['Жрица', 19.5, 26.6, 'party'],
    ['Волшебник', 22.5, 26.6, 'party'],
    ['Смотрящий', 13.3, 9.3, 'enemies', { sheet: 'Смотрящий', size: 0.7 }],
  ],
  sheets,
  stairs: [
    ['Наверх, к люку', HATCH, SEWER, CELLAR],
    ['Вниз, в стоки', HATCH, CELLAR, SEWER],
  ],
  exits: [
    { on: SEWER, at: '21,27.3', label: 'К переулку', dir: 180 },
    { on: SEWER, at: '0.8,8', label: 'Укрытие', dir: 270, secret: true },
    { on: SEWER, at: '33.2,8', label: 'Стоки', dir: 90 },
    { on: CELLAR, at: '12,3.1', label: 'Таверна', dir: 0 },
  ],
}
export default plan
