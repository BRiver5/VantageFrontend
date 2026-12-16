/**
 * Узоры народов: дварфийские (меандр, соты, рунная лента), эльфийские (филигрань, венок, луна),
 * варварские (клыки, когти, шипы).
 */
import { insetPoly, type P2 } from '../geom'
import { taper, leaf, spiral, outline, type PatternDraws } from './draw'

export const PEOPLES: PatternDraws = {
  'dwarf-knot': (g, { w, edge }) => {
    // меандр («греческий ключ») по рамке грани
    const p = edge
    const step = w * 5
    for (let i = 0; i < p.length; i++) {
      const [ax, ay] = p[i]
      const [bx, by] = p[(i + 1) % p.length]
      const L = Math.hypot(bx - ax, by - ay)
      const ux = (bx - ax) / L
      const uy = (by - ay) / L
      const nx = -uy
      const ny = ux
      const units = Math.max(1, Math.floor(L / (step * 2)))
      const u = L / units
      g.beginPath()
      g.moveTo(ax, ay)
      for (let k = 0; k < units; k++) {
        const s = k * u
        const P = (t: number, h: number) => [ax + ux * (s + t * u) + nx * h * step, ay + uy * (s + t * u) + ny * h * step] as P2
        for (const [t, h] of [
          [0, 0],
          [0, 1.6],
          [0.75, 1.6],
          [0.75, 0.6],
          [0.4, 0.6],
          [0.4, 1.1],
          [0.55, 1.1],
        ] as const)
          g.lineTo(...P(t, h))
        g.moveTo(...P(0.75, 1.6))
        g.lineTo(...P(1, 1.6))
        g.lineTo(...P(1, 0))
      }
      g.stroke()
      g.beginPath()
      g.moveTo(ax, ay)
      g.lineTo(bx, by)
      g.stroke()
    }
  },
  'dwarf-hexes': (g, { R, d }) => {
    const s = (R * 2) / (d + 2)
    const h = s * Math.sqrt(3)
    for (let row = -12; row <= 12; row++)
      for (let col = -12; col <= 12; col++) {
        const cx = col * s * 1.5
        const cy = row * h + (col % 2 ? h / 2 : 0)
        if (Math.hypot(cx, cy) > R * 2.2) continue
        g.beginPath()
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2
          g.lineTo(cx + Math.cos(a) * s * 0.92, cy + Math.sin(a) * s * 0.92)
        }
        g.closePath()
        g.stroke()
      }
  },
  'dwarf-runeband': (g, { layer, poly, d, w, rand, edge }) => {
    // двойная лента по краю, между полосами — угловатые руны
    const outer = edge
    const inner = insetPoly(poly, layer.inset + w * 7)
    outline(g, outer)
    outline(g, inner)
    for (let i = 0; i < outer.length; i++) {
      const [ax, ay] = outer[i]
      const [bx, by] = outer[(i + 1) % outer.length]
      const [cx, cy] = inner[i]
      const [dx, dy] = inner[(i + 1) % inner.length]
      const marks = 2 + d * 2
      for (let k = 1; k < marks; k++) {
        const t = k / marks
        const ox = ax + (bx - ax) * t
        const oy = ay + (by - ay) * t
        const ix = cx + (dx - cx) * t
        const iy = cy + (dy - cy) * t
        const sx = (bx - ax) / marks / 3
        const sy = (by - ay) / marks / 3
        g.beginPath()
        const kind = Math.floor(rand() * 4)
        const mx = (ox + ix) / 2
        const my = (oy + iy) / 2
        const pad = 0.22
        const O: P2 = [ox + (ix - ox) * pad, oy + (iy - oy) * pad]
        const I: P2 = [ix + (ox - ix) * pad, iy + (oy - iy) * pad]
        g.moveTo(...O)
        g.lineTo(...I)
        if (kind === 0) (g.moveTo(...O), g.lineTo(mx + sx, my + sy))
        else if (kind === 1) (g.moveTo(mx, my), g.lineTo(I[0] + sx, I[1] + sy))
        else if (kind === 2) (g.moveTo(O[0] + sx, O[1] + sy), g.lineTo(I[0] + sx, I[1] + sy), g.moveTo(...O), g.lineTo(I[0] + sx, I[1] + sy))
        else (g.moveTo(mx - sx, my - sy), g.lineTo(mx + sx, my + sy))
        g.stroke()
      }
    }
  },
  'elf-filigree': (g, { d, edge }) => {
    // парные спирали в углах грани и тонкая рамка
    outline(g, edge)
    edge.forEach(([x, y], i) => {
      const r = Math.hypot(x, y)
      const ux = -x / r
      const uy = -y / r
      const a = Math.atan2(uy, ux)
      const s = Math.min(0.55, r * 0.35) * (0.7 + d * 0.1)
      for (const side of [-1, 1]) {
        const px = x + ux * s * 1.1 + -uy * side * s * 0.55
        const py = y + uy * s * 1.1 + ux * side * s * 0.55
        spiral(g, px, py, s * 0.55, 1.6, side, a + Math.PI)
      }
      void i
    })
  },
  'elf-leaves': (g, { R, d, w }) => {
    // венок вокруг числа
    const r = Math.min(R * 0.78, 0.92)
    g.beginPath()
    g.arc(0, 0, r, Math.PI * 0.62, Math.PI * 2.38)
    g.stroke()
    const n = 8 + d * 3
    for (let i = 0; i <= n; i++) {
      const a = Math.PI * 0.65 + (i / n) * Math.PI * 1.7
      const x = Math.cos(a) * r
      const y = Math.sin(a) * r
      const t = a + Math.PI / 2
      leaf(g, x, y, t + 0.6, w * 7)
      leaf(g, x, y, t + Math.PI - 0.6, w * 6)
    }
  },
  'elf-moon': (g, { R, d, w, rand }) => {
    g.save()
    g.beginPath()
    g.arc(0, R * 0.45, R * 0.3, 0, Math.PI * 2)
    g.fill()
    g.globalCompositeOperation = 'destination-out'
    g.beginPath()
    g.arc(R * 0.12, R * 0.5, R * 0.26, 0, Math.PI * 2)
    g.fill()
    g.restore()
    const stars = 4 + d * 3
    for (let i = 0; i < stars; i++) {
      const x = (rand() * 2 - 1) * R * 0.9
      const y = (rand() * 2 - 1) * R * 0.9
      if (Math.hypot(x, y) < 0.75) continue
      const s = w * (2 + rand() * 3)
      g.beginPath()
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2
        const rr = k % 2 ? s * 0.3 : s
        g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
      }
      g.closePath()
      g.fill()
    }
  },
  'barb-fangs': (g, { d, w, rand, edge }) => {
    // пила зубов по краю грани: основания на ребре, острия к числу
    const teeth = 2 + d
    const h = Math.min(0.42, w * 6)
    for (let i = 0; i < edge.length; i++) {
      const [ax, ay] = edge[i]
      const [bx, by] = edge[(i + 1) % edge.length]
      const len = Math.hypot(bx - ax, by - ay)
      // нормаль внутрь: к центру грани
      let nx = -(by - ay) / len
      let ny = (bx - ax) / len
      if (nx * -(ax + bx) + ny * -(ay + by) < 0) ((nx = -nx), (ny = -ny))
      const n = Math.max(2, Math.round(teeth * len))
      for (let k = 0; k < n; k++) {
        const t0 = k / n
        const t1 = (k + 1) / n
        const tm = (t0 + t1) / 2 + ((rand() - 0.5) * 0.25) / n
        const hh = h * (0.7 + rand() * 0.5)
        g.beginPath()
        g.moveTo(ax + (bx - ax) * t0, ay + (by - ay) * t0)
        g.lineTo(ax + (bx - ax) * tm + nx * hh, ay + (by - ay) * tm + ny * hh)
        g.lineTo(ax + (bx - ax) * t1, ay + (by - ay) * t1)
        g.closePath()
        g.fill()
      }
    }
  },
  'barb-claws': (g, { R, d, w, rand }) => {
    // параллельные рваные полосы наискось, как от лапы зверя
    const n = 2 + d
    const gap = R * 0.32
    const len = R * 1.7
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * gap
      const j = () => (rand() - 0.5) * R * 0.12
      // полоса идёт сверху справа вниз влево и чуть изгибается
      const p0: P2 = [len * 0.5 + o * 0.7 + j(), len * 0.5 - o * 0.7 + j()]
      const p3: P2 = [-len * 0.5 + o * 0.7 + j(), -len * 0.5 - o * 0.7 + j()]
      const c1: P2 = [p0[0] * 0.4 + o * 0.25, p0[1] * 0.4 - o * 0.1]
      const c2: P2 = [p3[0] * 0.4 + o * 0.25, p3[1] * 0.4 - o * 0.1]
      taper(g, [p0, c1, c2, p3], w * 1.6)
    }
  },
  'barb-tribal': (g, { d, w, edge }) => {
    // из каждого угла — пара загнутых шипов вдоль рёбер, как племенная татуировка
    const k = edge.length
    for (let i = 0; i < k; i++) {
      const P = edge[i]
      const prev = edge[(i - 1 + k) % k]
      const next = edge[(i + 1) % k]
      const r = Math.hypot(P[0], P[1]) || 1
      const s = Math.min(0.9, r * 0.75) * (0.6 + d * 0.12)
      for (const Q of [prev, next]) {
        const l = Math.hypot(Q[0] - P[0], Q[1] - P[1]) || 1
        const ex = (Q[0] - P[0]) / l
        const ey = (Q[1] - P[1]) / l
        // кончик уходит вдоль ребра и загибается к центру
        const tip: P2 = [P[0] + ex * s * 1.3 - (P[0] / r) * s * 0.45, P[1] + ey * s * 1.3 - (P[1] / r) * s * 0.45]
        taper(g, [P, [P[0] + ex * s * 0.5, P[1] + ey * s * 0.5], [tip[0] + ex * s * 0.1, tip[1] + ey * s * 0.1], tip], w * 2.4, 'thorn')
      }
      // центральный шип из угла к числу
      const tip: P2 = [P[0] * (1 - (s * 0.9) / r), P[1] * (1 - (s * 0.9) / r)]
      const bend: P2 = [-(P[1] / r) * s * 0.18, (P[0] / r) * s * 0.18]
      taper(g, [P, [P[0] * 0.85 + bend[0], P[1] * 0.85 + bend[1]], [tip[0] + bend[0], tip[1] + bend[1]], tip], w * 2, 'thorn')
    }
  },
}
