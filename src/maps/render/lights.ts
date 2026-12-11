/** Конструктор: источники света значками; круги радиусов и сектор — только у выбранного */
import type { BattleMap } from '../types'
import type { MapOverlays, View } from './types'
import { OBJECT_LIGHT_PREFIX, objectLight } from '../objectLight'

export function drawLightMarkers(ctx: CanvasRenderingContext2D, m: BattleMap, ov: MapOverlays, v: View) {
  const g = m.grid
  const ppf = g.cell_px / g.feet_per_cell
  // свет объекта (факел, лампа) — без значка; его круги — когда выбран сам объект
  const own = m.objects.filter((o) => o.light && o.id === ov.selected).map(objectLight)
  for (const l of [...m.lights, ...own]) {
    if (!l) continue
    const owned = l.id.startsWith(OBJECT_LIGHT_PREFIX)
    const picked = owned || ov.selected === l.id || !!ov.multi?.includes(l.id)
    ctx.save()
    ctx.globalAlpha = l.enabled ? 1 : 0.4
    const tint = l.negative ? '#8a6cff' : l.color || '#ffd27a'
    ctx.strokeStyle = tint
    if (picked) {
      // кольца тянутся мышью (редактор сцены): яркое — сплошное, край тусклого — пунктир; ручки справа
      ctx.lineWidth = 2 / v.k
      ctx.beginPath()
      ctx.arc(l.x, l.y, l.bright_ft * ppf, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash([6 / v.k, 5 / v.k])
      ctx.globalAlpha *= 0.7
      ctx.beginPath()
      ctx.arc(l.x, l.y, (l.bright_ft + l.dim_ft) * ppf, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash([])
      for (const r of owned ? [] : [l.bright_ft, l.bright_ft + l.dim_ft]) {
        ctx.beginPath()
        ctx.arc(l.x + r * ppf, l.y, 5 / v.k, 0, Math.PI * 2)
        ctx.fillStyle = '#fff'
        ctx.fill()
        ctx.strokeStyle = '#1b1612'
        ctx.lineWidth = 1.5 / v.k
        ctx.stroke()
      }
      ctx.strokeStyle = tint
      ctx.lineWidth = 1.2 / v.k
      ctx.setLineDash([4 / v.k, 6 / v.k])
      if (l.angle < 360) {
        // сектор направленного источника
        const r = (l.bright_ft + l.dim_ft) * ppf
        const rot = (l.rotation * Math.PI) / 180
        const half = (l.angle * Math.PI) / 360
        ctx.beginPath()
        ctx.moveTo(l.x, l.y)
        ctx.arc(l.x, l.y, r, rot - half, rot + half)
        ctx.closePath()
        ctx.stroke()
      }
    }
    ctx.setLineDash([])
    ctx.globalAlpha = l.enabled ? 1 : 0.4
    if (!owned) drawSun(ctx, l.x, l.y, l.negative ? '#1a1030' : tint, l.negative ? '#8a6cff' : '#2a1d0e', picked, v.k)
    ctx.restore()
  }
}

/** значок источника: полупрозрачное солнышко — диск и лучи; выбранный — в голубой обводке */
function drawSun(ctx: CanvasRenderingContext2D, x: number, y: number, fill: string, edge: string, picked: boolean, k: number) {
  const r = (picked ? 8.5 : 7.5) / k
  const r1 = r * 1.3
  const r2 = r * 2.3
  const a0 = ctx.globalAlpha
  // мягкое свечение
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r2 * 1.15)
  glow.addColorStop(0, fill)
  glow.addColorStop(1, 'transparent')
  ctx.globalAlpha = a0 * 0.35
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(x, y, r2 * 1.15, 0, Math.PI * 2)
  ctx.fill()
  // лучи — острые клинья, через один длиннее
  ctx.globalAlpha = a0 * 0.7
  ctx.beginPath()
  const n = 12
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const w = Math.PI / n / 1.15
    const out = i % 2 ? r2 * 0.82 : r2
    ctx.moveTo(x + Math.cos(a - w) * r1, y + Math.sin(a - w) * r1)
    ctx.lineTo(x + Math.cos(a) * out, y + Math.sin(a) * out)
    ctx.lineTo(x + Math.cos(a + w) * r1, y + Math.sin(a + w) * r1)
  }
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = edge
  ctx.lineWidth = 0.8 / k
  ctx.globalAlpha = a0 * 0.45
  ctx.stroke()
  // диск
  ctx.globalAlpha = a0 * 0.6
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.globalAlpha = a0 * (picked ? 1 : 0.7)
  ctx.strokeStyle = picked ? '#78c8ff' : edge
  ctx.lineWidth = (picked ? 2.5 : 1.2) / k
  ctx.stroke()
  ctx.globalAlpha = a0
}
