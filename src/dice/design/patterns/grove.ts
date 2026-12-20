/**
 * Древесная оправа (набор «Корни древа»): по краю грани — полоса коры, на вершинах — срезы
 * бревна с годичными кольцами, в середине — скруглённая «лужица» под эмаль.
 *
 * Все четыре узора строят одну и ту же геометрию по layer.width (толщина полосы в долях
 * вписанного радиуса грани): кора-металл, тёмные волокна, кольца на срезах и углубление
 * под эмаль ложатся друг на друга точно. Срез стоит центром в вершине: соседние грани рисуют
 * каждая свой сектор, и на кубике вокруг вершины складывается целый торец бревна.
 * Рисуют только краской слоя (fillStyle / strokeStyle и альфа) — в проходах масок и рельефа
 * она подменяется.
 */
import type { P2 } from '../geom'
import { insetPoly } from '../geom'
import { inradius, type Ctx, type PatternDraws } from './draw'

/** Скруглённая середина грани под эмаль: контур с отступом band, углы скруглены */
function pool(g: Ctx, poly: P2[], band: number) {
  const inner = insetPoly(poly, band)
  const n = inner.length
  const mid = (a: P2, b: P2): P2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const shortest = Math.min(...inner.map((p, i) => Math.hypot(inner[(i + 1) % n][0] - p[0], inner[(i + 1) % n][1] - p[1])))
  // радиус скругления не больше вписанного круга середины: иначе на треугольниках дуги
  // перехлёстываются и середина сжимается в щель
  const r = Math.min(shortest * 0.3, inradius(inner) * 0.7)
  const start = mid(inner[n - 1], inner[0])
  g.moveTo(start[0], start[1])
  for (let i = 0; i < n; i++) {
    const next = mid(inner[i], inner[(i + 1) % n])
    g.arcTo(inner[i][0], inner[i][1], next[0], next[1], r)
  }
  g.closePath()
}

/** Полоса коры: грань без середины */
function bandPath(g: Ctx, poly: P2[], band: number) {
  g.beginPath()
  poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.closePath()
  pool(g, poly, band)
}

/** Срезы на вершинах: радиус от толщины полосы */
const knotR = (band: number) => band * 1.35

export const GROVE: PatternDraws = {
  'bark-frame': (g, { poly, w, edge }) => {
    const band = w * inradius(edge)
    bandPath(g, poly, band)
    g.fill('evenodd')
  },
  'bark-pool': (g, { poly, w, edge }) => {
    const band = w * inradius(edge)
    g.beginPath()
    pool(g, poly, band)
    g.fill()
  },
  'bark-grain': (g, { poly, w, d, rand, edge }) => {
    // волокна коры вдоль рёбер: волнистые тёмные линии в полосе, кое-где — сучок-глазок
    const band = w * inradius(edge)
    g.save()
    bandPath(g, poly, band)
    g.clip('evenodd')
    const n = poly.length
    const lines = 3 + d * 2
    g.lineCap = 'round'
    for (let i = 0; i < n; i++) {
      const a = poly[i]
      const b = poly[(i + 1) % n]
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const tx = (b[0] - a[0]) / L
      const ty = (b[1] - a[1]) / L
      // нормаль внутрь грани (контур — против часовой: внутрь — влево)
      const cx = poly.reduce((s, p) => s + p[0], 0) / n
      const cy = poly.reduce((s, p) => s + p[1], 0) / n
      let nx = -ty
      let ny = tx
      if ((cx - a[0]) * nx + (cy - a[1]) * ny < 0) ((nx = -nx), (ny = -ny))
      for (let k = 0; k < lines; k++) {
        const off = band * (0.08 + (0.85 * (k + rand() * 0.6)) / lines)
        const amp = band * (0.03 + rand() * 0.05)
        const freq = 2 + rand() * 4
        const ph = rand() * Math.PI * 2
        const from = -0.1 + rand() * 0.15
        const to = 1.1 - rand() * 0.15
        g.lineWidth = band * (0.035 + rand() * 0.05)
        g.globalAlpha = 0.5 + rand() * 0.5
        g.beginPath()
        for (let s = 0; s <= 40; s++) {
          const t = from + ((to - from) * s) / 40
          const o = off + Math.sin(t * freq * Math.PI + ph) * amp
          const x = a[0] + tx * L * t + nx * o
          const y = a[1] + ty * L * t + ny * o
          if (s) g.lineTo(x, y)
          else g.moveTo(x, y)
        }
        g.stroke()
      }
      // сучок: глазок посреди ребра
      if (rand() < 0.55) {
        const t = 0.3 + rand() * 0.4
        const o = band * (0.35 + rand() * 0.3)
        const x = a[0] + tx * L * t + nx * o
        const y = a[1] + ty * L * t + ny * o
        const ang = Math.atan2(ty, tx)
        g.globalAlpha = 0.85
        g.lineWidth = band * 0.06
        for (const s of [1, 0.55]) {
          g.beginPath()
          g.ellipse(x, y, band * 0.32 * s, band * 0.13 * s, ang, 0, Math.PI * 2)
          g.stroke()
        }
      }
    }
    g.restore()
  },
  'bark-knots': (g, { poly, w, edge }) => {
    // торцы бревна на вершинах
    const r = knotR(w * inradius(edge))
    for (const [x, y] of poly) {
      g.beginPath()
      g.arc(x, y, r, 0, Math.PI * 2)
      g.fill()
    }
  },
  'bark-rings': (g, { poly, w, edge }) => {
    // годичные кольца и закрученная сердцевина на торцах, тёмный ободок коры
    const r = knotR(w * inradius(edge))
    for (const [x, y] of poly) {
      g.lineWidth = r * 0.12
      g.globalAlpha = 0.95
      g.beginPath()
      g.arc(x, y, r * 0.94, 0, Math.PI * 2)
      g.stroke()
      g.lineWidth = r * 0.06
      g.globalAlpha = 0.7
      for (const k of [0.68, 0.46]) {
        g.beginPath()
        g.arc(x, y, r * k, 0, Math.PI * 2)
        g.stroke()
      }
      // сердцевина — короткая спираль
      g.globalAlpha = 0.85
      g.beginPath()
      for (let s = 0; s <= 30; s++) {
        const t = (s / 30) * Math.PI * 3
        const rr = r * 0.05 + (r * 0.22 * s) / 30
        const px = x + Math.cos(t) * rr
        const py = y + Math.sin(t) * rr
        if (s) g.lineTo(px, py)
        else g.moveTo(px, py)
      }
      g.stroke()
    }
    g.globalAlpha = 1
  },
}
