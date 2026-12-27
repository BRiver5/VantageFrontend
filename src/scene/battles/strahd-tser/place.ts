/** Место лагеря: берег, дорога, лес, шатры и фургоны. Клетки плана: (0, 0) – угол рамки плана, x вправо, y вниз. */
import type { Item, Pts, RoomRow, WallRow } from '../plan'
import { box, flat } from '../strahd-village/kit'

export const CAMP = 'camp'
type XY = [number, number]
const pts = (xs: XY[]): Pts => xs.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')

/** плавная линия через точки (Катмулл – Ром) */
const curve = (p: XY[], n = 5): XY[] =>
  p.slice(1).flatMap((b, i) => {
    const [a, z, c] = [p[i], p[i - 1] ?? p[i], p[i + 2] ?? b]
    return Array.from({ length: n }, (_, k): XY => {
      const t = (k + 1) / n
      const at = (q: 0 | 1) =>
        0.5 * (2 * a[q] + (b[q] - z[q]) * t + (2 * z[q] - 5 * a[q] + 4 * b[q] - c[q]) * t * t + (3 * a[q] - z[q] - 3 * b[q] + c[q]) * t ** 3)
      return [at(0), at(1)]
    })
  })
const SHORE: XY[] = [
  [7.6, -3.4],
  [8.6, -1],
  [10, 0.9],
  [11.6, 2.2],
  [14, 2.95],
  [17, 3],
  [20, 3.3],
  [23, 3.45],
  [24.4, 4],
  [25.8, 5.1],
  [27.4, 5.8],
  [29.2, 6.2],
]
/** вода, отступившая от берега на d */
const water = (d: number) => pts([...curve(SHORE.map(([x, y]): XY => [x + d * 0.5, y - d])), [29.2, -3.4]])
const ROAD: XY[] = [
  [-1.4, 9.3],
  [1.5, 9.7],
  [4.3, 10.5],
  [6.6, 11.6],
  [8.6, 13],
  [10.3, 14.7],
  [11.6, 16.4],
  [12.4, 18.4],
]
const band = (half: number) => {
  const c = curve(ROAD)
  const side = (s: number) =>
    c.map(([x, y], i): XY => {
      const [a, b] = [c[Math.max(0, i - 1)], c[Math.min(c.length - 1, i + 1)]]
      const l = Math.hypot(b[0] - a[0], b[1] - a[1])
      return [x - (s * half * (b[1] - a[1])) / l, y + (s * half * (b[0] - a[0])) / l]
    })
  return pts([...side(1), ...side(-1).reverse()])
}
const blob = (x: number, y: number, rx: number, ry: number): Pts =>
  pts(
    Array.from({ length: 28 }, (_, i): XY => {
      const a = (i / 28) * Math.PI * 2
      const k = 1 + 0.06 * Math.sin(3 * a + x) + 0.05 * Math.cos(5 * a + y)
      return [x + rx * k * Math.cos(a), y + ry * k * Math.sin(a)]
    }),
  )

/** шатёр Мадам Евы и его вход */
export const EVA: Pts = '19,4.9 20.6,4.75 22.4,4.75 24,4.9 24.1,6.3 24,7.7 22.4,7.85 20.6,7.85 19,7.7'

/** фургон: середина кузова, поворот (0 – оглобли на север), цвет стен, хозяин дома */
type Wagon = [x: number, y: number, rot: number, tint: string, plank: string]
export const WAGONS: Wagon[] = [
  [11.4, 5.5, 57, '#c0493f', 'b'],
  [10.2, 9.7, 0, '#7a5a96', 'c'],
  [16.9, 12, 38, '#d0762c', 'b'],
  [13.2, 14.5, 90, '#4d8a55', 'c'],
]
const [HALF, LONG] = [0.85, 1.5]
/** точка фургона: вправо и вперёд, к оглоблям */
export const inWagon = ([cx, cy, rot]: Wagon, right: number, fore: number): XY => {
  const a = (rot * Math.PI) / 180
  return [cx + right * Math.cos(a) + fore * Math.sin(a), cy + right * Math.sin(a) - fore * Math.cos(a)]
}
const body = (w: Wagon): Pts => pts([inWagon(w, -HALF, LONG), inWagon(w, HALF, LONG), inWagon(w, HALF, -LONG), inWagon(w, -HALF, -LONG)])
const goods = (i: number): [ref: string, name: string, size: XY] =>
  [
    ['B:Crate_Mid_02', 'Сундучок с нарядами', [0.42, 0.42]],
    ['D:chest_4aa', 'Кованый сундук', [0.5, 0.35]],
    ['B:Crate_Cloth_Corner_01', 'Ящик под холстом', [0.45, 0.45]],
    ['B:Crate_Mid_Open_01', 'Ящик с посудой', [0.42, 0.42]],
  ][i] as [string, string, XY]
export const WAGON_ITEMS: Item[] = WAGONS.flatMap((w, i): Item[] => {
  const [, , rot, , plank] = w
  const put = (right: number, fore: number) => inWagon(w, right, fore)
  const [ref, name, size] = goods(i)
  return [
    ['M:caravan_undercarriage_1' + plank, ...put(0, 0), rot, { ...flat('Колёса фургона', [2.5, 2.7]), z: 0 }],
    [`M:caravan_top_1${plank}`, ...put(0, 0), rot, { ...flat('Пол фургона', [1.68, 2.96]), z: 1 }],
    ['M:caravan_lead_3d', ...put(0, LONG + 0.75), rot, { ...flat('Оглобли', [1.15, 1.55]), z: 1 }],
    ['D:bed_5a', ...put(0, 1.03), rot + 90, { name: 'Лежанка', ft: 2, size: [0.7, 1.45], z: 2 }],
    [ref, ...put(0.52, 0.32), rot, { name, ft: 2, z: 2, size }],
    ['D:lantern_1c', ...put(-0.62, 0.42), rot, { name: 'Фонарь', z: 4, scale: 0.5, light: 5, steady: true }],
  ]
})

/** круглый шатёр: рисунок, середина, куда смотрит вход (градусы от севера) */
type Tent = [top: string, canopy: string, x: number, y: number, door: number, tint?: string]
export const TENTS: Tent[] = [
  ['3aa', '5aa', 2.8, 3.9, 62],
  ['3ba', '5ba', 5.2, 6.4, 22],
  ['3ca', '5ca', 7.9, 3.7, -60],
  ['4aa', '6aa', 21, 10.2, -100],
  ['3aa', '5aa', 20.3, 14.5, -62, '#f2d27a'],
]
export const TENT_ITEMS: Item[] = TENTS.flatMap(([top, canopy, x, y, door, tint]): Item[] => [
  [`D:tent_${canopy}`, x, y, door - 42, { ...flat('Растяжки и навес'), z: 2, scale: 0.68, tint }],
  [
    `D:tent_${top}`,
    x,
    y,
    door - 42,
    {
      name: 'Цветной шатёр',
      ft: 9,
      z: 3,
      size: [2.35, 2.35],
      move: true,

      tint,
    },
  ],
])

const WHOLE = box(-1, -3, 30, 21)
export const ROOMS: RoomRow[] = [
  ['Поляна', CAMP, WHOLE, 'S:terrain/ch_dirtdark_base', 1, false],
  ['Поляна', CAMP, WHOLE, 'B:terrain/grassmix_dark', 1, false],
  ['Берег', CAMP, water(-0.85), 'S:terrain/ch_dirtdark_detail', 1, false],
  ['Мелководье', CAMP, water(0), 'B:terrain/ch_greenwater_light', 1, false],
  ['Озеро Тсер', CAMP, water(0.75), 'B:terrain/ch_greenwater', 1, false],
  ['Река Ивлис', CAMP, water(2), 'B:terrain/ch_greenwater_dark', 1, false],
  ['Тропа', CAMP, band(1.35), 'S:terrain/ch_dirtdark_detail', 1, false],
  ['Тропа с колеями', CAMP, band(0.95), 'D:terrain/dirt_base', 1, false],
  ['Вытоптанный круг', CAMP, blob(13.8, 9.4, 3.1, 3.2), 'S:terrain/ch_dirtdark_detail', 1, false],
  ['Кострище', CAMP, blob(13.8, 9.4, 1.5, 1.5), 'D:terrain/dirt_base', 1, false],
  ['Шатёр Мадам Евы', CAMP, EVA, 'D:terrain/dirt_base', 0.25],
  ...WAGONS.map((w): RoomRow => ['Фургон вистани', CAMP, body(w), 'D:patterns/normal/wood', 0.35]),
]
export const WALLS: WallRow[] = [
  { on: CAMP, tex: null, tint: '#7d2f35', w: 11, ft: 12, closed: true, pts: EVA, holes: [[19, 6.3, 1.75, 'gap']] },
  ...WAGONS.map((w): WallRow => {
    const [x, y] = inWagon(w, 0, -LONG)
    return {
      on: CAMP,
      tex: null,
      tint: w[3],
      w: 9,
      ft: 9,
      closed: true,
      pts: body(w),
      holes: [[x, y, 0.95, 'wood']],
    }
  }),
]
