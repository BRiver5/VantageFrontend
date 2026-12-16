/**
 * Растительные узоры-обёртки: ветки сакуры с цветами, плющ, лавровые ветви.
 */
import { noise1, rng } from '../geom'
import {
  dot,
  add,
  sub,
  mul,
  cross,
  norm,
  basis,
  at,
  randDir,
  spread,
  Turtle,
  item,
  ringAt,
  ellipse,
  band,
  tangentAt,
  type V3,
  type Ring,
  type Item,
} from './sphere'

/* ---------- сакура ---------- */
function blossom(p: V3, r: number, rand: () => number): Item[] {
  const [e1, e2] = basis(p)
  const a0 = rand() * Math.PI * 2
  const dir = norm(add(mul(e1, Math.cos(a0)), mul(e2, Math.sin(a0))))
  const seg = (Math.PI * 2) / 5
  const petals = ringAt(
    p,
    dir,
    (phi) => {
      const f = ((((phi % seg) + seg) % seg) - seg / 2) / (seg / 2) // -1..1 внутри лепестка
      const round = Math.cos((f * Math.PI) / 2) ** 0.55
      const notch = 1 - 0.2 * Math.exp(-((f / 0.16) ** 2))
      return r * (0.3 + 0.7 * round) * notch
    },
    1,
    90,
  )
  const heart = ringAt(p, dir, () => r * 0.3, 1, 16)
  const out: Item[] = [item([], [petals]), item([], [heart], true)]
  // тычинки — точки вокруг сердцевины
  const dots: Ring[] = []
  for (let i = 0; i < 5; i++) {
    const a = a0 + (i + 0.5) * seg
    const q = at(p, e1, e2, Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48)
    dots.push(ringAt(q, dir, () => r * 0.07, 1, 8))
  }
  out.push(item([], dots, true))
  return out
}

function petal(p: V3, r: number, rand: () => number): Item {
  const [e1, e2] = basis(p)
  const a = rand() * Math.PI * 2
  const dir = norm(add(mul(e1, Math.cos(a)), mul(e2, Math.sin(a))))
  // капля с выемкой на широком конце
  return item(
    [],
    [
      ringAt(
        p,
        dir,
        (phi) => {
          const c = Math.cos(phi)
          return r * (0.55 + 0.45 * c) * (1 - 0.25 * Math.exp(-((phi / 0.25) ** 2)))
        },
        1,
        32,
      ),
    ],
  )
}

export function sakura(seed: number, density: number, u: number) {
  const rand = rng(seed)
  const nz = noise1(seed ^ 0x5a5a)
  const branches: Item[] = []
  const blooms: Item[] = []
  const ds = 0.02
  let tick = 0
  const grow = (t: Turtle, len: number, w0: number, w1: number, depth: number) => {
    const pts: V3[] = [t.p]
    const ws: number[] = [w0]
    const steps = Math.ceil(len / ds)
    let kink = 0.12 + rand() * 0.2
    const side = rand() < 0.5 ? -1 : 1
    for (let i = 1; i <= steps; i++) {
      const f = i / steps
      // узловатая ветка: плавный изгиб и редкие изломы
      t.turn((nz(tick++ * 0.09) - 0.5) * 0.09)
      if (i * ds > kink) {
        t.turn((rand() - 0.5) * 0.75)
        kink += 0.12 + rand() * 0.22
      }
      t.step(ds)
      const w = w0 + (w1 - w0) * f ** 0.8
      pts.push(t.p)
      ws.push(w)
      if (depth < 2 && f > 0.08 && f < 0.85 && rand() < (depth ? 0.06 : 0.075)) {
        const c = t.clone()
        c.turn((rand() < 0.5 ? -1 : 1) * (0.45 + rand() * 0.5))
        grow(c, len * (0.25 + rand() * 0.3), w * 0.72, w1 * 0.7, depth + 1)
      }
      // цветы вдоль тонких веток, у самой коры
      if (f > 0.35 && rand() < (depth ? 0.07 : 0.025)) {
        const off = side * (rand() < 0.5 ? 1 : -1) * (w + 0.035 * u)
        const q = norm(add(t.p, mul(t.side(), off)))
        if (rand() < 0.75) blooms.push(...blossom(q, (0.045 + rand() * 0.025) * u, rand))
        else blooms.push(item([], [ellipse(q, t.h, 0.022 * u, 0.015 * u)]))
      }
    }
    branches.push(item([{ pts, w: ws }], []))
    // гроздь на конце ветки: цветы и бутон
    const n = 1 + Math.floor(rand() * 3)
    for (let k = 0; k < n; k++) {
      const [e1, e2] = basis(t.p)
      const a = rand() * Math.PI * 2
      const q = at(t.p, e1, e2, Math.cos(a) * 0.05 * u, Math.sin(a) * 0.05 * u)
      blooms.push(...blossom(q, (0.05 + rand() * 0.03) * u, rand))
    }
    blooms.push(item([], [ellipse(norm(add(t.p, mul(t.h, 0.03 * u))), t.h, 0.022 * u, 0.014 * u)]))
  }
  // ветви — из равномерно разбросанных точек в обе стороны: оба конца тонкие, без обрубков
  for (const p of spread(rand, 1 + density)) {
    const [e1] = basis(p)
    const t = new Turtle(p, e1)
    t.turn(rand() * Math.PI * 2)
    const back = t.clone()
    back.turn(Math.PI + (rand() - 0.5) * 0.6)
    grow(t, 1.1 + rand() * 0.6, 0.024 * u, 0.006 * u, 0)
    grow(back, 0.7 + rand() * 0.5, 0.024 * u, 0.006 * u, 0)
  }
  // опавшие лепестки
  for (let i = 0; i < 10 + density * 6; i++) blooms.push(petal(randDir(rand), (0.018 + rand() * 0.012) * u, rand))
  return { branches, blooms }
}

/* ---------- плющ ---------- */
/** Лист плюща: три лопасти, остриё вдоль dir; второй элемент — тёмная жилка */
function ivyLeaf(p: V3, dir: V3, r: number): Item[] {
  const leaf = ringAt(
    p,
    dir,
    (phi) => {
      // три лопасти (вперёд и в стороны), выемка у черешка
      const lobes = 0.55 + 0.45 * Math.abs(Math.cos(phi * 1.5)) ** 0.7
      const back = 1 - 0.55 * Math.exp(-(((Math.abs(phi) - Math.PI) / 0.45) ** 2))
      return r * lobes * back
    },
    1,
    60,
  )
  const e1 = norm(sub(dir, mul(p, dot(dir, p))))
  const vein = [at(p, e1, cross(p, e1), -r * 0.5, 0), p, at(p, e1, cross(p, e1), r * 0.75, 0)]
  return [item([], [leaf]), item([{ pts: vein, w: [r * 0.07, r * 0.06, r * 0.02] }], [], true)]
}

export function ivy(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const nz = noise1(seed ^ 0x1717)
  const out: Item[] = []
  let tick = 0
  const grow = (t: Turtle, len: number, w0: number, depth: number) => {
    const ds = 0.015
    const steps = Math.ceil(len / ds)
    let pts: V3[] = [t.p]
    let ws: number[] = [w0]
    let side = 1
    for (let i = 1; i <= steps; i++) {
      const f = i / steps
      t.turn((nz(tick++ * 0.07) - 0.5) * 0.16)
      t.step(ds)
      const w = w0 * (1 - f * 0.7)
      pts.push(t.p)
      ws.push(w)
      // листья по очереди с двух сторон, на коротком черешке
      if (i % 6 === 0) {
        side = -side
        const sideDir = mul(t.side(), side)
        const dir = norm(add(mul(t.h, 0.5), sideDir))
        const r = (0.045 + rand() * 0.02) * u * (1 - f * 0.4)
        const base = t.p
        const q = norm(add(base, mul(dir, r * 1.1)))
        out.push(item([{ pts: [base, q], w: [w * 0.6, w * 0.4] }], []))
        out.push(...ivyLeaf(q, dir, r))
      }
      if (depth < 1 && f > 0.15 && rand() < 0.03) {
        const c = t.clone()
        c.turn((rand() < 0.5 ? -1 : 1) * (0.5 + rand() * 0.4))
        grow(c, len * (0.3 + rand() * 0.25), w * 0.75, depth + 1)
      }
      if (pts.length > 24) {
        out.push(item([{ pts, w: ws }], []))
        pts = [t.p]
        ws = [w]
      }
    }
    if (pts.length > 1) out.push(item([{ pts, w: ws }], []))
  }
  for (const p of spread(rand, 1 + density)) {
    const [e1] = basis(p)
    const t = new Turtle(p, e1)
    t.turn(rand() * Math.PI * 2)
    const back = t.clone()
    back.turn(Math.PI)
    grow(t, 1.4 + rand() * 0.6, 0.008 * u, 0)
    grow(back, 0.9 + rand() * 0.5, 0.008 * u, 0)
  }
  return out
}

/* ---------- лавр ---------- */
export function laurel(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const out: Item[] = []
  const leafR = 0.05 * u
  for (let s = 0; s < density; s++) {
    const path = band(rand, 0.18 + rand() * 0.15, 2, 0.01)
    for (let i = 0; i < path.length - 1; i += 24) {
      const pts = path.slice(i, i + 25)
      out.push(item([{ pts, w: pts.map(() => 0.006 * u) }], []))
    }
    // пары листьев «ёлочкой» вдоль ленты
    for (let i = 0; i < path.length; i += 5) {
      const p = path[i]
      const h = tangentAt(path, i)
      const side = norm(cross(p, h))
      for (const sgn of [1, -1]) {
        const dir = norm(add(mul(h, 0.75), mul(side, sgn * 0.65)))
        const q = norm(add(p, mul(dir, leafR * 1.05)))
        out.push(item([], [ellipse(q, dir, leafR, leafR * 0.34, 1, 20)]))
        out.push(item([{ pts: [norm(add(q, mul(dir, -leafR * 0.8))), norm(add(q, mul(dir, leafR * 0.7)))], w: [leafR * 0.05, leafR * 0.02] }], [], true))
      }
    }
  }
  return out
}
