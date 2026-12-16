/**
 * Геометрия узоров-обёрток на единичной сфере вокруг кубика: векторы, касательный базис, черепаха,
 * кольца и ленты. Размеры — в радианах на сфере. Рисунок — список элементов (Item): линии
 * переменной ширины и замкнутые кольца; wrap.ts проецирует их на грани.
 */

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

/* ---------- векторы ---------- */
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k]
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const norm = (a: V3): V3 => mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1))

/** Касательный базис в точке сферы */
export function basis(p: V3): [V3, V3] {
  const a: V3 = Math.abs(p[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0]
  const e1 = norm(cross(p, a))
  return [e1, cross(p, e1)]
}

/** Точка сферы рядом с p: сдвиг (x, y) в касательной плоскости с осями e1, e2 */
export const at = (p: V3, e1: V3, e2: V3, x: number, y: number): V3 => norm(add(p, add(mul(e1, x), mul(e2, y))))

export function randDir(rand: () => number): V3 {
  const z = rand() * 2 - 1
  const a = rand() * Math.PI * 2
  const r = Math.sqrt(1 - z * z)
  return [r * Math.cos(a), r * Math.sin(a), z]
}

/** count точек, разбросанных по сфере равномерно (лучший кандидат Митчелла) */
export function spread(rand: () => number, count: number): V3[] {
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
export class Turtle {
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
export interface Line {
  pts: V3[]
  /** полуширина в каждой точке (радианы) */
  w: number[]
}
export interface Ring {
  pts: V3[]
  /** 1 — заливка, -1 — дырка (вырез в заливке того же элемента) */
  sign: 1 | -1
}
export interface Item {
  lines: Line[]
  rings: Ring[]
  /** темнее основного цвета (умножение краски на себя): сердцевины цветов, тени звеньев */
  dark?: boolean
  /** для отсечения: центр и угловой радиус */
  c: V3
  rad: number
}

export function item(lines: Line[], rings: Ring[], dark = false): Item {
  const all = [...lines.flatMap((l) => l.pts), ...rings.flatMap((r) => r.pts)]
  const c = norm(all.reduce((s, p) => add(s, p), [0, 0, 0] as V3))
  const wmax = Math.max(0, ...lines.flatMap((l) => l.w))
  const rad = Math.max(...all.map((p) => Math.acos(Math.min(1, Math.max(-1, dot(p, c)))))) + wmax
  return { lines, rings, dark, c, rad }
}

/** Кольцо вокруг точки: r(φ) — радиус по углу φ в касательной плоскости, ось φ=0 — dir */
export function ringAt(p: V3, dir: V3, r: (phi: number) => number, sign: 1 | -1 = 1, n = 40): Ring {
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
export const ellipse = (p: V3, dir: V3, a: number, b: number, sign: 1 | -1 = 1, n = 24) =>
  ringAt(p, dir, (phi) => (a * b) / Math.hypot(b * Math.cos(phi), a * Math.sin(phi)), sign, n)

/** Стадион (скруглённый прямоугольник) вдоль dir: полудлина a, полуширина b */
export function stadium(p: V3, dir: V3, a: number, b: number, sign: 1 | -1 = 1): Ring {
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
export function band(rand: () => number, amp: number, k: number, step = 0.02): V3[] {
  const a = randDir(rand)
  const [b, c] = basis(a)
  const phase = rand() * Math.PI * 2
  const n = Math.ceil((Math.PI * 2) / step)
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * Math.PI * 2
    return norm(add(add(mul(b, Math.cos(t)), mul(c, Math.sin(t))), mul(a, amp * Math.sin(k * t + phase))))
  })
}
export const tangentAt = (pts: V3[], i: number): V3 => norm(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]))
/** сдвиг линии вбок на off (радианы) */
export const offsetLine = (pts: V3[], off: number): V3[] => pts.map((p, i) => norm(add(p, mul(norm(cross(p, tangentAt(pts, i))), off))))
