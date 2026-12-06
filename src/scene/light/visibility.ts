/**
 * Многоугольник видимости: лучи к концам отрезков (и ±ε рядом) и по окружности
 * радиуса, ближайшее пересечение. Направленный источник — сектор: лучи только
 * внутри конуса, первая точка — сам источник.
 *
 * Результат кэшируется по списку отрезков (ссылка) и параметрам: пока стены
 * и объекты не менялись, свет и обзор не пересчитываются каждый кадр.
 */
import type { Pt } from '../../maps/types'

export interface Seg {
  a: Pt
  b: Pt
}

export interface Cone {
  /** направление, градусы (0 — вправо, по часовой) */
  rotation: number
  /** ширина, градусы; ≥ 360 — круг */
  angle: number
}

const RING = 64
const EPS_ANG = 0.0005

function distToSeg(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const l2 = dx * dx + dy * dy || 1
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

/** Расстояние по лучу o + t·(dx,dy) до отрезка или null */
function rayHit(ox: number, oy: number, dx: number, dy: number, s: Seg): number | null {
  const sx = s.b.x - s.a.x
  const sy = s.b.y - s.a.y
  const den = dx * sy - dy * sx
  if (Math.abs(den) < 1e-12) return null
  const ax = s.a.x - ox
  const ay = s.a.y - oy
  const t = (ax * sy - ay * sx) / den
  const u = (ax * dy - ay * dx) / den
  return t >= 0 && u >= -1e-9 && u <= 1 + 1e-9 ? t : null
}

const norm = (a: number) => {
  const tau = Math.PI * 2
  return ((a % tau) + tau) % tau
}

/** Без кэша: многоугольник видимости из o радиуса r */
export function computeVisibility(o: Pt, r: number, segs: readonly Seg[], cone?: Cone | null): Pt[] {
  const near = segs.filter((s) => distToSeg(o, s.a, s.b) <= r)
  const sector = cone && cone.angle < 360 ? cone : null
  const start = sector ? norm(((sector.rotation - sector.angle / 2) * Math.PI) / 180) : 0
  const span = sector ? (Math.max(0, sector.angle) * Math.PI) / 180 : Math.PI * 2
  // углы от начала сектора: 0..span
  const rel = new Set<number>()
  const add = (abs: number) => {
    const a = norm(abs - start)
    if (a <= span) rel.add(a)
  }
  for (const s of near)
    for (const p of [s.a, s.b]) {
      const ang = Math.atan2(p.y - o.y, p.x - o.x)
      add(ang - EPS_ANG)
      add(ang)
      add(ang + EPS_ANG)
    }
  const steps = Math.max(2, Math.ceil((RING * span) / (Math.PI * 2)))
  for (let i = 0; i <= steps; i++) rel.add(Math.min(span, (i / steps) * span))
  const sorted = [...rel].sort((a, b) => a - b)
  const pts: Pt[] = sector ? [{ x: o.x, y: o.y }] : []
  for (const a of sorted) {
    const ang = start + a
    const dx = Math.cos(ang)
    const dy = Math.sin(ang)
    let best = r
    for (const s of near) {
      const t = rayHit(o.x, o.y, dx, dy, s)
      if (t != null && t < best) best = t
    }
    pts.push({ x: o.x + dx * best, y: o.y + dy * best })
  }
  return pts
}

const LIMIT = 512
const memo = new WeakMap<readonly Seg[], Map<string, Pt[]>>()

/** С кэшем по ссылке на segs: тот же список, то же место — тот же многоугольник */
export function visibilityPolygon(o: Pt, r: number, segs: readonly Seg[], cone?: Cone | null): Pt[] {
  const key = `${Math.round(o.x * 4)},${Math.round(o.y * 4)},${Math.round(r)},${cone && cone.angle < 360 ? `${cone.rotation},${cone.angle}` : ''}`
  let m = memo.get(segs)
  if (!m) memo.set(segs, (m = new Map()))
  const hit = m.get(key)
  if (hit) return hit
  const pts = computeVisibility(o, r, segs, cone)
  if (m.size >= LIMIT) m.delete(m.keys().next().value!)
  m.set(key, pts)
  return pts
}
