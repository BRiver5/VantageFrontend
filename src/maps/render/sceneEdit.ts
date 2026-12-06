/** Редактор сцены: выбранные сплайны (ось и ширина), опорные точки, касательные, рамки объектов, кисть. */
import type { SceneEditOverlay, View } from './types'

export function drawSceneEdit(ctx: CanvasRenderingContext2D, ov: SceneEditOverlay, v: View) {
  ctx.save()
  const px = 1 / v.k
  for (const l of ov.lines) {
    if (l.poly.length < 2) continue
    ctx.beginPath()
    l.poly.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
    if (l.closed) ctx.closePath()
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.strokeStyle = l.hot ? 'rgba(120, 200, 255, 0.28)' : 'rgba(255, 242, 196, 0.16)'
    ctx.lineWidth = Math.max(2 * px, l.width)
    ctx.stroke()
    ctx.strokeStyle = l.hot ? '#78c8ff' : '#fff2c4'
    ctx.lineWidth = 2 * px
    ctx.setLineDash(l.hot ? [] : [6 * px, 4 * px])
    ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.strokeStyle = 'rgba(255, 180, 90, 0.9)'
  ctx.lineWidth = 1.5 * px
  for (const h of ov.handles) {
    ctx.beginPath()
    ctx.moveTo(h.from.x, h.from.y)
    ctx.lineTo(h.to.x, h.to.y)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(h.to.x, h.to.y, 4 * px, 0, Math.PI * 2)
    ctx.fillStyle = '#ffb45a'
    ctx.fill()
  }
  for (const pt of ov.points) {
    ctx.beginPath()
    ctx.rect(pt.p.x - 5 * px, pt.p.y - 5 * px, 10 * px, 10 * px)
    ctx.fillStyle = pt.hot ? '#78c8ff' : '#fff'
    ctx.fill()
    ctx.strokeStyle = '#1b1612'
    ctx.lineWidth = 1.5 * px
    ctx.stroke()
  }
  ctx.strokeStyle = '#78c8ff'
  ctx.lineWidth = 2 * px
  ctx.setLineDash([6 * px, 4 * px])
  for (const f of ov.frames) {
    ctx.save()
    ctx.translate(f.x, f.y)
    ctx.rotate((f.rotation * Math.PI) / 180)
    ctx.strokeRect(-f.w / 2, -f.h / 2, f.w, f.h)
    ctx.restore()
  }
  ctx.setLineDash([])
  // ручка поворота: стебель от верхнего края и кружок
  for (const f of ov.frames) {
    if (!f.rotate) continue
    const { handle: h, base: b } = f.rotate
    ctx.beginPath()
    ctx.moveTo(b.x, b.y)
    ctx.lineTo(h.x, h.y)
    ctx.strokeStyle = '#78c8ff'
    ctx.lineWidth = 1.5 * px
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(h.x, h.y, 6 * px, 0, Math.PI * 2)
    ctx.fillStyle = '#fff'
    ctx.fill()
    ctx.strokeStyle = '#1b1612'
    ctx.stroke()
  }
  // вырезанные куски стен: пунктир по оси и зелёный плюс посередине
  for (const c of ov.cuts ?? []) {
    ctx.strokeStyle = 'rgba(160, 235, 150, 0.85)'
    ctx.lineWidth = 2 * px
    ctx.setLineDash([7 * px, 5 * px])
    for (const poly of c.polys) {
      ctx.beginPath()
      poly.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
      ctx.stroke()
    }
    ctx.setLineDash([])
    const r = (c.hot ? 10 : 8.5) * px
    ctx.beginPath()
    ctx.arc(c.plus.x, c.plus.y, r, 0, Math.PI * 2)
    ctx.fillStyle = c.hot ? '#5fd35a' : '#3fae3d'
    ctx.fill()
    ctx.strokeStyle = '#10240f'
    ctx.lineWidth = 1.5 * px
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(c.plus.x - r * 0.5, c.plus.y)
    ctx.lineTo(c.plus.x + r * 0.5, c.plus.y)
    ctx.moveTo(c.plus.x, c.plus.y - r * 0.5)
    ctx.lineTo(c.plus.x, c.plus.y + r * 0.5)
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 2 * px
    ctx.stroke()
  }
  // кусок под курсором: красная подсветка во всю толщину
  if (ov.danger) {
    for (const poly of ov.danger.polys) {
      ctx.beginPath()
      poly.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
      ctx.lineCap = 'butt'
      ctx.lineJoin = 'miter'
      ctx.strokeStyle = 'rgba(230, 60, 50, 0.45)'
      ctx.lineWidth = Math.max(4 * px, ov.danger.width + 4 * px)
      ctx.stroke()
      ctx.strokeStyle = '#ff5a4a'
      ctx.lineWidth = 2 * px
      ctx.stroke()
    }
  }
  // точки пересечения: ромбики
  for (const q of ov.crossings ?? []) {
    const r = 5 * px
    ctx.beginPath()
    ctx.moveTo(q.x, q.y - r)
    ctx.lineTo(q.x + r, q.y)
    ctx.lineTo(q.x, q.y + r)
    ctx.lineTo(q.x - r, q.y)
    ctx.closePath()
    ctx.fillStyle = '#f5d06a'
    ctx.fill()
    ctx.strokeStyle = '#2a1d10'
    ctx.lineWidth = 1.5 * px
    ctx.stroke()
  }
  if (ov.cursor) {
    ctx.beginPath()
    ctx.arc(ov.cursor.p.x, ov.cursor.p.y, ov.cursor.r, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
    ctx.lineWidth = 2 * px
    ctx.stroke()
  }
  ctx.restore()
}
