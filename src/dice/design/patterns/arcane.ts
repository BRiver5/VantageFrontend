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
  'ruby-orb': (g, { rand, edge }) => {
    drawRubyOrb(g, inradius(edge), rand)
  },
  'ruby-moon': (g, { edge }) => {
    // тонкий полумесяц рогами вправо, как вырезанный в смоле знак
    const R = inradius(edge) * 0.62
    const r2 = R * 0.84
    const dx = R * 0.42
    const x = (R * R - r2 * r2 + dx * dx) / (2 * dx)
    const y = Math.sqrt(Math.max(0, R * R - x * x))
    const a = Math.atan2(y, x)
    g.beginPath()
    g.arc(0, 0, R, a, Math.PI * 2 - a, false)
    g.arc(dx, 0, r2, Math.atan2(-y, x - dx), Math.atan2(y, x - dx), true)
    g.closePath()
    g.fill()
  },
}

/**
 * Звёздная сфера внутри рубина: розовый шар-туманность с лиловой дымкой и мелкими блёстками;
 * полупрозрачная, край размыт и тает в смоле (рисуется на пластинке, которая всегда смотрит на зрителя). y — вверх.
 */
function drawRubyOrb(g: CanvasRenderingContext2D, r: number, rand: () => number) {
  g.save()
  g.beginPath()
  g.arc(0, 0, r, 0, Math.PI * 2)
  g.clip()
  // основа: светлая розовая сердцевина, к краю — малина, у самого края почти прозрачно
  const base = g.createRadialGradient(-r * 0.1, -r * 0.12, 0, 0, 0, r)
  base.addColorStop(0, 'rgba(255, 196, 220, 1)')
  base.addColorStop(0.35, 'rgba(244, 120, 176, 1)')
  base.addColorStop(0.7, 'rgba(196, 52, 128, 0.95)')
  base.addColorStop(0.9, 'rgba(130, 22, 82, 0.75)')
  base.addColorStop(1, 'rgba(90, 8, 50, 0)')
  g.fillStyle = base
  g.fillRect(-r, -r, 2 * r, 2 * r)
  // туманность: лиловая и сиреневая дымка гуще сверху, малиновые пятна снизу
  const clouds = ['rgba(150, 70, 230, ', 'rgba(190, 110, 255, ', 'rgba(235, 70, 160, ', 'rgba(110, 30, 140, ']
  for (let i = 0; i < 60; i++) {
    const a = rand() * Math.PI * 2
    const rr = r * Math.sqrt(rand()) * 0.85
    const x = Math.cos(a) * rr
    const y = Math.sin(a) * rr
    const top = y > 0
    const c = clouds[top ? Math.floor(rand() * 2) : 2 + Math.floor(rand() * 2)]
    const s = r * (0.15 + rand() * 0.3)
    const spot = g.createRadialGradient(x, y, 0, x, y, s)
    spot.addColorStop(0, `${c}${((top ? 0.3 : 0.18) + rand() * 0.2).toFixed(2)})`)
    spot.addColorStop(1, `${c}0)`)
    g.fillStyle = spot
    g.fillRect(x - s, y - s, 2 * s, 2 * s)
  }
  // блёстки: сотни мелких искр, у края реже
  const glitter = ['#ffffff', '#ffe3f0', '#ffb0d8', '#d9b8ff', '#ff7fc0', '#f4ecff']
  for (let i = 0; i < 900; i++) {
    const a = rand() * Math.PI * 2
    const rr = r * Math.sqrt(rand()) * 0.95
    g.globalAlpha = (0.35 + rand() * 0.65) * (1 - (rr / r) ** 4 * 0.7)
    g.fillStyle = glitter[Math.floor(rand() * glitter.length)]
    g.beginPath()
    g.arc(Math.cos(a) * rr, Math.sin(a) * rr, r * (0.003 + rand() ** 3 * 0.014), 0, Math.PI * 2)
    g.fill()
  }
  // несколько звёздочек-вспышек
  g.fillStyle = '#ffffff'
  for (let i = 0; i < 9; i++) {
    const a = rand() * Math.PI * 2
    const rr = r * Math.sqrt(rand()) * 0.8
    g.globalAlpha = 0.6 + rand() * 0.4
    sparkle(g, Math.cos(a) * rr, Math.sin(a) * rr, r * (0.03 + rand() * 0.05))
  }
  g.globalAlpha = 1
  // мягкий блик сверху слева
  const soft = g.createRadialGradient(-r * 0.35, r * 0.42, 0, -r * 0.35, r * 0.42, r * 0.45)
  soft.addColorStop(0, 'rgba(255, 240, 248, 0.4)')
  soft.addColorStop(1, 'rgba(255, 240, 248, 0)')
  g.fillStyle = soft
  g.fillRect(-r, -r, 2 * r, 2 * r)
  // полупрозрачность и размытый край: маска по альфе — в центре сфера наполовину прозрачна,
  // к краю плавно тает в смоле, чёткого контура нет (клетка картинки своя, чужого не стирает)
  const fade = g.createRadialGradient(0, 0, 0, 0, 0, r)
  fade.addColorStop(0, 'rgba(0, 0, 0, 0.85)')
  fade.addColorStop(0.45, 'rgba(0, 0, 0, 0.8)')
  fade.addColorStop(0.7, 'rgba(0, 0, 0, 0.55)')
  fade.addColorStop(0.88, 'rgba(0, 0, 0, 0.2)')
  fade.addColorStop(1, 'rgba(0, 0, 0, 0)')
  g.globalCompositeOperation = 'destination-in'
  g.fillStyle = fade
  g.fillRect(-r, -r, 2 * r, 2 * r)
  g.restore()
}
