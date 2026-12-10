/**
 * Значки на карте мира: горы, деревья, ели, болотные кочки, дюны. Расставляются по сетке со
 * случайным сдвигом в каждой клетке; случайность зависит только от клетки и seed, поэтому при
 * перерисовке куска карты значки не прыгают.
 */
import { cellRandom } from './masks'
import type { Biomes, MapStyle } from './terrainGL'

interface Box {
  x0: number
  y0: number
  x1: number
  y1: number
}

interface Glyph {
  y: number
  draw: () => void
}

const INK = '#3a2a1a'
/** самый большой значок выходит за свою клетку не дальше этого */
const MARGIN = 48

/** Перерисовать значки в области карты (или на всей карте) */
export function drawGlyphs(ctx: CanvasRenderingContext2D, bio: Biomes, style: MapStyle, seed: number, area?: Box) {
  const W = ctx.canvas.width
  const H = ctx.canvas.height
  const box = area ?? { x0: 0, y0: 0, x1: W, y1: H }
  ctx.save()
  ctx.beginPath()
  ctx.rect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0)
  ctx.clip()
  ctx.clearRect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0)
  const list: Glyph[] = []
  const parch = style === 'parchment'

  scan(box, 30, seed + 1, (x, y, r) => {
    const d = bio.at('desert', x, y)
    if (d + (r[2] - 0.5) * 0.3 < 0.55 || bio.at('mountain', x, y) > 0.3 || bio.at('land', x, y) < 0.9) return
    list.push({ y: y - 30, draw: () => dune(ctx, x, y, 9 + r[3] * 7, parch) })
  })
  scan(box, 17, seed + 2, (x, y, r) => {
    const s = bio.at('swamp', x, y)
    if (s + (r[2] - 0.5) * 0.3 < 0.55 || bio.at('land', x, y) < 0.9 || bio.at('forest', x, y) > 0.6) return
    list.push({ y: y - 20, draw: () => tuft(ctx, x, y, 4 + r[3] * 3, parch) })
  })
  scan(box, 9, seed + 3, (x, y, r) => {
    const f = bio.at('forest', x, y)
    if (f + (r[2] - 0.5) * 0.35 < 0.55 || bio.at('land', x, y) < 0.95 || bio.at('mountain', x, y) > 0.35) return
    // опушка редеет: на краю леса деревья пропускаем чаще
    if (f < 0.85 && r[4] > f) return
    if (parch && r[7] < 0.3) return
    const conifer = bio.at('snow', x, y) > 0.3 || r[5] < 0.12
    const size = 3.4 + r[3] * 1.8
    list.push({
      y,
      draw: () => (conifer ? fir(ctx, x, y, size, r[6], parch) : tree(ctx, x, y, size, r[6], parch)),
    })
  })
  scan(box, 30, seed + 4, (x, y, r) => {
    const m = bio.at('mountain', x, y)
    if (m + (r[2] - 0.5) * 0.3 < 0.45 || bio.at('land', x, y) < 0.95) return
    // в сердце хребта горы гуще и выше, к краям — редкие предгорья
    if (r[5] > 0.3 + 0.7 * m) return
    const size = (11 + 15 * Math.pow(Math.min(1, m), 1.3)) * (0.8 + r[3] * 0.45)
    const snowy = bio.at('snow', x, y) > 0.3 || size > 24
    list.push({
      y,
      draw: () => mountain(ctx, x, y, size, r[4], r[6], snowy, parch),
    })
  })

  list.sort((a, b) => a.y - b.y)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  for (const g of list) g.draw()
  ctx.restore()
}

/** Обойти клетки сетки, чьи значки могут попасть в область; r — 8 случайных чисел клетки */
function scan(box: Box, step: number, seed: number, fn: (x: number, y: number, r: number[]) => void) {
  const i0 = Math.floor((box.x0 - MARGIN) / step)
  const i1 = Math.ceil((box.x1 + MARGIN) / step)
  const j0 = Math.floor((box.y0 - MARGIN) / step)
  const j1 = Math.ceil((box.y1 + MARGIN) / step)
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const r = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => cellRandom(i, j, seed * 31 + k))
      // нечётные ряды сдвинуты на полклетки — сетка не читается
      const x = (i + (j & 1 ? 0.5 : 0) + (r[0] - 0.5) * 0.8) * step
      const y = (j + (r[1] - 0.5) * 0.8) * step
      fn(x, y, r)
    }
  }
}

function mountain(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, ra: number, rb: number, snowy: boolean, parch: boolean) {
  const w = s * (0.7 + ra * 0.35)
  const px = x + (rb - 0.5) * s * 0.4
  const py = y - s
  const lx = x - w
  const rx = x + w * (0.85 + rb * 0.3)
  const mid = px + (x - px) * 0.4 + w * 0.12
  // склоны чуть выгнуты — так значок похож на рисунок пером, а не на треугольник
  const left = () => {
    ctx.moveTo(lx, y)
    ctx.quadraticCurveTo(lx + (px - lx) * 0.55, py + (y - py) * 0.3, px, py)
  }
  const right = () => ctx.quadraticCurveTo(px + (rx - px) * 0.35, py + (y - py) * 0.45, rx, y)
  // освещённый склон (свет слева сверху)
  ctx.beginPath()
  left()
  ctx.lineTo(mid, y)
  ctx.closePath()
  ctx.fillStyle = parch ? '#f1e7cb' : '#d6c9a8'
  ctx.fill()
  // теневой склон
  ctx.beginPath()
  ctx.moveTo(px, py)
  right()
  ctx.lineTo(mid, y)
  ctx.closePath()
  ctx.fillStyle = parch ? '#e2d4b0' : '#9c8a6b'
  ctx.fill()
  // штрихи в тени — от хребта вниз
  ctx.save()
  ctx.clip()
  ctx.strokeStyle = parch ? 'rgba(58,42,26,.6)' : 'rgba(60,46,30,.35)'
  ctx.lineWidth = parch ? 0.8 : 0.7
  ctx.beginPath()
  const n = Math.max(3, Math.round(s / 4))
  for (let k = 1; k <= n; k++) {
    const t = k / (n + 1)
    const sx = px + (rx - px) * t * 0.55
    const sy = py + (y - py) * t * 0.55
    ctx.moveTo(sx, sy)
    ctx.lineTo(sx - s * 0.12, sy + s * (0.35 + t * 0.2))
  }
  ctx.stroke()
  ctx.restore()
  if (snowy) {
    const t = 0.3
    ctx.beginPath()
    ctx.moveTo(px + (lx - px) * t, py + (y - py) * t)
    ctx.lineTo(px, py)
    ctx.lineTo(px + (rx - px) * t * 0.9, py + (y - py) * t)
    ctx.lineTo(px + (mid - px) * t, py + (y - py) * t * 0.7)
    ctx.lineTo(px + (lx - px) * t * 0.45, py + (y - py) * t * 1.15)
    ctx.closePath()
    ctx.fillStyle = parch ? '#fbf6e8' : '#f4f5f3'
    ctx.fill()
  }
  // контур: два склона и хребет, без основания — горы сливаются в цепь
  ctx.beginPath()
  left()
  right()
  ctx.moveTo(px, py)
  ctx.quadraticCurveTo(px + (mid - px) * 0.3, py + (y - py) * 0.55, mid, y - s * 0.04)
  ctx.strokeStyle = parch ? INK : '#3b3024'
  ctx.lineWidth = parch ? 1.2 : 1.1
  ctx.stroke()
}

function tree(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, tone: number, parch: boolean) {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x, y - r * 0.9)
  ctx.strokeStyle = parch ? INK : '#3a2a1a'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(x, y - r * 1.5, r, 0, Math.PI * 2)
  if (parch) {
    ctx.fillStyle = '#ece0bf'
    ctx.fill()
  } else {
    const g = 0.85 + tone * 0.3
    ctx.fillStyle = `rgb(${Math.round(70 * g)},${Math.round(112 * g)},${Math.round(52 * g)})`
    ctx.fill()
    // тень справа снизу
    ctx.beginPath()
    ctx.arc(x + r * 0.25, y - r * 1.3, r * 0.75, -0.2, Math.PI * 0.9)
    ctx.fillStyle = 'rgba(25,45,20,.45)'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(x, y - r * 1.5, r, 0, Math.PI * 2)
  }
  ctx.strokeStyle = parch ? INK : '#22331a'
  ctx.lineWidth = parch ? 0.9 : 0.8
  ctx.stroke()
}

function fir(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, tone: number, parch: boolean) {
  const h = r * 3.2
  ctx.beginPath()
  ctx.moveTo(x, y - h)
  ctx.lineTo(x + r * 1.05, y - r * 0.5)
  ctx.lineTo(x - r * 1.05, y - r * 0.5)
  ctx.closePath()
  if (parch) ctx.fillStyle = '#ece0bf'
  else {
    const g = 0.85 + tone * 0.3
    ctx.fillStyle = `rgb(${Math.round(48 * g)},${Math.round(86 * g)},${Math.round(60 * g)})`
  }
  ctx.fill()
  ctx.strokeStyle = parch ? INK : '#1e2e1c'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x, y - r * 0.5)
  ctx.lineTo(x, y)
  ctx.stroke()
}

function tuft(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, parch: boolean) {
  ctx.strokeStyle = parch ? 'rgba(58,42,26,.8)' : 'rgba(38,52,32,.85)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(x - s * 0.6, y - s)
  ctx.lineTo(x - s * 0.2, y)
  ctx.moveTo(x, y - s * 1.25)
  ctx.lineTo(x, y)
  ctx.moveTo(x + s * 0.6, y - s)
  ctx.lineTo(x + s * 0.2, y)
  // вода под кочкой
  ctx.moveTo(x - s * 1.3, y + 1.5)
  ctx.lineTo(x + s * 1.3, y + 1.5)
  ctx.stroke()
}

function dune(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, parch: boolean) {
  ctx.strokeStyle = parch ? 'rgba(58,42,26,.6)' : 'rgba(140,104,56,.85)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x - s, y)
  ctx.quadraticCurveTo(x - s * 0.2, y - s * 0.55, x + s * 0.5, y - s * 0.1)
  ctx.moveTo(x - s * 0.1, y + s * 0.35)
  ctx.quadraticCurveTo(x + s * 0.5, y - s * 0.05, x + s, y + s * 0.3)
  ctx.stroke()
}
