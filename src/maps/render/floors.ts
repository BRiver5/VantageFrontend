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

/** где лестница и куда ведёт: круг со стрелкой вверх или вниз и название этажа */
export function drawStairs(ctx: CanvasRenderingContext2D, marks: readonly StairMark[], g: MapGrid) {
  const r = g.cell_px * 0.27
  for (const { at, up, label } of marks) {
    const d = up ? -1 : 1
    ctx.save()
    ctx.fillStyle = PLATE
    ctx.strokeStyle = '#f5d06a'
    ctx.lineWidth = r * 0.14
    ctx.beginPath()
    ctx.arc(at.x, at.y, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.lineWidth = r * 0.24
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(at.x, at.y - d * r * 0.5)
    ctx.lineTo(at.x, at.y + d * r * 0.5)
    ctx.moveTo(at.x - r * 0.42, at.y + d * r * 0.08)
    ctx.lineTo(at.x, at.y + d * r * 0.5)
    ctx.lineTo(at.x + r * 0.42, at.y + d * r * 0.08)
    ctx.stroke()
    pill(ctx, label, at.x, at.y + r * 1.75, g.cell_px * 0.17, '#f5d06a')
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
