/**
 * Аркана (магический круг, созвездие), стихии (феникс, глаз дракона — рисунки в creatures.ts)
 * и вкрапления камня.
 */
import type { P2 } from '../geom'
import { inradius, sparkle, type PatternDraws } from './draw'
import { drawDragonEye, drawPhoenix } from './creatures'

export const ARCANE: PatternDraws = {
  'arcane-circle': (g, { d, w, rand, edge }) => {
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
  },
  'arcane-stars': (g, { d, w, rand, edge }) => {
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
  },
  'stone-flecks': (g, { R, d, w, rand }) => {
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
  },
  'phoenix-crest': (g, { layer, w, edge }) => {
    drawPhoenix(g, layer, inradius(edge) * 1.02, w)
  },
  'dragon-eye': (g, { rand, edge }) => {
    drawDragonEye(g, inradius(edge), rand)
  },
}
