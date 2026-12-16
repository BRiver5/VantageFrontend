/**
 * Знаки и схемы на сфере: солнца с лучами, волчьи следы, горизонтали, молнии, дорожки платы.
 */
import { noise1, rng } from '../geom'
import { dot, add, sub, mul, cross, norm, basis, at, randDir, spread, Turtle, item, ringAt, ellipse, type V3, type Line, type Ring, type Item } from './sphere'

/* ---------- лучи ---------- */
/** Солнца на сфере: диск с кольцом и лучи-клинья, длинные через один; лучи переходят на соседние грани */
export function rays(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const out: Item[] = []
  for (const c of spread(rand, density)) {
    const [e1, e2] = basis(c)
    const disc = 0.09 * u
    out.push(item([], [ringAt(c, e1, () => disc)]))
    out.push(item([], [ringAt(c, e1, () => disc * 1.45), ringAt(c, e1, () => disc * 1.25, -1)]))
    const n = 16
    const a0 = rand() * Math.PI
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI * 2
      const long = i % 2 === 0
      const len = long ? 1.35 : 0.7
      const half = (Math.PI / n) * (long ? 0.32 : 0.22)
      const dir = (b: number): V3 => norm(add(mul(e1, Math.cos(b)), mul(e2, Math.sin(b))))
      // клин по большим кругам из центра: от края ореола до острия, на куски для отсечения
      const N = 14
      const r0 = disc * 1.8
      const edge = (side: number) =>
        Array.from({ length: N + 1 }, (_, k) => {
          const t = r0 + ((len - r0) * k) / N
          const b = a + side * half * (1 - k / N) ** 0.9
          return norm(add(mul(c, Math.cos(t)), mul(dir(b), Math.sin(t))))
        })
      const L = edge(1)
      const R = edge(-1)
      for (let k = 0; k < N; k += 2) {
        const pts = [L[k], L[Math.min(N, k + 2)], R[Math.min(N, k + 2)], R[k]]
        out.push(item([], [{ pts, sign: 1 }]))
      }
    }
  }
  return out
}

/* ---------- следы ---------- */
/** Тропа волчьих следов: подушечка и четыре пальца, шаги вперёд и поочерёдно влево-вправо */
export function tracks(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const nz = noise1(seed ^ 0x2b2b)
  const out: Item[] = []
  let tick = 0
  const r = 0.024 * u
  for (const start of spread(rand, 1 + density)) {
    const t = new Turtle(start, randDir(rand))
    const steps = 22 + Math.floor(rand() * 10)
    for (let i = 0; i < steps; i++) {
      t.turn((nz(tick++ * 0.3) - 0.5) * 0.5)
      t.step(r * 3.2)
      const side = i % 2 ? 1 : -1
      const p = norm(add(t.p, mul(t.side(), side * r * 1.3)))
      const e1 = t.h
      const e2 = cross(p, e1)
      const rings: Ring[] = [ellipse(at(p, e1, e2, -r * 0.35, 0), e2, r * 0.62, r * 0.5)]
      for (const [x, y] of [
        [0.75, 0.32],
        [0.75, -0.32],
        [0.45, 0.78],
        [0.45, -0.78],
      ])
        rings.push(ellipse(at(p, e1, e2, x * r * 1.05, y * r * 0.8), e1, r * 0.27, r * 0.21, 1, 14))
      out.push(item([], rings))
    }
  }
  return out
}

/* ---------- горизонтали ---------- */
/** Линии уровня гладкого поля на сфере (marching squares по сетке широта/долгота) */
export function contours(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const waves = Array.from({ length: 6 }, () => ({ k: randDir(rand), f: 1.6 + rand() * 2.4, ph: rand() * Math.PI * 2, a: 0.5 + rand() * 0.5 }))
  const field = (p: V3) => waves.reduce((s, w) => s + w.a * Math.sin(dot(w.k, p) * w.f + w.ph), 0)
  const NL = 90
  const NO = 180
  const pt = (i: number, j: number): V3 => {
    const lat = -Math.PI / 2 + (i / NL) * Math.PI
    const lon = (j / NO) * Math.PI * 2
    return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)]
  }
  const P: V3[][] = []
  const F: number[][] = []
  for (let i = 0; i <= NL; i++) {
    P.push([])
    F.push([])
    for (let j = 0; j <= NO; j++) {
      P[i].push(pt(i, j))
      F[i].push(field(P[i][j]))
    }
  }
  const levels = 5 + density * 3
  const step = 3.2 / levels
  const w = 0.0035 * u
  const out: Item[] = []
  const B = 10
  for (let bi = 0; bi < NL; bi += B)
    for (let bj = 0; bj < NO; bj += B) {
      const lines: Line[] = []
      for (let i = bi; i < Math.min(NL, bi + B); i++)
        for (let j = bj; j < Math.min(NO, bj + B); j++) {
          const c = [
            [i, j],
            [i, j + 1],
            [i + 1, j + 1],
            [i + 1, j],
          ]
          const v = c.map(([a, b]) => F[a][b])
          const lo = Math.ceil(Math.min(...v) / step)
          const hi = Math.floor(Math.max(...v) / step)
          for (let L = lo; L <= hi; L++) {
            const lv = L * step
            const cut: V3[] = []
            for (let k = 0; k < 4; k++) {
              const a = v[k]
              const b = v[(k + 1) % 4]
              if (a < lv !== b < lv) {
                const t = (lv - a) / (b - a)
                const pa = P[c[k][0]][c[k][1]]
                const pb = P[c[(k + 1) % 4][0]][c[(k + 1) % 4][1]]
                cut.push(norm(add(pa, mul(sub(pb, pa), t))))
              }
            }
            // каждая пятая линия — потолще, как на картах
            const ww = L % 5 === 0 ? w * 1.8 : w
            for (let k = 0; k + 1 < cut.length; k += 2) lines.push({ pts: [cut[k], cut[k + 1]], w: [ww, ww] })
          }
        }
      if (lines.length) out.push(item(lines, []))
    }
  return out
}

/* ---------- молнии ---------- */
/** Ломаная молния между двумя точками: середину отрезка сдвигаем вбок, рекурсивно */
function bolt(a: V3, b: V3, rough: number, depth: number, rand: () => number): V3[] {
  if (depth === 0) return [a, b]
  const m = norm(add(a, b))
  const along = norm(sub(b, a))
  const side = norm(cross(m, along))
  const len = Math.acos(Math.min(1, dot(a, b)))
  const mm = norm(add(m, mul(side, (rand() - 0.5) * len * rough)))
  return [...bolt(a, mm, rough, depth - 1, rand).slice(0, -1), ...bolt(mm, b, rough, depth - 1, rand)]
}

/** Молнии: ширина (width) — только толщина, путь от неё не зависит (сияние и сердцевина совпадают) */
export function lightning(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const out: Item[] = []
  const w0 = 0.007 * u
  const push = (pts: V3[], w: number) => {
    for (let i = 0; i < pts.length - 1; i += 16) {
      const part = pts.slice(i, i + 17)
      out.push(item([{ pts: part, w: part.map((_, k) => w * (1 - ((i + k) / pts.length) * 0.75)) }], []))
    }
  }
  for (const a of spread(rand, 2 + density * 2)) {
    const t = new Turtle(a, randDir(rand))
    t.step(1 + rand() * 0.8)
    const main = bolt(a, t.p, 0.55, 6, rand)
    push(main, w0)
    // отростки от главного разряда
    for (let k = 0; k < 4; k++) {
      const from = main[Math.floor(main.length * (0.15 + rand() * 0.6))]
      const tt = new Turtle(from, randDir(rand))
      tt.step(0.2 + rand() * 0.35)
      push(bolt(from, tt.p, 0.6, 4, rand), w0 * 0.55)
    }
  }
  return out
}

/* ---------- схема ---------- */
/** Дорожки печатной платы: прямые участки и повороты на 45°, на концах — площадки с отверстием */
export function circuit(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const out: Item[] = []
  const w = 0.006 * u
  const pad = (p: V3) => {
    const [e1] = basis(p)
    out.push(item([], [ringAt(p, e1, () => w * 3, 1, 18), ringAt(p, e1, () => w * 1.3, -1, 12)]))
  }
  for (const start of spread(rand, 8 + density * 6)) {
    const t = new Turtle(start, randDir(rand))
    const pts: V3[] = [t.p]
    const segs = 2 + Math.floor(rand() * 4)
    for (let s = 0; s < segs; s++) {
      const len = 0.08 + rand() * 0.25
      for (let k = 0; k < len / 0.02; k++) {
        t.step(0.02)
        pts.push(t.p)
      }
      t.turn(((rand() < 0.5 ? -1 : 1) * Math.PI) / 4)
    }
    out.push(item([{ pts, w: pts.map(() => w) }], []))
    pad(pts[0])
    pad(pts[pts.length - 1])
  }
  return out
}
