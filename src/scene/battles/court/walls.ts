/** Стены суда: кладка в клетку толщиной, перегородки, окна и кромка склона. Клетки плана: (0, 0) — северо-западный угол */
import type { Hole, Pts, RoomRow, WallRow } from '../plan'

export const HALL = 'hall'
export const CELLS = 'cells'

/** каждый кусок кладки — свой замкнутый контур, в проёмах между ними двери и окна */
const HALL_PIERS: Pts[] = [
  '0,0 15,0 15,1.2 14.2,1.1 14,1 9,1 9,2 8,2 8,1 1,1 1,14 8,14 8,13 9,13 9,15 0,15',
  '8,3 9,3 9,6 13,6 13,11 12,11 12,12 11,12 11,10 12,10 12,7 8,7',
  '8,8.1 9,8.1 9,11 8,11',
  '14.2,3 15,3 15,4 14.2,4 14,3.8 14,3.2',
  '14,6 14.2,5.9 15,5.9 15,10 16,10 16,11.6 15,11.4 15,11 14,11',
  '11,13 15,13 15,12.8 16,12.6 16,14.7 15,14.5 15,14 12,14 12,15 11,15',
  '11,16 15,16 15,15.9 16,15.8 16,17.5 15,17.3 15,17.1 11,17.1',
  '0,17 1,17 1,19.1 11,19.1 11,18 12,18 12,19.1 15,19.1 15,19 16,18.9 16,20 0,20',
]
/** склон и фундамент одним куском, от камер до комнаты для знати */
const HILL: Pts =
  '7.6,0 15,0 15,1 9,1 9,4 11,4 11,5 6,5 6,4 8,4 8,3 6,3 6,2 8,2 8,1 3,1 3,2 5,2 5,3 3,3 3,4 5,4 5,5 3,5 3,6 5,6 5,7 6,7 6,8 5,8 5,11.1 9,11.1 9,8 7,8 7,7 10,7 10,10.1 13,10.1 13,11.1 12,11.1 12,19.1 15,19.1 15,13 16,13 16,20 12.7,20 12.9,21.2 13.7,23 -4,23 -4,-4 6.2,-4 7,-1.2'
const CELL_PIER: Pts = '12,4 15,4 15,10 16,10 16,12 15,12 15,11.1 14,11.1 14,5 12,5'

const brick = (on: string, pts: Pts, holes?: Hole[]): WallRow => ({ on, tex: 'I:walls/bricks1e', w: 12, pts, ...(holes && { holes }) })
const thin = (on: string, pts: Pts, holes?: Hole[]): WallRow => ({ on, tex: 'I:walls/wallint2a', pts, ...(holes && { holes }) })
/** перегородка с дверью поперёк проёма */
const door = (on: string, pts: Pts, x: number, y: number, style: Hole[3] = 'wood', len = 1): WallRow => brick(on, pts, [[x, y, len, style]])
const window = (x: number, y1: number, y2: number): WallRow => brick(HALL, `${x},${y1} ${x},${y2}`, [[x, (y1 + y2) / 2, y2 - y1 - 0.1, 'glass']])
const iron = (pts: Pts, holes?: Hole[]): WallRow => ({ on: HALL, tex: 'B:walls/metaldark', w: 10, ft: 8, see: true, pts, ...(holes && { holes }) })

export const walls: WallRow[] = [
  ...HALL_PIERS.map((pts): WallRow => ({ ...brick(HALL, pts), closed: true })),
  ...[HILL, CELL_PIER].map((pts): WallRow => ({ ...brick(CELLS, pts), closed: true })),

  // главный этаж
  door(HALL, '0.45,15 0.45,17', 0.45, 16, 'double', 2),
  door(HALL, '8.5,2 8.5,3', 8.5, 2.5),
  door(HALL, '8.5,7 8.5,8.1', 8.5, 7.55),
  door(HALL, '8.5,11 8.5,13', 8.5, 12, 'double', 2),
  door(HALL, '13,6.5 14,6.5', 13.5, 6.5),
  door(HALL, '13,10.7 14,10.7', 13.5, 10.7),
  door(HALL, '11.5,12 11.5,13', 11.5, 12.5),
  door(HALL, '11.5,15 11.5,16', 11.5, 15.5),
  door(HALL, '11.5,17.1 11.5,18', 11.5, 17.55, 'wood', 0.9),
  window(14.6, 1.1, 3.05),
  window(14.6, 3.95, 5.95),
  window(15.5, 11.5, 12.75),
  window(15.5, 14.55, 15.9),
  window(15.5, 17.35, 19),
  // тамбур, через который конвой выводит заключённых в зал
  thin(HALL, '8,5.9 6.9,5.9 6.9,8.2 8,8.2', [[7.45, 8.2, 0.75, 'wood']]),
  thin(HALL, '9,8.2 12,8.2'),
  thin(HALL, '9,10.9 11,10.9', [[10, 10.9, 0.9, 'wood']]),
  // уборные
  thin(HALL, '1,17.1 3,17.1 3,19.1', [
    [3, 17.65, 0.7, 'wood'],
    [3, 18.6, 0.7, 'wood'],
  ]),
  thin(HALL, '1,18.12 3,18.12'),
  // клетка обвиняемого
  { ...iron('3.4,6.8 5.6,6.8 5.6,8.1 3.4,8.1', [[3.4, 7.45, 0.9, 'gap']]), closed: true },
  // обрыв к нижней улице: видно далеко, но прыгать десять футов
  { on: HALL, tex: 'I:walls/stones1c', w: 12, ft: 3, see: true, pts: '6.2,-4 7,-1.2 7.6,0' },
  { on: HALL, tex: 'I:walls/stones1c', w: 12, ft: 3, see: true, pts: '12.7,20 12.9,21.2 13.7,23' },

  // нижний этаж
  ...[1.5, 3.5, 5.5].map((y) => door(CELLS, `4.8,${y - 0.5} 4.8,${y + 0.5}`, 4.8, y, 'iron')),
  ...[1.5, 3.5].map((y) => door(CELLS, `6.2,${y - 0.5} 6.2,${y + 0.5}`, 6.2, y, 'iron')),
  door(CELLS, '6,7.5 7,7.5', 6.5, 7.5),
  door(CELLS, '11,4.5 12,4.5', 11.5, 4.5, 'iron'),
  door(CELLS, '14.5,1 14.5,4', 14.5, 2.5, 'iron', 2.9),
  door(CELLS, '13,10.6 14,10.6', 13.5, 10.6),
  door(CELLS, '15.5,12 15.5,13', 15.5, 12.5, 'iron'),
  thin(CELLS, '10,7 12,7'),
  thin(CELLS, '10,8.2 14,8.2', [[13.4, 8.2, 0.9, 'wood']]),
]

const STONE = 'I:patterns/normal/concrete_1d'
export const masonry: RoomRow[] = [
  ...HALL_PIERS.map((pts): RoomRow => ['Кладка', HALL, pts, STONE, 0.5]),
  ['Склон', CELLS, HILL, 'D:patterns/normal/rocks_1c', 0.3],
  ...['7.6,0 15,0 15,1 8.2,1', '16,13 16,20 12.7,20 12.3,19.1 15,19.1 15,13', CELL_PIER].map((pts): RoomRow => ['Кладка', CELLS, pts, STONE, 0.5]),
]
/** верхняя улица и склон до обрыва */
export const UPPER_STREET: Pts = '-4,-4 6.2,-4 7,-1.2 7.6,0 0,0 0,20 12.7,20 12.9,21.2 13.7,23 -4,23'
