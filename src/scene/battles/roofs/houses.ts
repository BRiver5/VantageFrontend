/** Дома под погоней: два ряда вдоль улицы, между ними разрывы в 10 футов, доски и канаты. Клетка — 5 футов. */
import { ridge } from '../alley/houses'
import { square } from '../alley/furniture'
import type { Item, Pts, RoomRow, WallRow } from '../plan'

export const STREET = 'street'
export const ROOFS = 'roofs'
const BOTH = [STREET, ROOFS]

/** контур и номер крыши в палитре сезона: синяя, красная, тёмная, плоская, шиферная */
const HOUSES: [Pts, number][] = [
  // северный ряд с запада на восток
  ['-1,-1 9,-1 9,7.6 8,8.6 -1,8.6', 0],
  ['11,-1 18.6,-1 18.6,8.4 11,8.4', 1],
  ['18.6,-1 26,-1 26,7.6 25,8.6 18.6,8.6', 4],
  ['28,-1 36.5,-1 36.5,8.6 28,7.8', 0],
  ['38.5,-1 46,-1 46,6.6 43.6,8.8 38.5,8.8', 3],
  ['48,-1 55,-1 55,8.6 48,8.6', 1],
  // южный ряд
  ['-1,11 7,11 7,21 -1,21', 1],
  ['9,11 17,11 17,21 9,21', 3],
  ['19,11 29,11.4 29,21 19,21', 0],
  ['29,11.4 34,12 34,21 29,21', 1],
  ['36,11.8 45,11 45,21 36,21', 4],
  ['47,11 55,11 55,21 47,21', 0],
]
/** доски через разрывы */
const PLANKS: Pts[] = [
  '8.6,1.1 11.4,1.3 11.4,2.1 8.6,1.9',
  '14.2,8 15.1,8 15.2,11.4 14.3,11.4',
  '16.6,17.2 19.4,17 19.4,17.8 16.6,18',
  '25.6,3 28.4,3.2 28.4,4 25.6,3.8',
  '40.6,8.4 41.5,8.4 41.5,11.6 40.6,11.6',
  '45.6,4.6 48.4,4.8 48.4,5.6 45.6,5.4',
]
/** широкий мостик с перилами: по нему ходят трубочисты */
const BRIDGE: Pts = '22.4,8.2 24.1,8.2 24.1,11.6 22.4,11.6'
const ROPES: Pts[] = ['8.8,5.6 11.2,5.8', '6.8,15.4 9.2,15.2', '36.3,3.4 38.7,3.6', '33.8,15.4 36.2,15.6', '44.8,17 47.2,16.8']
/** проломы под гнилой черепицей: темнота чердака */
export const ROTTEN: [x: number, y: number][] = [
  [16.9, 5],
  [32, 5.4],
  [24.4, 16.6],
  [49.1, 14.6],
]
const dark = (x: number, y: number): Pts =>
  Array.from({ length: 12 }, (_, i) => `${(x + 0.95 * Math.cos((i * Math.PI) / 6)).toFixed(2)},${(y + 0.5 * Math.sin((i * Math.PI) / 6)).toFixed(2)}`).join(' ')

export const houseRooms = (roofs: string[][]): RoomRow[] => [
  ...BOTH.flatMap((on) => HOUSES.flatMap(([pts, k]) => roofs[k].map((f): RoomRow => ['Крыша', on, pts, f, 1, false]))),
  ...ROTTEN.map(([x, y]): RoomRow => ['Гнилая крыша', ROOFS, dark(x, y), 'B:patterns/normal/xRoof_Wood_Dark', 0, false]),
  ...[...PLANKS, BRIDGE].map((pts): RoomRow => ['Доски', ROOFS, pts, 'D:patterns/normal/planks_1d', 1, false]),
]

const line = (pts: Pts, tint: string, w: number, closed = false): WallRow => ({ on: ROOFS, tex: null, tint, w, ft: 1, see: true, pass: true, closed, pts })
export const houseWalls: WallRow[] = [
  ...HOUSES.map(([pts]): WallRow => ({ on: STREET, tex: 'I:walls/bricks1c', w: 14, closed: true, pts })),
  // край крыши, доски и канаты: только видно, где они; прыгать и спускаться не мешают
  ...HOUSES.map(([pts]) => line(pts, '#3a322e', 6, true)),
  ...PLANKS.map((pts) => line(pts, '#4a3524', 4, true)),
  line('22.4,8.2 22.4,11.6', '#5a4028', 8),
  line('24.1,8.2 24.1,11.6', '#5a4028', 8),
  ...ROPES.map((pts) => line(pts, '#c9ab74', 6)),
]
export const RIDGES: Item[] = [
  ...ridge(-1, 3.8, 9, 3.8),
  ...ridge(14.8, -1, 14.8, 8.4, true),
  ...ridge(18.6, 3.8, 26, 3.8),
  ...ridge(28, 3.6, 36.5, 3.6),
  ...ridge(51.5, -1, 51.5, 8.6, true),
  ...ridge(3, 11, 3, 21, true),
  ...ridge(19, 14.2, 29, 14.4),
  ...ridge(31.5, 11.7, 31.5, 21, true),
  ...ridge(36, 16, 45, 16),
  ...ridge(51, 11, 51, 21),
]
/** приставные лестницы с улицы: клетка одна на обоих этажах; поворот — верхом к своей крыше: 90 вправо, 270 влево */
const SPOTS: [x: number, y: number, rot: number][] = [
  [9.5, 3.6, 270],
  [18.5, 12.6, 90],
  [27.5, 6.4, 90],
  [35.5, 13.4, 90],
  [46.5, 12.6, 90],
]
export const LADDERS = SPOTS.map(([x, y, rot]) => ({ x, y, rot, zone: square(x, y, 0.4, 0), deck: square(x, y, 0.55, 0) }))
