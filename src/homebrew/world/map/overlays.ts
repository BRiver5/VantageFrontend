/**
 * Слои редактора поверх карты, которых нет на странице мира: набросок карандашом и линейка
 * (длина пути и площадь в км). Всё в пикселях карты; доли — только в сохранённом наброске.
 */
import type { HomebrewMapSketch } from '../../../api'
import type { Leg, Night } from './travel'
import { fmtKm } from './relief'
import { segDist } from './vectors'
import type { Pt } from './vectorBase'

export const SKETCH_INK: Record<HomebrewMapSketch['color'], { label: string; color: string }> = {
  red: { label: 'Красный', color: '#d0342c' },
  blue: { label: 'Синий', color: '#2a62c9' },
  graphite: { label: 'Графит', color: '#3b3b40' },
}

function strokePath(ctx: CanvasRenderingContext2D, pts: Pt[], color: string) {
  if (pts.length < 2) return
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
  ctx.strokeStyle = color
  ctx.stroke()
}

/** Штрихи наброска; draft — тот, что ведут сейчас (в пикселях) */
export function drawSketch(ctx: CanvasRenderingContext2D, strokes: HomebrewMapSketch[], draft: { color: HomebrewMapSketch['color']; points: Pt[] } | null) {
  const W = ctx.canvas.width
  const H = ctx.canvas.height
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = Math.max(2, W / 700)
  ctx.globalAlpha = 0.85
  for (const s of strokes)
    strokePath(
      ctx,
      s.points.map(([x, y]) => [x * W, y * H]),
      SKETCH_INK[s.color].color,
    )
  if (draft) strokePath(ctx, draft.points, SKETCH_INK[draft.color].color)
  ctx.restore()
}

/** Штрих наброска под точкой (пиксели карты) */
export function sketchHit(strokes: HomebrewMapSketch[], x: number, y: number, W: number, H: number, tol: number): string | null {
  for (let i = strokes.length - 1; i >= 0; i--) {
    const pts = strokes[i].points.map(([a, b]): Pt => [a * W, b * H])
    for (let k = 1; k < pts.length; k++) if (segDist([x, y], pts[k - 1], pts[k]) <= tol) return strokes[i].id
  }
  return null
}

// ---------- линейка ----------

/** Длина ломаной в пикселях карты */
export function pathLength(pts: Pt[], closed = false): number {
  let len = 0
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  if (closed && pts.length > 2) len += Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1])
  return len
}

/** Площадь многоугольника в квадратных пикселях (формула шнурования) */
export function polygonArea(pts: Pt[]): number {
  let a = 0
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i]
    const [x1, y1] = pts[(i + 1) % pts.length]
    a += x0 * y1 - x1 * y0
  }
  return Math.abs(a) / 2
}

/** «12 500 км²», «3,2 км²» */
export function fmtKm2(km2: number): string {
  const v = km2 >= 100 ? Math.round(km2) : km2 >= 10 ? Math.round(km2 * 10) / 10 : Math.round(km2 * 100) / 100
  return `${v.toLocaleString('ru-RU')} км²`
}

export interface Measure {
  pts: Pt[]
  closed: boolean
}

/** Итог линейки словами: длина и (если замкнута) площадь; без масштаба — в пикселях */
export function measureText(m: Measure, kmPerPx: number | null): { length: string; area: string | null } {
  const len = pathLength(m.pts, m.closed)
  const area = m.closed && m.pts.length > 2 ? polygonArea(m.pts) : null
  if (!kmPerPx) return { length: `${Math.round(len)} пикс.`, area: area === null ? null : `${Math.round(area)} пикс.²` }
  return { length: fmtKm(len * kmPerPx), area: area === null ? null : fmtKm2(area * kmPerPx * kmPerPx) }
}

/** Линейка на карте: пунктир, точки и подпись у последней точки */
export function drawMeasure(ctx: CanvasRenderingContext2D, m: Measure, kmPerPx: number | null, zoom: number) {
  if (!m.pts.length) return
  const k = 1 / Math.max(0.2, zoom)
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  if (m.closed && m.pts.length > 2) {
    ctx.beginPath()
    m.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.closePath()
    ctx.fillStyle = 'rgba(255, 214, 120, .18)'
    ctx.fill()
  }
  ctx.beginPath()
  m.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  if (m.closed) ctx.closePath()
  ctx.lineWidth = 4 * k
  ctx.strokeStyle = 'rgba(20, 16, 10, .75)'
  ctx.stroke()
  ctx.setLineDash([8 * k, 6 * k])
  ctx.lineWidth = 2 * k
  ctx.strokeStyle = '#ffd678'
  ctx.stroke()
  ctx.setLineDash([])
  for (const [x, y] of m.pts) {
    ctx.beginPath()
    ctx.arc(x, y, 4 * k, 0, Math.PI * 2)
    ctx.fillStyle = '#ffd678'
    ctx.fill()
    ctx.lineWidth = 1.5 * k
    ctx.strokeStyle = '#1b1610'
    ctx.stroke()
  }
  const t = measureText(m, kmPerPx)
  const text = t.area ? `${t.length} · ${t.area}` : t.length
  const [lx, ly] = m.pts[m.pts.length - 1]
  const fs = 15 * k
  ctx.font = `700 ${fs}px Cormorant, serif`
  ctx.textBaseline = 'bottom'
  ctx.lineWidth = fs / 4
  ctx.strokeStyle = 'rgba(20, 16, 10, .85)'
  ctx.fillStyle = '#ffe9b0'
  ctx.strokeText(text, lx + 8 * k, ly - 6 * k)
  ctx.fillText(text, lx + 8 * k, ly - 6 * k)
  ctx.restore()
}

// ---------- маршрут путешествия ----------

/** Маршрут: путь по местности, остановки с номерами, ночлеги (дом — в городе, треугольник — лагерь) */
export function drawRoute(ctx: CanvasRenderingContext2D, stops: Pt[], legs: (Leg | null)[], nights: Night[], zoom: number, party?: [number, number] | null) {
  const W = ctx.canvas.width
  const H = ctx.canvas.height
  const k = 1 / Math.max(0.2, zoom)
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  legs.forEach((leg, i) => {
    ctx.beginPath()
    if (leg) leg.pts.forEach(([x, y], j) => (j ? ctx.lineTo(x * W, y * H) : ctx.moveTo(x * W, y * H)))
    else {
      // пути нет — прямая пунктиром красным
      ctx.moveTo(stops[i][0], stops[i][1])
      ctx.lineTo(stops[i + 1][0], stops[i + 1][1])
    }
    ctx.setLineDash([])
    ctx.lineWidth = 6 * k
    ctx.strokeStyle = 'rgba(255, 247, 225, .85)'
    ctx.stroke()
    ctx.setLineDash(leg ? [10 * k, 6 * k] : [4 * k, 6 * k])
    ctx.lineWidth = 3 * k
    ctx.strokeStyle = leg ? '#8a2b1a' : '#d0342c'
    ctx.stroke()
  })
  ctx.setLineDash([])
  for (const n of nights) {
    const x = n.x * W
    const y = n.y * H
    const r = 6 * k
    ctx.beginPath()
    if (n.town) ctx.rect(x - r, y - r, r * 2, r * 2)
    else {
      ctx.moveTo(x, y - r * 1.2)
      ctx.lineTo(x + r * 1.1, y + r)
      ctx.lineTo(x - r * 1.1, y + r)
      ctx.closePath()
    }
    ctx.fillStyle = n.town ? '#f3e6c4' : '#e0b75c'
    ctx.fill()
    ctx.lineWidth = 1.5 * k
    ctx.strokeStyle = '#3a2410'
    ctx.stroke()
    ctx.font = `700 ${11 * k}px Cormorant, serif`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = 3 * k
    ctx.strokeStyle = 'rgba(255, 247, 225, .9)'
    ctx.strokeText(String(n.day), x + r + 2 * k, y)
    ctx.fillStyle = '#3a2410'
    ctx.fillText(String(n.day), x + r + 2 * k, y)
  }
  stops.forEach(([x, y], i) => {
    const r = 9 * k
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = '#8a2b1a'
    ctx.fill()
    ctx.lineWidth = 2 * k
    ctx.strokeStyle = '#fff7e1'
    ctx.stroke()
    ctx.font = `700 ${11 * k}px sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#fff7e1'
    ctx.fillText(String(i + 1), x, y + 0.5 * k)
  })
  if (party) {
    // где отряд к вечеру выбранного дня: кружок с флажком
    const x = party[0] * W
    const y = party[1] * H
    const r = 8 * k
    ctx.beginPath()
    ctx.arc(x, y, r * 1.6, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255, 247, 225, .55)'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = '#2f5d8a'
    ctx.fill()
    ctx.lineWidth = 2 * k
    ctx.strokeStyle = '#fff7e1'
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(x, y - r)
    ctx.lineTo(x, y - r * 3)
    ctx.lineTo(x + r * 1.6, y - r * 2.5)
    ctx.lineTo(x, y - r * 2)
    ctx.strokeStyle = '#2f5d8a'
    ctx.fillStyle = '#d0342c'
    ctx.fill()
    ctx.stroke()
  }
  ctx.restore()
}
