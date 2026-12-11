/**
 * Узоры: ар-деко, модерн, дварфийские, эльфийские, варварские и магические мотивы, вкрапления камня.
 * Рисуются процедурно в координатах грани (y вверх, единица — вписанный радиус)
 * и следуют её контуру: рамки повторяют форму грани, орнамент встаёт по углам.
 * Контекст уже обрезан по грани и настроен (цвет, толщина) — здесь только пути.
 */
import { bounds, insetPoly, rng, type P2 } from './geom'
import type { PatternId, PatternLayer } from './types'

export const PATTERN_INFO: Record<PatternId, { title: string; group: string }> = {
  'deco-sunburst': { title: 'Солнечные лучи', group: 'Ар-деко' },
  'deco-fan': { title: 'Веера', group: 'Ар-деко' },
  'deco-steps': { title: 'Ступенчатые рамки', group: 'Ар-деко' },
  'deco-chevron': { title: 'Шевроны', group: 'Ар-деко' },
  'deco-lattice': { title: 'Решётка кругов и рамок', group: 'Ар-деко' },
  'nouveau-whiplash': { title: 'Удар бича', group: 'Модерн' },
  'nouveau-vine': { title: 'Лоза по краю', group: 'Модерн' },
  'nouveau-lily': { title: 'Лилия', group: 'Модерн' },
  'dwarf-knot': { title: 'Меандр', group: 'Дварфы' },
  'dwarf-hexes': { title: 'Соты', group: 'Дварфы' },
  'dwarf-runeband': { title: 'Рунная лента', group: 'Дварфы' },
  'elf-filigree': { title: 'Филигрань', group: 'Эльфы' },
  'elf-leaves': { title: 'Венок', group: 'Эльфы' },
  'elf-moon': { title: 'Луна и звёзды', group: 'Эльфы' },
  'barb-fangs': { title: 'Клыки по краю', group: 'Варвары' },
  'barb-claws': { title: 'Следы когтей', group: 'Варвары' },
  'barb-tribal': { title: 'Шипы', group: 'Варвары' },
  'arcane-circle': { title: 'Магический круг', group: 'Аркана' },
  'arcane-stars': { title: 'Созвездие', group: 'Аркана' },
  'stone-flecks': { title: 'Вкрапления', group: 'Камень' },
}

type Ctx = CanvasRenderingContext2D

/**
 * Толстая сужающаяся кривая (как перо): обводит кубическую Безье полосой переменной ширины.
 * profile: 'both' — тонкая с обоих концов, 'thorn' — толстое основание и острый кончик.
 */
function taper(g: Ctx, pts: P2[], w: number, profile: 'both' | 'thorn' = 'both') {
  const n = 40
  const at = (t: number): P2 => {
    const [a, b, c, d] = pts
    const u = 1 - t
    return [
      u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
      u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1],
    ]
  }
  const left: P2[] = []
  const right: P2[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const p = at(t)
    const q = at(Math.min(1, t + 0.01))
    const r = at(Math.max(0, t - 0.01))
    const dx = q[0] - r[0]
    const dy = q[1] - r[1]
    const l = Math.hypot(dx, dy) || 1
    const ww = profile === 'thorn' ? w * (1 - t) ** 0.9 : w * Math.sin(Math.PI * t) ** 0.7
    left.push([p[0] - (dy / l) * ww, p[1] + (dx / l) * ww])
    right.push([p[0] + (dy / l) * ww, p[1] - (dx / l) * ww])
  }
  g.beginPath()
  ;[...left, ...right.reverse()].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.closePath()
  g.fill()
}

function leaf(g: Ctx, x: number, y: number, ang: number, size: number) {
  g.save()
  g.translate(x, y)
  g.rotate(ang)
  g.beginPath()
  g.moveTo(0, 0)
  g.quadraticCurveTo(size * 0.45, size * 0.35, size, 0)
  g.quadraticCurveTo(size * 0.45, -size * 0.35, 0, 0)
  g.fill()
  g.restore()
}

function spiral(g: Ctx, cx: number, cy: number, r: number, turns: number, dir: number, a0: number) {
  g.beginPath()
  const steps = 60 * turns
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const a = a0 + dir * t * turns * Math.PI * 2
    const rr = r * (1 - t * 0.85)
    const x = cx + Math.cos(a) * rr
    const y = cy + Math.sin(a) * rr
    if (i) g.lineTo(x, y)
    else g.moveTo(x, y)
  }
  g.stroke()
}

/** Радиус вписанного круга: расстояние от центра до ближайшего ребра */
function inradius(poly: P2[]) {
  let r = Infinity
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i]
    const [bx, by] = poly[(i + 1) % poly.length]
    const len = Math.hypot(bx - ax, by - ay) || 1
    r = Math.min(r, Math.abs(ax * by - ay * bx) / len)
  }
  return r
}

/** Четырёхлучевая звёздочка */
function sparkle(g: Ctx, x: number, y: number, s: number) {
  g.beginPath()
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 2
    const rr = k % 2 ? s * 0.22 : s
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
  }
  g.closePath()
  g.fill()
}

function outline(g: Ctx, poly: P2[]) {
  g.beginPath()
  poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.closePath()
  g.stroke()
}

/** Нарисовать узор. poly — контур грани, ctx настроен (strokeStyle = fillStyle = краска) */
export function drawPattern(g: Ctx, layer: PatternLayer, poly: P2[]) {
  const b = bounds(poly)
  const R = b.r
  const d = Math.max(1, Math.round(layer.density))
  const w = layer.width
  const rand = rng(layer.seed)
  const edge = insetPoly(poly, layer.inset)
  g.lineWidth = w
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.save()
  g.rotate((layer.rot * Math.PI) / 180)
  switch (layer.pattern) {
    case 'deco-sunburst': {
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
      break
    }
    case 'deco-fan': {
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
      break
    }
    case 'deco-steps': {
      // рамки по форме грани, ступенями внутрь
      for (let i = 0; i < d + 1; i++) {
        const p = insetPoly(poly, layer.inset + i * (w * 2.6))
        outline(g, p)
      }
      break
    }
    case 'deco-chevron': {
      const s = (b.h || 2) / (d * 2 + 2)
      for (let y = b.y0 - s; y < b.y1 + s; y += s) {
        g.beginPath()
        for (let x = b.x0 - s, k = 0; x <= b.x1 + s; x += s / 2, k++) g.lineTo(x, y + (k % 2 ? s * 0.4 : 0))
        g.stroke()
      }
      break
    }
    case 'deco-lattice': {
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
      break
    }
    case 'nouveau-whiplash': {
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
      break
    }
    case 'nouveau-vine': {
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
      break
    }
    case 'nouveau-lily': {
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
      break
    }
    case 'dwarf-knot': {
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
      break
    }
    case 'dwarf-hexes': {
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
      break
    }
    case 'dwarf-runeband': {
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
      break
    }
    case 'elf-filigree': {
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
      break
    }
    case 'elf-leaves': {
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
      break
    }
    case 'elf-moon': {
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
      break
    }
    case 'barb-fangs': {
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
      break
    }
    case 'barb-claws': {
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
      break
    }
    case 'barb-tribal': {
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
      break
    }
    case 'arcane-circle': {
      // круг заклинателя вокруг числа: два кольца, между ними рунные засечки, на кольце — узлы
      const r = inradius(edge) * 0.92
      const gap = Math.max(w * 2.4, r * 0.11)
      g.beginPath()
      g.arc(0, 0, r, 0, Math.PI * 2)
      g.stroke()
      g.lineWidth = w * 0.6
      g.beginPath()
      g.arc(0, 0, r - gap, 0, Math.PI * 2)
      g.stroke()
      const marks = 12 + d * 6
      for (let i = 0; i < marks; i++) {
        const a = (i / marks) * Math.PI * 2 + 0.13
        const c = Math.cos(a)
        const sn = Math.sin(a)
        const kind = Math.floor(rand() * 3)
        const r0 = r - gap * 0.8
        const r1 = r - gap * 0.2
        g.beginPath()
        if (kind === 0) {
          g.moveTo(c * r0, sn * r0)
          g.lineTo(c * r1, sn * r1)
        } else if (kind === 1) {
          // уголок, как в руне
          const da = (gap * 0.35) / r
          g.moveTo(Math.cos(a - da) * r0, Math.sin(a - da) * r0)
          g.lineTo(c * r1, sn * r1)
          g.lineTo(Math.cos(a + da) * r0, Math.sin(a + da) * r0)
        } else {
          g.arc(c * (r0 + r1) * 0.5, sn * (r0 + r1) * 0.5, gap * 0.14, 0, Math.PI * 2)
        }
        g.stroke()
      }
      g.lineWidth = w
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 2
        g.beginPath()
        g.arc(Math.cos(a) * r, Math.sin(a) * r, gap * 0.32, 0, Math.PI * 2)
        g.fill()
      }
      break
    }
    case 'arcane-stars': {
      // созвездие на полях грани: звёзды по кольцу вокруг числа, соединённые тонкой нитью
      const r = inradius(edge)
      const n = 4 + d * 2
      const pts: P2[] = []
      const a0 = rand() * Math.PI * 2
      for (let i = 0; i < n; i++) {
        const a = a0 + (i / n) * Math.PI * 2 + (rand() - 0.5) * 0.5
        const rr = r * (0.62 + rand() * 0.28)
        pts.push([Math.cos(a) * rr, Math.sin(a) * rr])
      }
      g.lineWidth = w * 0.45
      g.beginPath()
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
      g.stroke()
      for (const [x, y] of pts) sparkle(g, x, y, w * (2.2 + rand() * 2.2))
      break
    }
    case 'stone-flecks': {
      // вкрапления, как пирит в лазурите: неровные крупинки разного размера, гуще к краям
      const n = 24 * d
      for (let i = 0; i < n; i++) {
        const a = rand() * Math.PI * 2
        const rr = R * Math.sqrt(rand()) * 1.05
        const x = Math.cos(a) * rr
        const y = Math.sin(a) * rr
        const s = w * (0.25 + rand() ** 2 * 1.6)
        const k = 5 + Math.floor(rand() * 3)
        g.beginPath()
        for (let j = 0; j < k; j++) {
          const t = (j / k) * Math.PI * 2
          const q = s * (0.6 + rand() * 0.6)
          g.lineTo(x + Math.cos(t) * q, y + Math.sin(t) * q)
        }
        g.closePath()
        g.fill()
      }
      break
    }
  }
  g.restore()
}
