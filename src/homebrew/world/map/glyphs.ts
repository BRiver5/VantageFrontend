/**
 * Значки на карте мира: деревья, ели, болотные кочки, дюны (горы — рельефом в шейдере, без значков). Расставляются по сетке со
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
