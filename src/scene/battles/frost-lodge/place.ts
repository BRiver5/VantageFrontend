/**
 * Чертёж дома ледяного великана: стены снятые с плана по серединам. Клетка 5 футов (у книги 10),
 * начало – северо-западный угол сетки плана, у самой стены купола.
 */
import type { Pts } from '../plan'

export type XY = [number, number]
export const read = (pts: Pts): XY[] => pts.split(' ').map((p) => p.split(',').map(Number) as XY)
export const write = (pts: XY[]): Pts => pts.map(([x, y]) => `${+x.toFixed(2)},${+y.toFixed(2)}`).join(' ')
export const join = (...parts: Pts[]): Pts => parts.join(' ')
export const back = (pts: Pts): Pts => pts.split(' ').reverse().join(' ')
export const box = (x0: number, y0: number, x1: number, y1: number): Pts => `${x0},${y0} ${x1},${y0} ${x1},${y1} ${x0},${y1}`

/** скруглённая ломаная: кривая через те же точки */
export const smooth = (pts: Pts, closed = false): Pts => {
  const p = read(pts)
  const n = p.length
  const at = (i: number) => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))])
  const curve = Array.from({ length: closed ? n : n - 1 }, (_, i) => i).flatMap((i) =>
    [0, 1 / 3, 2 / 3].map((t): XY => {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
      const f = (k: 0 | 1) =>
        0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)
      return [f(0), f(1)]
    }),
  )
  return write(closed ? curve : [...curve, p[n - 1]])
}
/** неровное пятно */
export const blob = (x: number, y: number, rx: number, ry: number, seed = 0): Pts =>
  smooth(
    write(
      Array.from({ length: 12 }, (_, i): XY => {
        const [a, k] = [(i * Math.PI) / 6, 1 + 0.09 * Math.sin((i * Math.PI) / 2 + seed * 2) + 0.07 * Math.sin((i * Math.PI) / 3 + seed)]
        return [x + rx * k * Math.cos(a), y + ry * k * Math.sin(a)]
      }),
    ),
    true,
  )

// стена купола: от западного края по северу и по югу до входов
const NW = '1.4,15.5 2.2,13.2 3.4,10.9 5.3,8.6 7.4,6.8 9.5,5.3 12,4.1 14.6,3 17.4,2.1 20,1.45 23.5,1.05'
const NE = '26,1 28.5,1.05 33,1.45 36.5,1.95 39.5,2.6 42.5,3.9 44.5,5.3 45.9,7.1 47.35,9.95'
const SW = '1.4,20.5 1.9,21.9 3,24.2 4.7,26.8 6.8,28.8 9.3,30.4 12,31.9 15,33.2 18,34 21,34.35 25,34.55 28.5,34.6'
const SE = '30.5,34.5 34,34.25 38,33.4 40,32.9 42.8,31.8 44.7,30.2 46,28.4 47.15,26.4'
export const DOME: Pts = smooth(join(back(SE), back(SW), '1.2,18', NW, NE))
/** стены у входов: разделочная и зал с клеткой */
export const WING_N: Pts = '47.9,9.5 42.1,12.5'
export const WING_S: Pts = '48,26.95 41.8,24'

// овал тронного зала вместе со стенами коридоров
const ARC_NW = smooth('18.5,15.5 19.7,14.3 21.4,13.2 23.5,12.3')
const ARC_NE = smooth('28.5,11.8 31.1,12.6 33.6,13.8 35.5,15.5')
export const ARC_S: Pts = smooth('18.5,20.5 20.1,22 22.2,23.2 25,24 28.5,24.1 31.3,23.5 33.7,22.3 35.5,20.5')
export const HALL_NW: Pts = join('1.6,15.5', ARC_NW, '23.5,10')
export const HALL_NE: Pts = join('28.5,8', ARC_NE, '49.4,15.5')
export const HALL_S: Pts = join('8,20.5', ARC_S, '49.4,20.5')

/** кромка снега, наметённого через порог: северный, южный и главный входы. Здесь кончается пол, дальше открытое небо */
export const DRIFTS = [
  '42.1,12.5 41,12.9 40.3,13.3 40.6,13.8 39.6,14.4 40.3,14.9 41,15.5',
  '41,20.5 40,21.1 39.4,21.8 40.3,22.3 39.9,22.9 40.9,23.4 41.8,24',
  '48.4,15.5 47.2,16.4 46.5,17 47.2,17.6 46,18.4 46.9,19 46.7,19.7 48.2,20.5',
].map((pts) => smooth(pts))
const west = smooth(join('1.4,20.5', '1.2,18', '1.4,15.5'))
export const ROOMS = {
  kitchen: join('23.5,12.3', back(smooth(NW)), '1.4,15.5', ARC_NW),
  north: join(smooth(join('23.5,1.05', NE)), DRIFTS[0], back(ARC_NE), '23.5,12.3'),
  corridor: join('35.5,15.5', DRIFTS[2], '35.5,20.5'),
  west: join(west, '18.5,15.5 18.5,20.5'),
  oval: join(ARC_NW, ARC_NE, back(ARC_S)),
  bedroom: join(smooth(SW), '28.5,24.1', back(ARC_S), '18.5,20.5'),
  prison: join(smooth(join('28.5,34.6', SE)), back(DRIFTS[1]), '35.5,20.5', back(ARC_S)),
}

/** ход ремораза: из кладовой под стеной наружу */
export const BURROW_W: Pts = smooth('22.3,28.4 21.6,30.3 21.2,32.5 20.8,34.6 20.1,37.2')
export const BURROW_E: Pts = smooth('25,28.8 24,31.2 23.8,33.4 23.5,35.4 22.9,37.8')
export const HOLE_IN: XY = [23.6, 28.5]
export const HOLE_OUT: XY = [21.5, 37.6]
