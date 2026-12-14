/**
 * Узоры «через грани»: рисунок строится один раз на сфере вокруг кубика и из центра
 * проецируется на плоскость каждой грани. Точка на общем ребре двух граней лежит на обеих
 * плоскостях, поэтому её проекция на обе грани совпадает — ветка, нотный стан или щупальце
 * переходят с грани на грань без разрыва.
 *
 * Размеры — в радианах на сфере; толщина слоя (width) — множитель (0.05 — обычная толщина),
 * плотность — сколько веток/лент/щупалец, seed — их раскладка, rot — поворот всего рисунка.
 */
import { noise1, rng, type P2 } from './geom'
import type { PatternLayer } from './types'

export type V3 = [number, number, number]
/** Грань в пространстве (от центра кубика): центр, оси «вправо»/«вверх», нормаль, единиц модели в единице грани */
export interface WrapFrame {
  o: V3
  r: V3
  u: V3
  n: V3
  s: number
  /** старшая грань кубика: направление на её центр, ось «вправо», угловой радиус вписанной окружности (из loadModels) */
  top?: WrapAnchor
}
export interface WrapAnchor {
  n: V3
  r: V3
  ang: number
  /** числа на старшей грани нет */
  blank?: boolean
}

export const WRAP_IDS = [
  'wrap-sakura',
  'wrap-sakura-bloom',
  'wrap-staff',
  'wrap-smoke',
  'wrap-tentacles',
  'wrap-chain',
  'wrap-ivy',
  'wrap-rays',
  'wrap-laurel',
  'wrap-tracks',
  'wrap-contours',
  'wrap-lightning',
  'wrap-circuit',
  'wrap-glass',
  'wrap-glass-lead',
  'wrap-kraken',
  'wrap-kraken-hatch',
  'wrap-kraken-eye',
  'wrap-frieze',
  'wrap-frieze-trim',
  'wrap-frieze-pearls',
  'wrap-frieze-suns',
  'wrap-flames',
  'wrap-feathers',
  'wrap-marble',
  'wrap-blood',
  'wrap-bubbles',
  'wrap-wisps',
] as const
export type WrapId = (typeof WRAP_IDS)[number]
export const isWrap = (id: string): id is WrapId => (WRAP_IDS as readonly string[]).includes(id)

/* ---------- векторы ---------- */
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k]
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a: V3): V3 => mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1))

/** Касательный базис в точке сферы */
function basis(p: V3): [V3, V3] {
  const a: V3 = Math.abs(p[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0]
  const e1 = norm(cross(p, a))
  return [e1, cross(p, e1)]
}

/** Точка сферы рядом с p: сдвиг (x, y) в касательной плоскости с осями e1, e2 */
const at = (p: V3, e1: V3, e2: V3, x: number, y: number): V3 => norm(add(p, add(mul(e1, x), mul(e2, y))))

function randDir(rand: () => number): V3 {
  const z = rand() * 2 - 1
  const a = rand() * Math.PI * 2
  const r = Math.sqrt(1 - z * z)
  return [r * Math.cos(a), r * Math.sin(a), z]
}

/** count точек, разбросанных по сфере равномерно (лучший кандидат Митчелла) */
function spread(rand: () => number, count: number): V3[] {
  const out: V3[] = []
  for (let i = 0; i < count; i++) {
    let best = randDir(rand)
    let bestD = -1
    for (let k = 0; k < 24; k++) {
      const c = randDir(rand)
      const d = Math.min(...out.map((p) => Math.acos(Math.min(1, dot(p, c)))), 9)
      if (d > bestD) {
        bestD = d
        best = c
      }
    }
    out.push(best)
  }
  return out
}

/** Черепаха на сфере: идёт по большому кругу, поворачивает в касательной плоскости */
class Turtle {
  p: V3
  h: V3
  constructor(p: V3, h: V3) {
    this.p = norm(p)
    this.h = norm(sub(h, mul(this.p, dot(h, this.p))))
  }
  /** влево — к side() */
  side(): V3 {
    return cross(this.p, this.h)
  }
  turn(a: number) {
    this.h = norm(add(mul(this.h, Math.cos(a)), mul(this.side(), Math.sin(a))))
  }
  step(ds: number) {
    const p = norm(add(this.p, mul(this.h, ds)))
    this.h = norm(sub(this.h, mul(p, dot(this.h, p))))
    this.p = p
  }
  clone() {
    return new Turtle(this.p, this.h)
  }
}

/* ---------- геометрия рисунка ---------- */
interface Line {
  pts: V3[]
  /** полуширина в каждой точке (радианы) */
  w: number[]
}
interface Ring {
  pts: V3[]
  /** 1 — заливка, -1 — дырка (вырез в заливке того же элемента) */
  sign: 1 | -1
}
interface Item {
  lines: Line[]
  rings: Ring[]
  /** темнее основного цвета (умножение краски на себя): сердцевины цветов, тени звеньев */
  dark?: boolean
  /** для отсечения: центр и угловой радиус */
  c: V3
  rad: number
}

function item(lines: Line[], rings: Ring[], dark = false): Item {
  const all = [...lines.flatMap((l) => l.pts), ...rings.flatMap((r) => r.pts)]
  const c = norm(all.reduce((s, p) => add(s, p), [0, 0, 0] as V3))
  const wmax = Math.max(0, ...lines.flatMap((l) => l.w))
  const rad = Math.max(...all.map((p) => Math.acos(Math.min(1, Math.max(-1, dot(p, c)))))) + wmax
  return { lines, rings, dark, c, rad }
}

/** Кольцо вокруг точки: r(φ) — радиус по углу φ в касательной плоскости, ось φ=0 — dir */
function ringAt(p: V3, dir: V3, r: (phi: number) => number, sign: 1 | -1 = 1, n = 40): Ring {
  const e1 = norm(sub(dir, mul(p, dot(dir, p))))
  const e2 = cross(p, e1)
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2
    const rr = r(a)
    return at(p, e1, e2, Math.cos(a) * rr, Math.sin(a) * rr)
  })
  return { pts, sign }
}
/** Эллипс с полуосями a (вдоль dir) и b */
const ellipse = (p: V3, dir: V3, a: number, b: number, sign: 1 | -1 = 1, n = 24) =>
  ringAt(p, dir, (phi) => (a * b) / Math.hypot(b * Math.cos(phi), a * Math.sin(phi)), sign, n)

/** Стадион (скруглённый прямоугольник) вдоль dir: полудлина a, полуширина b */
function stadium(p: V3, dir: V3, a: number, b: number, sign: 1 | -1 = 1): Ring {
  const e1 = norm(sub(dir, mul(p, dot(dir, p))))
  const e2 = cross(p, e1)
  const pts: V3[] = []
  const k = Math.max(0, a - b)
  for (const [cx, from] of [
    [k, -Math.PI / 2],
    [-k, Math.PI / 2],
  ] as const)
    for (let i = 0; i <= 12; i++) {
      const t = from + (i / 12) * Math.PI
      pts.push(at(p, e1, e2, cx + Math.cos(t) * b, Math.sin(t) * b))
    }
  return { pts, sign }
}

/** Закрытая волнистая лента вокруг сферы: экватор со случайной осью, качается k раз за оборот */
function band(rand: () => number, amp: number, k: number, step = 0.02): V3[] {
  const a = randDir(rand)
  const [b, c] = basis(a)
  const phase = rand() * Math.PI * 2
  const n = Math.ceil((Math.PI * 2) / step)
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * Math.PI * 2
    return norm(add(add(mul(b, Math.cos(t)), mul(c, Math.sin(t))), mul(a, amp * Math.sin(k * t + phase))))
  })
}
const tangentAt = (pts: V3[], i: number): V3 => norm(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]))
/** сдвиг линии вбок на off (радианы) */
const offsetLine = (pts: V3[], off: number): V3[] => pts.map((p, i) => norm(add(p, mul(norm(cross(p, tangentAt(pts, i))), off))))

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

function sakura(seed: number, density: number, u: number) {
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

/* ---------- нотный стан ---------- */
function staff(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const out: Item[] = []
  const gap = 0.026 * u
  const lw = 0.0032 * u
  for (let s = 0; s < density; s++) {
    const path = band(rand, 0.32 + rand() * 0.15, 2 + Math.floor(rand() * 2), 0.015)
    // пять линеек — отдельными кусками, чтобы отсечение работало по частям
    const chunk = 24
    for (let j = -2; j <= 2; j++) {
      const line = offsetLine(path, j * gap)
      for (let i = 0; i < line.length - 1; i += chunk) {
        const pts = line.slice(i, i + chunk + 1)
        out.push(item([{ pts, w: pts.map(() => lw) }], []))
      }
    }
    // ноты
    let i = 6
    let inBar = 0
    while (i < path.length - 8) {
      const beam = rand() < 0.35
      const group = beam ? 2 : 1
      const heads: { p: V3; up: boolean; stemEnd: V3 }[] = []
      const pitch0 = Math.floor(rand() * 7) - 3
      for (let g = 0; g < group; g++) {
        const k = i + g * 5
        if (k >= path.length - 1) break
        const h = tangentAt(path, k)
        const bn = norm(cross(path[k], h))
        const pitch = beam ? pitch0 + g * (rand() < 0.5 ? 1 : -1) : Math.floor(rand() * 9) - 4
        const p = norm(add(path[k], mul(bn, (pitch * gap) / 2)))
        const up = beam ? pitch0 <= 0 : pitch <= 0
        const hollow = !beam && rand() < 0.3
        // головка наклонена, как в нотах
        const tilt = norm(add(mul(h, Math.cos(0.45)), mul(bn, Math.sin(0.45))))
        const rings: Ring[] = [ellipse(p, tilt, gap * 0.62, gap * 0.42)]
        if (hollow) rings.push(ellipse(p, tilt, gap * 0.42, gap * 0.2, -1))
        const sx = up ? gap * 0.56 : -gap * 0.56
        const base = norm(add(p, mul(h, sx)))
        const stemEnd = norm(add(base, mul(bn, (up ? 1 : -1) * gap * 3.3)))
        const stem = [base, norm(add(base, mul(bn, (up ? 1 : -1) * gap * 1.6))), stemEnd]
        heads.push({ p, up, stemEnd })
        out.push(item([{ pts: stem, w: stem.map(() => lw * 1.1) }], rings))
        // флажок у одиночной восьмой
        if (!beam && !hollow && rand() < 0.35) {
          const dirDown = up ? -1 : 1
          const flag = [stemEnd, norm(add(add(stemEnd, mul(h, gap * 0.7)), mul(bn, dirDown * gap * 0.9))), norm(add(add(stemEnd, mul(h, gap * 0.6)), mul(bn, dirDown * gap * 1.8)))]
          out.push(item([{ pts: flag, w: [lw * 2.2, lw * 1.6, lw * 0.6] }], []))
        }
      }
      if (beam && heads.length === 2) {
        const [a, b] = heads
        const pts = [a.stemEnd, norm(add(a.stemEnd, b.stemEnd)), b.stemEnd]
        out.push(item([{ pts, w: pts.map(() => lw * 2.4) }], []))
      }
      i += group * 5 + 8 + Math.floor(rand() * 6)
      // тактовая черта
      if (++inBar >= 3 && i < path.length - 4) {
        inBar = 0
        const h = tangentAt(path, i)
        const bn = norm(cross(path[i], h))
        const pts = [norm(add(path[i], mul(bn, -2 * gap))), path[i], norm(add(path[i], mul(bn, 2 * gap)))]
        out.push(item([{ pts, w: pts.map(() => lw) }], []))
        i += 5
      }
    }
  }
  return out
}

/* ---------- дым ---------- */
function smoke(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const nz = noise1(seed ^ 0x3c3c)
  const out: Item[] = []
  let tick = 0
  for (const start of spread(rand, 3 + density * 2)) {
    const t = new Turtle(start, randDir(rand))
    const len = 0.9 + rand() * 0.9
    const ds = 0.012
    const steps = Math.ceil(len / ds)
    const curlFrom = 0.62 + rand() * 0.15
    const dirTurn = rand() < 0.5 ? -1 : 1
    const center: V3[] = []
    const sides: V3[] = []
    let step = ds
    for (let i = 0; i <= steps; i++) {
      const f = i / steps
      center.push(t.p)
      sides.push(t.side())
      // ближе к концу струйка закручивается в завиток
      const curl = f > curlFrom ? ((f - curlFrom) / (1 - curlFrom)) ** 1.4 : 0
      t.turn((nz(tick++ * 0.05) - 0.5) * 0.12 + dirTurn * curl * 0.3)
      if (curl > 0) step = ds * (1 - curl * 0.55)
      t.step(step)
    }
    // 2–3 пряди: расходятся и сходятся, тоньше к концам
    const strands = 2 + Math.floor(rand() * 2)
    for (let k = 0; k < strands; k++) {
      const ph = rand() * Math.PI * 2
      const pts = center.map((p, i) => {
        const f = i / steps
        const off = (k - (strands - 1) / 2) * 0.022 * u * Math.sin(f * Math.PI * 2.2 + ph) * (1 - f * 0.7)
        return norm(add(p, mul(sides[i], off)))
      })
      const w = pts.map((_, i) => {
        const f = i / steps
        return 0.014 * u * Math.sin(Math.PI * Math.min(1, f * 1.05 + 0.02)) ** 0.6 * (0.6 + 0.4 * Math.sin(f * 9 + ph))
      })
      // на куски — длинная струйка через полкубика иначе отсекается целиком
      for (let i = 0; i < pts.length - 1; i += 30) out.push(item([{ pts: pts.slice(i, i + 31), w: w.slice(i, i + 31) }], []))
    }
  }
  return out
}

/* ---------- щупальца ---------- */
function tentacles(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const nz = noise1(seed ^ 0x7e7e)
  const out: Item[] = []
  let tick = 0
  for (const start of spread(rand, 2 + density)) {
    const t = new Turtle(start, randDir(rand))
    const len = 1.4 + rand() * 0.8
    const ds = 0.01
    const steps = Math.ceil(len / ds)
    const curlFrom = 0.55 + rand() * 0.15
    const dirTurn = rand() < 0.5 ? -1 : 1
    const w0 = 0.055 * u
    let step = ds
    let piece: { pts: V3[]; w: number[]; rings: Ring[] } = { pts: [], w: [], rings: [] }
    for (let i = 0; i <= steps; i++) {
      const f = i / steps
      const w = w0 * (1 - f) ** 0.85 + 0.002 * u
      piece.pts.push(t.p)
      piece.w.push(w)
      // присоски — вдоль внутренней стороны изгиба
      if (i % 7 === 3 && f < 0.92) {
        const q = norm(add(t.p, mul(t.side(), dirTurn * w * 0.45)))
        const r = w * 0.33
        piece.rings.push(ringAt(q, t.h, () => r, -1, 14), ringAt(q, t.h, () => r * 0.45, 1, 10))
      }
      // кусок — отдельный элемент: отсечение по граням работает по частям
      if (piece.pts.length > 24) {
        out.push(item([{ pts: piece.pts, w: piece.w }], piece.rings))
        piece = { pts: [t.p], w: [w], rings: [] }
      }
      const curl = f > curlFrom ? ((f - curlFrom) / (1 - curlFrom)) ** 1.3 : 0
      t.turn((nz(tick++ * 0.04) - 0.5) * 0.08 + dirTurn * curl * 0.28)
      step = ds * (1 - curl * 0.6)
      t.step(step)
    }
    if (piece.pts.length > 1) out.push(item([{ pts: piece.pts, w: piece.w }], piece.rings))
  }
  return out
}

/* ---------- цепь ---------- */
function chain(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const out: Item[] = []
  const L = 0.085 * u
  for (let s = 0; s < density; s++) {
    const path = band(rand, 0.25 + rand() * 0.2, 2, 0.004)
    // равный шаг звеньев по длине ленты
    let acc = 0
    let k = 0
    for (let i = 1; i < path.length; i++) {
      acc += Math.acos(Math.min(1, dot(path[i - 1], path[i])))
      if (acc < L) continue
      acc = 0
      const p = path[i]
      const h = tangentAt(path, i)
      if (k++ % 2 === 0) out.push(item([], [stadium(p, h, L * 0.68, L * 0.34), stadium(p, h, L * 0.46, L * 0.13, -1)]))
      else out.push(item([], [stadium(p, h, L * 0.74, L * 0.12)]))
    }
  }
  return out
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

function ivy(seed: number, density: number, u: number): Item[] {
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

/* ---------- лучи ---------- */
/** Солнца на сфере: диск с кольцом и лучи-клинья, длинные через один; лучи переходят на соседние грани */
function rays(seed: number, density: number, u: number): Item[] {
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
      const half = ((Math.PI / n) * (long ? 0.32 : 0.22))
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

/* ---------- лавр ---------- */
function laurel(seed: number, density: number, u: number): Item[] {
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

/* ---------- следы ---------- */
/** Тропа волчьих следов: подушечка и четыре пальца, шаги вперёд и поочерёдно влево-вправо */
function tracks(seed: number, density: number, u: number): Item[] {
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
function contours(seed: number, density: number, u: number): Item[] {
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
              if ((a < lv) !== (b < lv)) {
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
function lightning(seed: number, density: number, u: number): Item[] {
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
function circuit(seed: number, density: number, u: number): Item[] {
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

/* ---------- витраж ---------- */
/**
 * Сферическая мозаика Вороного: стёкла вокруг равномерно разбросанных центров.
 * Раскладка зависит только от seed: слои витража с одним seed совпадают.
 * Стекло относится к группе 1 (≈45 %), 2 (≈40 %) или 3 (≈15 %) — слой «стёкла» с плотностью k
 * заливает группу k; так тремя слоями разных цветов витраж собирается целиком.
 */
function glassCells(seed: number): { group: number; ring: V3[] }[] {
  const rand = rng(seed)
  const sites = spread(rand, 46)
  return sites.map((c) => {
    const [e1, e2] = basis(c)
    // гномоническая проекция с центром в c: большие круги — прямые, биссектрисы — полуплоскости
    let poly: P2[] = [
      [-3, -3],
      [3, -3],
      [3, 3],
      [-3, 3],
    ]
    for (const d of sites) {
      if (d === c) continue
      const v = sub(c, d)
      const A = dot(e1, v)
      const B = dot(e2, v)
      const C = dot(c, v)
      const f = (q: P2) => C + A * q[0] + B * q[1]
      const out: P2[] = []
      poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length]
        const fa = f(a)
        const fb = f(b)
        if (fa >= 0) out.push(a)
        if (fa >= 0 !== fb >= 0) {
          const t = fa / (fa - fb)
          out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
        }
      })
      poly = out
      if (poly.length < 3) break
    }
    const ring: V3[] = []
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length]
      for (let k = 0; k < 4; k++) {
        const t = k / 4
        ring.push(norm(add(c, add(mul(e1, a[0] + (b[0] - a[0]) * t), mul(e2, a[1] + (b[1] - a[1]) * t)))))
      }
    })
    const r = rand()
    return { group: r < 0.45 ? 1 : r < 0.85 ? 2 : 3, ring }
  })
}

function glass(seed: number, group: number): Item[] {
  return glassCells(seed)
    .filter((c) => c.group === group)
    .map((c) => item([], [{ pts: c.ring, sign: 1 }]))
}

/** Свинцовые перемычки: края стёкол (каждое ребро рисуется дважды — у обоих соседей, это не страшно) */
function glassLead(seed: number, u: number): Item[] {
  const w = 0.008 * u
  return glassCells(seed).map((c) => {
    const pts = [...c.ring, c.ring[0]]
    return item([{ pts, w: pts.map(() => w) }], [])
  })
}

/* ---------- око бездны ---------- */
/**
 * Щупальца, расходящиеся из одной точки, и глаз в этой точке (как спрут, глядящий из глубины).
 * Три слоя с одним seed и одной толщиной ложатся друг на друга:
 *  'body'  — ступица и щупальца, присоски — кольца-вырезы (сквозь них светится корпус);
 *  'hatch' — тонкие продольные штрихи по щупальцам, как на гравюре;
 *  'eye'   — глаз: белок миндалиной, радужка темнее (умножение), зрачок-щель — вырез до ступицы.
 */
function kraken(seed: number, density: number, u: number, part: 'body' | 'hatch' | 'eye', top?: WrapAnchor): Item[] {
  const rand = rng(seed)
  const nz = noise1(seed ^ 0x4d4d)
  const out: Item[] = []
  let tick = 0
  // со старшей гранью: один глаз ровно в её центре, по размеру грани, щупальца — через весь кубик
  const anchored = !!top
  const hubFree = 0.15 * u
  // со старшей гранью навстречу из глубины тянутся щупальца с обратной стороны — без глаза
  const sites = top ? [top.n, mul(top.n, -1)] : spread(rand, density)
  let site = -1
  for (const c of sites) {
    site++
    const back = anchored && site === 1
    const [e1, e2] = basis(c)
    const spin = rand() * 6.28
    // глаз лежит вдоль горизонтали старшей грани — вровень с числом
    const look = top ? norm(sub(top.r, mul(c, dot(top.r, c)))) : norm(add(mul(e1, Math.cos(spin)), mul(e2, Math.sin(spin))))
    const hub = top ? top.ang * (back ? 0.2 : 0.6) : hubFree
    if (part === 'body' && !back) out.push(item([], [ringAt(c, look, () => hub * 1.05, 1, 40)]))
    if (part === 'eye' && !back) {
      // оси глаза в касательной плоскости: x — вдоль разреза, y — поперёк
      const ey = cross(c, look)
      const P = (x: number, y: number) => at(c, look, ey, x, y)
      const A = hub * 1.25
      const B = hub * 0.6
      const ring = (f: (t: number) => [number, number], n: number, sign: 1 | -1 = 1): Ring => ({
        pts: Array.from({ length: n }, (_, i) => P(...f((i / n) * Math.PI * 2))),
        sign,
      })
      // миндалина: острые уголки, веки — степенные дуги
      const almond = ring((t) => {
        const x = Math.cos(t)
        return [x * A, Math.sign(Math.sin(t)) * B * (1 - x * x) ** 0.8]
      }, 72)
      const circle = (r: number, sign: 1 | -1 = 1) => ring((t) => [Math.cos(t) * r, Math.sin(t) * r], 40, sign)
      // зрачок — вертикальная щель
      // на старшей грани с числом зрачок круглый — в нём стоит число; иначе — щель
      const slit = (sign: 1 | -1) =>
        anchored && !top?.blank ? ring((t) => [Math.cos(t) * B * 0.5, Math.sin(t) * B * 0.5], 30, sign) : ring((t) => [Math.cos(t) * B * 0.16, Math.sin(t) * B * 0.78], 30, sign)
      out.push(item([], [almond, slit(-1)]))
      // радужка темнее белка, по краю — ещё более тёмный ободок
      out.push(item([], [circle(B * 0.82), slit(-1)], true))
      out.push(item([], [circle(B * 0.82), circle(B * 0.66, -1)], true))
      // блик
      out.push(item([], [ring((t) => [B * 0.3 + Math.cos(t) * B * 0.1, B * 0.3 + Math.sin(t) * B * 0.1], 14)]))
      continue
    }
    if (part === 'eye') continue
    const n = back ? 6 : anchored ? 12 : 8
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + (rand() - 0.5) * 0.4
      const dir = norm(add(mul(e1, Math.cos(a)), mul(e2, Math.sin(a))))
      const t = new Turtle(norm(add(c, mul(dir, hub * 0.6))), dir)
      const len = back ? 1.0 + rand() * 0.5 : anchored ? 2.1 + rand() * 0.8 : (0.8 + rand() * 0.7) * (0.55 + 0.45 * u)
      const ds = 0.01
      const steps = Math.ceil(len / ds)
      const curlFrom = anchored ? 0.7 + rand() * 0.15 : 0.45 + rand() * 0.2
      const dirTurn = k % 2 ? 1 : -1
      const w0 = (0.05 + rand() * 0.015) * u * (back ? 0.55 : anchored ? 0.9 : 1)
      let pts: V3[] = []
      let ws: number[] = []
      let rings: Ring[] = []
      const strands: V3[][] = [[], []]
      const flush = () => {
        if (part === 'body' && pts.length > 1) out.push(item([{ pts, w: ws }], rings))
        pts = pts.slice(-1)
        ws = ws.slice(-1)
        rings = []
      }
      for (let i = 0; i <= steps; i++) {
        const f = i / steps
        const w = w0 * (1 - f) ** 0.75 + 0.0015 * u
        pts.push(t.p)
        ws.push(w)
        // присоски по внутренней стороне изгиба: светлые кольца
        if (part === 'body' && i % 6 === 3 && f > 0.06 && f < 0.93) {
          const q = norm(add(t.p, mul(t.side(), dirTurn * w * 0.5)))
          const r = w * 0.34
          rings.push(ringAt(q, t.h, () => r, -1, 14), ringAt(q, t.h, () => r * 0.55, 1, 12))
        }
        if (part === 'hatch' && f < 0.85) {
          // две пряди штриховки по внешней стороне, сходятся к кончику
          strands[0].push(norm(add(t.p, mul(t.side(), -dirTurn * w * 0.55))))
          strands[1].push(norm(add(t.p, mul(t.side(), -dirTurn * w * 0.2))))
        }
        if (pts.length > 24) flush()
        const curl = f > curlFrom ? ((f - curlFrom) / (1 - curlFrom)) ** 1.3 : 0
        t.turn((nz(tick++ * 0.04) - 0.5) * (anchored ? 0.05 : 0.1) + dirTurn * curl * 0.3)
        t.step(ds * (1 - curl * 0.6))
      }
      flush()
      if (part === 'hatch')
        for (const st of strands)
          for (let i = 0; i < st.length - 1; i += 24) {
            const seg = st.slice(i, i + 25)
            out.push(item([{ pts: seg, w: seg.map(() => 0.0022 * u) }], []))
          }
    }
  }
  return out
}

/* ---------- храмовый фриз ---------- */
/**
 * Пояс как на стене буддийского храма: красная лента, по краям чёрные полосы с белыми бусинами,
 * на ленте жёлтые солнца. Со старшей гранью пояс идёт по «экватору» вокруг неё — крит остаётся
 * чистым; без неё — вокруг случайной оси (по seed). Части — отдельные слои одного seed и толщины.
 */
function frieze(seed: number, u: number, part: 'band' | 'trim' | 'pearls' | 'suns', top?: WrapAnchor): Item[] {
  const rand = rng(seed)
  const axis = top ? top.n : randDir(rand)
  const [b, c] = basis(axis)
  const W = 0.1 * u
  const T = 0.032 * u
  // точка пояса: долгота t, широта lat (радианы от экватора, к старшей грани — плюс)
  const P = (t: number, lat: number): V3 =>
    norm(add(mul(add(mul(b, Math.cos(t)), mul(c, Math.sin(t))), Math.cos(lat)), mul(axis, Math.sin(lat))))
  const N = 360
  const out: Item[] = []
  // полоса между широтами lo..hi кусками по 6 шагов
  const strip = (lo: number, hi: number) => {
    for (let i = 0; i < N; i += 6) {
      const ts = Array.from({ length: 7 }, (_, k) => ((i + k) / N) * Math.PI * 2)
      out.push(item([], [{ pts: [...ts.map((t) => P(t, lo)), ...ts.reverse().map((t) => P(t, hi))], sign: 1 }]))
    }
  }
  if (part === 'band') strip(-W, W)
  if (part === 'trim') {
    strip(W, W + T)
    strip(-W - T, -W)
  }
  if (part === 'pearls') {
    const step = (T * 1.25) / 1
    const n = Math.round((Math.PI * 2) / step)
    for (const lat of [W + T / 2, -W - T / 2])
      for (let i = 0; i < n; i++) {
        const p = P((i / n) * Math.PI * 2, lat)
        out.push(item([], [ringAt(p, axis, () => T * 0.3, 1, 12)]))
      }
  }
  if (part === 'suns') {
    const n = 9
    const t0 = rand() * Math.PI * 2
    for (let i = 0; i < n; i++) {
      const p = P(t0 + (i / n) * Math.PI * 2, 0)
      out.push(item([], [ringAt(p, axis, () => W * 0.62, 1, 32)]))
    }
  }
  return out
}

/* ---------- пламя ---------- */
/**
 * Огонь по всему кубику: языки поднимаются к старшей грани (без неё — к полюсу из seed),
 * извиваются всё сильнее к кончику, отпускают отростки.
 * Раскладка и форма пути зависят только от seed и плотности; width задаёт толщину и длину
 * (длина ~ √толщины). Слои одного seed ложатся друг в друга, как настоящее пламя:
 * широкий тёмно-красный — самый длинный, жёлтая сердцевина — узкая и короткая, у основания.
 */
function flames(seed: number, density: number, u: number, top?: WrapAnchor): Item[] {
  const rand = rng(seed)
  const out: Item[] = []
  const pole = top ? top.n : randDir(rand)
  // на старшей грани — эмблема: языки только лижут её края
  const stopAt = top ? Math.cos(top.ang * 0.8) : 2
  const lenK = Math.min(1.25, Math.sqrt(u / 2.4))
  const ds = 0.008
  const tongue = (tr: () => number, t: Turtle, len: number, w0: number, depth: number) => {
    // все случайные числа — заранее: у слоёв разной длины путь совпадает
    const ph = tr() * Math.PI * 2
    const freq = 0.16 + tr() * 0.1
    const amp = 0.05 + tr() * 0.05
    const fork = depth === 0 && tr() < 0.7 ? 0.2 + tr() * 0.3 : -1
    const forkSide = tr() < 0.5 ? -1 : 1
    const forkTurn = 0.35 + tr() * 0.25
    const forkLen = 0.35 + tr() * 0.3
    const forkSeed = Math.floor(tr() * 1e9)
    const steps = Math.max(2, Math.ceil((len * lenK) / ds))
    let pts: V3[] = [t.p]
    let ws: number[] = [w0 * u * 0.45]
    for (let i = 1; i <= steps; i++) {
      const f = i / steps
      const s = (i * ds) / len
      const up = sub(pole, mul(t.p, dot(pole, t.p)))
      const err = Math.atan2(dot(up, t.side()), dot(up, t.h))
      t.turn(err * 0.06 + Math.sin(i * freq + ph) * amp * (0.25 + s))
      t.step(ds)
      if (dot(t.p, pole) > stopAt) break
      pts.push(t.p)
      ws.push(w0 * u * (0.45 + 0.55 * Math.min(1, f * 4)) * (1 - f) ** 1.1)
      if (fork > 0 && i === Math.round((fork * len) / ds)) {
        const c = t.clone()
        c.turn(forkSide * forkTurn)
        tongue(rng(forkSeed), c, len * forkLen, w0 * 0.6, 1)
      }
      if (pts.length > 22) {
        out.push(item([{ pts, w: ws }], []))
        pts = pts.slice(-1)
        ws = ws.slice(-1)
      }
    }
    if (pts.length > 1) out.push(item([{ pts, w: ws }], []))
  }
  for (const p of spread(rand, 40 + density * 16)) {
    const tr = rng(Math.floor(rand() * 1e9))
    const t = new Turtle(p, randDir(tr))
    const up = sub(pole, mul(t.p, dot(pole, t.p)))
    if (Math.hypot(...up) > 1e-3) t.h = norm(up)
    t.turn((tr() - 0.5) * 0.7)
    tongue(tr, t, 0.3 + tr() * 0.35, 0.03 + tr() * 0.02, 0)
  }
  return out
}

/* ---------- перья ---------- */
/**
 * Перья феникса: изогнутый стержень и бородки, к кончику бородки длиннее и рвутся языками пламени.
 */
function feathers(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const out: Item[] = []
  for (const p of spread(rand, 2 + density * 2)) {
    const t = new Turtle(p, randDir(rand))
    const len = 0.8 + rand() * 0.5
    const ds = 0.012
    const steps = Math.ceil(len / ds)
    const bend = (rand() < 0.5 ? -1 : 1) * (0.006 + rand() * 0.006)
    const shaft: V3[] = []
    const sw: number[] = []
    for (let i = 0; i <= steps; i++) {
      const f = i / steps
      shaft.push(t.p)
      sw.push(0.006 * u * (1 - f * 0.8))
      // бородки с двух сторон, наклонены к кончику
      if (i > 2 && i % 2 === 0) {
        const vane = 0.06 + 0.12 * Math.sin(Math.PI * Math.min(1, f * 1.1)) ** 0.7 + (f > 0.75 ? (f - 0.75) * 0.5 : 0)
        for (const side of [1, -1]) {
          if (rand() < 0.06) continue // разрыв опахала
          const back = side * (0.55 + rand() * 0.15)
          const d1 = norm(add(mul(t.h, Math.cos(back)), mul(t.side(), Math.sin(back))))
          const d2 = norm(add(mul(t.h, Math.cos(back * 0.6)), mul(t.side(), Math.sin(back * 0.6))))
          const l = vane * (0.85 + rand() * 0.3)
          const a = t.p
          const b = norm(add(a, mul(d1, l * 0.5)))
          const c = norm(add(b, mul(d2, l * 0.5)))
          out.push(item([{ pts: [a, b, c], w: [0.0055 * u, 0.0045 * u, 0.0012 * u] }], []))
        }
      }
      t.turn(bend)
      t.step(ds)
    }
    for (let i = 0; i < shaft.length - 1; i += 20) out.push(item([{ pts: shaft.slice(i, i + 21), w: sw.slice(i, i + 21) }], []))
  }
  return out
}

/* ---------- кэш ---------- */
/* ---------- мрамор ---------- */
/**
 * Прожилки мрамора: длинные плавно блуждающие жилы через весь кубик — то толще, то тоньше,
 * с ответвлениями, и между ними тонкие волосяные трещинки. Камень — цвет корпуса, жилы — краска слоя
 * (два слоя: широкий бледный под узким ярким — жила с ореолом).
 */
function marble(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const nz = noise1(seed ^ 0x5a5a)
  const nw = noise1(seed ^ 0x1f1f)
  const out: Item[] = []
  let tick = 0
  const vein = (t: Turtle, len: number, w0: number, depth: number, bend: number) => {
    const ds = 0.01
    const steps = Math.ceil(len / ds)
    const pts: V3[] = []
    const w: number[] = []
    const from = tick
    for (let i = 0; i <= steps; i++) {
      const f = i / steps
      pts.push(t.p)
      // толщина «дышит» вдоль жилы и сходит на нет к концам
      w.push(w0 * (0.25 + 0.75 * nw((tick - from) * 0.05 + seed % 97)) * Math.sin(Math.PI * Math.min(1, f * 1.05 + 0.02)) ** 0.5)
      t.turn((nz(tick++ * 0.035) - 0.5) * bend)
      t.step(ds)
      if (depth > 0 && i > 8 && i < steps - 8 && rand() < 0.014) {
        const b = t.clone()
        b.turn((rand() < 0.5 ? -1 : 1) * (0.35 + rand() * 0.5))
        vein(b, len * (0.2 + rand() * 0.3), w0 * 0.55, depth - 1, bend * 1.5)
      }
    }
    for (let i = 0; i < pts.length - 1; i += 30) out.push(item([{ pts: pts.slice(i, i + 31), w: w.slice(i, i + 31) }], []))
  }
  for (const start of spread(rand, 2 + density)) vein(new Turtle(start, randDir(rand)), 1.8 + rand() * 1.4, 0.011 * u, 2, 0.05)
  for (const start of spread(rand, 3 + density * 2)) vein(new Turtle(start, randDir(rand)), 0.5 + rand() * 0.7, 0.0028 * u, 0, 0.09)
  return out
}

/* ---------- кровь ---------- */
/**
 * Брызги крови: рваная клякса, капли-спутники вокруг и потёки — все стекают к одному «низу» (полюс по seed).
 */
function blood(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const out: Item[] = []
  const down = randDir(rand)
  const k = Math.sqrt(u)
  for (const p of spread(rand, 3 + density * 2)) {
    const r = (0.1 + rand() * 0.08) * k
    const [e1, e2] = basis(p)
    // клякса: круг с неровными «лепестками»-выплесками
    const lobes = 5 + Math.floor(rand() * 4)
    const ph = rand() * Math.PI * 2
    const jag = Array.from({ length: lobes }, () => 0.15 + rand() * 0.45)
    out.push(
      item(
        [],
        [
          ringAt(
            p,
            e1,
            (phi) => {
              const f = (((phi + ph) / (Math.PI * 2)) * lobes) % lobes
              const i = Math.floor(f)
              const t = f - i
              const bump = jag[i] * Math.sin(Math.PI * t) ** 6
              return r * (0.8 + bump + 0.06 * Math.sin(phi * 11 + ph))
            },
            1,
            96,
          ),
        ],
      ),
    )
    // капли-спутники: мелкие точки на продолжении выплесков
    const drops: Ring[] = []
    for (let i = 0; i < 4 + density * 2; i++) {
      const a = rand() * Math.PI * 2
      const dist = r * (1.25 + rand() * 1.1)
      const q = at(p, e1, e2, Math.cos(a) * dist, Math.sin(a) * dist)
      const dr = r * (0.05 + rand() ** 2 * 0.16)
      drops.push(ringAt(q, e1, () => dr, 1, 12))
    }
    out.push(item([], drops))
    // потёки вниз: сужаются к середине и набухают каплей на конце
    const runs = Math.floor(rand() * 1.8)
    for (let j = 0; j < runs; j++) {
      const t = new Turtle(p, down)
      t.turn((rand() - 0.5) * 1.1)
      t.step(r * 0.55)
      const len = r * (0.9 + rand() * 1.3)
      const ds = 0.008
      const steps = Math.max(3, Math.ceil(len / ds))
      const w0 = r * (0.22 + rand() * 0.1)
      const pts: V3[] = []
      const w: number[] = []
      for (let i = 0; i <= steps; i++) {
        const f = i / steps
        pts.push(t.p)
        w.push(w0 * (1 - 0.45 * Math.sin(Math.PI * Math.min(1, f * 1.1))))
        const fall = sub(down, mul(t.p, dot(down, t.p)))
        t.turn(Math.atan2(dot(fall, t.side()), dot(fall, t.h)) * 0.15)
        t.step(ds)
      }
      out.push(item([{ pts, w }], [ringAt(t.p, t.h, () => w0 * 1.5, 1, 14)]))
    }
  }
  return out
}

/* ---------- пузыри ---------- */
/** Пузыри зелья: кольца разного размера с бликом-серпом, крупные реже; мелкая взвесь точками */
function bubbles(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const out: Item[] = []
  const k = Math.sqrt(u)
  for (const p of spread(rand, 14 + density * 10)) {
    const r = (0.025 + rand() ** 2.2 * 0.09) * k
    const [e1, e2] = basis(p)
    const wall = Math.max(0.12, Math.min(0.24, 0.006 / r))
    const rings: Ring[] = [ringAt(p, e1, () => r, 1, 36), ringAt(p, e1, () => r * (1 - wall), -1, 36)]
    // блик: серп у верхнего левого края пузыря
    const hq = at(p, e1, e2, -r * 0.38, r * 0.38)
    rings.push(ringAt(hq, e1, () => r * 0.2, 1, 14))
    out.push(item([], rings))
  }
  for (const p of spread(rand, 20 + density * 12)) {
    const dr = (0.004 + rand() * 0.007) * k
    out.push(item([], [ringAt(p, basis(p)[0], () => dr, 1, 8)]))
  }
  return out
}

/* ---------- блуждающие огоньки ---------- */
/** Души-огоньки: круглая голова и длинный хвост, который тает и закручивается, как дымок */
function wisps(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const nz = noise1(seed ^ 0x6b6b)
  const out: Item[] = []
  const k = Math.sqrt(u)
  let tick = 0
  for (const p of spread(rand, 4 + density * 3)) {
    const r = (0.04 + rand() * 0.035) * k
    const t = new Turtle(p, randDir(rand))
    const len = r * (5 + rand() * 4)
    const ds = 0.008
    const steps = Math.ceil(len / ds)
    const dir = rand() < 0.5 ? -1 : 1
    const pts: V3[] = []
    const w: number[] = []
    for (let i = 0; i <= steps; i++) {
      const f = i / steps
      pts.push(t.p)
      w.push(r * (1 - f) ** 1.3 * (0.95 + 0.1 * Math.sin(f * 14)))
      // к концу хвост закручивается
      t.turn((nz(tick++ * 0.06) - 0.5) * 0.1 + dir * f ** 2 * 0.22)
      t.step(ds)
    }
    for (let i = 0; i < pts.length - 1; i += 30) out.push(item([{ pts: pts.slice(i, i + 31), w: w.slice(i, i + 31) }], []))
    out.push(item([], [ringAt(p, basis(p)[0], () => r * 1.05, 1, 24)]))
  }
  return out
}

const cache = new Map<string, Item[]>()
function geometry(layer: PatternLayer, top?: WrapAnchor): Item[] {
  const d = Math.max(1, Math.round(layer.density))
  const u = layer.width / 0.05
  // «око бездны» встаёт на старшую грань — у каждого кубика своя раскладка
  const anchor = layer.pattern.startsWith('wrap-kraken') || layer.pattern.startsWith('wrap-frieze') || layer.pattern === 'wrap-flames' ? top : undefined
  const key = `${layer.pattern}|${layer.seed}|${d}|${u}|${layer.rot}|${anchor ? anchor.n.map((x) => x.toFixed(4)).join(',') + (anchor.blank ? 'b' : '') : ''}`
  let items = cache.get(key)
  if (items) return items
  switch (layer.pattern as WrapId) {
    case 'wrap-sakura':
      items = sakura(layer.seed, d, u).branches
      break
    case 'wrap-sakura-bloom':
      items = sakura(layer.seed, d, u).blooms
      break
    case 'wrap-staff':
      items = staff(layer.seed, d, u)
      break
    case 'wrap-smoke':
      items = smoke(layer.seed, d, u)
      break
    case 'wrap-tentacles':
      items = tentacles(layer.seed, d, u)
      break
    case 'wrap-chain':
      items = chain(layer.seed, d, u)
      break
    case 'wrap-ivy':
      items = ivy(layer.seed, d, u)
      break
    case 'wrap-rays':
      items = rays(layer.seed, d, u)
      break
    case 'wrap-laurel':
      items = laurel(layer.seed, d, u)
      break
    case 'wrap-tracks':
      items = tracks(layer.seed, d, u)
      break
    case 'wrap-contours':
      items = contours(layer.seed, d, u)
      break
    case 'wrap-lightning':
      items = lightning(layer.seed, d, u)
      break
    case 'wrap-circuit':
      items = circuit(layer.seed, d, u)
      break
    case 'wrap-glass':
      items = glass(layer.seed, Math.min(3, d))
      break
    case 'wrap-glass-lead':
      items = glassLead(layer.seed, u)
      break
    case 'wrap-kraken':
      items = kraken(layer.seed, d, u, 'body', anchor)
      break
    case 'wrap-kraken-hatch':
      items = kraken(layer.seed, d, u, 'hatch', anchor)
      break
    case 'wrap-kraken-eye':
      items = kraken(layer.seed, d, u, 'eye', anchor)
      break
    case 'wrap-frieze':
      items = frieze(layer.seed, u, 'band', anchor)
      break
    case 'wrap-frieze-trim':
      items = frieze(layer.seed, u, 'trim', anchor)
      break
    case 'wrap-frieze-pearls':
      items = frieze(layer.seed, u, 'pearls', anchor)
      break
    case 'wrap-frieze-suns':
      items = frieze(layer.seed, u, 'suns', anchor)
      break
    case 'wrap-flames':
      items = flames(layer.seed, d, u, anchor)
      break
    case 'wrap-feathers':
      items = feathers(layer.seed, d, u)
      break
    case 'wrap-marble':
      items = marble(layer.seed, d, u)
      break
    case 'wrap-blood':
      items = blood(layer.seed, d, u)
      break
    case 'wrap-bubbles':
      items = bubbles(layer.seed, d, u)
      break
    case 'wrap-wisps':
      items = wisps(layer.seed, d, u)
      break
    default:
      items = []
  }
  if (layer.rot && !anchor) {
    // поворот всего рисунка вокруг оси z
    const a = (layer.rot * Math.PI) / 180
    const c = Math.cos(a)
    const s = Math.sin(a)
    const R = (p: V3): V3 => [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]
    items = items.map((it) => ({
      ...it,
      c: R(it.c),
      lines: it.lines.map((l) => ({ ...l, pts: l.pts.map(R) })),
      rings: it.rings.map((r) => ({ ...r, pts: r.pts.map(R) })),
    }))
  }
  if (cache.size > 48) cache.clear()
  cache.set(key, items)
  return items
}

/** Образец в списке узоров (и раскладки без рамок): грань смотрит прямо на первый элемент рисунка */
function fallback(items: Item[]): WrapFrame {
  const n = items[0]?.c ?? [0, 0, 1]
  const [r, u] = basis(n)
  return { o: n, r, u, n, s: 0.5 }
}

const area = (q: P2[]) => q.reduce((s, a, i) => s + a[0] * q[(i + 1) % q.length][1] - q[(i + 1) % q.length][0] * a[1], 0)

/** Нарисовать узор-обёртку на грани. Контекст: координаты грани, обрезан по ней, краска выставлена */
export function drawWrap(g: CanvasRenderingContext2D, layer: PatternLayer, poly: P2[], frame?: WrapFrame) {
  const items = geometry(layer, frame?.top)
  const f = frame ?? fallback(items)
  const h = dot(f.n, f.o)
  if (h <= 0) return
  const maxQ = Math.max(...poly.map(([x, y]) => Math.hypot(x, y)))
  const faceAng = Math.atan((maxQ * f.s) / h)
  const proj = (d: V3): P2 | null => {
    const nd = dot(f.n, d)
    if (nd < 0.08) return null
    const x = sub(mul(d, h / nd), f.o)
    return [dot(x, f.r) / f.s, dot(x, f.u) / f.s]
  }
  // радианы на сфере → единицы грани (у точки d)
  const scale = (d: V3) => h / dot(f.n, d) / f.s
  for (const it of items) {
    const lim = Math.min(1.45, faceAng + it.rad)
    if (dot(it.c, f.n) < Math.cos(lim)) continue
    const path = new Path2D()
    let any = false
    for (const line of it.lines) {
      // непрерывные участки, где точки проецируются
      let run: { q: P2; w: number }[] = []
      const flush = () => {
        if (run.length >= 2) {
          any = true
          outline(path, run)
        }
        run = []
      }
      line.pts.forEach((p, i) => {
        const q = proj(p)
        if (!q || Math.hypot(q[0], q[1]) > maxQ * 4) return flush()
        run.push({ q, w: line.w[i] * scale(p) })
      })
      flush()
    }
    for (const ring of it.rings) {
      // часть кольца за краем видимой полусферы срезаем плоскостью (а не выбрасываем кольцо целиком)
      const q = clipHalf(ring.pts, f.n).map(proj)
      if (q.length < 3 || q.some((x) => !x)) continue
      let pts = q as P2[]
      if (Math.sign(area(pts)) !== ring.sign) pts = [...pts].reverse()
      pts.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)))
      path.closePath()
      any = true
    }
    if (!any) continue
    if (it.dark) {
      g.save()
      g.globalCompositeOperation = 'multiply'
      g.fill(path, 'nonzero')
      g.restore()
    } else g.fill(path, 'nonzero')
  }
}

/** Срезать замкнутый контур по плоскости n·p ≥ 0.1 (Сазерленд — Ходжман); точки среза — без нормировки, проекции это не мешает */
function clipHalf(pts: V3[], n: V3, eps = 0.1): V3[] {
  if (pts.every((p) => dot(p, n) >= eps)) return pts
  const out: V3[] = []
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length]
    const fa = dot(a, n) - eps
    const fb = dot(b, n) - eps
    if (fa >= 0) out.push(a)
    if (fa >= 0 !== fb >= 0) out.push(add(a, mul(sub(b, a), fa / (fa - fb))))
  })
  return out
}

/** Контур линии переменной ширины: полоса против часовой стрелки и круглые концы */
function outline(path: Path2D, run: { q: P2; w: number }[]) {
  const left: P2[] = []
  const right: P2[] = []
  run.forEach(({ q, w }, i) => {
    const a = run[Math.max(0, i - 1)].q
    const b = run[Math.min(run.length - 1, i + 1)].q
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const l = Math.hypot(dx, dy) || 1
    left.push([q[0] - (dy / l) * w, q[1] + (dx / l) * w])
    right.push([q[0] + (dy / l) * w, q[1] - (dx / l) * w])
  })
  let poly = [...right, ...left.reverse()]
  if (area(poly) < 0) poly = poly.reverse()
  poly.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)))
  path.closePath()
  for (const e of [run[0], run[run.length - 1]]) {
    path.moveTo(e.q[0] + e.w, e.q[1])
    path.arc(e.q[0], e.q[1], e.w, 0, Math.PI * 2)
    path.closePath()
  }
}
