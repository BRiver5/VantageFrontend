/** Дома вокруг переулка: контуры, коньки и трубы. Рисуются на обоих этажах: снизу это глухие стены, сверху крыши. */
import type { Item, Pts, RoomRow, WallRow } from '../plan'

export const GROUND = 'ground'
export const ROOFS = 'roofs'
export const BOTH = [GROUND, ROOFS]

/** контур и номер крыши в палитре сезона */
const HOUSES: [Pts, number][] = [
  ['1,-1 6.95,-1 6.95,9 1,9', 0],
  ['6.95,-1 12,-1 12,10 6.95,10', 1],
  ['12,-1 16.05,-1 16.05,5 12,5', 2],
  ['23.05,-1 26.1,-1 30.15,3.3 23.05,8', 0],
  // дом через улицу: за ним в комнате ждут NPC
  ['27.1,-1 35,-1 35,7', 2],
  ['32.05,5.2 35,8.15 35,16.85 29.2,10.4 28.05,9', 1],
  ['25.95,12 29.2,10.4 35,16.85 35,22.15 25.95,22.15', 2],
  ['21.1,13 25.95,13 25.95,25 17.9,25 21.1,19.4', 3],
  ['14.95,15 21.05,18.05 17.2,25 9.9,25 9.9,21 10.35,20 12.25,20', 1],
  ['1,12 5.95,12 5.95,18 3.9,18 3.9,21 1,21', 2],
  ['5.95,13 8.95,13 10,13.6 11,14 13,15 10.35,20 9.9,21 5.95,19.15', 0],
  ['28,22.15 35,22.15 35,25 28,25', 0],
]
/** дом L1 одноэтажный, лавка L2 в три этажа, как соседи */
export const HOME: Pts = '13,7 18.1,7 18.1,11.1 13,11.1'
export const SHOP: Pts = '18.1,-1 23.05,-1 23.05,8 21.1,8 21.1,10.1 18.1,10.1'

/** у части черепицы бахрома на краю плитки: под неё ложится ровная подкладка того же цвета */
export const TILED = [
  ['D:patterns/normal/roof_blue'],
  ['D:patterns/normal/roof_red'],
  ['D:patterns/normal/roof_blue', 'B:patterns/normal/Roof_Shingle_Blue'],
  ['I:patterns/normal/concrete_1b', 'S:patterns/normal/roof_hay3'],
  ['D:patterns/normal/roof_blue', 'B:patterns/normal/Roof_Tiles_01'],
]
/** снег на черепице полупрозрачный, под ним белая основа */
export const SNOWY = ['roof_tiles_2snow', 'roof_scale_1snow', 'roof_wood_1snow', 'roof_wood_2snow', 'roof_scale_1snow'].map((f) => [
  'I:patterns/normal/carpet_1a',
  `D:patterns/normal/${f}`,
])

type Roofs = string[][]
export const houseRooms = (roofs: Roofs): RoomRow[] =>
  BOTH.flatMap((on) => HOUSES.flatMap(([pts, k]) => roofs[k].map((f): RoomRow => ['Крыша', on, pts, f, 1, false])))
export const middleRoofs = (roofs: Roofs): RoomRow[] => [
  ...roofs[4].map((f): RoomRow => ['Крыша дома, 10 футов', ROOFS, HOME, f, 1, false]),
  ...roofs[1].map((f): RoomRow => ['Крыша лавки', ROOFS, SHOP, f, 1, false]),
]
export const houseWalls: WallRow[] = [
  ...HOUSES.map(([pts]): WallRow => ({ on: GROUND, tex: 'I:walls/bricks1c', w: 14, closed: true, pts })),
  // край крыши: только видно, где он; прыгать и спускаться не мешает
  ...[...HOUSES.map(([pts]) => pts), HOME, SHOP].map((pts): WallRow => ({
    on: ROOFS,
    tex: null,
    tint: '#3a322e',
    w: 6,
    ft: 1,
    see: true,
    pass: true,
    closed: true,
    pts,
  })),
]

/** конёк кусками по 4 клетки, чтобы черепица не растягивалась */
export const ridge = (x1: number, y1: number, x2: number, y2: number, red = false): Item[] => {
  const len = Math.hypot(x2 - x1, y2 - y1)
  const n = Math.ceil(len / 4)
  const rot = Math.round((Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI) + 90
  return Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n
    return [red ? 'B:Roof_Top' : 'B:Roof_Top_02', x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, rot, { name: 'Конёк', z: 2, flat: true, size: [0.4, len / n + 0.05] }]
  })
}
export const chimney = (x: number, y: number, rot = 0): Item => ['D:chimney_4aa', x, y, rot, { name: 'Труба', size: [0.75, 0.75], ft: 5, move: true }]

/** над домом и лавкой: видно только с крыш */
export const TOPS: Item[] = [...ridge(13, 9.05, 18.1, 9.05), ...ridge(20.6, -1, 20.6, 8, true), chimney(15.35, 8.1)]

export const SKYLINE: Item[] = [
  ...ridge(4, -1, 4, 9),
  ...ridge(9.7, -1, 9.7, 10, true),
  ...ridge(14, -1, 14, 5),
  ...ridge(26.1, 1.5, 24.4, 6.9),
  ...ridge(30.4, 7.2, 35, 12.2, true),
  ...ridge(18.15, 16.7, 13.2, 25, true),
  ...ridge(1, 15, 5.95, 15),
  ...ridge(2.5, 16.8, 2.5, 21),
  ...ridge(8.9, 13, 7.9, 20),
  ...ridge(30.7, 22.15, 30.7, 25),
  chimney(9.2, 5.3),
  chimney(15.7, 2.6),
  chimney(3.7, 16.7),
  chimney(8.8, 16.4, 10),
  chimney(17, 19, 30),
  chimney(30.35, 10.35, 45),
]
