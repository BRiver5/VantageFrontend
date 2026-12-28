/**
 * Аббатство Святой Марковии («Проклятие Страда», S6–S24) по двум планам книги в полном размере: погреб, двор с двумя крыльями
 * и верхний ярус со стеной. План первого этажа в книге повёрнут севером влево, здесь север сверху, как на плане второго.
 * Клетка – 5 футов. Главный зал S13 – (9, 14)–(19, 24), восточное крыло – (29, 34)–(49, 44); этажи совмещены по этим стенам.
 */
import { back, join, read, ribbon, smooth, write, type XY } from '../frost-dougan/place'
import { roofEdge, type BattlePlan, type Hole, type Pts, type RoomRow, type WallRow } from '../plan'
import { box, door, inner, panes, rail } from '../strahd-village/kit'

export const CELLAR = 'cellar'
export const GROUND = 'ground'
export const UPPER = 'upper'
export const [WEST, NORTH, COLS, ROWS] = [-11, -6, 87, 57]
const MAP = box(WEST, NORTH, COLS, ROWS)

// ─── здания ───
const HALL = box(9, 14, 10, 10)
const WING = box(29, 34, 20, 10)
const HALL_PORCH = box(13, 24, 2, 2)
const WING_PORCH = box(27, 36, 2, 2)
/** палаты S15a–h: левый верхний угол, 4 × 4 */
export const CELLS: Record<'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h', XY> = {
  a: [33, 34],
  b: [37, 34],
  c: [41, 34],
  d: [45, 34],
  e: [33, 40],
  f: [37, 40],
  g: [41, 40],
  h: [45, 40],
}
type Rect = [x: number, y: number, w: number, h: number]
const boxOf = ([x, y, w, h]: Rect) => box(x, y, w, h)
/** S12c: девять курятников под навесом стены и сторона двери */
export const SHEDS: [Rect, 'n' | 'e' | 's' | 'w'][] = [
  [[11, 24, 2, 1.7], 's'],
  [[15, 24, 2, 1.7], 's'],
  [[9, 26.4, 1.7, 2], 'e'],
  [[9, 28.4, 1.7, 2], 'e'],
  [[9, 30.4, 1.7, 2], 'e'],
  [[21, 42.3, 2, 1.7], 'n'],
  [[23, 42.3, 2, 1.7], 'n'],
  [[25, 42.3, 2, 1.7], 'n'],
  [[27.3, 39.4, 1.7, 2], 'w'],
]
const shedDoor = ([[x, y, w, h], side]: (typeof SHEDS)[number]): Hole =>
  door(...((side === 'n' ? [x + w / 2, y] : side === 's' ? [x + w / 2, y + h] : side === 'e' ? [x + w, y + h / 2] : [x, y + h / 2]) as XY), 0.9)

// ─── соединительная стена S18: пятнадцать футов, сверху ход в две клетки ───
const RIM: Pts = '9,24 9,34 13,34 19,40 19,44 29,44'
export const COURT: Pts = '11.2,26.2 18.2,26.2 27.1,35.1 27.1,42 21.1,42 21.1,39.2 13.8,32 11.2,32'
export const DECK: Pts = '19,24 29,34 29,44 19,44 19,40 13,34 9,34 9,24 19,24 18.2,26.2 11.2,26.2 11.2,32 13.8,32 21.1,39.2 21.1,42 27.1,42 27.1,35.1 18.2,26.2'
const YARD: Pts = '9,24 19,24 29,34 29,44 19,44 19,40 13,34 9,34'
/** ворота S10 и сторожки S11 стоят в косой стене: t – вдоль неё от ворот, s – во двор */
const slant = (t: number, s: number): XY => [24 + (t - s) * Math.SQRT1_2, 29 + (t + s) * Math.SQRT1_2]
const lodge = (from: number): Pts => write([slant(from, 0), slant(from + 2.8, 0), slant(from + 2.8, 2.3), slant(from, 2.3)])
const LODGES = [lodge(-4.2), lodge(1.4)]
const lodgeDoor = (t: number): Hole => door(...slant(t, 2.3), 0.9)

// ─── ограда в пять футов, ворота S6, сторожка S8 ───
const FENCE_N = smooth(
  '23.6,3 25.6,3.3 27,5.2 27.1,12 27.3,19.4 29,23 32.6,26 40,27 49,27 56,25.8 62,24.9 66,25 69,27.6 69.3,32 68.4,35.8 65,38.4 60,40.6 56.4,41.9 52.4,42.7 49,43.2',
)
const FENCE_W = smooth('16.4,3 10,3 6,5 3.6,9 2.8,14 2.7,22 3.4,27 5.8,31 9,34')
const GATES = [box(16.4, 1.8, 2.4, 2.4), box(21.2, 1.8, 2.4, 2.4)]
const SHED = box(46.8, 28, 2.2, 2.2)
const PLATEAU = join('18.8,3 21.2,3', FENCE_N, '49,44 29,44 19,44 19,40 13,34', back(FENCE_W))

// ─── дороги ───
const CLIMB: Pts = '20,4 20,0.8 17,-1.8 9,-2 2.4,1 -1.4,7 -2.2,15 -1.6,23 1.2,29.6 4,34.2 4.4,37 2,37.4 -2.4,32.4 -5.4,25 -6.4,16 -7,8 -8.4,2.6 -11,-0.4'
const PATHS: Pts[] = [
  '20,2.6 20.4,8 20.2,14 21.2,20 22.8,25.6 24.6,28.4',
  '22.4,24 27,25.8 33,30 41,31.2 48,31 52,32.6 56,32.4',
  '19.4,8 15,8.4 9,9.4 6.6,14 6.4,22 7,28',
]
const IN_YARD: Pts[] = ['24,29.2 21.4,31.4 17.6,30.8 14,26.6', '22,31.4 24.4,34.6 26.8,37']

// ─── скальные уступы: на север склон поднимается, на юг и запад обрывается на 400 футов ───
const LEDGES: Pts[] = [
  '76,20.5 68,22.6 61,22.7 54,23.8 44,25 35,24.2 30.8,20.8 29,13.6 30,4 33.5,-6',
  '76,17.4 66,20.2 54,20.4 44.5,18.8 39.2,14.4 37.6,5 41,-6',
  '76,13 65,15.8 54,16 45,13.6 43.6,3 46,-6',
  '15,0.4 7,1 3.2,3.6 1,8.6 0.6,16 1.2,23.6 4,29.6 7,33.6 8.2,36 12.4,39.4 17.4,45.2 29,46 49,45.8 56.5,44.4 63.5,40.8 69.5,37.2 76,32.4',
  '16,-4.6 8,-4.6 0,-2 -4,5 -4.4,15 -3.7,23.6 -0.8,30.4 1.4,33.8',
  '-11,4 -9.4,9 -8.8,17 -7.8,26 -4.6,33.6 0.6,39.8 5,40.2 8.6,41.4 14,47 28,48.8 50,48.6 58,47.2 66,43.6 76,37.8',
  '-11,30 -7.4,37.4 -1,43.4 6,46 11,51',
].map((p) => smooth(p))

// ─── сад S9 ───
export const BEDS: Rect[] = [
  [63, 28, 3.8, 6.2],
  [57, 28.2, 3.7, 7.6],
  [50.7, 28.2, 4.2, 3.8],
  [51, 33.8, 3.8, 6.2],
]

const F = {
  dark: 'S:terrain/ch_dirtdark_base',
  mud: 'S:terrain/ch_dirtdark_detail',
  patches: 'S:terrain/ch_dirtdark_to_snow',
  snow: 'S:terrain/ch_snow_base',
  drift: 'S:terrain/ch_snow_detail',
  road: 'N:terrain/ch_dirty',
  rock: 'W:terrain/ch_stone_detail',
  slab: 'I:patterns/normal/stone_tiles_1c',
  stone: 'I:patterns/normal/stone_tiles_1b',
  planks: 'I:patterns/normal/wood_1b',
  room: 'I:patterns/normal/wood_1d',
  old: 'D:patterns/normal/wood',
  roof: 'D:patterns/normal/roof_blue',
}
const out = (on: string, name: string, pts: Pts, floor: string, alpha?: number): RoomRow => [name, on, pts, floor, 1, false, alpha]
const land = (on: string): RoomRow[] => [
  out(on, 'Скала', MAP, F.rock),
  out(on, 'Скала', MAP, F.patches, 0.8),
  out(on, 'Уступ аббатства', PLATEAU, F.snow, 0.85),
  out(on, 'Уступ аббатства', PLATEAU, F.drift, 0.5),
  out(on, 'S5. Извилистая дорога', ribbon(smooth(CLIMB), 1.05, 0.06), F.road, 0.95),
  ...PATHS.map((p) => out(on, 'Тропа', ribbon(smooth(p), 0.65, 0.08), F.patches)),
  ...BEDS.map((b) => out(on, 'S9. Мёрзлая грядка', boxOf(b), F.dark)),
  ...BEDS.map((b) => out(on, 'S9. Мёрзлая грядка', boxOf(b), F.patches, 0.3)),
  out(on, 'S12. Двор', YARD, F.mud),
  out(on, 'S12. Двор', YARD, F.patches, 0.7),
  ...IN_YARD.map((p) => out(on, 'Тропа', ribbon(smooth(p), 0.55, 0.08), F.road, 0.5)),
]

export const ROOMS: RoomRow[] = [
  ['S16. Винный погреб', CELLAR, HALL, F.stone, 0.4],

  ...land(GROUND),
  ...GATES.map((p): RoomRow => ['S6. Сторожка у ворот', GROUND, p, F.stone, 0.7]),
  ['S8. Сторожка в саду', GROUND, SHED, F.stone, 0.75],
  ...LODGES.map((p): RoomRow => ['S11. Внутренняя сторожка', GROUND, p, F.stone, 0.6]),
  ...SHEDS.map(([r]): RoomRow => ['S12c. Курятник', GROUND, boxOf(r), 'S:terrain/ch_hay_to_dirt', 0.6]),
  out(GROUND, 'S18. Ход над головой', DECK, F.slab, 0.45),
  ['S13. Главный зал', GROUND, HALL, F.slab, 0.7],
  ['S13. Вход в главный зал', GROUND, HALL_PORCH, F.slab, 0.7],
  ['S14. Вход в крыло', GROUND, WING_PORCH, F.stone, 0.5],
  ['S14. Прихожая', GROUND, '29,34 33,34 33,44 29,44', F.stone, 0.5],
  ['S15. Сумасшедший дом', GROUND, box(33, 38, 16, 2), F.stone, 0.3],
  ...Object.entries(CELLS).map(([k, [x, y]]): RoomRow => [`S15${k}. Палата`, GROUND, box(x, y, 4, 4), F.old, 0.45]),

  ...land(UPPER),
  out(UPPER, 'Земля внизу', MAP, F.mud, 0.6),
  ...[...GATES, SHED].map((p) => out(UPPER, 'Крыша сторожки', p, F.roof)),
  out(UPPER, 'S18. Соединительная стена', DECK, F.slab),
  ['S17. Чердак и колокольня', UPPER, HALL, F.planks, 0.6],
  ['S20. Верхний кабинет', UPPER, '29,34 37,34 37,38 31,38 31,42.4 29,42.4', F.room, 0.6],
  ['S19. Казарма', UPPER, '31,38 37,38 37,44 29,44 29,42.4 31,42.4', F.old, 0.6],
  ['S21. Больница', UPPER, box(37, 34, 12, 6.2), F.old, 0.5],
  ['S22. Операционная', UPPER, box(37, 40.2, 4, 3.8), F.stone, 0.5],
  ['S23. Ясли', UPPER, box(41, 40.2, 4, 3.8), F.old, 0.55],
  ['S24. Морг', UPPER, box(45, 40.2, 4, 3.8), F.stone, 0.55],
]

const STONE = 'I:walls/bricks1e'
const wall = (on: string, pts: Pts, holes: Hole[] = [], closed = false): WallRow => ({ on, tex: STONE, w: 22, closed, pts, holes })
const thin = (on: string, pts: Pts, holes: Hole[] = []): WallRow => ({ on, tex: 'I:walls/wallint2a', w: 14, closed: true, pts, holes })
const gap = (x: number, y: number, len: number): Hole => [x, y, len, 'gap']
/** ограда: через неё видно и можно перелезть, но не пройти */
const fence = (on: string, pts: Pts): WallRow => ({ on, tex: STONE, w: 17, ft: 5, see: true, pts })
const parapet = (pts: Pts): WallRow => ({ on: UPPER, tex: STONE, w: 22, ft: 4, see: true, pts })

export const WALLS: WallRow[] = [
  ...[...GATES, SHED].map((p) => roofEdge(UPPER, p)),
  ...[GROUND, UPPER].flatMap((on): WallRow[] => [
    ...LEDGES.map((pts): WallRow => ({ on, tex: 'E:paths/steep_rock_snow', w: 60, ft: 10, see: true, pts })),
    ...BEDS.flatMap(([x, y, w, h]) =>
      Array.from({ length: 4 }, (_, i): WallRow => {
        const at = x + (w * (i + 0.5)) / 4
        return { on, tex: null, tint: '#6d5a40', w: 12, ft: 0, see: true, pass: true, pts: `${at},${y + 0.3} ${at},${y + h - 0.3}` }
      }),
    ),
    fence(on, FENCE_N),
    fence(on, FENCE_W),
  ]),

  // ─── погреб ───
  wall(CELLAR, HALL, [], true),
  inner(CELLAR, '15,24 15,22 17,22 17,20'),

  // ─── двор и первый этаж ───
  ...GATES.map((p, i) => thin(GROUND, p, [gap(i ? 21.9 : 18.1, 4.2, 1)])),
  { on: GROUND, tex: null, tint: '#4a4a50', w: 8, ft: 7, see: true, pts: '18.8,3 21.2,3', holes: [[20, 3, 2.2, 'bars']] },
  thin(GROUND, SHED, [gap(46.8, 29.1, 1.2)]),
  fence(GROUND, '48,32 48,34'),
  // пугала на ходу видны снаружи: их рисунки стоят у самой наружной кромки
  wall(GROUND, '19,24 29,34', [[24, 29, 2.2, 'double']]),
  wall(GROUND, RIM),
  ...LODGES.map((p, i) => thin(GROUND, p, [lodgeDoor(i ? 2.8 : -2.8)])),
  ...SHEDS.map((s) => thin(GROUND, boxOf(s[0]), [shedDoor(s)])),
  // кормушки S12b в нишах у косой стены
  ...[
    [13.8, 34.8],
    [15.5, 36.5],
    [17.2, 38.2],
    [18.9, 39.9],
  ].map(([x, y]) => inner(GROUND, `${x},${y} ${x + 0.8},${y - 0.8}`)),
  wall(GROUND, HALL, [gap(14, 24, 1.8), ...panes([[11.6, 14], [16.4, 14], [19, 16.4], [19, 18.8], [9, 16.4], [9, 18.8]], 1)], true), // prettier-ignore
  wall(GROUND, '13,24 13,26 15,26 15,24', [[14, 26, 1.8, 'double']]),
  // лестницы зала: деревянная вверх на западе, каменная вниз на востоке; заходят на них со стороны дверей
  rail(GROUND, '13,22 11,22 11,20'),
  rail(GROUND, '9,20 11,20'),
  rail(GROUND, '15,22 17,22 17,20'),
  rail(GROUND, '17,20 19,20'),

  // окна палат закрыты ставнями
  wall(GROUND, WING, [gap(29, 37, 1.8), door(49, 39, 1), ...panes([[31, 34]])], true),
  ...[35, 39, 43, 47].flatMap((x) =>
    [34, 44].map((y): WallRow => ({ on: GROUND, tex: null, tint: '#5a4334', w: 13, ft: 0, see: true, pass: true, pts: `${x - 0.4},${y} ${x + 0.4},${y}` })),
  ),
  wall(GROUND, '29,36 27,36 27,38 29,38', [door(27, 37, 1.1)]),
  inner(GROUND, '29,38 31,38 31,42'),
  inner(
    GROUND,
    '33,34 33,38 49,38',
    [34, 38, 42, 46].map((x) => door(x, 38, 0.95)),
  ),
  inner(
    GROUND,
    '33,44 33,40 49,40',
    [34, 38, 42, 46].map((x) => door(x, 40, 0.95)),
  ),
  ...[37, 41, 45].flatMap((x) => [inner(GROUND, `${x},34 ${x},38`), inner(GROUND, `${x},40 ${x},44`)]),

  // ─── верхний ярус ───
  parapet('19,24 29,34'),
  parapet(RIM),
  { on: UPPER, tex: null, tint: '#6d665e', w: 8, ft: 0, see: true, pass: true, closed: true, pts: COURT },
  wall(UPPER, HALL, [door(14, 24, 1.1), ...panes([[11.6, 14], [16.4, 14], [19, 16.4], [19, 18.8], [19, 21.2], [9, 18]], 0.9)], true), // prettier-ignore
  rail(UPPER, '11,20 11,22 13,22 13,24'),
  wall(UPPER, WING, [door(29, 37, 1), door(29, 43.2, 0.95), ...panes([31, 35, 39, 43, 47].map((x): XY => [x, 34])), ...panes([33, 39, 43, 47].map((x): XY => [x, 44])), ...panes([[49, 37], [49, 42]])], true), // prettier-ignore
  inner(UPPER, '31,38 37,38'),
  inner(UPPER, '31,38 31,42.4 29,42.4'),
  inner(UPPER, '37,34 37,44', [door(37, 37, 1)]),
  inner(
    UPPER,
    '37,40.2 49,40.2',
    [38, 42, 46].map((x) => door(x, 40.2, 0.95)),
  ),
  inner(UPPER, '41,40.2 41,44'),
  inner(UPPER, '45,40.2 45,44'),
]

/** откуда ход по стене виден снизу: двор, дорожка от ворот, сад */
export const OPEN: NonNullable<BattlePlan['open']> = [COURT, box(19.6, -6, 7.4, 30), box(30, 26, 38, 7.8)].map((hole) => ({
  lower: GROUND,
  upper: UPPER,
  hole,
  gallery: DECK,
}))
/** сосны не растут на дороге */
const ROAD = read(ribbon(smooth(CLIMB), 0.1))
export const clear = (x: number, y: number, r: number) => ROAD.every(([a, b]) => Math.hypot(a - x, b - y) > r * 0.7 + 1)
