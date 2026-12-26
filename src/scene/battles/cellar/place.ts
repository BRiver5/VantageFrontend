/**
 * Подвалы и канализация («Драконий Куш», акт 4): сток с двумя рукавами, подвалы к северу и к югу от него.
 * Место одно на три сезона, меняются жильцы: index.ts (весна), summer.ts, autumn.ts. Зимней сцены в книге нет.
 * Клетки плана: (0, 0) — северо-западный угол подвала с колоннами, x вправо, y вниз.
 */
import sheets from '../../../tools/quests/official/heist.sheets.json'
import type { BattlePlan, Fighter, Hole, Item, RoomRow, WallRow } from '../plan'
import { PLACE } from './furniture'

export const FLOOR = 'cellar'

export interface Season {
  title: string
  darkness: number
  items: Item[]
  fighters: Fighter[]
  /** открытые двери */
  open?: ('south' | 'north' | 'rusty' | 'alley' | 'sewer')[]
}

const STONE = 'I:walls/stones1c'
const rock = (pts: string, closed = false): WallRow => ({ on: FLOOR, tex: STONE, w: 20, closed, pts })
const door = (x: number, y: number, vertical: boolean, style: Hole[3], open = false): WallRow => ({
  on: FLOOR,
  tex: STONE,
  w: 16,
  pts: vertical ? `${x},${y - 0.5} ${x},${y + 0.5}` : `${x - 0.5},${y} ${x + 0.5},${y}`,
  holes: [[x, y, 0.8, style, open]],
})
const rail = (pts: string): WallRow => ({ on: FLOOR, tex: null, tint: '#6f6a62', w: 8, ft: 3, see: true, pts })
/** бойница: стрелять можно, пролезть нельзя */
const slit = (pts: string): WallRow => ({ on: FLOOR, tex: null, tint: '#8d8478', w: 8, ft: 4, see: true, pts })

// берега стоков и подвалы за ними одной ломаной: так нигде не остаётся щели
const WEST_BANK = '-9,-4 -9,9 -7,11 -7,21'
const NORTH = `-8,-4 -8,2.05 -7,3 -7,4 -6,4 -6,2 -4,2 -4,6 -6,6 -6,5 -7,5 -7,8 -5,10 -5,11 -3.1,11 -1.1,9 7,9 7,8
  6,8 6,7.7 5,7.7 5,8 3,8 3,7.7 2,7.7 2,8 0,8 0,6 0.2,6 0.2,5 0,5 0,3 0.2,3 0.2,2 0,2 0,0 2,0 2,0.15 2.45,0.15 2.6,0.6 2.75,0.15 3,0.15 3,0
  5,0 5,0.3 6,0.3 6,0 8,0 8,0.3 8.3,0.3 8.3,1.05 8.6,1.05 8.6,0.3 9,0.3 9,0 11,0 11,0.3 12,0.3 12,0 14,0 14,1 15,1 15,-2 18,-2 18,3 17,3 17,4 18,4 18,7 16,7 16,4
  16.2,4 16.2,3 15,3 15,2 13.8,2 13.8,3 14,3 14,5 13.7,5 13.7,6 14,6 14,8 12,8 12,7.8 11,7.8 11,8 9,8 9,7.8 8.6,7.8 8.6,6 9,6 9,5
  8.65,4.95 8.5,4.6 8.3,4.65 8,5 8,6 8.25,6 8.25,7.8 8,7.8 8,9 20.5,9 24,5.5`
const SOUTH = `24,7 21,10 17,10 17,14 18,14 18,12 20,12 20,15 17,15 17,17 14,17 14,13.8 13.6,13.75 13.3,13.45 13,13.6 13,15 10.15,15 10.1,14.4 9.95,14.3 9.9,15 9,15
  9,16 13,16 13,19 7,19 7,18 5,18 5,19 0,19 0,13 6,13 6,11 7,11 7,10 -0.8,10 -2.7,12 -5,12 -5,21`

const pillar = (x: number, y: number) => `${x},${y} ${x + 1},${y} ${x + 1},${y + 1} ${x},${y + 1}`
const PILLARS = [
  [2, 2],
  [5, 2],
  [8, 2],
  [11, 2],
  [2, 5],
  [5, 5],
  [11, 5],
].map(([x, y]) => pillar(x, y))
/** скала между подвалами: сплошные острова */
const ISLANDS = [
  '8,10 16,10 16,12.35 15.7,12.35 15.7,12 14,12 13.7,12.25 13.2,12.2 13,12 13,11 10.2,11 10.1,11.95 9.9,11.95 9.95,11 8,11',
  '15.7,12.65 16,12.6 16,13.1 15.7,13.05',
  '15.7,13.35 16,13.4 16,14 15.6,14',
  '5,14 6,14 6,15 8,15 8,16 7,16 7.1,16.8 6.5,17.1 5,17',
]

const walls = (open: Season['open'] = []): WallRow[] => [
  rock(WEST_BANK),
  rock(NORTH),
  rock(SOUTH),
  ...[...PILLARS, ...ISLANDS].map((pts) => rock(pts, true)),
  slit('15.85,12.35 15.85,12.65'),
  slit('15.85,13.05 15.85,13.35'),

  door(-6.6, 4.5, true, 'iron', open.includes('sewer')),
  // потайные: снаружи их ищут, поэтому камень, а не дерево
  door(7.5, 8.85, false, 'iron', open.includes('north')),
  door(7.5, 10.15, false, 'iron', open.includes('south')),
  door(16.5, 10.15, false, 'iron', open.includes('rusty')),
  door(17.1, 14.5, true, 'wood'),
  { on: FLOOR, tex: STONE, w: 16, pts: '12,16 12,19', holes: [[12, 17.5, 0.85, 'iron']] },
  { on: FLOOR, tex: STONE, w: 16, pts: '0,16 2,16 2,19', holes: [[2, 16.55, 0.8, 'wood']] },
  // двери наверху лестниц
  door(-6, 2.5, true, 'wood'),
  door(0, 14.5, true, 'wood'),
  door(7, 18.5, true, 'wood', open.includes('alley')),
  // лестницы открыты только снизу
  rail('-6,3 -5,3 -5,4'),
  rail('2,14 1,14 1,15 0,15'),
  rail('7,18 10,18'),
  rail('13,2 13,4 11,4'),
]

const F = {
  // полупрозрачная: под ней нужно дно
  water: 'B:terrain/ch_greenwater',
  tiles: 'I:patterns/normal/stone_tiles_1c',
  slabs: 'I:patterns/normal/stone_tiles_1b',
  rough: 'I:patterns/normal/rocks_2c',
  cellar: 'I:patterns/normal/rocks_4a',
  masonry: 'I:patterns/normal/concrete_1d',
}
const DIM = 0.4
const room = (name: string, pts: string, floor: string, light = DIM): RoomRow => [name, FLOOR, pts, floor, light]

const MAIN = '-9,-4 -8,-4 -8,8.5 -6,10.7 -6,21 -7,21 -7,11 -9,9'
const ARM = '-6,11 -3.1,11 -1.1,9 20.5,9 24,5.5 24,7 21,10 -0.8,10 -2.7,12 -6,12'
const POOL = '7,16 12,16 12,19 7,19'

const ROOMS: RoomRow[] = [
  room('Канализация', MAIN, F.cellar, 0.45),
  room('Канализация', MAIN, F.water, 0.45),
  room('Восточный рукав', ARM, F.cellar, 0.45),
  room('Восточный рукав', ARM, F.water, 0.45),
  room('Дорожка', '-8,2.05 -7,3 -7,8 -5,10 -5,21 -6,21 -6,10.7 -8,8.5', F.tiles, 0.45),
  room('Уступ', '5,9.65 9.7,9.6 9.9,10 5,10', F.tiles, 0.45),
  room('Вход в канализацию', '-7,4 -6,4 -6,2 -4,2 -4,6 -6,6 -6,5 -7,5', F.slabs),
  // кладка в двух половинах разная: раньше это были два подвала
  room(
    'Подвал с колоннами',
    `0,0 2,0 2,0.15 3,0.15 3,0 5,0 5,0.3 6,0.3 6,0 8,0 8,0.3 8.45,0.3 8.45,7.8 8,7.8 8,9 7,9 7,8 6,8 6,7.7 5,7.7 5,8 3,8 3,7.7 2,7.7 2,8
     0,8 0,6 0.2,6 0.2,5 0,5 0,3 0.2,3 0.2,2 0,2`,
    F.slabs,
  ),
  room(
    'Подвал с колоннами',
    '8.45,0.3 9,0.3 9,0 11,0 11,0.3 12,0.3 12,0 14,0 14,2 13.8,2 13.8,3 14,3 14,5 13.7,5 13.7,6 14,6 14,8 12,8 12,7.8 11,7.8 11,8 9,8 9,7.8 8.45,7.8',
    F.tiles,
  ),
  room('Коридор', '14,1 15,1 15,2 14,2', F.tiles),
  room('Винный погреб', '15,-2 18,-2 18,3 17,3 17,4 16.2,4 16.2,3 15,3', F.cellar),
  room('Дальний погреб', '16,4 18,4 18,7 16,7', F.cellar),
  room('Обвалившийся подвал', '6,11 7,11 7,10 8,10 8,11 10,11 10,15 6,15', F.slabs),
  room('Обвалившийся подвал', '10,11 13,11 13,12 14,12 14,14 13,14 13,15 10,15', F.rough),
  room('Проход к двери', '16,10 17,10 17,14 16,14', F.rough),
  room('Комната с бойницами', '14,12 16,12 16,14 17,14 17,17 14,17', F.tiles),
  room('Склад', '17,14 18,14 18,12 20,12 20,15 17,15', F.rough),
  room('Затопленная комната', POOL, F.tiles),
  room('Затопленная комната', POOL, F.water),
  room('Ступени из завала', '8,15 9,15 9,16 8,16', F.slabs),
  room('Чулан с крюками', '12,16 13,16 13,19 12,19', F.rough),
  room('Подвал с крысами', '0,13 6,13 6,14 5,14 5,17 7,17 7,18 5,18 5,19 2,19 2,16 0,16', F.slabs),
  room('Склад мебели', '0,16 2,16 2,19 0,19', F.cellar),
  room('Каменный мостик', '-6,10.8 -5,10.8 -5,12.2 -6,12.2', F.slabs, 0.45),
  room('Площадка у двери', '7,18 8,18 8,19 7,19', F.slabs),
  ...PILLARS.map((pts) => room('Колонна', pts, F.masonry)),
  room('Колонна', '8,5 9,5 9,6 8,6', F.masonry),
]

export const cellar = (s: Season): BattlePlan => ({
  title: s.title,
  scene: { campaign: 'heist', act: 4 },
  cols: 35,
  rows: 25,
  offset: [11, 4],
  levels: [{ id: FLOOR, name: 'Подвалы', bottom_ft: 0, top_ft: 10 }],
  underground: true,
  darkness: s.darkness,
  ground: ['I:patterns/normal/rock_3a', '#5b5560'],
  seed: 1492,
  walls: walls(s.open),
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [FLOOR]: [...PLACE, ...s.items] },
  fighters: s.fighters,
  sheets,
  stairs: [],
  exits: [
    { on: FLOOR, at: '-8.5,-3.2', label: 'Стоки', dir: 0 },
    { on: FLOOR, at: '-6.5,20.1', label: 'Стоки', dir: 180 },
    { on: FLOOR, at: '22.6,7.7', label: 'Стоки', dir: 90 },
    { on: FLOOR, at: '-5.4,2.45', label: 'Наверх', dir: 270 },
    { on: FLOOR, at: '0.5,14.4', label: 'Улица', dir: 270 },
    { on: FLOOR, at: '7.6,18.45', label: 'Переулок', dir: 270 },
    { on: FLOOR, at: '12.5,2.4', label: 'Заложено', dir: 0 },
    { on: FLOOR, at: '7.5,8.35', label: 'Потайная', dir: 180, secret: true },
    { on: FLOOR, at: '7.5,10.65', label: 'Потайная', dir: 0, secret: true },
  ],
})

/** четверо героев на указанных клетках */
export const party = (at: string): Fighter[] =>
  at.split(' ').map((p, i) => {
    const [x, y] = p.split(',').map(Number)
    return [['Воин', 'Плут', 'Жрица', 'Волшебник'][i], x, y, 'party']
  })
