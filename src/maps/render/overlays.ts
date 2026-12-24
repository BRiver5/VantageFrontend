/** Подсказки поверх карты: досягаемость, путь, черновик, шаблоны наведения (пинги — render/pings.ts) */
import { traceCell } from '../hex'
import type { MapGrid } from '../types'
import type { MapOverlays, View } from './types'

/** досягаемые клетки */
export function drawReach(ctx: CanvasRenderingContext2D, g: MapGrid, reach: Map<string, number>) {
  for (const [key, cost] of reach) {
    const [cc, rr] = key.split(',').map(Number)
    ctx.fillStyle = cost === 0 ? 'rgba(245, 208, 106, 0.18)' : 'rgba(111, 208, 142, 0.16)'
    ctx.beginPath()
    traceCell(ctx, g, cc, rr, 1)
    ctx.fill()
  }
}

/** путь под курсором: линия, кольцо в конце и дистанция */
export function drawPath(ctx: CanvasRenderingContext2D, path: NonNullable<MapOverlays['path']>, v: View, label?: MapOverlays['pathLabel']) {
  const end = path[path.length - 1]
  const tone = label?.over ? '#ff7d63' : '#ffeec2'
  ctx.save()
  ctx.lineCap = ctx.lineJoin = 'round'
  const line = () => {
    ctx.beginPath()
    path.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
    ctx.moveTo(end.x + 12 / v.k, end.y)
    ctx.arc(end.x, end.y, 12 / v.k, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(10, 6, 3, 0.55)'
  ctx.lineWidth = 6 / v.k
  line()
  ctx.strokeStyle = tone
  ctx.lineWidth = 2.5 / v.k
  line()
  if (label) {
    ctx.font = `700 ${14 / v.k}px Inter, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'bottom'
    ctx.lineWidth = 4 / v.k
    ctx.strokeStyle = 'rgba(8, 5, 2, 0.85)'
    ctx.fillStyle = tone
    ctx.strokeText(label.text, end.x, end.y - 17 / v.k)
    ctx.fillText(label.text, end.x, end.y - 17 / v.k)
  }
  ctx.restore()
}

/** черновик стены или зоны в конструкторе */
export function drawDraft(ctx: CanvasRenderingContext2D, draft: NonNullable<MapOverlays['draft']>, closeDraft: boolean | undefined, v: View) {
  ctx.save()
  ctx.strokeStyle = '#fff2c4'
  ctx.lineWidth = 3 / v.k
  ctx.setLineDash([6 / v.k, 4 / v.k])
  ctx.beginPath()
  draft.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
  if (closeDraft) {
    ctx.closePath()
    ctx.fillStyle = 'rgba(255, 210, 120, 0.12)'
    ctx.fill()
  }
  ctx.stroke()
  ctx.restore()
}

/** чужие шаблоны */
export function drawGhosts(ctx: CanvasRenderingContext2D, ghosts: NonNullable<MapOverlays['ghosts']>, v: View) {
  for (const gh of ghosts) {
    if (!gh.polygon.length || gh.volume) continue
    ctx.save()
    ctx.globalAlpha = 0.5
    ctx.fillStyle = `${gh.color}22`
    ctx.strokeStyle = gh.color
    ctx.setLineDash([5 / v.k, 5 / v.k])
    ctx.lineWidth = 1.5 / v.k
    ctx.beginPath()
    gh.polygon.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
}

/** наведение: задетые клетки, затем фигура */
export function drawAim(ctx: CanvasRenderingContext2D, aim: NonNullable<MapOverlays['aim']>, v: View, g?: MapGrid) {
  ctx.save()
  if (g && aim.cells?.length) {
    ctx.fillStyle = aim.ok ? `${aim.color}26` : 'rgba(200, 60, 40, 0.12)'
    ctx.beginPath()
    for (const [cc, rr] of aim.cells) traceCell(ctx, g, cc, rr, 1)
    ctx.fill()
  }
  ctx.fillStyle = aim.ok ? `${aim.color}33` : 'rgba(200, 60, 40, 0.18)'
  ctx.strokeStyle = aim.ok ? aim.color : '#e5484d'
  ctx.lineWidth = 2.5 / v.k
  ctx.beginPath()
  aim.polygon.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  if (aim.origin) {
    ctx.fillStyle = aim.color
    ctx.beginPath()
    ctx.arc(aim.origin.x, aim.origin.y, 4 / v.k, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}
