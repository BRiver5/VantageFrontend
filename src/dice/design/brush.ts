/**
 * Краска, фигуры и кисть на грани: заливка и градиенты (paintStyle), контуры фигур-слоёв (shapePath),
 * мазки кисти переменной толщины со сглаживанием и смешиванием цветов (drawStroke).
 */
import { bounds, noise1, rng, type P2 } from './geom'
import type { Paint, ShapeLayer, StrokeLayer } from './types'

export type Ctx = CanvasRenderingContext2D

/* ---------- краска ---------- */

export function paintStyle(g: Ctx, paint: Paint, poly: P2[]): string | CanvasGradient {
  if (paint.kind === 'solid') return paint.color
  const R = bounds(poly).r
  let grad: CanvasGradient
  if (paint.kind === 'linear') {
    const a = (paint.angle * Math.PI) / 180
    const dx = Math.cos(a) * R
    const dy = Math.sin(a) * R
    grad = g.createLinearGradient(-dx, -dy, dx, dy)
  } else grad = g.createRadialGradient(paint.x, paint.y, 0, paint.x, paint.y, Math.max(0.01, paint.r * R))
  for (const s of paint.stops) grad.addColorStop(Math.min(1, Math.max(0, s.at)), s.color)
  return grad
}

/** Основной цвет краски (для кистей со смешиванием и для образцов) */
export const paintColor = (p: Paint) => (p.kind === 'solid' ? p.color : (p.stops[0]?.color ?? '#ffffff'))

/* ---------- фигуры ---------- */

export function shapePath(s: Pick<ShapeLayer, 'shape' | 'w' | 'h' | 'param'>): Path2D {
  const p = new Path2D()
  const w = s.w / 2
  const h = s.h / 2
  const poly = (n: number, rot = Math.PI / 2, inner?: number) => {
    const m = inner ? n * 2 : n
    for (let i = 0; i < m; i++) {
      const a = rot + (i / m) * Math.PI * 2
      const r = inner && i % 2 ? inner : 1
      const x = Math.cos(a) * w * r
      const y = Math.sin(a) * h * r
      if (i) p.lineTo(x, y)
      else p.moveTo(x, y)
    }
    p.closePath()
  }
  switch (s.shape) {
    case 'circle':
      p.ellipse(0, 0, w, h, 0, 0, Math.PI * 2)
      break
    case 'ring': {
      const k = s.param ?? 0.6
      p.ellipse(0, 0, w, h, 0, 0, Math.PI * 2)
      p.ellipse(0, 0, w * k, h * k, 0, Math.PI * 2, 0, true)
      break
    }
    case 'triangle':
      poly(3)
      break
    case 'square':
      poly(4, Math.PI / 4)
      break
    case 'diamond':
      poly(4)
      break
    case 'pentagon':
      poly(5)
      break
    case 'hexagon':
      poly(6, 0)
      break
    case 'star':
      poly(Math.max(3, Math.round(s.param ?? 5)), Math.PI / 2, 0.45)
      break
    case 'cross': {
      const t = (s.param ?? 0.3) / 2
      p.rect(-w, -h * t * 2, w * 2, h * t * 4)
      p.rect(-w * t * 2, -h, w * t * 4, h * 2)
      break
    }
    case 'crescent': {
      const k = s.param ?? 0.35
      p.ellipse(0, 0, w, h, 0, -Math.PI / 2, Math.PI / 2, true)
      p.ellipse(w * k, 0, w * (1 - k * 0.2), h, 0, Math.PI / 2, -Math.PI / 2, false)
      p.closePath()
      break
    }
    case 'line':
      p.moveTo(-w, 0)
      p.lineTo(w, 0)
      break
    case 'arc': {
      const sweep = ((s.param ?? 180) * Math.PI) / 180
      p.ellipse(0, 0, w, h, 0, Math.PI / 2 - sweep / 2, Math.PI / 2 + sweep / 2)
      break
    }
    case 'rect':
      p.rect(-w, -h, w * 2, h * 2)
      break
  }
  return p
}

const isOpenShape = (s: ShapeLayer['shape']) => s === 'line' || s === 'arc'

/** ink — рисовать одним цветом (проходы-маски), null — своей краской */
export function drawShape(g: Ctx, s: ShapeLayer, poly: P2[], ink: string | null) {
  g.save()
  g.translate(s.x, s.y)
  g.rotate((s.rot * Math.PI) / 180)
  const path = shapePath(s)
  if (s.fill && !isOpenShape(s.shape)) {
    g.fillStyle = ink ?? paintStyle(g, s.fill, poly)
    g.fill(path, 'evenodd')
  }
  if (s.stroke || isOpenShape(s.shape)) {
    g.lineWidth = s.stroke?.width ?? 0.06
    g.lineJoin = 'round'
    g.lineCap = 'round'
    g.strokeStyle = ink ?? paintStyle(g, s.stroke?.paint ?? s.fill ?? { kind: 'solid', color: '#fff' }, poly)
    g.stroke(path)
  }
  g.restore()
}

/* ---------- кисть ---------- */

function mixColor(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16)
  const pb = parseInt(b.slice(1), 16)
  const ch = (p: number, s: number) => (p >> s) & 255
  const c = (s: number) => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * t)
  return `rgb(${c(16)},${c(8)},${c(0)})`
}

type SP = [number, number, number]

/** Сгладить ломаную из событий мыши: Катмулл—Ром, точки не реже step */
function smoothPts(pts: SP[], step: number): SP[] {
  if (pts.length < 3) return pts
  const out: SP[] = [pts[0]]
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[Math.max(0, i - 1)]
    const b = pts[i]
    const c = pts[i + 1]
    const d = pts[Math.min(pts.length - 1, i + 2)]
    const n = Math.min(16, Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)))
    for (let k = 1; k <= n; k++) {
      const t = k / n
      const t2 = t * t
      const t3 = t2 * t
      const cr = (p0: number, p1: number, p2: number, p3: number) =>
        0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3)
      out.push([cr(a[0], b[0], c[0], d[0]), cr(a[1], b[1], c[1], d[1]), b[2] + (c[2] - b[2]) * t])
    }
  }
  return out
}

/** Круг в общий путь: обход «против часовой» в координатах грани, как у отрезков */
function addDab(path: Path2D, p: SP, r: number) {
  path.moveTo(p[0] + r, p[1])
  path.arc(p[0], p[1], r, 0, Math.PI * 2)
}

/** Отрезок переменной толщины: четырёхугольник с тем же направлением обхода, что у кругов */
function addSegment(path: Path2D, a: SP, b: SP, ra: number, rb: number) {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const l = Math.hypot(dx, dy)
  if (l < 1e-6) return
  const nx = -dy / l
  const ny = dx / l
  let q: P2[] = [
    [a[0] - nx * ra, a[1] - ny * ra],
    [b[0] - nx * rb, b[1] - ny * rb],
    [b[0] + nx * rb, b[1] + ny * rb],
    [a[0] + nx * ra, a[1] + ny * ra],
  ]
  let area = 0
  for (let i = 0; i < 4; i++) area += q[i][0] * q[(i + 1) % 4][1] - q[(i + 1) % 4][0] * q[i][1]
  if (area < 0) q = q.reverse()
  path.moveTo(q[0][0], q[0][1])
  for (let i = 1; i < 4; i++) path.lineTo(q[i][0], q[i][1])
  path.closePath()
}

/** ink — весь мазок одним цветом (проходы-маски), null — краской кисти (ластик — краской корпуса body) */
export function drawStroke(g: Ctx, s: StrokeLayer, poly: P2[], ink: string | null, body?: Paint) {
  const { brush, pts } = s
  if (pts.length === 0) return
  const style = ink ?? paintStyle(g, s.erase && body ? body : brush.paint, poly)
  const base = paintColor(brush.paint)
  // длина пути — для перехода во второй цвет
  const lens = [0]
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const total = lens[lens.length - 1] || 1
  const colorAt = (i: number) => ink ?? (brush.mix && !s.erase ? mixColor(base, brush.mix, lens[i] / total) : style)

  if (brush.noise <= 0.01) {
    // гладкая линия: сглаженный путь, залитый одной фигурой — без «бусин» на стыках
    const line = smoothPts(pts, Math.max(brush.size * 0.2, 0.01))
    const rad = (p: number) => (brush.size / 2) * Math.max(0.15, p || 1)
    if (brush.softness > 0.01) g.filter = `blur(${(brush.softness * brush.size * 0.5 * Math.hypot(g.getTransform().a, g.getTransform().b)).toFixed(2)}px)`
    if (brush.mix && !s.erase && !ink) {
      // переход цвета вдоль мазка: кусками, каждый своим цветом
      const L = [0]
      for (let i = 1; i < line.length; i++) L.push(L[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))
      const T = L[L.length - 1] || 1
      for (let i = 0; i < line.length; i++) {
        const path = new Path2D()
        addDab(path, line[i], rad(line[i][2]))
        if (i > 0) addSegment(path, line[i - 1], line[i], rad(line[i - 1][2]), rad(line[i][2]))
        g.fillStyle = mixColor(base, brush.mix, L[i] / T)
        g.fill(path, 'nonzero')
      }
    } else {
      const path = new Path2D()
      for (let i = 0; i < line.length; i++) {
        addDab(path, line[i], rad(line[i][2]))
        if (i > 0) addSegment(path, line[i - 1], line[i], rad(line[i - 1][2]), rad(line[i][2]))
      }
      g.fillStyle = style
      g.fill(path, 'nonzero')
    }
    g.filter = 'none'
    return
  }
  // рваная кисть: отпечатки вдоль пути со случайным сдвигом, размером и прозрачностью
  const rand = rng(brush.seed)
  const wobble = noise1(brush.seed + 7)
  const step = Math.max(brush.size * 0.12, 0.004)
  let dist = 0
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0, p0] = pts[i - 1]
    const [x1, y1, p1] = pts[i]
    const seg = Math.hypot(x1 - x0, y1 - y0)
    for (let t = 0; t < seg; t += step) {
      const f = t / seg
      const x = x0 + (x1 - x0) * f
      const y = y0 + (y1 - y0) * f
      const pr = p0 + (p1 - p0) * f || 1
      const r = (brush.size / 2) * pr * (1 + (wobble((dist + t) * 6) - 0.5) * brush.noise)
      const jx = (rand() - 0.5) * brush.noise * brush.size * 0.5
      const jy = (rand() - 0.5) * brush.noise * brush.size * 0.5
      g.globalAlpha = Math.max(0.05, 1 - rand() * brush.noise * 0.85)
      const col = colorAt(i)
      if (brush.softness > 0.01 && typeof col === 'string') {
        const grad = g.createRadialGradient(x + jx, y + jy, 0, x + jx, y + jy, r)
        grad.addColorStop(Math.max(0, 1 - brush.softness), col)
        grad.addColorStop(1, 'rgba(0,0,0,0)')
        g.fillStyle = grad
      } else g.fillStyle = col
      g.beginPath()
      g.arc(x + jx, y + jy, Math.max(0.002, r), 0, Math.PI * 2)
      g.fill()
    }
    dist += seg
  }
  g.globalAlpha = 1
}
