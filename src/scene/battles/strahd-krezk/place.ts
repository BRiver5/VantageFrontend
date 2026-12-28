/**
 * Крезк («Проклятие Страда», глава 8), сжатая деревня. Клетка плана книги – 50 футов, целиком это полторы сотни клеток в ширину,
 * поэтому пустые сосновые кварталы убраны, а порядок мест тот же: развилка S1, ворота S2 с двумя башнями, за ними дом бургомистра S3
 * и дворы, на севере пруд с беседкой S4, на северо-востоке серпантин S5 к аббатству.
 * (0, 0) – северо-западный угол карты, x вправо, y вниз.
 */
import { back, blob, join, read, ribbon, smooth, write, type XY } from '../frost-dougan/place'
import { roofEdge, type BattlePlan, type Hole, type Pts, type RoomRow, type WallRow } from '../plan'
import { box, door, inner, outer, panes, rail } from '../strahd-village/kit'

export const CELLAR = 'cellar'
export const STREET = 'street'
export const WALL = 'wall'
export const [COLS, ROWS] = [60, 65]
const MAP = box(0, 0, COLS, ROWS)

// ─── городская стена: наружная и внутренняя кромка, между ними камень, сверху ход ───
const WEST_OUT: Pts = '27.4,50 14,50 4,40 4,16 14,4 25,4 28.4,6.72'
const WEST_IN: Pts = '27.4,48.7 14.54,48.7 5.3,39.46 5.3,16.47 14.61,5.3 24.55,5.3 28.4,8.38'
const EAST_OUT: Pts = '36.6,50 44,50 49,45 49,34.4'
const EAST_IN: Pts = '36.6,48.7 43.46,48.7 47.7,44.46 47.7,34.4'
export const DECK_W = join(WEST_OUT, back(WEST_IN))
export const DECK_E = join(EAST_OUT, back(EAST_IN))
const GATE_W = box(27.4, 48.4, 3.2, 3.2)
const GATE_E = box(33.4, 48.4, 3.2, 3.2)
const TOWER_N = box(28.4, 6.6, 3.4, 3.4)
const TOWER_E = box(46.6, 31, 3.4, 3.4)
const TOWERS = [GATE_W, GATE_E, TOWER_N, TOWER_E]
/** ход над аркой ворот */
const ARCH = box(30.6, 49, 2.8, 2)
/** деревянные площадки у стены: с них спущены лестницы. Угол площадки, 2 × 1.5 */
export const LADDERS: XY[] = [
  [24.4, 47.2],
  [40, 47.2],
  [5.3, 30],
]
const LANDINGS = LADDERS.map(([x, y], i) => (i < 2 ? box(x, y, 2, 1.5) : box(x, y, 1.5, 2)))

// ─── дороги ───
const MAIN: Pts = '32,38.2 32,42 31.9,46 32,51.4 31.6,53.4 29.8,55.2 30.6,57 33,58.6 31.6,60.4 27,61.4 22,62.4'
const HIGHWAY: Pts = '0,62.4 9,62.9 19,62.3 30,63 42,63.3 51,62.7 60,63.1'
const LANE_N: Pts = '32,38.6 27.4,32.4 21.6,26.4 18,20.6 17.8,15 19.4,12.2 20.6,10.9'
const LANE_W: Pts = '31.8,39.6 24,38.9 14.6,36.9 10.4,31.4 11.6,25.4 17.9,21'
/** S5: два витка по утёсу */
export const CLIMB: Pts =
  '32.2,38.4 37.4,36.6 41.4,33.4 42.5,29.4 40.6,24.6 37.6,18.6 37,11.6 38.7,7.6 41.2,7.4 42.4,11 42.9,16.6 44.3,20.2 46.6,20.4 47.6,16 48,9.8 50.4,5.4 54.4,3.7 60,3.2'
/** подножие утёса; разрыв – там, куда поднимается дорога */
const FOOT_W: Pts = '32.1,10 32.7,13 33,17 34.6,21 37,25 39.2,28.4 40.7,30.4'
const FOOT_E: Pts = '44.3,30.2 45.6,30 46.6,31.6'
const CRAG_N: Pts = '30.4,0 31.4,1.8 30.6,3.8 31.4,5.2 32,6.6'
const CRAG = join(smooth(CRAG_N), smooth(FOOT_W), smooth(FOOT_E), '50,31.4 53,29.6 56.4,30.4 60,28.6 60,0')
/** скальные кромки между витками */
const LEDGES: Pts[] = [
  '40.2,13.4 40.1,17 41.2,20.6 43.4,23.4 46.2,24 49,22.6 50,18.4 50.2,12.6 51.8,8.4 55,6.2 60,5.8',
  '39.7,10.2 40.2,13.4',
  '34.8,19 34.6,13.6 35,8.4 36.8,5 40.4,4.6 43.6,6 44.9,9.4 45.3,14',
  '45.2,11 46.4,6 49,2.6 53,1.4 60,1',
].map((p) => smooth(p))

// ─── пруд и беседка ───
export const POND = smooth('17.9,8.2 19.2,6.9 21.6,6.4 24,6.7 26,7.6 26.8,9 26,10.1 24.2,9.9 22.4,9.5 20.4,10 18.6,9.6', true)
export const SHRINE: XY = [15.3, 9.7]
const ring = ([x, y]: XY, r: number, n = 8): Pts =>
  write(Array.from({ length: n }, (_, i) => [x + r * Math.cos(((i + 0.5) * 2 * Math.PI) / n), y + r * Math.sin(((i + 0.5) * 2 * Math.PI) / n)]))
export const GAZEBO = ring(SHRINE, 1.75)
export const POSTS = read(GAZEBO)

// ─── дома ───
/** дом бургомистра: спальни с запада, большая комната с печью с востока, под ней винный погреб */
export const MAYOR = box(19.5, 41, 9, 5.6)
export const VAULT = box(23.5, 42.8, 5, 3.8)
type House = [x: number, y: number, w: number, h: number]
export const CLOSED: House[] = [
  [35.4, 44.4, 4, 3],
  [41.4, 42.4, 3.6, 3.4],
  [43.7, 36.8, 3.4, 3.6],
  [33.6, 32.2, 3.8, 2.9],
  [14.8, 30.8, 4, 3.2],
  [13.6, 25.4, 3.6, 3.2],
  [6, 33.8, 3, 3.4],
  [5.9, 24.6, 3, 3.6],
  [10.6, 16.6, 3.8, 3.2],
  [24, 19.8, 4, 3.2],
]
/** открытые дома: одна комната с печью */
export const HUTS: House[] = [
  [35.6, 39.8, 4, 3.2],
  [21.2, 32.2, 4, 3.2],
  [21, 14.8, 4, 3.2],
]
const boxOf = ([x, y, w, h]: House): Pts => box(x, y, w, h)
const ROOFS = [...CLOSED.map(boxOf), ...HUTS.map(boxOf), MAYOR]
/** крытые загоны бургомистра */
export const PENS: House[] = [
  [14.9, 45, 2.1, 2.2],
  [17, 45, 2.1, 2.2],
]
/** огороды под снегом */
const BEDS: House[] = [
  [18.4, 27.9, 2.6, 2.2],
  [29, 20.8, 3, 2.2],
  [44.6, 41.2, 2.4, 1.1],
]
export const YARD = box(13.6, 40.9, 5.5, 3.7)

const F = {
  dark: 'S:terrain/ch_dirtdark_base',
  mud: 'S:terrain/ch_dirtdark_detail',
  grass: 'B:terrain/grassmix_dark',
  patches: 'S:terrain/ch_dirtdark_to_snow',
  snow: 'S:terrain/ch_snow_base',
  drift: 'S:terrain/ch_snow_detail',
  road: 'N:terrain/ch_dirty',
  rock: 'W:terrain/ch_stone_detail',
  top: 'I:patterns/normal/stone_tiles_1c',
  planks: 'I:patterns/normal/wood_1b',
  room: 'I:patterns/normal/wood_1d',
  old: 'D:patterns/normal/wood',
}
const out = (on: string, name: string, pts: Pts, floor: string, alpha?: number): RoomRow => [name, on, pts, floor, 1, false, alpha]
const thatch = (on: string, pts: Pts): RoomRow[] => [
  out(on, 'Соломенная крыша', pts, 'I:patterns/normal/concrete_1b'),
  out(on, 'Соломенная крыша', pts, 'S:patterns/normal/roof_hay3'),
  out(on, 'Снег на крыше', pts, F.patches, 0.6),
]
const OUTSIDE: Pts[] = [
  join('0,0 14,0', '14,4 4,16 4,40 14,50 44,50 49,45 49,34.4 50,31.4 53,29.6 56.4,30.4 60,28.6 60,65 0,65'),
  '14,0 31.4,0 31.4,6.6 28.4,6.6 25,4 14,4',
]
const land = (on: string): RoomRow[] => [
  out(on, 'Крезк', MAP, F.dark),
  out(on, 'Крезк', MAP, F.grass, 0.55),
  out(on, 'Крезк', MAP, F.patches, 0.6),
  ...OUTSIDE.flatMap((p) => [out(on, 'Склон в снегу', p, F.snow, 0.72), out(on, 'Склон в снегу', p, F.drift, 0.35)]),
  out(on, 'S5. Утёс', CRAG, F.rock),
  out(on, 'S5. Утёс', CRAG, F.patches, 0.75),
  out(on, 'Берег', smooth('17.2,8.2 18.8,6.2 21.6,5.8 24.4,6 26.8,7.2 27.5,9 26.4,10.8 24.2,10.6 22.4,10.2 20.4,10.8 18.2,10.4', true), F.mud),
  out(on, 'S1. Старая Сваличская дорога', ribbon(smooth(HIGHWAY), 1.3, 0.06), F.road),
  out(on, 'Дорога', ribbon(smooth(LANE_W), 0.8, 0.05), F.road, 0.95),
  out(on, 'Дорога', ribbon(smooth(LANE_N), 0.85, 0.05), F.road),
  out(on, 'S5. Извилистая дорога', ribbon(smooth(CLIMB), 1, 0.05), F.road),
  out(on, 'S5. Извилистая дорога', ribbon(smooth(CLIMB), 1, 0.05), 'W:terrain/ch_stone_detail', 0.35),
  out(on, 'Дорога', ribbon(smooth(MAIN), 1.1, 0.05), F.road),
  out(on, 'S3. Развилка', blob(32, 38.8, 2.3, 2), F.road),
  // под прозрачной водой светлое дно
  out(on, 'S4. Благословенный пруд', POND, 'I:patterns/normal/carpet_1a'),
  out(on, 'S4. Благословенный пруд', POND, 'A:terrain/ch_bluewater_light'),
  out(on, 'S4. Святилище Белого Солнца', GAZEBO, F.old),
  ...PENS.map((p) => out(on, 'Загон', boxOf(p), 'S:terrain/ch_hay_to_dirt')),
  ...BEDS.map((p) => out(on, 'Огород: свёкла и репа', boxOf(p), F.dark)),
  ...BEDS.map((p) => out(on, 'Огород: свёкла и репа', boxOf(p), F.patches, 0.35)),
  out(on, 'Кладбище Крезковых', YARD, F.mud, 0.7),
  ...CLOSED.flatMap((h) => thatch(on, boxOf(h))),
]

export const ROOMS: RoomRow[] = [
  ['Пустой винный погреб', CELLAR, VAULT, 'I:patterns/normal/stone_tiles_1b', 0.4],

  ...land(STREET),
  ...[DECK_W, DECK_E, ...TOWERS].map((p) => out(STREET, 'Городская стена', p, F.top)),
  ['S2. Арка ворот', STREET, box(30.6, 48.4, 2.8, 3.2), F.road, 0.75],
  ['Дом бургомистра', STREET, box(23.5, 41, 5, 5.6), F.planks, 0.7],
  ['Спальня Крезковых', STREET, box(19.5, 41, 4, 2.8), F.room, 0.65],
  ['Комната Ильи', STREET, box(19.5, 43.8, 4, 2.8), F.room, 0.6],
  ...HUTS.map((h): RoomRow => ['Дом', STREET, boxOf(h), F.old, 0.65]),
  ...LANDINGS.map((p) => out(STREET, 'Настил над головой', p, F.planks, 0.5)),

  ...land(WALL),
  ...[...HUTS.map(boxOf), MAYOR].flatMap((p) => thatch(WALL, p)),
  // земля на двадцать футов ниже хода: сверху она темнее
  out(WALL, 'Деревня внизу', MAP, F.mud, 0.75),
  ...[DECK_W, DECK_E, ARCH].map((p) => out(WALL, 'Ход по стене', p, F.top)),
  ...LANDINGS.map((p) => out(WALL, 'Настил с лестницей', p, F.planks)),
  ['S2. Западная башня', WALL, GATE_W, F.old, 0.75],
  ['S2. Восточная башня', WALL, GATE_E, F.old, 0.75],
  ['Северная башня', WALL, TOWER_N, F.old, 0.7],
  ['Восточная башня', WALL, TOWER_E, F.old, 0.7],
]

const STONE = 'I:walls/bricks1e'
const trim = (on: string, pts: Pts, tex: string, w: number): WallRow => ({ on, tex, w, ft: 0, see: true, pass: true, pts })
const stone = (on: string, pts: Pts, holes: Hole[] = []): WallRow => ({ on, tex: STONE, w: 22, closed: true, pts, holes })
/** скальная кромка: виден и верх, и низ, но пройти можно только по дороге */
const cliff = (on: string, pts: Pts, w = 56): WallRow => ({ on, tex: 'E:paths/steep_rock_snow', w, ft: 10, see: true, pts })
/** щель бойницы */
const slit = (x: number, y: number): Hole => [x, y, 0.35, 'bars']
const gap = (x: number, y: number, len = 1): Hole => [x, y, len, 'gap']
const fence = (pts: Pts, holes: Hole[] = []): WallRow => ({ on: STREET, tex: 'B:paths/fence_wood', w: 18, ft: 3, see: true, closed: true, pts, holes })

export const WALLS: WallRow[] = [
  // ─── погреб ───
  outer(CELLAR, VAULT, []),

  // ─── утёс, склоны и дома: одинаковы на обоих этажах ───
  ...[STREET, WALL].flatMap((on): WallRow[] => [
    ...[CRAG_N, FOOT_W, FOOT_E].map((p) => cliff(on, smooth(p), 72)),
    cliff(on, '50,31.4 53,29.6 56.4,30.4 60,28.6', 72),
    ...LEDGES.map((p) => cliff(on, p)),
    ...['0,55.6 8,54.4 17,55 24,54.2 28,53.6', '35,53.6 42,54.4 50,52.6 60,53.4', '0,59.2 9,58.4 18,59.2 27,58.6', '37,58.8 46,58.2 60,59.4'].map((p) =>
      trim(on, smooth(p), 'E:paths/snow_edge_slim', 22),
    ),
    { ...trim(on, POND, 'S:paths/terrain_snow_edge', 14), closed: true },
  ]),
  ...CLOSED.map((h): WallRow => ({ on: STREET, tex: 'I:walls/wallint2a', w: 16, closed: true, pts: boxOf(h) })),
  ...ROOFS.map((p) => roofEdge(WALL, p)),
  ...[STREET, WALL].flatMap((on) =>
    [...CLOSED, ...(on === WALL ? [...HUTS, [19.5, 41, 9, 5.6] as House] : [])].map(([x, y, w, h]) =>
      trim(
        on,
        w >= h ? `${x + 0.12},${y + h / 2} ${x + w - 0.12},${y + h / 2}` : `${x + w / 2},${y + 0.12} ${x + w / 2},${y + h - 0.12}`,
        'S:paths/roof_hay3',
        30,
      ),
    ),
  ),

  // грядки
  ...[STREET, WALL].flatMap((on) =>
    BEDS.flatMap(([x, y, w, h]) =>
      Array.from({ length: Math.floor(h / 0.5) }, (_, i): WallRow => ({
        ...trim(on, `${x + 0.15},${y + 0.3 + i * 0.5} ${x + w - 0.15},${y + 0.3 + i * 0.5}`, '', 9),
        tex: null,
        tint: '#6d5a40',
      })),
    ),
  ),

  // ─── деревня ───
  // наружная кромка взгляд пропускает: с дороги видно, кто стоит на стене; деревню закрывает внутренняя
  ...[WEST_OUT, EAST_OUT].map((pts): WallRow => ({ on: STREET, tex: STONE, w: 22, see: true, pts })),
  ...[WEST_IN, EAST_IN].map((pts): WallRow => ({ on: STREET, tex: STONE, w: 22, pts })),
  ...TOWERS.map((p) => stone(STREET, p)),
  { on: STREET, tex: null, w: 8, tint: '#4a4038', pts: '30.6,49 33.4,49', holes: [[32, 49, 2.6, 'double']] },
  outer(
    STREET,
    MAYOR,
    [door(28.5, 43.8, 0.95), door(25.8, 41, 0.85), ...panes([[28.5, 42], [28.5, 45.6], [21.5, 41], [21.5, 46.6], [26.6, 46.6]])], // prettier-ignore
    'I:walls/bricks1c',
  ),
  inner(STREET, '23.5,41 23.5,46.6', [door(23.5, 43, 0.8), door(23.5, 44.6, 0.8)]),
  inner(STREET, '19.5,43.8 23.5,43.8'),
  ...HUTS.map(([x, y, w, h], i) => {
    // дверь к дороге: у первого дома на запад, у второго на север, у третьего на запад
    const at: Hole = i === 1 ? door(x + 3, y, 0.85) : door(x, y + 1, 0.85)
    return outer(STREET, box(x, y, w, h), [at, ...panes([[x + w, y + 1.6], [x + 1.6, y + h]], 0.6)], 'I:walls/wallint2a') // prettier-ignore
  }),
  fence(YARD, [gap(19.1, 41.7, 0.9)]),
  ...PENS.map(([x, y, w, h]) => fence(box(x, y, w, h), [[x + w / 2, y + h, 0.8, 'wood']])),
  // край площадок, как он виден снизу
  ...LANDINGS.map((p): WallRow => ({ on: STREET, tex: null, tint: '#4a2a22', w: 6, ft: 0, see: true, pass: true, closed: true, pts: p })),

  // ─── верх стены: снаружи зубцы, изнутри перила ───
  ...[WEST_OUT, EAST_OUT, '30.6,51 33.4,51'].map((pts): WallRow => ({ on: WALL, tex: STONE, w: 22, ft: 4, see: true, pts })),
  ...['27.4,48.7 26.4,48.7', '24.4,48.7 14.54,48.7 5.3,39.46 5.3,32', '5.3,30 5.3,16.47 14.61,5.3 24.55,5.3 28.4,8.38', '36.6,48.7 40,48.7', '42,48.7 43.46,48.7 47.7,44.46 47.7,34.4', '30.6,49 33.4,49'].map((p) => rail(WALL, p)), // prettier-ignore
  ...['24.4,48.7 24.4,47.2 26.4,47.2 26.4,48.7', '40,48.7 40,47.2 42,47.2 42,48.7', '5.3,30 6.8,30 6.8,32 5.3,32'].map((p) => rail(WALL, p)),
  stone(WALL, GATE_W, [gap(27.4, 49.35), gap(30.6, 50), slit(29, 51.6), slit(28, 51.6)]),
  stone(WALL, GATE_E, [gap(36.6, 49.35), gap(33.4, 50), slit(35, 51.6), slit(36, 51.6)]),
  stone(WALL, TOWER_N, [gap(28.4, 7.6), slit(30.1, 6.6), slit(31.8, 8.3)]),
  stone(WALL, TOWER_E, [gap(48.35, 34.4), slit(50, 32.7), slit(48.3, 31)]),
]

/** с хода видно землю по обе стороны, с земли – тех, кто на ходу */
const BELOW = [box(13, 51.7, 34, 13.3), box(14.6, 36, 32, 11.1), box(7, 14, 24, 22)]
export const OPEN: NonNullable<BattlePlan['open']> = BELOW.flatMap((hole) =>
  [DECK_W, ARCH, DECK_E].map((gallery) => ({ lower: STREET, upper: WALL, hole, gallery })),
)

/** деревья не растут на дорогах, в домах и на стене */
const ROADS = [MAIN, HIGHWAY, LANE_N, LANE_W, CLIMB].flatMap((p) => read(smooth(p)))
export const clear = (x: number, y: number, r: number) =>
  ROADS.every(([a, b]) => Math.hypot(a - x, b - y) > r * 0.8 + 0.9) &&
  [...CLOSED, ...HUTS, [13.4, 40.7, 15.4, 6.8] as House].every(
    ([a, b, w, h]) => x < a - r * 0.75 || x > a + w + r * 0.75 || y < b - r * 0.75 || y > b + h + r * 0.75,
  )
