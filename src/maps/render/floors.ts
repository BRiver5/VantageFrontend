/** Соседние этажи: стрелки лестниц и высота бойцов, которых видно через проём */
import type { MapGrid, MapToken, Pt } from '../types'
import type { StairMark } from './types'

const PLATE = 'rgba(12, 8, 5, 0.88)'

function pill(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string) {
  ctx.font = `700 ${size}px Inter, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const w = ctx.measureText(text).width + size
  const h = size * 1.5
  ctx.fillStyle = PLATE
  ctx.strokeStyle = color
  ctx.lineWidth = size * 0.1
  ctx.beginPath()
  ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = color
  ctx.fillText(text, x, y + size * 0.06)
}

/** где лестница и куда ведёт: круг со стрелкой и название этажа. Выходы с карты — голубые, чтобы не путать с лестницами */
export function drawStairs(ctx: CanvasRenderingContext2D, marks: readonly StairMark[], g: MapGrid) {
  const r = g.cell_px * 0.27
  for (const { at, up, label, exit } of marks) {
    const color = exit == null ? '#f5d06a' : '#9fd0ff'
    ctx.save()
    ctx.fillStyle = PLATE
    ctx.strokeStyle = color
    ctx.lineWidth = r * 0.14
    ctx.beginPath()
    ctx.arc(at.x, at.y, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.lineWidth = r * 0.24
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.save()
    ctx.translate(at.x, at.y)
    ctx.rotate(((exit ?? (up ? 0 : 180)) * Math.PI) / 180)
    ctx.beginPath()
    ctx.moveTo(0, r * 0.5)
    ctx.lineTo(0, -r * 0.5)
    ctx.moveTo(-r * 0.42, -r * 0.08)
    ctx.lineTo(0, -r * 0.5)
    ctx.lineTo(r * 0.42, -r * 0.08)
    ctx.stroke()
    ctx.restore()
    pill(ctx, label, at.x, at.y + r * 1.75, g.cell_px * 0.17, color)
    ctx.restore()
  }
}

/** высота бойца другого этажа — плашка над жетоном */
export function drawHeights(ctx: CanvasRenderingContext2D, tokens: readonly MapToken[], pos: ReadonlyMap<string, Pt>, g: MapGrid) {
  ctx.save()
  for (const t of tokens) {
    const p = pos.get(t.id)
    if (p) pill(ctx, `${t.elevation_ft ?? 0} фт`, p.x, p.y - (t.size * g.cell_px) / 2, g.cell_px * 0.19, '#9fd0ff')
  }
  ctx.restore()
}
