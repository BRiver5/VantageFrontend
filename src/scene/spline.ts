/**
 * Сплайны сцены: кубические кривые Безье между опорными точками. Ломаная режется так же, как на
 * сервере (app/maps/scene_walls.py): CURVE_STEPS отрезков на изогнутый участок, прямой — один отрезок.
 * Иначе игровые стены не совпали бы с нарисованными.
 */
import type { Pt } from '../maps/types'
import type { ScenePoint } from './types'

export const CURVE_STEPS = 12
const KAPPA = 0.5522847498

function bezier(p0: Pt, c0: Pt, c1: Pt, p1: Pt, t: number): Pt {
  const u = 1 - t
  const a = u * u * u
  const b = 3 * u * u * t
  const c = 3 * u * t * t
  const d = t * t * t
  return { x: a * p0.x + b * c0.x + c * c1.x + d * p1.x, y: a * p0.y + b * c0.y + c * c1.y + d * p1.y }
}

/** Ломаная сплайна. Замкнутый (от трёх точек) — последняя точка совпадает с первой. */
export function flatten(points: ScenePoint[], closed: boolean, steps = CURVE_STEPS): Pt[] {
  if (!points.length) return []
  const out: Pt[] = [{ x: points[0].x, y: points[0].y }]
  const n = points.length
  const count = closed && n > 2 ? n : n - 1
  for (let i = 0; i < count; i++) {
    const a = points[i]
    const b = points[(i + 1) % n]
    if (!a.h_out && !b.h_in) {
      out.push({ x: b.x, y: b.y })
      continue
    }
    const c0 = a.h_out ? { x: a.x + a.h_out.x, y: a.y + a.h_out.y } : a
    const c1 = b.h_in ? { x: b.x + b.h_in.x, y: b.y + b.h_in.y } : b
    for (let k = 1; k <= steps; k++) out.push(bezier(a, c0, c1, b, k / steps))
  }
  return out
}

export function cumulative(poly: Pt[]): number[] {
  const acc = [0]
  for (let i = 1; i < poly.length; i++) acc.push(acc[i - 1] + Math.hypot(poly[i].x - poly[i - 1].x, poly[i].y - poly[i - 1].y))
  return acc
}

/** Точка и направление (радианы) на расстоянии dist от начала ломаной. */
export function sampleAt(poly: Pt[], acc: number[], dist: number): { p: Pt; angle: number } {
  for (let i = 1; i < poly.length; i++) {
    if (acc[i] >= dist || i === poly.length - 1) {
      const seg = acc[i] - acc[i - 1]
      const t = seg <= 0 ? 0 : Math.max(0, Math.min(1, (dist - acc[i - 1]) / seg))
      const a = poly[i - 1]
      const b = poly[i]
      return { p: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, angle: Math.atan2(b.y - a.y, b.x - a.x) }
    }
  }
  return { p: poly[0] ?? { x: 0, y: 0 }, angle: 0 }
}

/** Часть ломаной между расстояниями d0 < d1. */
export function slice(poly: Pt[], acc: number[], d0: number, d1: number): Pt[] {
  const out = [sampleAt(poly, acc, d0).p]
  for (let i = 1; i < poly.length - 1; i++) if (acc[i] > d0 && acc[i] < d1) out.push(poly[i])
  out.push(sampleAt(poly, acc, d1).p)
  return out
}

/** Ближайшая точка ломаной: доля длины t (0..1) и расстояние. */
export function nearest(poly: Pt[], p: Pt): { t: number; dist: number; at: Pt } {
  const acc = cumulative(poly)
  const total = acc[acc.length - 1] || 1
  let best = { t: 0, dist: Infinity, at: poly[0] ?? p }
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1]
    const b = poly[i]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len2 = dx * dx + dy * dy
    const u = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0
    const at = { x: a.x + dx * u, y: a.y + dy * u }
    const d = Math.hypot(p.x - at.x, p.y - at.y)
    if (d < best.dist) best = { t: (acc[i - 1] + Math.sqrt(len2) * u) / total, dist: d, at }
  }
  return best
}

/** Левая и правая кромки полосы ширины width вдоль ломаной (стыки — по биссектрисе, без длинных усов). */
export function strip(poly: Pt[], width: number, closed = false): { left: Pt[]; right: Pt[] } {
  const left: Pt[] = []
  const right: Pt[] = []
  const n = poly.length
  const half = width / 2
  const dir = (a: Pt, b: Pt) => {
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1
    return { x: (b.x - a.x) / l, y: (b.y - a.y) / l }
  }
  for (let i = 0; i < n; i++) {
    const prev = i > 0 ? poly[i - 1] : closed && n > 2 ? poly[n - 2] : null
    const next = i < n - 1 ? poly[i + 1] : closed && n > 2 ? poly[1] : null
    const d0 = prev ? dir(prev, poly[i]) : null
    const d1 = next ? dir(poly[i], next) : null
    let nx: number
    let ny: number
    let scale = 1
    if (d0 && d1) {
      const tx = d0.x + d1.x
      const ty = d0.y + d1.y
      const tl = Math.hypot(tx, ty)
      if (tl < 1e-6) {
        nx = -d0.y
        ny = d0.x
      } else {
        nx = -ty / tl
        ny = tx / tl
        const cos = nx * -d0.y + ny * d0.x
        scale = Math.min(2.5, 1 / Math.max(0.2, cos))
      }
    } else {
      const d = (d0 ?? d1)!
      if (!d) {
        nx = 0
        ny = 1
      } else {
        nx = -d.y
        ny = d.x
      }
    }
    left.push({ x: poly[i].x + nx * half * scale, y: poly[i].y + ny * half * scale })
    right.push({ x: poly[i].x - nx * half * scale, y: poly[i].y - ny * half * scale })
  }
  return { left, right }
}

/** Прямоугольник по двум углам — 4 угловые точки, замкнутый. */
export function rectPoints(a: Pt, b: Pt): ScenePoint[] {
  return [
    { x: a.x, y: a.y },
    { x: b.x, y: a.y },
    { x: b.x, y: b.y },
    { x: a.x, y: b.y },
  ]
}

/** Окружность — 4 точки с касательными (замкнутая кривая). */
export function circlePoints(c: Pt, r: number): ScenePoint[] {
  const k = r * KAPPA
  return [
    { x: c.x + r, y: c.y, h_in: { x: 0, y: -k }, h_out: { x: 0, y: k } },
    { x: c.x, y: c.y + r, h_in: { x: k, y: 0 }, h_out: { x: -k, y: 0 } },
    { x: c.x - r, y: c.y, h_in: { x: 0, y: k }, h_out: { x: 0, y: -k } },
    { x: c.x, y: c.y - r, h_in: { x: -k, y: 0 }, h_out: { x: k, y: 0 } },
  ]
}

/** Упростить ломаную от руки (Рамер — Дуглас — Пекер). */
export function simplify(pts: Pt[], eps: number): Pt[] {
  if (pts.length < 3) return pts
  const a = pts[0]
  const b = pts[pts.length - 1]
  let idx = -1
  let max = 0
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs(dy * pts[i].x - dx * pts[i].y + b.x * a.y - b.y * a.x) / len
    if (d > max) {
      max = d
      idx = i
    }
  }
  if (max <= eps) return [a, b]
  return [...simplify(pts.slice(0, idx + 1), eps).slice(0, -1), ...simplify(pts.slice(idx), eps)]
}

/** Плавные касательные через точки (Катмулл — Ром → Безье); концы незамкнутой линии — без касательной наружу. */
export function smoothHandles(pts: Pt[], closed: boolean, tension = 1 / 6): ScenePoint[] {
  const n = pts.length
  return pts.map((p, i) => {
    const prev = i > 0 ? pts[i - 1] : closed ? pts[n - 1] : p
    const next = i < n - 1 ? pts[i + 1] : closed ? pts[0] : p
    const tx = (next.x - prev.x) * tension
    const ty = (next.y - prev.y) * tension
    const first = !closed && i === 0
    const last = !closed && i === n - 1
    return {
      x: p.x,
      y: p.y,
      h_in: first ? null : { x: -tx, y: -ty },
      h_out: last ? null : { x: tx, y: ty },
    }
  })
}

export function polyLength(poly: Pt[]): number {
  const acc = cumulative(poly)
  return acc[acc.length - 1] ?? 0
}
