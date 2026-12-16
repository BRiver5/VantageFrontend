/**
 * Ар-деко (лучи, веера, ступенчатые рамки, шевроны, решётка) и модерн (удар бича, лоза, лилия).
 */
import { insetPoly } from '../geom'
import { taper, leaf, spiral, outline, type PatternDraws } from './draw'

export const STYLES: PatternDraws = {
  'deco-sunburst': (g, { R, d }) => {
    // лучи из точки под числом, через один — клином
    const rays = 8 + d * 4
    const oy = -R * 0.9
    for (let i = 0; i <= rays; i++) {
      const a = Math.PI * (i / rays)
      g.beginPath()
      if (i % 2 === 0) {
        const s = (Math.PI / rays) * 0.35
        g.moveTo(0, oy)
        g.lineTo(Math.cos(a - s) * R * 3, oy + Math.sin(a - s) * R * 3)
        g.lineTo(Math.cos(a + s) * R * 3, oy + Math.sin(a + s) * R * 3)
        g.closePath()
        g.fill()
      } else {
        g.moveTo(0, oy)
        g.lineTo(Math.cos(a) * R * 3, oy + Math.sin(a) * R * 3)
        g.stroke()
      }
    }
  },
  'deco-fan': (g, { R, d }) => {
    // ряды вееров (чешуя) с концентрическими дугами
    const s = (R * 2) / (d + 1)
    for (let row = -d - 2; row <= d + 2; row++)
      for (let col = -d - 3; col <= d + 3; col++) {
        const cx = col * s + (row % 2 ? s / 2 : 0)
        const cy = row * s * 0.5
        for (let k = 1; k <= 3; k++) {
          g.beginPath()
          g.arc(cx, cy, (s / 2) * (k / 3), 0, Math.PI)
          g.stroke()
        }
      }
  },
  'deco-steps': (g, { layer, poly, d, w }) => {
    // рамки по форме грани, ступенями внутрь
    for (let i = 0; i < d + 1; i++) {
      const p = insetPoly(poly, layer.inset + i * (w * 2.6))
      outline(g, p)
    }
  },
  'deco-chevron': (g, { b, d }) => {
    const s = (b.h || 2) / (d * 2 + 2)
    for (let y = b.y0 - s; y < b.y1 + s; y += s) {
      g.beginPath()
      for (let x = b.x0 - s, k = 0; x <= b.x1 + s; x += s / 2, k++) g.lineTo(x, y + (k % 2 ? s * 0.4 : 0))
      g.stroke()
    }
  },
  'deco-lattice': (g, { R, d, rand }) => {
    // перекрывающиеся рамки и круги тонкой линией
    const n = 3 + d * 2
    for (let i = 0; i < n; i++) {
      const x = (rand() * 2 - 1) * R
      const y = (rand() * 2 - 1) * R
      const s = R * (0.35 + rand() * 0.6)
      g.beginPath()
      if (rand() < 0.4) g.arc(x, y, s * 0.6, 0, Math.PI * 2)
      else g.rect(x - s / 2, y - s / 2, s * (0.7 + rand() * 0.6), s * (0.7 + rand() * 0.6))
      g.stroke()
    }
  },
  'nouveau-whiplash': (g, { b, R, d, w, rand }) => {
    for (let i = 0; i < d + 1; i++) {
      const t = (i / Math.max(d, 1)) * 2 - 1
      const y0 = b.y0 + (0.2 + 0.6 * rand()) * b.h
      taper(
        g,
        [
          [b.x0 - 0.1, y0],
          [b.x0 + b.w * 0.35, y0 + R * (0.9 + t * 0.3)],
          [b.x0 + b.w * 0.6, y0 - R * (1.1 - t * 0.2)],
          [b.x1 + 0.1, y0 + R * 0.2 * t],
        ],
        w * 2.2,
      )
    }
  },
  'nouveau-vine': (g, { d, w, edge }) => {
    // стебель вдоль края с завитками и листьями
    const p = edge
    g.beginPath()
    p.forEach(([x, y], i) => {
      const [nx, ny] = p[(i + 1) % p.length]
      const mx = (x + nx) / 2
      const my = (y + ny) / 2
      if (i === 0) g.moveTo(mx, my)
      g.quadraticCurveTo(nx, ny, (nx + p[(i + 2) % p.length][0]) / 2, (ny + p[(i + 2) % p.length][1]) / 2)
    })
    g.stroke()
    p.forEach(([x, y], i) => {
      const [nx, ny] = p[(i + 1) % p.length]
      for (let k = 1; k <= d; k++) {
        const t = k / (d + 1)
        const lx = x + (nx - x) * t
        const ly = y + (ny - y) * t
        const ang = Math.atan2(ny - y, nx - x)
        leaf(g, lx, ly, ang + (k % 2 ? 0.9 : -0.9), w * 9)
        if (k % 2) spiral(g, lx - Math.sin(ang) * w * 4, ly + Math.cos(ang) * w * 4, w * 3, 1.4, 1, ang)
      }
    })
  },
  'nouveau-lily': (g, { b, d, w }) => {
    const x0 = b.x0 + b.w * 0.22
    taper(
      g,
      [
        [x0, b.y0 - 0.1],
        [x0 + 0.3, b.y0 + b.h * 0.4],
        [x0 - 0.2, b.y0 + b.h * 0.6],
        [x0 + 0.1, b.y0 + b.h * 0.78],
      ],
      w * 1.6,
    )
    const fx = x0 + 0.1
    const fy = b.y0 + b.h * 0.78
    for (let k = 0; k < 3 + d; k++) leaf(g, fx, fy, Math.PI / 2 + (k - (2 + d) / 2) * 0.45, w * 12)
    leaf(g, x0 + 0.15, b.y0 + b.h * 0.35, -0.3, w * 10)
  },
}
