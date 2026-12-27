/**
 * Валлаки: сжатый город. План книги – миля в ширину, при пяти футах на клетку это больше тысячи клеток. Поэтому на карте
 * оба конца Старой Сваличской дороги с воротами и всё, где дерутся, в том же порядке, что на плане: у Закатных ворот церковь N1,
 * дальше «Синяя Вода» N2, особняк N3, лавка Блинского N7, площадь N8, гробовщик N6 и у Врат Утра склад N5. Пустые кварталы между ними убраны.
 * (0, 0) – северо-западный угол карты, x вправо, y вниз.
 */
import { ridge } from '../alley/houses'
import { roofEdge, type BattlePlan, type Hole, type Item, type Pts, type RoomRow, type WallRow } from '../plan'
import { box, rail } from '../strahd-village/kit'

export const CRYPT = 'crypt'
export const STREET = 'street'
export const WALL = 'wall'
export const [COLS, ROWS] = [86, 50]
type XY = [number, number]
const pts = (xs: XY[]): Pts => xs.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')
const pairs = (p: Pts) => p.split(' ').map((s) => s.split(',').map(Number) as XY)

/** улица: лента по плавной линии через точки */
const band = (p: XY[], half: number): Pts => {
  const c = p.slice(1).flatMap((b, i) => {
    const [a, z, d] = [p[i], p[i - 1] ?? p[i], p[i + 2] ?? b]
    return Array.from({ length: 6 }, (_, k): XY => {
      const t = (k + (i ? 1 : 0)) / (i ? 6 : 5)
      const at = (q: 0 | 1) =>
        0.5 * (2 * a[q] + (b[q] - z[q]) * t + (2 * z[q] - 5 * a[q] + 4 * b[q] - d[q]) * t * t + (3 * a[q] - z[q] - 3 * b[q] + d[q]) * t ** 3)
      return [at(0), at(1)]
    })
  })
  const side = (s: number) =>
    c.map(([x, y], i): XY => {
      const [a, b] = [c[Math.max(0, i - 1)], c[Math.min(c.length - 1, i + 1)]]
      const l = Math.hypot(b[0] - a[0], b[1] - a[1])
      return [x - (s * half * (b[1] - a[1])) / l, y + (s * half * (b[0] - a[0])) / l]
    })
  return pts([...side(1), ...side(-1).reverse()])
}
const ROAD: XY[] = [
  [0, 26.4],
  [7, 26],
  [20, 26.5],
  [34, 25.7],
  [46, 25.4],
  [58, 26],
  [70, 26.5],
  [79, 26],
  [86, 26.8],
]
const LANES: [XY[], number][] = [
  [
    [
      [10.4, 0],
      [10.2, 12],
      [10.4, 26],
      [10.2, 40],
      [10.6, 50],
    ],
    1.2,
  ],
  [
    [
      [39.4, 0],
      [39.8, 12],
      [39.6, 25.5],
    ],
    1.6,
  ],
  [
    [
      [40, 8.9],
      [52, 9.1],
      [62.2, 8.8],
      [77, 9.1],
    ],
    1.1,
  ],
  [
    [
      [62.3, 0],
      [62.4, 12],
      [62.2, 26],
    ],
    1.3,
  ],
  [
    [
      [34, 26],
      [34, 38],
      [34.1, 50],
    ],
    1.3,
  ],
  [
    [
      [50.2, 44],
      [50.3, 50],
    ],
    1.6,
  ],
  [
    [
      [66.7, 26],
      [66.7, 44.6],
      [67, 50],
    ],
    1,
  ],
  [
    [
      [11, 48],
      [11.4, 44.2],
      [22, 44.1],
      [34, 44],
    ],
    0.9,
  ],
]

/** частокол и настил вдоль него; ворота на уровне дороги */
const PALE_W: Pts = '7.3,0 7,12 7,40 7.3,50'
const PALE_E: Pts = '78.7,0 79,12 79,40 78.7,50'
const DECK = 1.9
const inside = (p: Pts, d: number): XY[] => pairs(p).map(([x, y]) => [x + d, y])
const deck = (p: Pts, d: number): Pts => pts([...pairs(p), ...inside(p, d).reverse()])
export const DECK_W = deck(PALE_W, DECK)
export const DECK_E = deck(PALE_E, -DECK)
export const GATES: XY[] = [
  [7, 26],
  [79, 26],
]

type Ridge = [number, number, number, number]
/** закрытый дом: угол, размер, крыша, конёк вдоль длинной стороны */
type House = [x: number, y: number, w: number, h: number, roof: number]
export const HOUSES: House[] = [
  [0.4, 17.4, 4.2, 4.6, 1],
  [0.4, 30.6, 4, 4.8, 1],
  [43, 1.2, 7.2, 5.8, 0],
  [52, 1.2, 7.4, 5.4, 2],
  [64.4, 1.4, 5.2, 6, 0],
  [71.6, 1.8, 4.6, 5.6, 1],
  [64.4, 10.8, 5.4, 4.6, 2],
  [71.8, 10.8, 4.6, 5.8, 0],
  [64.4, 17.6, 5.4, 5.2, 0],
  [71.8, 18.9, 4.6, 4.2, 1],
  [35.6, 40.2, 5.4, 5.4, 0],
  [42, 46.2, 6, 3.8, 2],
  [52.6, 46.2, 7.6, 3.8, 0],
  [15, 45.8, 7.4, 4.2, 2],
  [25, 45.8, 7.2, 4.2, 1],
  [61.6, 30.6, 3.9, 5.8, 1],
  // N6. Лавка гробовщика, снаружи
  [61.6, 38.4, 3.9, 6, 2],
]
/** N2 «Синяя Вода» и N3 особняк барона – только снаружи: внутри у них свои карты */
export const INN: Pts = '43,12.7 48.1,12.7 48.1,10.9 56.3,10.9 56.3,14.75 60.5,14.75 60.5,21.2 50,21.2 50,19.1 48.1,19.1 48.1,19.2 43,19.2'
export const MANSION: Pts = box(15, 32.4, 17.4, 10.4)
export const TOYS: Pts = box(35.6, 32.3, 5.4, 5.9)
export const STORE: Pts = box(67.8, 30.8, 7.6, 12.4)

/** церковь св. Андрала построена как церковь деревни Баровия, только без подвала */
export const CX = 14
export const CY = 8
const apse = Array.from({ length: 11 }, (_, i): XY => {
  const a = Math.PI + (Math.PI * i) / 10
  return [CX + 6 + 1.1 * Math.cos(a), CY + 1.1 * Math.sin(a)]
})
const at = (p: Pts): Pts => pts(pairs(p).map(([x, y]) => [x + CX, y + CY]))
const CHAPEL: Pts = `${at('0,0')} ${pts(apse)} ${at('12,0 12,5 0,5')}`
const CHURCH: Pts = `${at('0,0')} ${pts(apse)} ${at('12,0 12,5 10,5 10,9 2,9 2,5 0,5')}`
export const BONES: Pts = at('5,0.4 7,0.4 7,2.4 5,2.4')
export const HATCH: Pts = at('5.55,1.6 6.45,1.6 6.45,2.35 5.55,2.35')
const YARD: Pts = '12.3,3.2 36.2,3.2 36.2,21.4 12.3,21.4'

/** фургон Риктавио у южного конца склада: задняя дверь на запад */
export const VAN: Pts = box(69.2, 44.9, 3.6, 2.4)

const DARK = 'S:terrain/ch_dirtdark_base'
const MUD = 'S:terrain/ch_dirtdark_detail'
const COBBLES = 'I:patterns/normal/cobbles_1c'
const ROOF = [
  ['D:patterns/normal/roof_blue'],
  ['I:patterns/normal/concrete_1b', 'S:patterns/normal/roof_hay3'],
  [DARK, 'B:patterns/normal/Roof_Tiles_01'],
  ['D:patterns/normal/roof_red'],
]
const roof = (on: string, p: Pts, k: number) => ROOF[k].map((f): RoomRow => ['Крыша', on, p, f, 1, false])
const SQUARE: Pts = '42.4,28.2 60,28.4 60.2,45 42.2,44.8'
const MAP: Pts = box(0, 0, COLS, ROWS)
const blob = (x: number, y: number, r: number): Pts =>
  pts(
    Array.from({ length: 14 }, (_, i): XY => {
      const a = (i / 14) * Math.PI * 2
      const k = r * (1 + 0.15 * Math.sin(3 * a + x) + 0.08 * Math.cos(5 * a + y))
      return [x + 1.3 * k * Math.cos(a), y + 0.7 * k * Math.sin(a)]
    }),
  )
const PUDDLES: XY[] = [
  [16.5, 26.9],
  [31, 25.2],
  [43.4, 26.3],
  [73.4, 27.2],
  [34.2, 41.5],
  [62.3, 14],
  [39.5, 15.6],
]
const land = (on: string): RoomRow[] => [
  ...[DARK, 'B:terrain/grassmix_dark'].map((f): RoomRow => ['Дворы', on, MAP, f, 1, false]),
  ...LANES.map(([line, half]): RoomRow => ['Переулок', on, band(line, half), MUD, 1, false]),
  ['Площадь: край', on, '41.6,28 60.9,28 61,45.6 41.6,45.4', MUD, 1, false],
  ['Старая Сваличская дорога: обочина', on, band(ROAD, 2.35), MUD, 1, false],
  ['Старая Сваличская дорога', on, band(ROAD, 1.95), 'N:terrain/ch_dirty', 1, false],
  ['N8. Городская площадь', on, SQUARE, COBBLES, 1, false],
  ['Дорожка к церкви', on, at('4.6,10.4 7.4,10.4 7.6,16.4 4.4,16.4'), 'D:patterns/normal/pebbles_1b', 1, false],
  ['Дорожка к особняку', on, '32.4,36.8 34,36.6 34,39 32.4,38.8', 'D:patterns/normal/pebbles_1b', 1, false],
]
const WOOD = 'I:patterns/normal/wood_1b'
const PLANKS = 'I:patterns/normal/wood_1d'
const DUSTY = 'D:patterns/normal/wood'
const CLOSED: [Pts, number][] = [...HOUSES.map(([x, y, w, h, k]): [Pts, number] => [box(x, y, w, h), k]), [INN, 3], [MANSION, 3]]
const OPENED: [Pts, number][] = [
  [CHURCH, 0],
  [TOYS, 1],
  [STORE, 2],
]
export const ROOMS: RoomRow[] = [
  ...land(STREET),
  ...PUDDLES.map(([x, y]): RoomRow => ['Лужа', STREET, blob(x, y, 0.75), 'B:terrain/ch_greenwater_dark', 1, false]),
  ...land(WALL),
  // улица на двенадцать футов ниже настила: сверху она темнее
  ['Город внизу', WALL, MAP, 'S:terrain/ch_dirtdark_detail', 1, false],
  ...[STREET, WALL].flatMap((on) => CLOSED.flatMap(([p, k]) => roof(on, p, k))),
  ...OPENED.flatMap(([p, k]) => roof(WALL, p, k)),
  ...[DECK_W, DECK_E].map((p): RoomRow => ['Настил частокола', WALL, p, PLANKS, 1, false]),
  // над улицей настил полупрозрачный: видно, что площадка есть, и что под ней
  ...[DECK_W, DECK_E].map((p): RoomRow => ['Настил над головой', STREET, p, PLANKS, 1, false, 0.5]),
  ['Крыльцо церкви', STREET, at('3,9 9,9 9,10.1 3,10.1'), 'I:patterns/normal/stones_1a', 1, false],
  ['N1. Церковь св. Андрала', STREET, CHAPEL, WOOD, 0.45],
  ['Коридор', STREET, at('5,5 7,5 7,9 5,9'), WOOD, 0.35],
  ['Комната Лукьяна', STREET, at('2,5 5,5 5,7 2,7'), PLANKS, 0.35],
  ['Комната Йески', STREET, at('2,7 5,7 5,9 2,9'), PLANKS, 0.35],
  ['Кабинет', STREET, at('7,5 10,5 10,7 7,7'), PLANKS, 0.35],
  ['Кладовая', STREET, at('7,7 10,7 10,9 7,9'), PLANKS, 0.35],
  ['N7. Игрушки Блинского', STREET, TOYS, PLANKS, 0.35],
  ['N5. Склад Арасека', STREET, STORE, DUSTY, 0.35],
  ['Фургон Риктавио', STREET, VAN, DUSTY, 0.3],
  ['Склеп св. Андрала', CRYPT, BONES, 'I:patterns/normal/stone_tiles_1a', 0.2],
]

const inner = (p: Pts, holes: Hole[] = []): WallRow => ({ on: STREET, tex: 'I:walls/wallint2a', pts: p, holes })
const outer = (p: Pts, holes: Hole[], w = 22): WallRow => ({ on: STREET, tex: 'I:walls/bricks1e', w, closed: true, pts: p, holes })
const hole = (x: number, y: number, len: number, style: Hole[3]): Hole => [x + CX, y + CY, len, style]

/** что стоит только в одном из вариантов: закрыты ли ворота, выломана ли дверь фургона, колодки, помост */
export type Case = Pick<BattlePlan, 'title' | 'darkness' | 'fighters'> & { vanOpen?: boolean; items: Item[]; walls?: WallRow[]; rooms?: RoomRow[] }

export const walls = (c: Case): WallRow[] => [
  ...[...CLOSED, ...OPENED].map(([p]) => roofEdge(WALL, p)),
  ...CLOSED.map(([p]): WallRow => ({ on: STREET, tex: 'I:walls/bricks1c', w: 14, closed: true, pts: p })),
  // частокол пятнадцать футов: над настилом он по грудь
  { on: STREET, tex: 'I:walls/palisades2a', w: 48, ft: 15, pts: PALE_W, holes: [[7, 26, 3.2, 'bars']] },
  { on: STREET, tex: 'I:walls/palisades2a', w: 48, ft: 15, pts: PALE_E, holes: [[79, 26, 3.2, 'bars']] },
  ...[PALE_W, PALE_E].map((p): WallRow => ({ on: WALL, tex: 'I:walls/palisades2a', w: 48, ft: 3, see: true, pts: p })),
  rail(WALL, pts(inside(PALE_W, DECK))),
  rail(WALL, pts(inside(PALE_E, -DECK))),
  // край настила, каким он виден снизу
  ...[inside(PALE_W, DECK), inside(PALE_E, -DECK)].map((p): WallRow => ({
    on: STREET,
    tex: null,
    tint: '#4a2a22',
    w: 6,
    ft: 0,
    see: true,
    pass: true,
    pts: pts(p),
  })),
  // кладбищенская ограда
  { on: STREET, tex: 'D:walls/graveyard1a', w: 24, ft: 6, see: true, closed: true, pts: YARD, holes: [[20, 21.4, 2.2, 'gap']] },
  outer(
    CHURCH,
    [
      hole(2.5, 0, 0.8, 'glass'),
      hole(9.5, 0, 0.8, 'glass'),
      hole(0, 1.5, 0.8, 'glass'),
      hole(0, 3.5, 0.8, 'glass'),
      hole(12, 1.5, 0.8, 'glass'),
      hole(12, 3.5, 0.8, 'glass'),
      hole(6, 9, 1.7, 'double'),
    ],
    24,
  ),
  inner(at('2,5 5,5 5,9'), [hole(5, 5.6, 0.85, 'wood'), hole(5, 7.65, 0.85, 'wood')]),
  inner(at('10,5 7,5 7,9'), [hole(7, 5.6, 0.85, 'wood'), hole(7, 7.65, 0.85, 'wood')]),
  inner(at('2,7 5,7')),
  inner(at('7,7 10,7')),
  { on: CRYPT, tex: 'I:walls/stones1c', w: 24, ft: 5, closed: true, pts: BONES },
  outer(TOYS, [
    [41, 35.2, 1.1, 'wood'],
    [41, 33.6, 1, 'glass'],
    [41, 36.9, 1, 'glass'],
    [35.6, 36.6, 1, 'wood'],
  ]),
  inner('37.6,32.3 37.6,38.2', [[37.6, 34, 1, 'wood']]),
  // склад: ворота на дорогу, запертые ячейки вдоль стены
  outer(STORE, [
    [72.6, 30.8, 1.9, 'double'],
    [71.6, 43.2, 1.9, 'double'],
    [75.4, 34, 1, 'glass'],
    [75.4, 39.6, 1, 'glass'],
  ]),
  inner('70.2,30.8 70.2,43.2', [
    [70.2, 32.3, 1, 'wood'],
    [70.2, 35.4, 1, 'wood'],
    [70.2, 38.5, 1, 'wood'],
    [70.2, 41.6, 1, 'wood'],
  ]),
  ...[33.9, 37, 40.1].map((y) => inner(`67.8,${y} 70.2,${y}`)),
  { on: STREET, tex: null, tint: '#a33a3a', w: 10, ft: 9, closed: true, pts: VAN, holes: [[69.2, 46.1, 1.5, 'double', !!c.vanOpen]] },
  ...(c.walls ?? []),
]
const crest = ([x, y, w, h, k]: House): Item[] => {
  const r: Ridge = w >= h ? [x, y + h / 2, x + w, y + h / 2] : [x + w / 2, y, x + w / 2, y + h]
  return k === 1 ? [] : ridge(...r, k === 3)
}
export const RIDGES: Item[] = [
  ...HOUSES.flatMap(crest),
  ...ridge(43, 16, 48.1, 16, true),
  ...ridge(52.2, 10.9, 52.2, 21.2, true),
  ...ridge(53.3, 18, 60.5, 18, true),
  ...ridge(15, 37.6, 32.4, 37.6, true),
]
export const OPEN_RIDGES: Item[] = [...ridge(CX, CY + 2.5, CX + 12, CY + 2.5), ...ridge(CX + 6, CY + 2.5, CX + 6, CY + 9), ...ridge(71.6, 30.8, 71.6, 43.2)]

const road = band(ROAD, 2.35)
export const OPEN: NonNullable<BattlePlan['open']> = [
  ...[road, box(0, 0, 7, 50), box(8.9, 0, 3.4, 50)].map((hole_) => ({ lower: STREET, upper: WALL, hole: hole_, gallery: DECK_W })),
  ...[road, box(79, 0, 7, 50), box(75.4, 0, 2, 50), SQUARE].map((hole_) => ({ lower: STREET, upper: WALL, hole: hole_, gallery: DECK_E })),
]
