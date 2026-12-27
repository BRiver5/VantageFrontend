/**
 * Чертёж замка: башни, зеркало плана, контур цистерны. Всё в клетках по 5 футов.
 */
import type { Pts } from '../plan'

type XY = [number, number]
const read = (pts: Pts) => pts.split(' ').map((p) => p.split(',').map(Number) as XY)
const write = (pts: XY[]): Pts => pts.map(([x, y]) => `${+x.toFixed(2)},${+y.toFixed(2)}`).join(' ')

/** восточная половина замка — отражение западной */
export const east = (pts: Pts): Pts => write(read(pts).map(([x, y]): XY => [44 - x, y]))
export const back = (pts: Pts): Pts => pts.split(' ').reverse().join(' ')

export interface Tower {
  name: string
  x: number
  y: number
  /** деревянная лестница вдоль стены: угол низа и верха, градусы, 0 — восток, 90 — юг */
  from: number
  to: number
  beds: number[]
  chests: number[]
}
/** середина толщи стены башни */
export const R = 4.65
export const TOWERS: Record<'nw' | 'ne' | 'sw' | 'se', Tower> = {
  nw: { name: 'Северо-западная башня', x: 6.8, y: 6.9, from: 172, to: 124, beds: [75, 100, 190, 217, 244, 271], chests: [55, 296] },
  ne: { name: 'Северо-восточная башня', x: 37.2, y: 6.9, from: 54, to: 8, beds: [80, 108, 190, 218, 246, 274], chests: [168, 298] },
  sw: { name: 'Юго-западная башня', x: 11.05, y: 22.05, from: 175, to: 222, beds: [0, 28, 56, 84, 112, 140], chests: [256, 335] },
  se: { name: 'Юго-восточная башня', x: 32.95, y: 22.05, from: -41, to: 3, beds: [35, 63, 91, 119, 147, 175], chests: [203, 284] },
}

const at = (t: { x: number; y: number }, r: number, a: number): XY => [t.x + r * Math.cos((a * Math.PI) / 180), t.y + r * Math.sin((a * Math.PI) / 180)]
export const polar = (t: { x: number; y: number }, r: number, a: number): Pts => write([at(t, r, a)])
export const polarXY = at
export const arc = (t: { x: number; y: number }, r: number, a: number, b: number): Pts => {
  const n = Math.max(2, Math.ceil(Math.abs(b - a) / 7))
  return write(Array.from({ length: n + 1 }, (_, i) => at(t, r, a + ((b - a) * i) / n)))
}
/** кусок кольца лестницы: доли пути k0–k1 снизу вверх */
export const flight = (t: Tower, k0: number, k1: number): Pts => {
  const [a, b] = [k0, k1].map((k) => t.from + (t.to - t.from) * k)
  return `${arc(t, 4.3, a, b)} ${back(arc(t, 3, a, b))}`
}

/** клетки цистерны на плане книги → клетки замка: лестница ровно под люком */
export const under = ([u, v]: XY): XY => [u + 7.6, v - 3.2]
export const inCistern = (pts: Pts): Pts => write(read(pts).map(under))
/** одна стена на всё, что по эту сторону плиты; ходы в книге шириной в клетку, здесь 1,8 */
export const CISTERN = inCistern(
  '22.5,5.9 10.4,5.9 10.4,4.2 11.2,4.2 11.2,0.8 7.8,0.8 7.8,4.2 8.6,4.2 8.6,5.9 5.2,5.9 5.2,6.9 4.4,6.9 4.4,5.2 5.2,5.2 5.2,1.8 1.8,1.8 1.8,5.2 2.6,5.2 2.6,6.9 0,6.9 0,9.1 5.2,9.1 5.2,10.1 ' +
    '15.6,10.1 15.6,11.8 14.8,11.8 14.8,12.6 13.2,12.6 13.2,11.8 9.8,11.8 9.8,15.2 13.2,15.2 13.2,14.4 14.8,14.4 14.8,15.2 18.2,15.2 18.2,14.4 19.8,14.4 19.8,15.2 23.2,15.2 23.2,11.8 19.8,11.8 19.8,12.6 18.2,12.6 18.2,11.8 17.4,11.8 17.4,10.1 22.5,10.1',
)
/** за плитой: вода и темница */
export const CISTERN_EAST = inCistern('22.5,5.9 25.6,5.9 25.6,4.2 24.8,4.2 24.8,0.8 28.2,0.8 28.2,4.2 27.4,4.2 27.4,5.9 31,5.9 31,10.1 22.5,10.1')
