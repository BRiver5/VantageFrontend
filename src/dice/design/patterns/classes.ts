/**
 * Мотивы классов: ноты барда, кинжалы плута, энсо, волны, печать и колесо монаха, глаза колдуна,
 * заклёпки, клинки и щит воина, шестерня изобретателя, полумесяц охотника, знаки стихий алхимика,
 * огоньки неупокоенной души.
 */
import { insetPoly, type P2 } from '../geom'
import { inradius, blade, outline, type PatternDraws } from './draw'

export const CLASSES: PatternDraws = {
  'bard-notes': (g, { d, w, edge }) => {
    // ноты у углов грани и нотный стан дугой над числом
    const r = inradius(edge)
    g.save()
    g.lineWidth = w * 0.45
    for (let i = 0; i < 3; i++) {
      const rr = r * (0.74 + i * 0.07)
      g.beginPath()
      g.arc(0, 0, rr, Math.PI * 0.22, Math.PI * 0.78)
      g.stroke()
    }
    g.restore()
    const note = (x: number, y: number, s: number, pair: boolean) => {
      const head = (hx: number, hy: number) => {
        g.beginPath()
        g.ellipse(hx, hy, s * 0.3, s * 0.21, 0.45, 0, Math.PI * 2)
        g.fill()
      }
      const stem = (hx: number, hy: number, top: number) => {
        g.beginPath()
        g.moveTo(hx + s * 0.27, hy + s * 0.05)
        g.lineTo(hx + s * 0.27, top)
        g.stroke()
      }
      g.save()
      g.lineWidth = Math.max(w * 0.6, s * 0.07)
      head(x, y)
      stem(x, y, y + s * 1.1)
      if (pair) {
        const x2 = x + s * 0.75
        const y2 = y - s * 0.12
        head(x2, y2)
        stem(x2, y2, y + s * 0.98)
        // ребро восьмых
        g.lineWidth = s * 0.17
        g.lineCap = 'butt'
        g.beginPath()
        g.moveTo(x + s * 0.27, y + s * 1.05)
        g.lineTo(x2 + s * 0.27, y + s * 0.93)
        g.stroke()
      } else {
        // хвостик
        g.beginPath()
        g.moveTo(x + s * 0.27, y + s * 1.1)
        g.bezierCurveTo(x + s * 0.62, y + s * 0.88, x + s * 0.72, y + s * 0.62, x + s * 0.5, y + s * 0.38)
        g.stroke()
      }
      g.restore()
    }
    edge.forEach((P, i) => {
      const len = Math.hypot(P[0], P[1]) || 1
      const s = Math.min(0.34, len * 0.2) * (0.75 + d * 0.12)
      const q = 1 - (s * 1.5) / len
      // нота стоит прямо (как число), смещена от угла к центру
      note(P[0] * q - s * 0.3, P[1] * q - s * 0.5, s, i % 2 === 1)
    })
  },
  'rogue-daggers': (g, { d, w, edge }) => {
    // из каждого угла к числу — кинжал остриём внутрь
    for (const P of edge) {
      const len = Math.hypot(P[0], P[1]) || 1
      // рукоять отступает от угла: иначе кинжалы соседних граней сходятся в вершине звёздочкой
      const L = Math.min(0.85, len * 0.42) * (0.75 + d * 0.12)
      const from: P2 = [P[0] * (1 - (L * 0.35) / len), P[1] * (1 - (L * 0.35) / len)]
      const to: P2 = [P[0] * (1 - (L * 1.35) / len), P[1] * (1 - (L * 1.35) / len)]
      blade(g, from, to, w)
    }
  },
  'monk-enso': (g, { d, w, rand, edge }) => {
    // энсо — незамкнутый круг одним мазком туши: густое начало, сухой рваный конец
    const r = inradius(edge) * 0.82
    const a0 = Math.PI * 0.62 + (rand() - 0.5) * 0.6
    const sweep = Math.PI * 1.82
    const n = 90
    const wob = rand() * 10
    const outer: P2[] = []
    const inner: P2[] = []
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const a = a0 - t * sweep
      const rr = r * (1 + 0.025 * Math.sin(t * 5 + wob))
      // толстое начало, к концу кисть сохнет
      const ww = w * 3.2 * (1 - 0.7 * t) * (1 + 0.12 * Math.sin(t * 9 + wob)) * Math.min(1, t * 12 + 0.25)
      outer.push([Math.cos(a) * (rr + ww), Math.sin(a) * (rr + ww)])
      inner.push([Math.cos(a) * (rr - ww), Math.sin(a) * (rr - ww)])
    }
    g.beginPath()
    ;[...outer, ...inner.reverse()].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.closePath()
    g.fill()
    // сухие волоски на хвосте мазка
    g.save()
    g.lineWidth = w * 0.35
    for (let k = 0; k < 3 + d; k++) {
      const off = (rand() - 0.5) * w * 2.4
      const t0 = 0.72 + rand() * 0.12
      const t1 = Math.min(1.02, t0 + 0.12 + rand() * 0.12)
      g.beginPath()
      g.arc(0, 0, r + off, a0 - t0 * sweep, a0 - t1 * sweep, true)
      g.stroke()
    }
    g.restore()
  },
  'warlock-eyes': (g, { d, w, edge }) => {
    // глаз у каждого угла: веки, радужка, вертикальный зрачок и лучи над глазом
    for (const P of edge) {
      const len = Math.hypot(P[0], P[1]) || 1
      const s = Math.min(0.42, len * 0.26) * (0.75 + d * 0.12)
      const q = 1 - (s * 1.25) / len
      g.save()
      g.translate(P[0] * q, P[1] * q)
      // глаз смотрит к центру: его «верх» — от центра наружу
      g.rotate(Math.atan2(P[1], P[0]) - Math.PI / 2)
      const hw = s * 0.62
      const hh = s * 0.3
      g.beginPath()
      g.moveTo(-hw, 0)
      g.quadraticCurveTo(0, hh * 2, hw, 0)
      g.quadraticCurveTo(0, -hh * 2, -hw, 0)
      g.closePath()
      g.lineWidth = w * 0.9
      g.stroke()
      g.lineWidth = w * 0.6
      g.beginPath()
      g.arc(0, 0, hh * 0.85, 0, Math.PI * 2)
      g.stroke()
      g.beginPath()
      g.ellipse(0, 0, hh * 0.18, hh * 0.78, 0, 0, Math.PI * 2)
      g.fill()
      // лучи над веком
      g.lineWidth = w * 0.5
      for (let k = -2; k <= 2; k++) {
        const a = Math.PI / 2 + k * 0.38
        g.beginPath()
        g.moveTo(Math.cos(a) * hh * 1.5, Math.sin(a) * hh * 1.5)
        g.lineTo(Math.cos(a) * hh * (2.1 + (k % 2 ? 0 : 0.35)), Math.sin(a) * hh * (2.1 + (k % 2 ? 0 : 0.35)))
        g.stroke()
      }
      g.restore()
    }
  },
  'fighter-rivets': (g, { d, w, edge }) => {
    // броневая пластина: двойная рамка по краю и заклёпки вдоль неё
    const plate = insetPoly(edge, 0.1)
    g.lineWidth = w
    outline(g, plate)
    g.lineWidth = w * 0.45
    outline(g, insetPoly(plate, w * 3))
    const per = 1 + d
    const rv = w * 1.6
    for (let i = 0; i < plate.length; i++) {
      const A = plate[i]
      const B = plate[(i + 1) % plate.length]
      for (let k = 0; k <= per; k++) {
        const t = (k + 0.5) / (per + 1)
        g.beginPath()
        g.arc(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, rv, 0, Math.PI * 2)
        g.fill()
      }
      g.beginPath()
      g.arc(A[0], A[1], rv * 1.25, 0, Math.PI * 2)
      g.fill()
    }
  },
  'blades-cross': (g, { d, w, edge }) => {
    // два клинка крест-накрест за числом; плотность — длина
    const L = inradius(edge) * (1.25 + d * 0.15)
    for (const sgn of [1, -1]) {
      const c = Math.cos(Math.PI / 4)
      const from: P2 = [(-sgn * c * L) / 2, (-c * L) / 2]
      const to: P2 = [(sgn * c * L) / 2, (c * L) / 2]
      blade(g, from, to, w)
    }
  },
  'fighter-shield': (g, { d, w, edge }) => {
    // щит вокруг числа: плотность 1 — залитое поле, 2 и больше — кайма и шеврон
    const r = inradius(edge) * 0.9
    const hw = r * 0.78
    const top = r * 0.72
    const bot = -r * 0.98
    const shield = () => {
      g.beginPath()
      g.moveTo(-hw, top)
      g.lineTo(hw, top)
      g.lineTo(hw, top - r * 0.62)
      g.bezierCurveTo(hw, bot * 0.35, hw * 0.55, bot * 0.75, 0, bot)
      g.bezierCurveTo(-hw * 0.55, bot * 0.75, -hw, bot * 0.35, -hw, top - r * 0.62)
      g.closePath()
    }
    shield()
    if (d <= 1) {
      g.fill()
      return
    }
    g.stroke()
    // внутренняя кайма
    g.save()
    g.lineWidth = w * 0.45
    g.translate(0, (top + bot) * 0.04)
    g.scale(0.86, 0.88)
    shield()
    g.stroke()
    g.restore()
    // заклёпки по верхнему краю
    for (const x of [-hw * 0.7, 0, hw * 0.7]) {
      g.beginPath()
      g.arc(x, top - w * 2.2, w * 0.9, 0, Math.PI * 2)
      g.fill()
    }
  },
  'monk-waves': (g, { d, edge }) => {
    // волны сэйгайха: ряд полукругов из концентрических дуг вдоль нижнего края грани
    const lo = Math.min(...edge.map((p) => p[1]))
    const xs = edge.map((p) => p[0])
    const span = Math.max(...xs) - Math.min(...xs)
    const rr = span / (4 + d * 2)
    for (let x = -span / 2 + rr; x <= span / 2 + rr * 0.5; x += rr * 2) {
      for (let k = 3; k >= 1; k--) {
        g.beginPath()
        g.arc(x, lo, (rr * k) / 3, 0, Math.PI)
        g.stroke()
      }
    }
  },
  'monk-seal': (g, { d, rand, edge }) => {
    // печать мастера: квадрат у нижнего правого угла грани; знак — прорези в заливке (evenodd),
    // сквозь них видно то, что под печатью
    const r = inradius(edge)
    const s = r * 0.17 * (0.8 + d * 0.1)
    const dir: P2 = [0.72, -0.69]
    const best = edge.reduce((a, b) => (a[0] * dir[0] + a[1] * dir[1] > b[0] * dir[0] + b[1] * dir[1] ? a : b))
    const bl = Math.hypot(best[0], best[1]) || 1
    g.save()
    g.translate(best[0] * (1 - (s * 2.6) / bl), best[1] * (1 - (s * 2.6) / bl))
    g.rotate(-0.06 + (rand() - 0.5) * 0.08)
    const p = new Path2D()
    const box = (x0: number, y0: number, x1: number, y1: number) => p.rect(x0 * s, y0 * s, (x1 - x0) * s, (y1 - y0) * s)
    box(-1, -1, 1, 1)
    // рамка внутри печати: два вложенных квадрата дают пустую полосу
    box(-0.8, -0.8, 0.8, 0.8)
    box(-0.66, -0.66, 0.66, 0.66)
    // знак: три черты и две стойки между ними, не пересекаются
    box(-0.42, 0.34, 0.42, 0.46)
    box(-0.42, -0.06, 0.42, 0.06)
    box(-0.42, -0.46, 0.42, -0.34)
    box(-0.06, 0.06, 0.06, 0.34)
    box(-0.06, -0.34, 0.06, -0.06)
    g.fill(p, 'evenodd')
    g.restore()
  },
  'artificer-gear': (g, { d, edge }) => {
    // шестерня за числом: зубчатый обод, середина пустая (evenodd) — число читается
    const r = inradius(edge) * 0.78
    const teeth = 10 + d * 2
    const p = new Path2D()
    for (let i = 0; i <= teeth * 4; i++) {
      const a = (i / (teeth * 4)) * Math.PI * 2
      const k = i % 4
      const rr = k === 1 || k === 2 ? r : r * 0.86
      const x = Math.cos(a) * rr
      const y = Math.sin(a) * rr
      if (i) p.lineTo(x, y)
      else p.moveTo(x, y)
    }
    p.closePath()
    p.arc(0, 0, r * 0.7, 0, Math.PI * 2)
    p.closePath()
    g.fill(p, 'evenodd')
  },
  'monk-wheel': (g, { w, edge }) => {
    // колесо дхармы: обод, ступица, восемь спиц, острия спиц за ободом
    const r = inradius(edge) * 0.6
    const spokes = 8
    g.beginPath()
    g.arc(0, 0, r, 0, Math.PI * 2)
    g.stroke()
    g.beginPath()
    g.arc(0, 0, r * 0.82, 0, Math.PI * 2)
    g.lineWidth = w * 0.5
    g.stroke()
    g.lineWidth = w
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2 + Math.PI / spokes
      const c = Math.cos(a)
      const s = Math.sin(a)
      g.beginPath()
      g.moveTo(c * r * 0.2, s * r * 0.2)
      g.lineTo(c * r * 0.82, s * r * 0.82)
      g.stroke()
      // остриё спицы за ободом — лепесток-наконечник
      const px = -s
      const py = c
      g.beginPath()
      g.moveTo(c * r + px * w * 1.4, s * r + py * w * 1.4)
      g.lineTo(c * (r + w * 4), s * (r + w * 4))
      g.lineTo(c * r - px * w * 1.4, s * r - py * w * 1.4)
      g.closePath()
      g.fill()
    }
    g.beginPath()
    g.arc(0, 0, r * 0.2, 0, Math.PI * 2)
    g.arc(0, 0, r * 0.09, 0, Math.PI * 2, true)
    g.fill()
  },
  'hunter-moon': (g, { d, w, rand, edge }) => {
    // кровавый полумесяц под числом: толстый снизу серп, с его нижнего края стекают капли
    const ri = inradius(edge)
    const R = ri * 0.8
    const p = new Path2D()
    p.arc(0, 0, R, 0, Math.PI * 2)
    p.closePath()
    p.moveTo(R * 0.82, R * 0.26)
    p.arc(0, R * 0.26, R * 0.82, 0, Math.PI * 2)
    p.closePath()
    g.fill(p, 'evenodd')
    const drips = 1 + d
    for (let i = 0; i < drips; i++) {
      const x = ((i + 0.5) / drips - 0.5) * R * 0.9 + (rand() - 0.5) * R * 0.12
      const top = -Math.sqrt(Math.max(0, R * R - x * x)) + w * 0.5
      const len = R * (0.08 + rand() * 0.12)
      const ww = Math.max(w * 0.9, R * 0.06)
      g.beginPath()
      g.moveTo(x - ww, top + ww)
      g.quadraticCurveTo(x - ww * 0.6, top - len * 0.5, x - ww * 0.45, top - len)
      g.lineTo(x + ww * 0.45, top - len)
      g.quadraticCurveTo(x + ww * 0.6, top - len * 0.5, x + ww, top + ww)
      g.closePath()
      g.fill()
      g.beginPath()
      g.arc(x, top - len, ww * 1.15, 0, Math.PI * 2)
      g.fill()
    }
  },
  'alch-sigil': (g, { d, w, edge }) => {
    // алхимический круг: двойное кольцо, на нём четыре знака стихий (огонь, вода, воздух, земля), между ними точки
    const ri = inradius(edge)
    const R = ri * 0.76
    const s = R * 0.2
    // кольца с разрывами там, где стоят знаки
    for (const [rr, lw] of [
      [R, w],
      [R * 0.88, w * 0.5],
    ] as const) {
      const gg = Math.asin(Math.min(1, (s * 1.05) / rr))
      g.lineWidth = lw
      for (let q = 0; q < 4; q++) {
        g.beginPath()
        g.arc(0, 0, rr, (q * Math.PI) / 2 + gg, ((q + 1) * Math.PI) / 2 - gg)
        g.stroke()
      }
    }
    const glyphs: [number, boolean, boolean][] = [
      [Math.PI / 2, true, false],
      [0, true, true],
      [-Math.PI / 2, false, false],
      [Math.PI, false, true],
    ]
    for (const [a, up, bar] of glyphs) {
      const cx = Math.cos(a) * R
      const cy = Math.sin(a) * R
      const k = up ? 1 : -1
      const tri: P2[] = [
        [cx, cy + k * s],
        [cx - s * 0.87, cy - k * s * 0.5],
        [cx + s * 0.87, cy - k * s * 0.5],
      ]
      g.lineWidth = w * 0.8
      g.beginPath()
      tri.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
      g.closePath()
      g.stroke()
      if (bar) {
        g.beginPath()
        g.moveTo(cx - s * 0.75, cy + k * s * 0.1)
        g.lineTo(cx + s * 0.75, cy + k * s * 0.1)
        g.stroke()
      }
    }
    for (let i = 0; i < 4 * d; i++) {
      const a = Math.PI / 4 + (i / (4 * d)) * Math.PI * 2
      if (d > 1 && i % d !== Math.floor(d / 2)) continue
      g.beginPath()
      g.arc(Math.cos(a) * R, Math.sin(a) * R, w * 1.3, 0, Math.PI * 2)
      g.fill()
    }
  },
  'soul-flames': (g, { d, edge }) => {
    // венец холодных огоньков вокруг числа: капли пламени смотрят наружу, кончики загнуты в одну сторону
    const ri = inradius(edge)
    const R = ri * 0.66
    const n = 5 + d * 2
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.PI / 2
      const s = ri * (0.24 + (i % 2 ? 0 : 0.07))
      g.save()
      g.translate(Math.cos(a) * R, Math.sin(a) * R)
      g.rotate(a - Math.PI / 2)
      const b = s * 0.42
      g.beginPath()
      g.moveTo(s * 0.28, s * 1.05)
      g.bezierCurveTo(s * 0.05, s * 0.7, b * 1.2, s * 0.45, b, 0)
      g.arc(0, 0, b, 0, Math.PI, true)
      g.bezierCurveTo(-b, s * 0.5, s * 0.2, s * 0.6, s * 0.28, s * 1.05)
      g.closePath()
      // сердцевина пустая — огонёк светится краем
      g.moveTo(b * 0.45, 0)
      g.arc(0, 0, b * 0.45, 0, Math.PI * 2)
      g.closePath()
      g.fill('evenodd')
      g.restore()
    }
  },
}
