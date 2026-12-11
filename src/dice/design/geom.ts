/** Плоская геометрия грани: отступы контура, границы, детерминированный случайный ряд */

export type P2 = [number, number]

export function insetPoly(poly: P2[], w: number): P2[] {
  const n = poly.length
  const lines = poly.map((a, i) => {
    const b = poly[(i + 1) % n]
    const ex = b[0] - a[0]
    const ey = b[1] - a[1]
    const l = Math.hypot(ex, ey) || 1
    const nx = -ey / l
    const ny = ex / l
    return { nx, ny, c: nx * a[0] + ny * a[1] + w }
  })
  return poly.map((_, i) => {
    const l1 = lines[(i - 1 + n) % n]
    const l2 = lines[i]
    const det = l1.nx * l2.ny - l1.ny * l2.nx
    return [(l1.c * l2.ny - l1.ny * l2.c) / det, (l1.nx * l2.c - l1.c * l2.nx) / det]
  })
}

export function bounds(poly: P2[]) {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const [x, y] of poly) {
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    x1 = Math.max(x1, x)
    y1 = Math.max(y1, y)
  }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, r: Math.max(...poly.map(([x, y]) => Math.hypot(x, y))) }
}

export function polyPath(g: CanvasRenderingContext2D | Path2D, poly: P2[]) {
  poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.closePath()
}

export function pointInPoly(poly: P2[], x: number, y: number): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** mulberry32: одинаковый ряд для одного seed — узор не «прыгает» при перерисовке */
export function rng(seed: number) {
  let a = seed >>> 0 || 1
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Гладкий шум 1D (value noise) для рваной кисти */
export function noise1(seed: number) {
  const r = rng(seed)
  const vals = Array.from({ length: 256 }, () => r())
  return (x: number) => {
    const i = Math.floor(x)
    const f = x - i
    const a = vals[i & 255]
    const b = vals[(i + 1) & 255]
    const t = f * f * (3 - 2 * f)
    return a + (b - a) * t
  }
}
