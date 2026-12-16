/**
 * Общее для узоров на грани: контекст рисования (PatternCtx) и помощники — сужающаяся кривая, лист,
 * спираль, вписанный радиус, звёздочка, клинок, контур грани.
 */
import type { bounds, P2 } from '../geom'
import type { PatternId, PatternLayer } from '../types'

export type Ctx = CanvasRenderingContext2D

/**
 * Толстая сужающаяся кривая (как перо): обводит кубическую Безье полосой переменной ширины.
 * profile: 'both' — тонкая с обоих концов, 'thorn' — толстое основание и острый кончик.
 */
export function taper(g: Ctx, pts: P2[], w: number, profile: 'both' | 'thorn' = 'both') {
  const n = 40
  const at = (t: number): P2 => {
    const [a, b, c, d] = pts
    const u = 1 - t
    return [
      u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
      u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1],
    ]
  }
  const left: P2[] = []
  const right: P2[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const p = at(t)
    const q = at(Math.min(1, t + 0.01))
    const r = at(Math.max(0, t - 0.01))
    const dx = q[0] - r[0]
    const dy = q[1] - r[1]
    const l = Math.hypot(dx, dy) || 1
    const ww = profile === 'thorn' ? w * (1 - t) ** 0.9 : w * Math.sin(Math.PI * t) ** 0.7
    left.push([p[0] - (dy / l) * ww, p[1] + (dx / l) * ww])
    right.push([p[0] + (dy / l) * ww, p[1] - (dx / l) * ww])
  }
  g.beginPath()
  ;[...left, ...right.reverse()].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.closePath()
  g.fill()
}

export function leaf(g: Ctx, x: number, y: number, ang: number, size: number) {
  g.save()
  g.translate(x, y)
  g.rotate(ang)
  g.beginPath()
  g.moveTo(0, 0)
  g.quadraticCurveTo(size * 0.45, size * 0.35, size, 0)
  g.quadraticCurveTo(size * 0.45, -size * 0.35, 0, 0)
  g.fill()
  g.restore()
}

export function spiral(g: Ctx, cx: number, cy: number, r: number, turns: number, dir: number, a0: number) {
  g.beginPath()
  const steps = 60 * turns
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const a = a0 + dir * t * turns * Math.PI * 2
    const rr = r * (1 - t * 0.85)
    const x = cx + Math.cos(a) * rr
    const y = cy + Math.sin(a) * rr
    if (i) g.lineTo(x, y)
    else g.moveTo(x, y)
  }
  g.stroke()
}

/** Радиус вписанного круга: расстояние от центра до ближайшего ребра */
export function inradius(poly: P2[]) {
  let r = Infinity
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i]
    const [bx, by] = poly[(i + 1) % poly.length]
    const len = Math.hypot(bx - ax, by - ay) || 1
    r = Math.min(r, Math.abs(ax * by - ay * bx) / len)
  }
  return r
}

/** Четырёхлучевая звёздочка */
export function sparkle(g: Ctx, x: number, y: number, s: number) {
  g.beginPath()
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 2
    const rr = k % 2 ? s * 0.22 : s
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
  }
  g.closePath()
  g.fill()
}

/** Клинок от рукояти (from) к острию (to): лезвие, гарда, рукоять, навершие */
export function blade(g: Ctx, from: P2, to: P2, w: number) {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const L = Math.hypot(dx, dy) || 1
  const ux = dx / L
  const uy = dy / L
  const at = (t: number): P2 => [from[0] + dx * t, from[1] + dy * t]
  // лезвие: от гарды (0.3 длины) к острию, сужается
  const a = at(0.3)
  taper(g, [a, at(0.53), at(0.77), to], Math.max(w * 1.6, L * 0.095), 'thorn')
  // гарда поперёк
  const gw = L * 0.2
  g.save()
  g.lineWidth = Math.max(w, L * 0.045)
  g.beginPath()
  g.moveTo(a[0] - uy * gw, a[1] + ux * gw)
  g.lineTo(a[0] + uy * gw, a[1] - ux * gw)
  g.stroke()
  // рукоять и навершие
  g.lineWidth = Math.max(w * 0.9, L * 0.05)
  g.beginPath()
  g.moveTo(a[0], a[1])
  g.lineTo(from[0] + ux * L * 0.05, from[1] + uy * L * 0.05)
  g.stroke()
  g.beginPath()
  g.arc(from[0], from[1], Math.max(w, L * 0.045), 0, Math.PI * 2)
  g.fill()
  g.restore()
}

export function outline(g: Ctx, poly: P2[]) {
  g.beginPath()
  poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.closePath()
  g.stroke()
}

/** Что знает узор о грани: слой, контур и уже посчитанное из них (как в drawPattern до разбивки). */
export interface PatternCtx {
  layer: PatternLayer
  /** контур грани */
  poly: P2[]
  b: ReturnType<typeof bounds>
  /** b.r — радиус описанной окружности грани */
  R: number
  /** плотность, целая, не меньше 1 */
  d: number
  /** толщина линий (layer.width) */
  w: number
  /** случайность по layer.seed — одна на весь узор */
  rand: () => number
  /** контур грани с отступом layer.inset */
  edge: P2[]
}
export type PatternDraw = (g: Ctx, c: PatternCtx) => void
export type PatternDraws = Partial<Record<PatternId, PatternDraw>>
