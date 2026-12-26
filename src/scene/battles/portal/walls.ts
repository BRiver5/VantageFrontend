/** Стены «Зияющего портала»: общий зал и две галереи вокруг колодца. Клетка — 5 футов, ноль — северо-западный угол дома. */
import type { Hole, Pts, RoomRow, WallRow } from '../plan'

export const HALL = 'hall'
export const SECOND = 'second'
export const THIRD = 'third'
export const UPPER = [SECOND, THIRD]

/** колодец шириной 40 футов и вырез галерей над ним */
export const WELL: [x: number, y: number] = [12, 11]
const R_WELL = 4
const R_HOLE = 5.4
const arc = ([x, y]: [number, number], r: number, from: number, to: number): Pts => {
  const n = Math.ceil(Math.abs(to - from) / 12)
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180
    return `${(x + r * Math.cos(a)).toFixed(2)},${(y + r * Math.sin(a)).toFixed(2)}`
  }).join(' ')
}
const ring = (r: number): Pts => arc(WELL, r, 0, 348)
export const HOLE = ring(R_HOLE)
/** пол галереи без выреза: обход по стенам, потом вокруг дыры */
export const GALLERY: Pts = `0,11 0,0 28,0 28,22 0,22 0,11 ${arc(WELL, R_HOLE, 180, -180)}`

/** винтовые лестницы: западная из зала на второй этаж, восточная со второго на третий */
export const WEST: [number, number] = [2.2, 9]
export const EAST: [number, number] = [21.4, 15.6]
export const step = ([x, y]: [number, number]): Pts => `${x - 0.55},${y - 0.55} ${x + 0.55},${y - 0.55} ${x + 0.55},${y + 0.55} ${x - 0.55},${y + 0.55}`

const OUTER = 'I:walls/bricks1e'
const INNER = 'I:walls/wallint2a'
const HOUSE: Pts = '0,0 28,0 28,22 0,22'
const wall = (on: string, pts: Pts, holes?: Hole[]): WallRow => ({ on, tex: INNER, pts, ...(holes && { holes }) })
const rail = (on: string, pts: Pts, closed = false): WallRow => ({ on, tex: null, tint: '#8a3226', w: 8, ft: 3, see: true, closed, pts })
const glass = (at: [number, number][]): Hole[] => at.map(([x, y]) => [x, y, 1.2, 'glass'])

export const walls: WallRow[] = [
  {
    on: HALL,
    tex: OUTER,
    w: 28,
    closed: true,
    pts: HOUSE,
    holes: [
      [12, 22, 2, 'double'],
      [0, 14, 1, 'wood'],
      [2.4, 0, 1, 'wood'],
      ...glass([
        [5, 22],
        [19, 22],
        [28, 5],
        [28, 16.2],
      ]),
    ],
  },
  wall(HALL, '0,5.2 6,5.2 6,0', [
    [3.4, 5.2, 1, 'wood'],
    [6, 2, 1, 'wood'],
  ]),
  // борт колодца по пояс, с востока разомкнут: оттуда шагают на люльку
  { on: HALL, tex: 'I:walls/stones1c', w: 26, ft: 3, see: true, pts: arc(WELL, R_WELL + 0.1, 11, 349) },
  rail(HALL, arc(WEST, 1.2, 180, 450)),
  // выгородки у стен
  ...[HALL, ...UPPER].flatMap((on) => [wall(on, '28,14.4 25.2,14.4'), wall(on, '28,18 25.2,18'), wall(on, '0,17.6 2.8,17.6')]),
  ...UPPER.flatMap((on): WallRow[] => [
    {
      on,
      tex: OUTER,
      w: 28,
      closed: true,
      pts: HOUSE,
      holes: glass([
        [3, 0],
        [9, 0],
        [15, 0],
        [21, 0],
        [5, 22],
        [12, 22],
        [19, 22],
        [28, 2.4],
        [28, 16.2],
      ]),
    },
    wall(on, '0,4.4 24,4.4', [
      [4.8, 4.4, 1, 'wood'],
      [10.8, 4.4, 1, 'wood'],
      [16.8, 4.4, 1, 'wood'],
      [22.8, 4.4, 1, 'wood'],
    ]),
    ...[6, 12, 18, 24].map((x) => wall(on, `${x},0 ${x},4.4`)),
    rail(on, HOLE, true),
    rail(on, arc(EAST, 1.2, 180, 450)),
  ]),
  rail(SECOND, arc(WEST, 1.2, 180, 450)),
]

const F = {
  planks: 'I:patterns/normal/wood_1b',
  dark: 'I:patterns/normal/wood_1c',
  room: 'I:patterns/normal/wood_5a',
  stone: 'I:patterns/normal/stone_tiles_1b',
  well: 'I:patterns/normal/stones_1c',
  street: 'I:patterns/normal/cobbles_1c',
  shade: 'S:terrain/ch_dirtdark_detail',
}
const MAP: Pts = '-2,-2 30,-2 30,26 -2,26'
/** чем ближе к середине, тем темнее: до дна 140 футов */
const well = (on: string): RoomRow[] => [
  ['Колодец', on, ring(R_WELL), F.well, 0.1],
  ...[3.7, 3.1, 2.3].map((r): RoomRow => ['Глубина', on, ring(r), F.shade, 0]),
]
export const rooms: RoomRow[] = [
  ['Улица', null, MAP, F.street, 1, false],
  ...UPPER.map((on): RoomRow => ['Улица', on, MAP, F.shade, 1, false]),
  ['Общий зал', HALL, HOUSE, F.planks, 0.6],
  ['Кухня', HALL, '0,0 6,0 6,5.2 0,5.2', F.stone, 0.5],
  ['За стойкой', HALL, '6,0 17,0 17,3.6 6,3.6', F.dark, 0.6],
  ['Помост музыкантов', HALL, '25,7.4 28,7.4 28,13.2 25,13.2', F.room, 0.7],
  ...well(HALL),
  ...UPPER.flatMap((on): RoomRow[] => [
    [on === SECOND ? 'Нижняя галерея' : 'Верхняя галерея', on, HOUSE, F.planks, 0.55],
    ...[0, 6, 12, 18].map((x, i): RoomRow => [`Комната ${(on === SECOND ? 1 : 5) + i}`, on, `${x},0 ${x + 6},0 ${x + 6},4.4 ${x},4.4`, F.room, 0.35]),
    ['Зал внизу', on, HOLE, F.dark, 0.3],
    ...well(on),
  ]),
]
