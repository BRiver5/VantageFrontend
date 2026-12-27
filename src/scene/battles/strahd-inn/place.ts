/**
 * Постоялый двор «Синяя Вода» (Валлаки, N2) по плану книги: зал в два света, верхние комнаты на столбах и тайный чердак.
 * Клетка плана – 5 футов. (0, 0) – угол конюшни по x и северная стена дома по y; все три этажа в одних координатах.
 */
import { ridge } from '../alley/houses'
import { roofEdge, type Hole, type Item, type Pts, type RoomRow, type WallRow } from '../plan'
import { box, rail } from '../strahd-village/kit'

export const GROUND = 'ground'
export const UPPER = 'upper'
export const ATTIC = 'attic'
const MAP: Pts = box(-4, -4, 26, 18)
const HOUSE: Pts = '5,0 13,0 13,5 14,5 14,7 13,7 13,8 12,8 12,9 10,9 10,8 5,8'
const STABLE: Pts = box(0, 2, 5, 6)
const ABOVE: Pts = '5,0 13,0 13,4 17,4 17,10 7,10 7,8 5,8'
/** под верхним этажом: столбы и утоптанная земля */
const UNDER: Pts = '13,4 17,4 17,10 7,10 7,8 10,8 10,9 12,9 12,8 13,8 13,7 14,7 14,5 13,5'
const NEIGHBOR: Pts = '15.9,-0.6 17.6,1.1 20.6,-1.9 18.9,-3.6'
const STABLE_ROOF: Pts = box(-0.2, 1.8, 5.2, 6.4)
const HALL: Pts = '9,0 13,0 13,8 12,8 12,9 10,9 10,8 9,8'
/** что видно с балконов и с сеновала */
export const VOID: Pts = '12,0 13,0 13,8 9,8 9,1 12,1'
export const PIT: Pts = box(0, 4, 3, 2)
export const BALCONIES: Pts = '8,0 12,0 12,1 9,1 9,8 8,8'
export const GUEST: Pts = box(13, 4, 1, 4)
export const LOFT: Pts = '0,3 5,3 5,7 0,7 0,6 3,6 3,4 0,4'
export const SECRET_ATTIC: Pts = box(6, 1, 2, 7)

const DARK = 'S:terrain/ch_dirtdark_base'
const SHADE = 'S:terrain/ch_dirtdark_detail'
const RED = 'D:patterns/normal/roof_red'
const PLANKS = 'I:patterns/normal/wood_1b'
const ROOM = 'I:patterns/normal/wood_1d'
const DUSTY = 'D:patterns/normal/wood'
const STRAW = 'S:terrain/ch_hay_to_dirt'
const DIRT = 'N:terrain/ch_dirty'

/** пятно земли без острых углов: углы срезаны трижды, у края карты точки стоят на месте */
const worn = (outline: Pts): Pts => {
  type P = [number, number]
  const edge = ([x]: P) => x <= -4 || x >= 22
  const cut = (p: P[]) =>
    p.flatMap((b, i): P[] => {
      const [a, c] = [p[(i + p.length - 1) % p.length], p[(i + 1) % p.length]]
      const to = ([x, y]: P): P => [b[0] + (x - b[0]) / 4, b[1] + (y - b[1]) / 4]
      return edge(b) ? [b] : [to(a), to(c)]
    })
  const all = outline.split(' ').map((s) => s.split(',').map(Number) as P)
  return cut(cut(cut(all)))
    .map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`)
    .join(' ')
}
/** двор одинаков на всех этажах, сверху он темнее */
const yard = (on: string): RoomRow[] => [
  ...[DARK, 'B:terrain/grassmix_dark'].map((f): RoomRow => ['Двор', on, MAP, f, 1, false]),
  [
    'Утоптанная земля',
    on,
    worn(
      '22,3.9 19.4,3.2 16.6,3.4 14.4,4.4 13,5 13,8.4 9.6,8.9 5.2,8.6 2,8.4 -1,8.9 -4,8.6 -4,11.6 1,11.2 1.8,12.4 1.9,14.6 4.6,14.6 4.8,12.6 6,11.9 12,11.6 18,11.8 20,10 22,9.3',
    ),
    DIRT,
    1,
    false,
  ],
  ['Утоптанная земля', on, '-4,3.6 0,3.9 0,6.2 -4,6.8', DIRT, 1, false],
  ...(on === GROUND ? [] : [['Двор внизу', on, MAP, SHADE, 1, false] as RoomRow]),
  ['Крыша соседа', on, NEIGHBOR, 'D:patterns/normal/roof_blue', 1, false],
]
export const ROOMS: RoomRow[] = [
  ...[GROUND, UPPER, ATTIC].flatMap(yard),
  ['Навес под верхним этажом', GROUND, UNDER, DIRT, 0.75],
  ['N2f. Конюшня', GROUND, STABLE, DIRT, 0.5],
  ['N2f. Конюшня', GROUND, STABLE, STRAW, 0.5],
  ['Площадка наружной лестницы', GROUND, box(13, 3, 1, 1), DUSTY, 1, false],
  ['Наружная лестница', UPPER, box(13, 0, 1, 4), DUSTY, 1, false],
  ['N2c. Общий зал', GROUND, HALL, PLANKS, 0.35],
  ['N2c. Крыльцо', GROUND, box(13, 5, 1, 2), PLANKS, 0.35],
  ['N2c. За стойкой', GROUND, box(8, 3, 1, 5), DUSTY, 0.35],
  ['N2e. Кухня', GROUND, box(5, 0, 4, 3), 'I:patterns/normal/stone_tiles_1b', 0.4],
  ['N2d. Винная кладовая', GROUND, '6,3 8,3 8,8 5,8 5,7 6,7', DUSTY, 0.25],
  ['Тайная лестница', GROUND, box(5, 3, 1, 2), DUSTY, 0.35],
  ['N2g. Кладовка', GROUND, box(5, 5, 1, 2), DUSTY, 0.4],
  // верх
  ['Крыша конюшни', UPPER, STABLE_ROOF, RED, 1, false],
  ['Конюшня внизу', UPPER, box(0, 3, 5, 4), DIRT, 0.4],
  ['Конюшня внизу', UPPER, box(0, 3, 5, 4), STRAW, 0.4],
  ['N2h. Сеновал', UPPER, LOFT, DUSTY, 0.6],
  ['N2h. Сеновал', UPPER, LOFT, STRAW, 0.6],
  ['Зал внизу', UPPER, box(9, 0, 4, 8), PLANKS, 0.3],
  ['Зал внизу', UPPER, VOID, SHADE, 0.2],
  ['N2j. Большой балкон', UPPER, BALCONIES, ROOM, 0.35],
  ['N2p. Спальня хозяев', UPPER, box(5, 0, 3, 4), ROOM, 0.4],
  ['N2i. Тайный коридор', UPPER, '5,4 6,4 6,7 8,7 8,8 5,8', DUSTY, 0.45],
  ['N2o. Комната мальчиков', UPPER, box(6, 4, 2, 3), ROOM, 0.35],
  ['N2n. Комната Риктавио', UPPER, box(7, 8, 2, 2), ROOM, 0.4],
  ['N2m. На четверых', UPPER, box(9, 8, 5, 2), ROOM, 0.4],
  ['N2k. Гостевой балкон', UPPER, GUEST, ROOM, 0.35],
  ['N2l. На двоих', UPPER, box(14, 4, 3, 3), ROOM, 0.4],
  ['N2l. На двоих', UPPER, box(14, 7, 3, 3), ROOM, 0.4],
  // чердак
  ['Крыша конюшни', ATTIC, STABLE_ROOF, RED, 1, false],
  ['Крыша', ATTIC, ABOVE, RED, 1, false],
  ['N2q. Тайный чердак', ATTIC, SECRET_ATTIC, DUSTY, 0.85],
]

const inner = (on: string, pts: Pts, holes: Hole[] = [], see = false): WallRow => ({ on, tex: 'I:walls/wallint2a', pts, holes, ...(see && { see, ft: 5 }) })
const windows = (at: [number, number][], w = 0.7): Hole[] => at.map(([x, y]) => [x, y, w, 'glass'])
const outer = (on: string, pts: Pts, holes: Hole[], closed = true): WallRow => ({ on, tex: 'I:walls/bricks1e', w: 20, closed, pts, holes })
const stall = (x: number, y: number, top: boolean): WallRow => {
  // калитка смотрит в средний проход
  const [from, to] = top ? [y, y + 2] : [y + 2, y]
  return inner(GROUND, x ? `${x},${from} ${x},${to} ${x + 2},${to}` : `2,${from} 2,${to} 0,${to}`, [[x + 1, to, 1, 'wood']], true)
}

export const WALLS: WallRow[] = [
  roofEdge(UPPER, STABLE_ROOF),
  roofEdge(ATTIC, STABLE_ROOF),
  roofEdge(ATTIC, ABOVE),
  ...[GROUND, UPPER, ATTIC].map((on): WallRow => ({ on, tex: 'I:walls/bricks1c', w: 14, closed: true, pts: NEIGHBOR })),
  // конёк соседской крыши
  ...[GROUND, UPPER, ATTIC].map((on): WallRow => ({ on, tex: null, tint: '#46606e', w: 7, ft: 0, see: true, pass: true, pts: '16.75,0.25 19.75,-2.75' })),
  // первый этаж
  outer(
    GROUND,
    '5,2 0,2 0,8 5,8',
    [
      [2.5, 2, 0.9, 'wood'],
      [0, 5, 1.9, 'double'],
      [2.5, 8, 0.9, 'wood'],
    ],
    false,
  ),
  outer(GROUND, HOUSE, [
    ...windows([
      [5.5, 0],
      [7.8, 0],
      [8.55, 0],
      [12.5, 0],
      [5, 0.55],
      [9.4, 8],
      [12.5, 8],
      [10, 8.5],
      [12, 8.5],
      [13, 2.4],
    ]),
    [11, 9, 1.2, 'glass'],
    [5, 1.5, 0.8, 'wood'],
    [5, 5.55, 0.8, 'wood'],
    [6.05, 8, 1.2, 'double'],
    [14, 6, 1.4, 'double'],
  ]),
  inner(GROUND, '9,0 9,3'),
  inner(GROUND, '5,3 9,3', [
    [5.5, 3, 0.8, 'wood'],
    [6.5, 3, 0.8, 'wood'],
    [8.5, 3, 0.8, 'gap'],
  ]),
  inner(GROUND, '6,3 6,7 5,7'),
  inner(GROUND, '5,5 6,5'),
  inner(GROUND, '8,3 8,5.12'),
  inner(GROUND, '7,5 8,5'),
  inner(GROUND, '7,6 8.1,6'),
  inner(GROUND, '7,7 8.1,7'),
  stall(0, 2, true),
  stall(3, 2, true),
  stall(0, 6, false),
  stall(3, 6, false),
  rail(GROUND, '9,1 12,1'),
  rail(GROUND, '14,0 14,4 13,4'),
  // верхний этаж
  inner(
    UPPER,
    '5,3 0,3 0,7 5,7',
    windows(
      [
        [0, 3.5],
        [0, 6.5],
      ],
      0.6,
    ),
  ),
  outer(UPPER, ABOVE, [
    ...windows([
      [5.5, 0],
      [7.55, 0],
      [8.5, 0],
      [5, 0.55],
      [5.55, 8],
      [15.5, 4],
      [17, 5.5],
      [17, 8.6],
      [7.6, 10],
      [9.6, 10],
      [11.55, 10],
      [13.4, 10],
      [15.6, 10],
    ]),
    [5, 3.5, 0.8, 'wood'],
    [13.5, 4, 0.8, 'wood'],
  ]),
  inner(UPPER, '8,0 8,8', [
    [8, 0.6, 0.8, 'wood'],
    [8, 5.5, 0.8, 'wood'],
    [8, 7.5, 0.8, 'wood'],
  ]),
  inner(UPPER, '5,4 8,4'),
  inner(UPPER, '6,4 6,7 8,7'),
  inner(UPPER, '7,8 14,8', [
    [8.5, 8, 0.8, 'wood'],
    [13.5, 8, 0.8, 'wood'],
  ]),
  inner(UPPER, '9,8 9,10'),
  inner(UPPER, '14,4 14,10', [
    [14, 5.5, 0.8, 'wood'],
    [14, 7.5, 0.8, 'wood'],
  ]),
  inner(UPPER, '14,7 17,7'),
  rail(UPPER, '12,0 12,1 9,1 9,8'),
  rail(UPPER, '13,4 13,8'),
  rail(UPPER, '0,4 3,4 3,5'),
  rail(UPPER, '3,6 0,6'),
  rail(UPPER, '14,4 14,0'),
  // чердак
  { ...inner(ATTIC, SECRET_ATTIC, [[6.45, 8, 0.5, 'glass']]), closed: true, w: 16 },
]
export const RIDGES: Item[] = [...ridge(9, 0, 9, 10, true), ...ridge(9.2, 7, 17, 7, true), ...ridge(0, 5, 5, 5, true)]
