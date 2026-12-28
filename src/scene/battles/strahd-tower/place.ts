/**
 * Башня ван Рихтена («Проклятие Страда», V1–V7) по четырём планам книги. Точка (0, 0) – середина шахты подъёмника на всех этажах.
 * План увеличен вдвое: на пятифутовом плане у цепей не встанут четыре голема, а по лесам не разойтись. В книге нарисованы только
 * двор и этажи; берег островка и насыпь выдуманы по тексту, насыпь короче ста ярдов.
 */
import { blob, read, ribbon, smooth, write, type XY } from '../frost-dougan/place'
import { roofEdge, type BattlePlan, type Hole, type Pts, type RoomRow, type WallRow } from '../plan'
import { box, mark, panes, rail } from '../strahd-village/kit'

export const GROUND = 'ground'
export const SECOND = 'second'
export const THIRD = 'third'
export const FOURTH = 'fourth'
export const ABOVE = [SECOND, THIRD, FOURTH]
export const [WEST, NORTH, COLS, ROWS] = [-19, -16, 78, 44]
const MAP = box(WEST, NORTH, COLS, ROWS)

// ─── башня: четверть контура повторяется четыре раза ───
/** поворот на четверть по часовой */
const turn = ([x, y]: XY, times: number): XY => (times ? turn([-y || 0, x], times - 1) : [x, y])
const quarter = (pts: Pts, times: number) => read(pts).map((p) => turn(p, times))
const round = (pts: Pts, order = [0, 1, 2, 3]): Pts => write(order.flatMap((i) => quarter(pts, i)))
const octagon = (r: number, c: number) => round(`${-r},${-c} ${-c},${-r}`)

const BUTTRESS: Pts = '-4.1,-3.3 -4.9,-4.15 -4.15,-4.9 -3.3,-4.1'
const CORNER: Pts = `-5,-2.4 ${BUTTRESS} -2.4,-5`
/** первый этаж снаружи: контрфорсы по углам, с юга тамбур; начинается и кончается у двери */
const OUTSIDE: Pts = `-0.95,6.4 -1.45,6.4 -1.45,5 ${round(CORNER, [3, 0, 1, 2])} 1.45,5 1.45,6.4 0.95,6.4`
const HALL = octagon(4, 2)
const PORCH = box(-0.95, 4, 1.9, 2.2)
const INSIDE: Pts = `-0.95,6.2 -0.95,4 ${round('-4,-2 -2,-4', [3, 0, 1, 2])} 0.95,4 0.95,6.2`
/** второй и третий этажи */
export const SHELL = octagon(4.25, 2.15)
const TOP = round('-2.3,-5.2 -1.25,-5.2 -1.25,-6.2 1.25,-6.2 1.25,-5.2 2.3,-5.2')
export const SHAFT = box(-1, -1, 2, 2)
/** дыры в гнилых полах вокруг шахты */
export const HOLE_2: Pts =
  '-1,-1 -0.4,-1.2 0.6,-1.3 1.9,-1.35 1.1,-0.8 2.2,-0.5 1.2,-0.2 2.6,0.3 1.3,0.5 2.7,1.2 1.2,1.1 1.8,1.7 0.2,1.6 -0.6,1.3 -1.4,1 -2.9,0.5 -1.8,0.2 -2.3,-0.2 -1.3,-0.5'
export const HOLE_3: Pts = '-1,1 1,1 1,0.4 2.2,0.6 3,0.5 1.9,0.1 2,-0.3 1,-0.9 0.3,-1 -0.4,-1.5 -1.7,-1.6 -1.3,-1.2 -2.7,-0.9 -1.7,-0.6 -2.4,-0.4 -1,-0.2'

// ─── леса V3 ───
export const DECK_2: Pts = '-7,3.4 -7,-5 -5.2,-7 -0.7,-7 -0.7,-5.1 -4.1,-5.1 -5.05,-4.2 -5.05,3.4'
export const DECK_3: Pts = '-4.85,-2 -6.3,-3.4 -3.6,-7 -1.7,-7 -1.7,-5 -2.4,-4.5'

// ─── фургон V1: дверь на западе, козлы на востоке ───
export const WAGON: XY = [5, 9.9]
const CART = box(2.9, 8.6, 4.2, 2.6)

// ─── остров, насыпь, берег ───
const ISLE = '-15,-1 -13.4,-8 -8,-12.4 0,-13.8 8,-12 13.4,-7.4 15.4,0 16.2,8 17.2,13.8 15.4,18.6 10.6,21.4 3.6,22.8 -4.4,21.4 -10.8,17.4 -14.2,9.6'
const grow = (pts: Pts, by: number): Pts => write(read(pts).map(([x, y]) => [x + (x / Math.hypot(x, y - 4)) * by, y + ((y - 4) / Math.hypot(x, y - 4)) * by]))
export const SHORE = smooth(ISLE, true)
export const CAUSEWAY = smooth('12,15.6 18,17.4 25,17.4 32,15 39,13.6 46,15.4 52,15.8 59,14')
const mainland = (d: number): Pts =>
  `${smooth([`${55 - d},-16`, `${56.6 - d},-8`, `${55 - d},0`, `${56.4 - d},7`, `${54.6 - d},13`, `${55.4 - d},19`, `${54 - d},28`].join(' '))} 59,28 59,-16`
const BOGS: [number, number, number][] = [
  [-9.6, -5.6, 2.4],
  [4.6, -10, 2.2],
  [10.6, 4, 2.6],
  [-10.6, 11.4, 2],
  [-2.4, 15.4, 2.6],
  [9.4, -4.6, 1.8],
  [5.6, 19, 1.8],
]
const TRAILS: Pts[] = [
  '0,7.6 -0.4,9.2 0.2,11.6 2.4,13.4 6,14.2 10,15 14,16.3 18,17.4 25,17.4 32,15 39,13.6 46,15.4 52,15.8 59,14',
  '-0.2,9 -3.4,8.2 -6.6,6.8 -8.5,4.2 -8.7,1.2 -7.6,-1.2',
]

const F = {
  bank: 'S:terrain/ch_dirtdark_detail',
  soil: 'S:terrain/ch_dirtdark_base',
  grass: 'B:terrain/grassmix_dark',
  trail: 'N:terrain/ch_dirty',
  shallow: 'B:terrain/ch_greenwater_light',
  lake: 'B:terrain/ch_greenwater',
  deep: 'B:terrain/ch_greenwater_dark',
  bed: 'I:patterns/normal/concrete_2d',
  stone: 'I:patterns/normal/stone_tiles_1b',
  slab: 'I:patterns/normal/stone_tiles_1c',
  planks: 'I:patterns/normal/wood_1b',
  room: 'I:patterns/normal/wood_1d',
  old: 'D:patterns/normal/wood',
  roof: 'D:patterns/normal/roof_blue',
}
const out = (on: string, name: string, pts: Pts, floor: string, alpha?: number): RoomRow => [name, on, pts, floor, 1, false, alpha]
const land = (on: string): RoomRow[] => [
  out(on, 'Озеро Баратак', MAP, F.bed),
  out(on, 'Озеро Баратак', MAP, F.lake),
  out(on, 'Озеро Баратак', MAP, F.deep),
  out(on, 'Озеро Баратак', MAP, F.deep, 0.8),
  out(on, 'Озеро Баратак', MAP, F.soil, 0.35),
  ...[grow(SHORE, 2.4), ribbon(CAUSEWAY, 4.4), mainland(2.4)].map((p) => out(on, 'Озеро Баратак', p, F.lake, 0.75)),
  ...[grow(SHORE, 1), ribbon(CAUSEWAY, 3.2), mainland(1)].map((p) => out(on, 'Мелководье', p, F.shallow, 0.55)),
  ...[grow(SHORE, 0.3), ribbon(CAUSEWAY, 2.5), mainland(0.3)].map((p) => out(on, 'Топкий берег', p, F.bank)),
  ...[grow(SHORE, -0.5), ribbon(CAUSEWAY, 1.9, 0.05), mainland(-0.5)].map((p) => out(on, 'Мокрая трава', p, F.grass)),
  ...BOGS.map(([x, y, r]) => out(on, 'Топкое место', blob(x, y, r, x), F.bank, 0.45)),
  ...TRAILS.map((p) => out(on, 'Тропа', ribbon(smooth(p), 0.85, 0.05), F.trail, 0.85)),
]
const below = (on: string): RoomRow[] => [...land(on), out(on, 'Земля внизу', MAP, F.soil, 0.35)]

export const ROOMS: RoomRow[] = [
  ...land(GROUND),
  out(GROUND, 'V2. Ступени', box(-0.95, 6.3, 1.9, 1.4), F.stone),
  ['Стена башни', GROUND, OUTSIDE, F.stone, 1, false],
  ['V4. Первый этаж', GROUND, HALL, F.slab, 0.45],
  ['V2. Тамбур', GROUND, PORCH, F.slab, 0.45],
  ['V4. Яма подъёмника', GROUND, SHAFT, F.soil, 0.45],
  ['V1. Фургон Эсмеральды', GROUND, CART, F.old, 0.6],
  out(GROUND, 'V3. Леса над головой', DECK_2, F.old, 0.6),

  ...below(SECOND),
  out(SECOND, 'Уступ первого этажа', round(CORNER), F.stone),
  out(SECOND, 'Крыша тамбура', box(-1.45, 4.4, 2.9, 2), F.roof),
  out(SECOND, 'V3. Леса', DECK_2, F.old),
  ['V5. Второй этаж', SECOND, SHELL, F.old, 0.5],
  ['V5. Провал у шахты', SECOND, HOLE_2, F.slab, 0.2],

  ...below(THIRD),
  out(THIRD, 'Уступ первого этажа', round(CORNER), F.stone, 0.7),
  out(THIRD, 'V3. Леса внизу', DECK_2, F.old, 0.5),
  ...[0, 1, 2, 3].map((i) => out(THIRD, 'Каменный пояс', write(quarter('-1,-5 1,-5 1,-4.2 -1,-4.2', i)), F.stone)),
  out(THIRD, 'V3. Леса', DECK_3, F.old),
  ['V6. Третий этаж', THIRD, SHELL, F.old, 0.5],
  ['V6. Провал у шахты', THIRD, HOLE_3, F.slab, 0.12],

  ...below(FOURTH),
  out(FOURTH, 'V3. Леса внизу', DECK_3, F.old, 0.5),
  ['V7. Комната охотника', FOURTH, TOP, F.room, 0.65],
  ['V7. Платформа подъёмника', FOURTH, SHAFT, F.planks, 0.65],
]

const STONE = 'I:walls/bricks1e'
/** бойницы парами: по четвертям */
const slits = (pts: Pts, turns: number[]): Hole[] => panes(turns.flatMap((i) => quarter(pts, i)), 0.4) // prettier-ignore
const edge = (on: string, pts: Pts): WallRow => ({ on, tex: null, tint: '#1d1712', w: 6, ft: 0, see: true, pass: true, closed: true, pts })
const beam = (on: string, pts: Pts): WallRow => ({ on, tex: null, tint: '#5a4128', w: 7, ft: 0, see: true, pass: true, closed: true, pts })

export const WALLS: WallRow[] = [
  // ─── первый этаж: толстая стена, снаружи видно её верх ───
  { on: GROUND, tex: STONE, w: 16, see: true, pts: OUTSIDE },
  { on: GROUND, tex: STONE, w: 18, pts: INSIDE },
  { on: GROUND, tex: STONE, w: 18, pts: '-0.95,6.2 0.95,6.2', holes: [[0, 6.2, 1.5, 'iron']] },
  // дырявая занавеска: пройти можно, смотреть нельзя
  { on: GROUND, tex: null, tint: '#6b3a3a', w: 7, ft: 8, pass: true, pts: '-0.9,4.05 -0.6,4 -0.3,4.12 0,4 0.3,4.12 0.6,4 0.9,4.05' },
  edge(GROUND, SHAFT),
  beam(GROUND, DECK_2),

  // ─── фургон ───
  { on: GROUND, tex: null, tint: '#7446a0', w: 13, ft: 11, closed: true, pts: CART, holes: [[2.9, 9.9, 1.1, 'wood']] },
  mark(GROUND, box(2.78, 8.48, 4.44, 2.84), '#d9a93a', 4),
  ...[4, 6].flatMap((x) =>
    [8.6, 11.2].map((y): WallRow => ({ on: GROUND, tex: null, tint: '#b3262e', w: 13, ft: 0, see: true, pass: true, pts: `${x - 0.4},${y} ${x + 0.4},${y}` })),
  ),

  // ─── второй этаж ───
  roofEdge(SECOND, box(-1.45, 4.4, 2.9, 2)),
  edge(SECOND, round(CORNER)),
  { on: SECOND, tex: STONE, w: 28, closed: true, pts: SHELL, holes: slits('-0.7,-4.25 0.7,-4.25', [0, 1, 2, 3]) },
  edge(SECOND, HOLE_2),
  beam(SECOND, DECK_2),
  rail(SECOND, '-5.05,3.4 -7,3.4 -7,-5 -5.2,-7 -0.7,-7 -0.7,-5.1'),

  // ─── третий этаж: пролом на северо-западе ───
  ...[0, 1, 2, 3].map((i): WallRow => ({ on: THIRD, tex: STONE, w: 14, see: true, pts: write(quarter('-1,-4.2 -1,-5 1,-5 1,-4.2', i)) })),
  { on: THIRD, tex: STONE, w: 28, closed: true, pts: SHELL, holes: [[-3.2, -3.2, 1.9, 'gap'], ...slits('-3.7,-2.7 -2.7,-3.7', [1, 2, 3])] },
  edge(THIRD, HOLE_3),
  beam(THIRD, DECK_3),
  rail(THIRD, '-4.85,-2 -6.3,-3.4 -3.6,-7 -1.7,-7 -1.7,-5'),

  // ─── четвёртый этаж нависает, по сторонам света ниши с окнами ───
  { on: FOURTH, tex: STONE, w: 28, closed: true, pts: TOP, holes: [...panes([0, 1, 2, 3].map((i) => turn([0, -6.2], i)), 1.3), ...slits('-4.3,-3.2 -3.2,-4.3', [0, 1, 2, 3])] }, // prettier-ignore
  edge(FOURTH, SHAFT),
]

const AROUND: Pts = '-19,-16 6,-16 6,-5.1 -5.1,-5.1 -5.1,16 -19,16'
/** сквозь провалы видно нижний этаж, с лесов – двор */
export const OPEN: NonNullable<BattlePlan['open']> = [
  { lower: GROUND, upper: SECOND, hole: HOLE_2, gallery: HOLE_2 },
  { lower: SECOND, upper: THIRD, hole: HOLE_3, gallery: HOLE_3 },
  { lower: GROUND, upper: SECOND, hole: AROUND, gallery: DECK_2 },
  { lower: GROUND, upper: THIRD, hole: AROUND, gallery: DECK_3 },
]
