/** Состояния значками по правому краю жетона: до трёх, дальше «+N». Рисунки — белый силуэт на чёрном */
import type { MapGrid, MapToken, Pt } from '../types'
import type { ImgFn, View } from './types'

const MAX = 3

export function drawBadges(
  ctx: CanvasRenderingContext2D,
  tokens: MapToken[],
  pos: Map<string, Pt>,
  g: MapGrid,
  badges: Record<string, string[]>,
  v: View,
  img: ImgFn,
) {
  for (const t of tokens) {
    const list = badges[t.id]
    const p = pos.get(t.id)
    if (!list?.length || !p) continue
    const R = (t.size * g.cell_px) / 2
    const cy = p.y - Math.min(18, (t.elevation_ft ?? 0) / 2)
    // мельче 9 px на экране не разобрать, крупнее пятой части клетки — закроет лицо
    const r = Math.min(R * 0.42, Math.max(g.cell_px * 0.13, 9 / v.k))
    const shown = list.length > MAX ? list.slice(0, MAX - 1) : list
    const n = shown.length + (list.length > shown.length ? 1 : 0)
    for (let i = 0; i < n; i++) {
      const a = ((i - (n - 1) / 2) * 2.15 * r) / R - 0.35
      const x = p.x + Math.cos(a) * R
      const y = cy + Math.sin(a) * R
      ctx.save()
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fillStyle = '#0c0806'
      ctx.fill()
      const im = i < shown.length ? img(shown[i]) : null
      if (im) {
        ctx.save()
        ctx.clip()
        ctx.globalCompositeOperation = 'screen'
        ctx.drawImage(im, x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6)
        ctx.restore()
      } else if (i >= shown.length) {
        ctx.fillStyle = '#f1e3c4'
        ctx.font = `700 ${r * 1.1}px Inter, sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(`+${list.length - shown.length}`, x, y)
      }
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.strokeStyle = '#8f6f42'
      ctx.lineWidth = r * 0.14
      ctx.stroke()
      ctx.restore()
    }
  }
}
