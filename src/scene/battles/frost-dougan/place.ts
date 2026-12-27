/**
 * Чертёж окраины: камни, берег, причал и дома. Клетка 5 футов, начало – северо-западный угол вырезанного куска плана.
 */
import type { Item, Pts } from '../plan'

export type XY = [number, number]
export const read = (pts: Pts): XY[] => pts.split(' ').map((p) => p.split(',').map(Number) as XY)
export const write = (pts: XY[]): Pts => pts.map(([x, y]) => `${+x.toFixed(2)},${+y.toFixed(2)}`).join(' ')
export const join = (...parts: Pts[]): Pts => parts.join(' ')
export const back = (pts: Pts): Pts => pts.split(' ').reverse().join(' ')

/** скруглённая ломаная: кривая через те же точки */
export const smooth = (pts: Pts, closed = false): Pts => {
  const p = read(pts)
  const n = p.length
  const at = (i: number) => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))])
  const curve = Array.from({ length: closed ? n : n - 1 }, (_, i) => i).flatMap((i) =>
    [0, 0.25, 0.5, 0.75].map((t): XY => {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
      const f = (k: 0 | 1) =>
        0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)
      return [f(0), f(1)]
    }),
  )
  return write(closed ? curve : [...curve, p[n - 1]])
}
/** тропа с неровным краем вдоль ломаной */
export const ribbon = (pts: Pts, half: number, wave = 0): Pts => {
  const p = read(smooth(pts))
  const side = (d: number) =>
    p.map(([x, y], i): XY => {
      const [ax, ay] = p[Math.max(0, i - 1)]
      const [bx, by] = p[Math.min(p.length - 1, i + 1)]
      const l = Math.hypot(bx - ax, by - ay)
      const h = d * (half + wave * Math.sin(i * 1.3 + d * 2) + wave * 0.6 * Math.sin(i * 2.9 + d))
      return [x - (h * (by - ay)) / l, y + (h * (bx - ax)) / l]
    })
  return write([...side(1), ...side(-1).reverse()])
}
/** неровное пятно */
export const blob = (x: number, y: number, r: number, seed = 0): Pts =>
  smooth(
    write(
      Array.from({ length: 9 }, (_, i): XY => {
        const [a, k] = [(i * 2 * Math.PI) / 9, r * (1 + 0.13 * Math.sin(i * 1.4 + seed) + 0.06 * Math.sin(i * 3.1 + seed))]
        return [x + k * Math.cos(a), y + 0.8 * k * Math.sin(a)]
      }),
    ),
    true,
  )

/** девятнадцать менгиров неровным треугольником, по часовой стрелке от западного угла, и двадцатый в середине */
export const STONES: XY[] = read(
  '2.7,38.7 4.4,35.4 8.3,33.2 12.4,31.9 17.2,31 22.6,30.4 27.6,29.9 32,31.1 32.1,35 31.1,39.1 29.6,43.6 27.8,48.1 25.3,52.2 21.3,54.3 16.7,53.9 12.7,51.3 10,48.1 7.4,45.2 5,42.1',
)
export const HEART: XY = [18.7, 41.6]

/** берег: западнее – снег, восточнее – лёд озера */
export const SHORE: Pts = smooth(
  '78,8.8 75.6,9.4 73,10.7 70.3,12.6 68.1,14.7 65.6,17 63,20.7 60.9,25.4 59.6,29.6 59,34.8 59.1,40.7 58.5,45.9 57.4,49.6 54.8,53.3 52.2,56',
)

/** рыбный склад на причале: в книге он длиннее, на карту попал южный конец */
export const STORE: Pts = '60.6,0 66.6,0 73,5.9 69.3,9.4'
/** настил вокруг склада и начало длинного причала */
export const DECK: Pts = '57.9,0 60.6,0 69.3,9.4 73,5.9 73.9,5.5 78,5.2 78,7.6 76,7.9 69.8,13.8 67.3,16.2 65.1,14.4 68.2,11'
export const PIER: Pts = '66.7,14.9 77.2,26.6'

/** дом: середина, поворот, ширина и глубина; внутри дома свои координаты от середины */
export interface House {
  name: string
  x: number
  y: number
  turn: number
  w: number
  h: number
}
export const HOUSES: Record<'hilda' | 'nets' | 'shore' | 'smoke' | 'lane' | 'west' | 'shed', House> = {
  hilda: { name: 'Дом Хильды Дежарр', x: 22.8, y: 15.7, turn: 3, w: 8.4, h: 5.6 },
  nets: { name: 'Дом сетевязов', x: 37.8, y: 9, turn: -18, w: 6, h: 8.4 },
  shore: { name: 'Дом у берега', x: 50, y: 17.8, turn: 26, w: 5.8, h: 8.2 },
  smoke: { name: 'Коптильня', x: 56.6, y: 10.4, turn: -30, w: 6.2, h: 4.8 },
  lane: { name: 'Дом у переулка', x: 46.2, y: 5.6, turn: -30, w: 6, h: 7.6 },
  west: { name: 'Крайний западный дом', x: 7.2, y: 6.2, turn: -18, w: 7, h: 8 },
  shed: { name: 'Дровяник', x: 16, y: 13.6, turn: 3, w: 2.8, h: 3.2 },
}
export const put = (h: House, x: number, y: number): XY => {
  const [c, s] = [Math.cos((h.turn * Math.PI) / 180), Math.sin((h.turn * Math.PI) / 180)]
  return [+(h.x + x * c - y * s).toFixed(2), +(h.y + x * s + y * c).toFixed(2)]
}
export const inside = (h: House, pts: Pts): Pts => write(read(pts).map(([x, y]) => put(h, x, y)))
export const outline = (h: House): Pts => inside(h, `${-h.w / 2},${-h.h / 2} ${h.w / 2},${-h.h / 2} ${h.w / 2},${h.h / 2} ${-h.w / 2},${h.h / 2}`)
/** мебель дома: координаты и поворот считаются от дома */
export const furnish = (h: House, items: Item[]): Item[] => items.map(([ref, x, y, rot = 0, look]) => [ref, ...put(h, x, y), rot + h.turn, look])
