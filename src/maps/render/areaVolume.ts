/**
 * Объёмная область заклинания на карте: полупрозрачные кубики над клетками, как на страницах заклинаний
 * (pages/details/SpellArea), но под вид сверху — высота уходит вверх экрана. Три части рисуются в разное
 * время: пятно на земле — под жетонами, кубики — над ними, контуры задетых — поверх всего.
 */
import { cellCenter, isHex, traceCell } from '../hex'
import type { MapGrid, MapToken, Pt } from '../types'
import { ELEMENT, relColors } from './constants'
import type { AreaVolume, View } from './types'

/** сколько видно от передней грани кубика, в долях клетки: половина — рёбра соседей сходятся в сетку */
const TILT = 0.5
/** ярусов не больше: выше область закрывала бы карту */
const MAX_LEVELS = 3
/** за сколько мс область вырастает */
const GROW = 420

const dome = (r: number, d: number) => Math.sqrt(Math.max(0, r * r - d * d))

/** Высота области над клеткой, в клетках. p — центр клетки, всё в пикселях карты. */
export function areaHeight(v: Pick<AreaVolume, 'shape' | 'origin' | 'angle' | 'size' | 'width'>, p: Pt, cell: number): number {
  const dx = (p.x - v.origin.x) / cell
  const dy = (p.y - v.origin.y) / cell
  const n = v.size / cell
  switch (v.shape) {
    case 'cone': {
      const a = (v.angle * Math.PI) / 180
      const along = dx * Math.cos(a) + dy * Math.sin(a)
      const side = -dx * Math.sin(a) + dy * Math.cos(a)
      return Math.max(0.5, dome(along / 2, side))
    }
    case 'sphere':
    case 'emanation':
      return Math.max(0.5, dome(n, Math.hypot(dx, dy)))
    case 'cylinder':
      return Math.max(2, n)
    case 'cube':
      return n
    case 'wall':
      return 2
    case 'line':
      return Math.max(1, (v.width ?? cell) / cell)
    default:
      return 0.15
  }
}

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1, 7), 16)
  return `${n >> 16}, ${(n >> 8) & 255}, ${n & 255}`
}

/** цвета стихии: светлый, основной, тёмный */
const tones = (v: AreaVolume) => {
  const p = v.ok ? (ELEMENT[v.element] ?? ELEMENT.arcane) : ['#ffd9d2', '#ff8a75', '#d8402c', '#5a120a']
  return { hi: rgb(p[1]), mid: rgb(p[2]), lo: rgb(p[3]) }
}

/** пятно на земле под областью и её граница */
export function drawAreaGround(ctx: CanvasRenderingContext2D, v: AreaVolume, g: MapGrid, view: View, now: number) {
  const c = tones(v)
  ctx.save()
  ctx.fillStyle = `rgba(${c.mid}, 0.42)`
  ctx.beginPath()
  for (const [col, row] of v.cells) traceCell(ctx, g, col, row, 0)
  ctx.fill()
  ctx.beginPath()
  v.polygon.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
  ctx.closePath()
  ctx.strokeStyle = `rgba(${c.hi}, ${0.75 + 0.2 * Math.sin(now / 300)})`
  ctx.lineWidth = 2 / view.k
  ctx.shadowColor = `rgb(${c.mid})`
  ctx.shadowBlur = 14
  ctx.stroke()
  ctx.restore()
}

/** кубики области; still — без роста и волны (меньше движения) */
export function drawAreaVolume(
  ctx: CanvasRenderingContext2D,
  v: AreaVolume,
  g: MapGrid,
  view: View,
  now: number,
  still = false,
  holes: { x: number; y: number; r: number }[] = [],
) {
  if (isHex(g)) return // на шестиугольниках — пятно и граница
  const c = tones(v)
  const s = g.cell_px
  const grow = still ? 1 : Math.min(1, (now - v.t0) / GROW)
  const heights = v.cells.map(([col, row]) => areaHeight(v, cellCenter(g, col, row), s))
  const squash = Math.min(1, MAX_LEVELS / Math.max(1, ...heights))
  const cols = v.cells.map(([col, row], i) => {
    const p = cellCenter(g, col, row)
    const d = Math.hypot(p.x - v.origin.x, p.y - v.origin.y) / Math.max(s, v.size)
    // целые ярусы: столбики складываются из одинаковых кубиков; плоская область остаётся плоской
    const h = heights[i] < 0.3 ? heights[i] : Math.max(1, Math.round(heights[i] * squash))
    // растёт волной от начала области
    const t = Math.max(0, Math.min(1, grow * 1.8 - d * 0.8))
    return { col, row, p, d, h: h * (1 - (1 - t) ** 3) }
  })
  const rise = TILT * s
  const at = new Map(cols.map((x) => [`${x.col},${x.row}`, x.h]))
  ctx.save()
  if (holes.length) {
    // лица задетых не закрашиваем
    ctx.beginPath()
    ctx.rect(-1e5, -1e5, 2e5, 2e5)
    for (const o of holes) {
      ctx.moveTo(o.x + o.r, o.y)
      ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2)
    }
    ctx.clip('evenodd')
  }
  ctx.lineWidth = 1.2 / view.k
  // от дальних рядов к ближним: ближние кубики ложатся поверх
  for (const { col, row, p, d, h } of cols.sort((a, b) => a.row - b.row || a.col - b.col)) {
    if (h <= 0.02) continue
    const x = p.x - s / 2
    const y = p.y - s / 2
    const south = at.get(`${col},${row + 1}`) ?? 0
    const glint = still ? 0 : 0.06 * Math.sin(now / 260 - d * 7)
    // передние грани — по кубику на ярус, только то, что выше соседа
    for (let z = south; z < h - 0.01; z = Math.floor(z + 1.001)) {
      const top = Math.min(h, Math.floor(z + 1.001))
      const y0 = y + s - top * rise
      const height = (top - z) * rise
      const face = ctx.createLinearGradient(0, y0, 0, y0 + height)
      face.addColorStop(0, `rgba(${c.mid}, 0.72)`)
      face.addColorStop(1, `rgba(${c.lo}, 0.72)`)
      ctx.fillStyle = face
      ctx.fillRect(x, y0, s, height)
      ctx.strokeStyle = `rgba(${c.hi}, 0.55)`
      ctx.strokeRect(x, y0, s, height)
    }
    const y0 = y - h * rise
    const lid = ctx.createLinearGradient(x, y0, x + s, y0 + s)
    lid.addColorStop(0, `rgba(${c.hi}, ${0.5 + glint})`)
    lid.addColorStop(0.5, `rgba(${c.mid}, ${0.42 + glint})`)
    lid.addColorStop(1, `rgba(${c.mid}, ${0.5 + glint})`)
    ctx.fillStyle = lid
    ctx.fillRect(x, y0, s, s)
    ctx.strokeStyle = `rgba(${c.hi}, 0.85)`
    ctx.strokeRect(x, y0, s, s)
  }
  ctx.restore()
}

/** контуры задетых существ (цвет — кем приходятся наводящему) и шанс задеть */
export function drawStruck(
  ctx: CanvasRenderingContext2D,
  tokens: MapToken[],
  pos: Map<string, Pt>,
  g: MapGrid,
  struck: Record<string, string>,
  chances: Record<string, number> | undefined,
  view: View,
  now: number,
  still = false,
) {
  const REL = relColors()
  ctx.save()
  for (const t of tokens) {
    const rel = struck[t.id]
    const p = pos.get(t.id)
    if (!rel || !p) continue
    const r = (t.size * g.cell_px) / 2
    const cy = p.y - Math.min(18, (t.elevation_ft ?? 0) / 2)
    const pulse = still ? 0.5 : 0.5 + 0.5 * Math.sin(now / 220)
    ctx.strokeStyle = REL[rel] ?? REL.neutral
    ctx.shadowColor = ctx.strokeStyle
    ctx.shadowBlur = 14 + pulse * 14
    ctx.lineWidth = Math.max(3, r * 0.1)
    for (let i = 0; i < 2; i++) {
      ctx.beginPath()
      ctx.arc(p.x, cy, r + 1, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.shadowBlur = 0
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
    ctx.lineWidth = 1.2 / view.k
    ctx.beginPath()
    ctx.arc(p.x, cy, r + 2, 0, Math.PI * 2)
    ctx.stroke()
    const ch = chances?.[t.id]
    if (ch == null) continue
    ctx.font = `700 ${15 / view.k}px Inter, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.lineWidth = 5 / view.k
    ctx.strokeStyle = 'rgba(8, 5, 2, 0.9)'
    ctx.fillStyle = '#fff4d8'
    ctx.strokeText(`${Math.round(ch * 100)}%`, p.x, cy - r - 9 / view.k)
    ctx.fillText(`${Math.round(ch * 100)}%`, p.x, cy - r - 9 / view.k)
  }
  ctx.restore()
}
