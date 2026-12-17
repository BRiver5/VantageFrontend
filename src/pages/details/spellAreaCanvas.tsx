/**
 * Камера и примитивы виджета «Область» (`SpellArea.tsx`): перспективная проекция с подвешенной
 * камеры (поворот сцены и наклон), список граней с сортировкой по глубине, ящик, пол в клетку
 * и человечек из кубиков.
 */
import type { ReactNode } from 'react'

/* ---------- камера ---------- */

/** экранный размер клетки в центре сцены, px */
export const S = 18
/** наклон камеры вниз от горизонта */
export const PITCH = (34 * Math.PI) / 180
export type Pt = [number, number]
export type V3 = [number, number, number]

/** ракурс: поворот сцены вокруг вертикали и наклон камеры (радианы) */
export interface View {
  yaw: number
  pitch: number
}
export const DEFAULT_VIEW: View = { yaw: 0, pitch: PITCH }
export const PITCH_MIN = (14 * Math.PI) / 180
export const PITCH_MAX = (78 * Math.PI) / 180

interface Bounds {
  x0: number
  x1: number
  y0: number
  y1: number
  z1: number
}

/** подпись: рисуется в экранных px поверх сцены, не масштабируется вместе с ней */
interface Label {
  x: number
  y: number
  text: string
  /** пилюля на дуге или текст под размерной линией */
  pill: boolean
}

export class Canvas {
  labels: Label[] = []
  private items: { depth: number; node: ReactNode }[] = []
  minX = Infinity
  minY = Infinity
  maxX = -Infinity
  maxY = -Infinity
  private n = 0
  private cam: V3
  private f: number
  private sin: number
  private cos: number
  /** центр поворота и поворот сцены */
  private rc: Pt
  private ys: number
  private yc: number

  constructor(b: Bounds, view: View = DEFAULT_VIEW) {
    this.sin = Math.sin(view.pitch)
    this.cos = Math.cos(view.pitch)
    this.ys = Math.sin(view.yaw)
    this.yc = Math.cos(view.yaw)
    const size = Math.max(b.x1 - b.x0, b.y1 - b.y0, b.z1, 3)
    // далеко — перспектива мягкая, но кубики сбоку всё же видны
    const dist = size * 2.6 + 6
    const t: V3 = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, b.z1 * 0.3]
    this.rc = [t[0], t[1]]
    this.cam = [t[0], t[1] + dist * this.cos, t[2] + dist * this.sin]
    this.f = S * dist
  }

  /** точка сцены после поворота вокруг вертикали */
  private rot(x: number, y: number): Pt {
    const dx = x - this.rc[0]
    const dy = y - this.rc[1]
    return [this.rc[0] + dx * this.yc - dy * this.ys, this.rc[1] + dx * this.ys + dy * this.yc]
  }

  /** глубина точки вдоль взгляда камеры */
  depth(x0: number, y0: number, z: number) {
    const [, y] = this.rot(x0, y0)
    return -(y - this.cam[1]) * this.cos - (z - this.cam[2]) * this.sin
  }

  p(x0: number, y0: number, z: number): Pt {
    const [x, y] = this.rot(x0, y0)
    const dx = x - this.cam[0]
    const dy = y - this.cam[1]
    const dz = z - this.cam[2]
    const Y = -dy * this.sin + dz * this.cos
    const Z = -dy * this.cos - dz * this.sin
    const sx = (this.f * dx) / Z
    const sy = (-this.f * Y) / Z
    this.grow(sx, sy)
    return [sx, sy]
  }

  /** грань смотрит на камеру? */
  facing(c0: V3, n0: V3) {
    const [cx, cy] = this.rot(c0[0], c0[1])
    const nx = n0[0] * this.yc - n0[1] * this.ys
    const ny = n0[0] * this.ys + n0[1] * this.yc
    return (this.cam[0] - cx) * nx + (this.cam[1] - cy) * ny + (this.cam[2] - c0[2]) * n0[2] > 0
  }

  grow(x: number, y: number) {
    this.minX = Math.min(this.minX, x)
    this.maxX = Math.max(this.maxX, x)
    this.minY = Math.min(this.minY, y)
    this.maxY = Math.max(this.maxY, y)
  }

  /** дальнее рисуется раньше */
  add(depth: number, node: ReactNode) {
    this.items.push({ depth: depth - this.n * 1e-9, node })
    this.n++
  }

  nodes() {
    return this.items.sort((a, b) => b.depth - a.depth).map((i) => i.node)
  }

  id() {
    return this.n++
  }
}

export const pts = (ps: Pt[]) => ps.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')

export type Face = 'xn' | 'xp' | 'yn' | 'yp' | 'zp'
const NORMAL: Record<Face, V3> = { xn: [-1, 0, 0], xp: [1, 0, 0], yn: [0, -1, 0], yp: [0, 1, 0], zp: [0, 0, 1] }
/** класс оттенка: верх светлый, фронт средний, бока темнее, зад самый тёмный */
const SHADE: Record<Face, string> = { zp: 'f-t', yp: 'f-f', xn: 'f-s', xp: 'f-s', yn: 'f-b' }

function faceCorners(f: Face, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): V3[] {
  switch (f) {
    case 'zp':
      return [
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y1, z1],
        [x0, y1, z1],
      ]
    case 'yp':
      return [
        [x0, y1, z0],
        [x1, y1, z0],
        [x1, y1, z1],
        [x0, y1, z1],
      ]
    case 'yn':
      return [
        [x0, y0, z0],
        [x1, y0, z0],
        [x1, y0, z1],
        [x0, y0, z1],
      ]
    case 'xp':
      return [
        [x1, y0, z0],
        [x1, y1, z0],
        [x1, y1, z1],
        [x1, y0, z1],
      ]
    case 'xn':
      return [
        [x0, y0, z0],
        [x0, y1, z0],
        [x0, y1, z1],
        [x0, y0, z1],
      ]
  }
}

/**
 * Грани ящика в общий список. Стекло — все указанные грани (видно и заднюю стенку),
 * непрозрачное — только обращённые к камере.
 */
export function box(c: Canvas, b: [number, number, number, number, number, number], cls: string, faces: Face[], opaque: boolean) {
  const [x0, y0, z0, x1, y1, z1] = b
  for (const f of faces) {
    const corners = faceCorners(f, x0, y0, z0, x1, y1, z1)
    const ctr: V3 = [corners.reduce((s, p) => s + p[0], 0) / 4, corners.reduce((s, p) => s + p[1], 0) / 4, corners.reduce((s, p) => s + p[2], 0) / 4]
    const front = c.facing(ctr, NORMAL[f])
    if (opaque && !front) continue
    const id = c.id()
    c.add(c.depth(...ctr), <polygon key={id} className={`${cls} ${SHADE[f]}${front ? '' : ' is-back'}`} points={pts(corners.map((p) => c.p(...p)))} />)
  }
}

/** Пол: клетки cols×rows от (x0,y0) */
export function floor(c: Canvas, x0: number, y0: number, cols: number, rows: number) {
  let d = ''
  const seg = (a: Pt, b: Pt) => `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`
  for (let i = 0; i <= cols; i++) d += seg(c.p(x0 + i, y0, 0), c.p(x0 + i, y0 + rows, 0))
  for (let j = 0; j <= rows; j++) d += seg(c.p(x0, y0 + j, 0), c.p(x0 + cols, y0 + j, 0))
  const id = c.id()
  c.add(
    Infinity,
    <g key={`floor${id}`} className="iso-floor">
      <polygon points={pts([c.p(x0, y0, 0), c.p(x0 + cols, y0, 0), c.p(x0 + cols, y0 + rows, 0), c.p(x0, y0 + rows, 0)])} />
      <path d={d} />
    </g>,
  )
}

type Dir = 'x+' | 'x-' | 'y+' | 'y-'
const ALL_FACES: Face[] = ['xn', 'xp', 'yn', 'yp', 'zp']

/**
 * Человечек из кубиков в клетке (fx, fy), лицом в dir.
 * reach — насколько вытянута рука вперёд (0 — опущена).
 */
export function figure(c: Canvas, fx: number, fy: number, dir: Dir, tone: 'grey' | 'gold', reach = 0) {
  const cx = fx + 0.5
  const cy = fy + 0.5
  const fwd: Pt = dir === 'x+' ? [1, 0] : dir === 'x-' ? [-1, 0] : dir === 'y+' ? [0, 1] : [0, -1]
  // рука — со стороны камеры (+y), иначе её не видно
  const side: Pt = fwd[0] !== 0 ? [0, 1] : [fwd[1] > 0 ? -1 : 1, 0]
  const cls = `fig fig-${tone}`
  const part = (f0: number, f1: number, r0: number, r1: number, z0: number, z1: number, extra = '') => {
    const xs = [cx + fwd[0] * f0 + side[0] * r0, cx + fwd[0] * f1 + side[0] * r1]
    const ys = [cy + fwd[1] * f0 + side[1] * r0, cy + fwd[1] * f1 + side[1] * r1]
    box(c, [Math.min(...xs), Math.min(...ys), z0, Math.max(...xs), Math.max(...ys), z1], cls + extra, ALL_FACES, true)
  }
  part(-0.08, 0.08, -0.17, -0.02, 0, 0.5)
  part(-0.08, 0.08, 0.02, 0.17, 0, 0.5)
  part(-0.11, 0.11, -0.21, 0.21, 0.5, 0.98)
  part(-0.13, 0.13, -0.14, 0.14, 1.0, 1.28, ' fig-head')
  part(-0.06, 0.06, -0.33, -0.21, 0.52, 0.96)
  if (reach > 0) part(-0.02, reach, 0.21, 0.33, 0.84, 0.96)
  else part(-0.06, 0.06, 0.21, 0.33, 0.52, 0.96)
}
