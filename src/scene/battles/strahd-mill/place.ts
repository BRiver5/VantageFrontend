/**
 * Старая Костедробилка («Проклятие Страда», O) по плану книги: круглая башня в четыре этажа, у́же к верху, вокруг неё обломки настила.
 * Клетка плана – 5 футов, но бою внутри нужно место, поэтому здесь одна клетка книги – две карты.
 * (0, 0) – вал посреди башни, x вправо, y вниз. Углы – градусы от востока по часовой.
 */
import { back, blob, join, read, ribbon, smooth, write, type XY } from '../frost-dougan/place'
import type { Pts, RoomRow, WallRow } from '../plan'
import { box, inner, rail } from '../strahd-village/kit'

export const KITCHEN = 'kitchen'
export const STONE = 'stone'
export const BEDROOM = 'bedroom'
export const DOME = 'dome'
export const FLOORS = [KITCHEN, STONE, BEDROOM, DOME]

export const polar = (r: number, deg: number): XY => [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180)]
const arc = (r: number, from: number, to: number): Pts => {
  const n = Math.max(1, Math.ceil(Math.abs(to - from) / 6))
  return write(Array.from({ length: n + 1 }, (_, i) => polar(r, from + ((to - from) * i) / n)))
}
/** кусок кольца: стена, марш лестницы */
const sector = (r0: number, r1: number, from: number, to: number): Pts => join(arc(r1, from, to), arc(r0, to, from))
const disk = (r: number): Pts => arc(r, 0, 354)

// ─── башня: наружный и внутренний радиус, проёмы ───
type Tower = { on: string; out: number; in: number; gaps: [from: number, to: number][]; jamb: number }
const CORNERS: [number, number][] = [45, 135, 225, 315].map((a) => [a - 8, a + 8])
const TOWERS: Tower[] = [
  { on: KITCHEN, out: 4.2, in: 3.66, gaps: [[36, 56]], jamb: 0.3 },
  { on: STONE, out: 4.2, in: 3.66, gaps: CORNERS, jamb: 0.3 },
  { on: BEDROOM, out: 3.32, in: 2.78, gaps: CORNERS.map(([a, b]) => [a - 2, b + 2]), jamb: 0.3 },
  // дыры в куполе: узкие щели, через них падает свет
  { on: DOME, out: 2.17, in: 1.72, gaps: [0, 45, 90, 135, 180, 270, 315].map((a) => [a - 2, a + 2]), jamb: 0 },
]
/** простенок; у окон и двери кладка выступает наружу */
const pier = (t: Tower, from: number, to: number): Pts => {
  const step = t.jamb ? 0.32 * (180 / Math.PI / t.out) : 0
  return t.jamb
    ? join(arc(t.out + t.jamb, from, from + step), arc(t.out, from + step, to - step), arc(t.out + t.jamb, to - step, to), arc(t.in, to, from))
    : sector(t.in, t.out, from, to)
}
const piers = (t: Tower): Pts[] => t.gaps.map(([, b], i) => pier(t, b, t.gaps[(i + 1) % t.gaps.length][0] + (i === t.gaps.length - 1 ? 360 : 0)))
const chord = (r: number, [a, b]: [number, number]): Pts => write([polar(r, a), polar(r, b)])

const BRICK = 'I:walls/bricks1e'
const masonry: WallRow[] = TOWERS.flatMap((t) => [
  ...piers(t).map((pts): WallRow => ({ on: t.on, tex: BRICK, w: 12, closed: true, pts })),
  ...t.gaps.map((g): WallRow => {
    const pts = chord((t.out + t.in) / 2, g)
    if (t.on === KITCHEN) {
      const [x, y] = polar(3.93 * Math.cos((10 * Math.PI) / 180), 46)
      return { on: t.on, tex: BRICK, w: 14, pts, holes: [[x, y, 1.15, 'wood']] }
    }
    if (t.on === DOME) return { on: t.on, tex: null, tint: '#c9d2d8', w: 6, pts, see: true }
    // стёкла закопчены: сквозь них не видно
    return { on: t.on, tex: null, tint: '#59636b', w: 11, pts }
  }),
])

// ─── лестницы: вдоль стены против часовой, с кухни на север, от жёрнова на юг ───
export const LOW = { in: 2.16, out: 3.62, from: 0, to: -90 }
export const HIGH = { in: 1.85, out: 2.75, from: 180, to: 90 }
export const HATCH: Pts = box(0.1, -1.6, 1, 1)

// ─── настил: доски от стены наружу ───
const jag = (n: number) => {
  const v = Math.sin(n * 91.7) * 437.5
  return v - Math.floor(v)
}
const board = (deg: number, side: number, half: number, long: number, n: number): Pts => {
  const [c, s] = polar(1, deg)
  const at = (r: number, t: number): XY => [r * c - t * s, r * s + t * c]
  const end = 4.1 + long
  // доска начинается у кладки, а стена круглая
  const foot = (t: number) => Math.sqrt(4.23 ** 2 - t * t)
  return write([
    at(foot(side - half), side - half),
    at(end - 0.35 * jag(n), side - half),
    at(end - 0.5 * jag(n + 7), side),
    at(end - 0.25 * jag(n + 3), side + half),
    at(foot(side + half), side + half),
  ])
}
/** уцелевшие куски: угол, число досок, длина */
const DECKS: [number, number, number][] = [
  [234, 5, 1.95],
  [205, 3, 1.8],
  [169, 8, 1.9],
  [302, 5, 1.75],
  [340, 3, 1.75],
  [29, 4, 1.95],
  [70, 4, 1.8],
]
/** торчащие обломки: угол, длина */
const STUBS: [number, number][] = [
  [249, 0.7],
  [256, 0.55],
  [277, 1.1],
  [286, 1.1],
  [318, 0.8],
  [354, 0.7],
  [6, 0.8],
  [14, 0.95],
  [88, 1.1],
  [96, 0.6],
  [118, 0.85],
  [125, 0.8],
  [149, 0.6],
]
const BOARDS: Pts[] = [
  ...DECKS.flatMap(([deg, n, long], k) => Array.from({ length: n }, (_, i) => board(deg, (i - (n - 1) / 2) * 0.33, 0.15, long, k * 11 + i))),
  ...STUBS.map(([deg, long], i) => board(deg, 0, 0.08, long, 100 + i)),
]

// ─── утёс ───
export const [WEST, NORTH, COLS, ROWS] = [-19, -16, 33, 29]
const MAP = box(WEST, NORTH, COLS, ROWS)
/** край утёса: юго-запад карты обрывается в долину */
const EDGE = smooth('-19,3.6 -16.8,4.1 -14.6,4.6 -12.2,6.4 -9.6,7.1 -7.6,8.9 -5.2,9.6 -3.6,11.2 -2.9,13')
export const overEdge = ([x, y]: XY): number => Math.min(...read(EDGE).map(([a, b]) => Math.hypot(a - x, b - y))) * (below([x, y]) ? -1 : 1)
const below = ([x, y]: XY) => {
  const p = read(EDGE)
  const i = p.findIndex(([a]) => a > x)
  if (i <= 0) return false
  const [[ax, ay], [bx, by]] = [p[i - 1], p[i]]
  return y > ay + ((by - ay) * (x - ax)) / (bx - ax)
}
const ROAD: Pts = '2.6,2.7 4.6,4.7 6.6,6.2 9,6.8 11.4,6.7 14,7.2'
const TO_STONES: Pts = '4.4,4.6 1.6,6.2 -2.6,6 -5.7,3.4 -6.6,-0.6 -8,-4 -10,-6.6'
export const offTrail = ([x, y]: XY) => Math.min(...[ROAD, TO_STONES].flatMap((t) => read(smooth(t))).map(([a, b]) => Math.hypot(a - x, b - y)))
/** середина круга из четырёх мегалитов на краю леса */
export const RING: XY = [-11.4, -8.6]

const GRASS = 'B:terrain/grassmix_dark'
const DIRT = 'N:terrain/ch_dirty'
const DARK = 'S:terrain/ch_dirtdark_base'
const out = (on: string, name: string, pts: Pts, floor: string, alpha?: number): RoomRow => [name, on, pts, floor, 1, false, alpha]
const land = (on: string): RoomRow[] => [
  out(on, 'Утёс', MAP, DARK),
  out(on, 'Утёс', MAP, GRASS),
  out(on, 'Тропа к камням', ribbon(TO_STONES, 0.45, 0.08), DIRT, 0.7),
  out(on, 'Круг камней', blob(RING[0], RING[1], 3, 2), DIRT, 0.7),
  out(on, 'Тропа к дороге', ribbon(ROAD, 0.85, 0.12), DIRT),
  out(on, 'Долина далеко внизу', join(EDGE, '-19,13'), GRASS),
  out(on, 'Долина далеко внизу', join(EDGE, '-19,13'), DARK, 0.75),
]

const F = {
  slabs: 'I:patterns/normal/stone_tiles_1b',
  planks: 'I:patterns/normal/wood_1b',
  old: 'D:patterns/normal/planks_1d',
  wall: 'I:patterns/normal/concrete_1d',
}
const stairwell = (on: string, s: typeof LOW, light: number): RoomRow => ['Лестница', on, sector(s.in, s.out + 0.04, s.from, s.to), F.wall, light]
const deck = (on: string, alpha?: number) => BOARDS.map((pts) => out(on, 'Обломки настила', pts, F.old, alpha))
const solid = (t: Tower): RoomRow[] => piers(t).map((pts) => ['Стена мельницы', t.on, pts, F.wall, 0.8])
/** башня сужается: сверху видно стену нижних этажей */
const slope = (on: string, r: number): RoomRow => out(on, 'Скат стены', disk(r), F.wall)

export const ROOMS: RoomRow[] = [
  ...FLOORS.flatMap(land),
  ['O1. Кухня', KITCHEN, disk(3.93), F.slabs, 0.55],
  stairwell(KITCHEN, LOW, 0.4),
  ...solid(TOWERS[0]),
  // настил над головой: снизу виден полупрозрачным
  ...deck(KITCHEN, 0.5),

  ...deck(STONE),
  ['O2. Костедробилка', STONE, disk(3.93), F.planks, 0.75],
  stairwell(STONE, LOW, 0.45),
  stairwell(STONE, HIGH, 0.75),
  ['Жёрнов', STONE, disk(1.4), F.wall, 0.9],
  ...solid(TOWERS[1]),

  ...deck(BEDROOM),
  slope(BEDROOM, 4.2),
  ['O3. Спальня', BEDROOM, disk(3.05), F.planks, 0.75],
  stairwell(BEDROOM, HIGH, 0.45),
  ...solid(TOWERS[2]),

  ...deck(DOME),
  slope(DOME, 4.2),
  slope(DOME, 3.32),
  ['O4. Чердак под куполом', DOME, disk(1.95), F.old, 0.8],
  ...solid(TOWERS[3]),
]

const edge = (on: string, pts: Pts, tint: string, w: number): WallRow => ({ on, tex: null, tint, w, ft: 0, see: true, pass: true, closed: true, pts })
const beam = (pts: Pts, w: number): WallRow => ({ on: DOME, tex: 'B:paths/Roof_Beam_Path_01', w, ft: 0, see: true, pass: true, pts })
/** ступица и концы крыльев на плане */
export const HUB: XY = [-2.15, -2.5]
const SAILS: [XY, XY] = [
  [-7.25, 2.3],
  [3.5, -7.3],
]

export const WALLS: WallRow[] = [
  ...FLOORS.map((on): WallRow => ({ on, tex: 'N:paths/SEASON_rock_4', w: 130, ft: 0, see: true, pass: true, pts: back(EDGE) })),
  ...masonry,
  ...[STONE, BEDROOM, DOME].flatMap((on) => BOARDS.map((pts) => edge(on, pts, '#3a2e26', 3))),
  edge(BEDROOM, disk(4.2), '#4d4a48', 4),
  edge(DOME, disk(4.2), '#4d4a48', 4),
  edge(DOME, disk(3.32), '#4d4a48', 4),
  // кухня: перегородка у верха лестницы и борт марша
  { on: KITCHEN, tex: BRICK, w: 14, pts: `0,-3.75 0,${-LOW.in}` },
  rail(KITCHEN, arc(LOW.in, LOW.from, LOW.to)),
  // жёрнов невысокий: на него можно встать, иначе к южной половине не пройти
  { ...edge(STONE, disk(1.4), '#3b383d', 7), ft: 2 },
  edge(STONE, disk(1.05), '#8d8893', 3),
  edge(STONE, disk(0.7), '#8d8893', 3),
  // ограждение проёма и борта марша наверх
  rail(STONE, join(arc(LOW.in, LOW.to, LOW.from), '3.66,0')),
  rail(STONE, join(arc(HIGH.in, HIGH.from, HIGH.to), arc(HIGH.out, HIGH.to, HIGH.from))),
  // спальня: ограждение проёма и чулан
  rail(BEDROOM, join('-2.78,0', arc(HIGH.in, HIGH.from, HIGH.to))),
  inner(BEDROOM, '2.66,-0.85 1.4,-0.85'),
  inner(BEDROOM, '2.66,0.85 1.4,0.85'),
  // крылья: сверху обе пары сливаются в одну линию
  beam(write(SAILS), 30),
  beam(write([HUB, polar(0.55, 229)]), 24),
]

/** зоны лестниц: вверх – на последних ступенях, вниз – на первых */
export const zone = (s: typeof LOW, from: number, to: number): Pts => sector(s.in + 0.05, s.out, from, to)
