/**
 * Геометрия помещения для расстановки: упрощение контура до стен, стены с внутренней нормалью,
 * свободные от проёмов участки, кадр «у стены», сетка занятости в четверть клетки, центр и углы.
 */
import type { Pt } from '../../maps/types'
import { pointInPolygon } from '../../scene/interiors'
import type { Opening } from './roles'

export const shuffle = <T>(xs: T[], rnd: () => number): T[] => {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y })
export const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y })
export const mul = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k })
export const dot = (a: Pt, b: Pt) => a.x * b.x + a.y * b.y
export const len = (a: Pt) => Math.hypot(a.x, a.y)
export const deg = (r: number) => (r * 180) / Math.PI

export function segDist(p: Pt, a: Pt, b: Pt): number {
  const d = sub(b, a)
  const l2 = dot(d, d)
  const t = l2 > 0 ? Math.max(0, Math.min(1, dot(sub(p, a), d) / l2)) : 0
  return len(sub(p, add(a, mul(d, t))))
}

/** Дуглас — Пекер по ломаной (концы сохраняются) */
export function dp(pts: Pt[], tol: number): Pt[] {
  if (pts.length < 3) return pts
  let best = -1
  let at = 0
  for (let i = 1; i < pts.length - 1; i++) {
    const d = segDist(pts[i], pts[0], pts[pts.length - 1])
    if (d > best) {
      best = d
      at = i
    }
  }
  if (best <= tol) return [pts[0], pts[pts.length - 1]]
  const l = dp(pts.slice(0, at + 1), tol)
  return [...l.slice(0, -1), ...dp(pts.slice(at), tol)]
}

/** упрощённый замкнутый контур: делим по самой дальней от первой точке, без повторов */
export function simplify(poly: readonly Pt[], tol: number): Pt[] {
  if (poly.length < 4) return [...poly]
  let far = 0
  let fd = -1
  for (let i = 1; i < poly.length; i++) {
    const d = len(sub(poly[i], poly[0]))
    if (d > fd) {
      fd = d
      far = i
    }
  }
  const a = dp(poly.slice(0, far + 1), tol)
  const b = dp([...poly.slice(far), poly[0]], tol)
  const out = [...a.slice(0, -1), ...b.slice(0, -1)]
  // почти прямые углы-ступеньки сливаем ещё раз
  return out.filter((p, i) => {
    const prev = out[(i + out.length - 1) % out.length]
    const next = out[(i + 1) % out.length]
    return segDist(p, prev, next) > tol * 0.5
  })
}

export type Edge = { a: Pt; b: Pt; len: number; u: Pt; n: Pt; i: number }

/** стены помещения: рёбра упрощённого контура с внутренней нормалью */
export function edgesOf(poly: readonly Pt[], cell: number): Edge[] {
  const s = simplify(poly, cell * 0.35)
  // сторона «внутрь» — по направлению обхода контура (пробная точка у кривого ребра может выпасть наружу)
  let area = 0
  for (let i = 0; i < s.length; i++) {
    const p = s[i]
    const q = s[(i + 1) % s.length]
    area += p.x * q.y - q.x * p.y
  }
  const sign = area >= 0 ? 1 : -1
  const out: Edge[] = []
  for (let i = 0; i < s.length; i++) {
    const a = s[i]
    const b = s[(i + 1) % s.length]
    const L = len(sub(b, a))
    if (L < 1) continue
    const u = mul(sub(b, a), 1 / L)
    const n = { x: -u.y * sign, y: u.x * sign }
    out.push({ a, b, len: L, u, n, i })
  }
  return out
}

/** свободные от проёмов участки стены [s0, s1] (px от a); у проёма — запас margin */
export function freeSpans(e: Edge, openings: readonly Opening[], margin: number, reach: number): [number, number][] {
  const cut: [number, number][] = []
  for (const o of openings) {
    // проём на этой стене: оба конца близко к линии ребра
    if (segDist(o.a, e.a, e.b) > reach || segDist(o.b, e.a, e.b) > reach) continue
    const s0 = dot(sub(o.a, e.a), e.u)
    const s1 = dot(sub(o.b, e.a), e.u)
    cut.push([Math.min(s0, s1) - margin, Math.max(s0, s1) + margin])
  }
  cut.sort((p, q) => p[0] - q[0])
  const out: [number, number][] = []
  let at = margin * 0.5
  for (const [c0, c1] of cut) {
    if (c0 > at) out.push([at, c0])
    at = Math.max(at, c1)
  }
  if (e.len - margin * 0.5 > at) out.push([at, e.len - margin * 0.5])
  return out
}

/** поворот «локальный +y вдоль n» (спиной к стене, лицом в комнату), градусы */
export const facing = (n: Pt) => deg(Math.atan2(n.y, n.x)) - 90

/** локальные координаты у стены: x — вдоль стены, y — от стены внутрь */
export const wallFrame = (origin: Pt, n: Pt) => {
  const X = { x: n.y, y: -n.x }
  return (lx: number, ly: number): Pt => add(origin, add(mul(X, lx), mul(n, ly)))
}

export type Box = { x: number; y: number; w: number; h: number; rot: number }

export class Occupancy {
  readonly step: number
  private x0: number
  private y0: number
  private W: number
  private H: number
  private inside: Uint8Array
  private used: Uint8Array
  constructor(poly: readonly Pt[], step: number) {
    this.step = step
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    for (const p of poly) {
      x0 = Math.min(x0, p.x)
      y0 = Math.min(y0, p.y)
      x1 = Math.max(x1, p.x)
      y1 = Math.max(y1, p.y)
    }
    this.x0 = x0
    this.y0 = y0
    this.W = Math.max(1, Math.ceil((x1 - x0) / step))
    this.H = Math.max(1, Math.ceil((y1 - y0) / step))
    this.inside = new Uint8Array(this.W * this.H)
    this.used = new Uint8Array(this.W * this.H)
    for (let j = 0; j < this.H; j++)
      for (let i = 0; i < this.W; i++) this.inside[j * this.W + i] = pointInPolygon({ x: x0 + (i + 0.5) * step, y: y0 + (j + 0.5) * step }, poly) ? 1 : 0
  }
  private idx(p: Pt): number {
    const i = Math.floor((p.x - this.x0) / this.step)
    const j = Math.floor((p.y - this.y0) / this.step)
    return i < 0 || j < 0 || i >= this.W || j >= this.H ? -1 : j * this.W + i
  }
  /** точки рамки (с запасом pad) с шагом сетки */
  private *samples(b: Box, pad: number) {
    const a = (b.rot * Math.PI) / 180
    const c = Math.cos(a)
    const s = Math.sin(a)
    const hw = b.w / 2 + pad
    const hh = b.h / 2 + pad
    const nx = Math.max(1, Math.ceil((hw * 2) / this.step))
    const ny = Math.max(1, Math.ceil((hh * 2) / this.step))
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const lx = -hw + (i * 2 * hw) / nx
        const ly = -hh + (j * 2 * hh) / ny
        yield { x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c }
      }
  }
  /**
   * рамка целиком внутри помещения и не задевает занятое; inner — ужать края (картинки с полями);
   * overAisle — проходы не мешают (ковёр, сцена: по ним ходят)
   */
  fits(b: Box, pad = 0, inner = 0.8, overAisle = false): boolean {
    const k = { ...b, w: b.w * inner, h: b.h * inner }
    const block = overAisle ? 2 : 1
    for (const p of this.samples(k, pad)) {
      const i = this.idx(p)
      if (i < 0 || !this.inside[i] || this.used[i] >= block) return false
    }
    return true
  }
  /** вокруг рамки (с запасом pad) ничего не стоит; стены не в счёт; level 2 — проходы не в счёт */
  clear(b: Box, pad: number, level = 1): boolean {
    for (const p of this.samples(b, pad)) {
      const i = this.idx(p)
      if (i >= 0 && this.used[i] >= level) return false
    }
    return true
  }
  /** рамка внутри помещения (занятость не важна) */
  within(b: Box, inner = 0.8): boolean {
    for (const p of this.samples({ ...b, w: b.w * inner, h: b.h * inner }, 0)) {
      const i = this.idx(p)
      if (i < 0 || !this.inside[i]) return false
    }
    return true
  }
  /** свободная площадь, px² */
  freeArea(): number {
    let n = 0
    for (let i = 0; i < this.used.length; i++) if (this.inside[i] && !this.used[i]) n++
    return n * this.step * this.step
  }
  /** занять: 2 — вещь, 1 — проход (мебель не ставим, ковёр можно) */
  mark(b: Box, pad = 0, level = 2) {
    for (const p of this.samples(b, pad)) {
      const i = this.idx(p)
      if (i >= 0 && this.used[i] < level) this.used[i] = level
    }
  }
  /** проход шириной w по отрезку */
  markLine(a: Pt, b: Pt, w: number) {
    const L = len(sub(b, a))
    const n = Math.max(1, Math.ceil(L / this.step))
    for (let k = 0; k <= n; k++) {
      const p = add(a, mul(sub(b, a), k / n))
      this.mark({ x: p.x, y: p.y, w, h: w, rot: 0 }, 0, 1)
    }
  }
}

export function centroid(poly: readonly Pt[]): Pt {
  let a = 0
  let cx = 0
  let cy = 0
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]
    const q = poly[(i + 1) % poly.length]
    const f = p.x * q.y - q.x * p.y
    a += f
    cx += (p.x + q.x) * f
    cy += (p.y + q.y) * f
  }
  if (Math.abs(a) < 1e-6) return poly[0]
  return { x: cx / (3 * a), y: cy / (3 * a) }
}

export function bounds(poly: readonly Pt[]) {
  return {
    x0: Math.min(...poly.map((p) => p.x)),
    y0: Math.min(...poly.map((p) => p.y)),
    x1: Math.max(...poly.map((p) => p.x)),
    y1: Math.max(...poly.map((p) => p.y)),
  }
}

/** выпуклые углы: вершина между двумя стенами и их внутренние нормали */
export function convexCorners(poly: readonly Pt[], edges: Edge[], cell: number): { p: Pt; n1: Pt; n2: Pt }[] {
  const out: { p: Pt; n1: Pt; n2: Pt }[] = []
  for (let i = 0; i < edges.length; i++) {
    const e1 = edges[i]
    const e2 = edges[(i + 1) % edges.length]
    if (len(sub(e1.b, e2.a)) > cell * 0.5) continue
    // выпуклый угол: следующая стена поворачивает внутрь помещения (во вогнутом углу Г-образной комнаты — наружу)
    if (dot(e2.u, e1.n) < 0.3) continue
    const p = e1.b
    const probe = add(p, mul(add(e1.n, e2.n), cell * 0.5))
    if (!pointInPolygon(probe, poly)) continue
    out.push({ p, n1: e1.n, n2: e2.n })
  }
  return out
}
