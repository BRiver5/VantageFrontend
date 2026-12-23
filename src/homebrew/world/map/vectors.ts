/**
 * Векторный слой карты мира: реки, дороги, границы, подписи и метки. Один и тот же код рисует
 * их в редакторе и в итоговую картинку (метки в картинку не попадают — на странице мира они
 * живые, по клику открывают статью).
 */
import type { HomebrewMapLabel, HomebrewMapLine, HomebrewMapPin, HomebrewWorldMap, MapLabelStyle } from '../../../api'
import type { MapStyle } from './terrainGL'
import { PIN_ICON } from './pinIcons'
import { INK, type Pt } from './vectorBase'
import { CANYON_HALF, drawCanyon, type LandAt } from './canyon'

/** bridge — пересечение дороги и реки, id — «x:y» в долях карты */
export type Selection = { kind: 'pin' | 'label' | 'line' | 'bridge'; id: string } | null

// ---------- линии ----------

/** Сгладить ломаную: два прохода Чайкина, концы на месте */
export function smooth(pts: Pt[], passes = 2): Pt[] {
  let p = pts
  for (let k = 0; k < passes && p.length > 2; k++) {
    const out: Pt[] = [p[0]]
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, ay] = p[i]
      const [bx, by] = p[i + 1]
      out.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75])
    }
    out.push(p[p.length - 1])
    p = out
  }
  return p
}

/** Упростить ломаную (Рамер — Дуглас — Пекер), eps — в пикселях карты */
export function simplify(pts: Pt[], eps: number): Pt[] {
  if (pts.length < 3) return pts
  const keep = new Uint8Array(pts.length)
  keep[0] = keep[pts.length - 1] = 1
  const stack: [number, number][] = [[0, pts.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()!
    let best = -1
    let bi = -1
    for (let i = a + 1; i < b; i++) {
      const d = segDist(pts[i], pts[a], pts[b])
      if (d > best) {
        best = d
        bi = i
      }
    }
    if (best > eps) {
      keep[bi] = 1
      stack.push([a, bi], [bi, b])
    }
  }
  return pts.filter((_, i) => keep[i])
}

export function segDist([px, py]: Pt, [ax, ay]: Pt, [bx, by]: Pt): number {
  const dx = bx - ax
  const dy = by - ay
  const l2 = dx * dx + dy * dy
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0
  return Math.hypot(px - ax - t * dx, py - ay - t * dy)
}

const toPx = (pts: Pt[], W: number, H: number): Pt[] => pts.map(([x, y]) => [x * W, y * H])

export const LINE_LOOK: Record<HomebrewMapLine['kind'], { label: string; width: number }> = {
  river: { label: 'Река', width: 1.6 },
  road: { label: 'Дорога', width: 1 },
  border: { label: 'Граница', width: 1 },
  canyon: { label: 'Ущелье', width: 1 },
}

function drawLine(ctx: CanvasRenderingContext2D, line: HomebrewMapLine, style: MapStyle, W: number, H: number, selected: boolean, land?: LandAt, draft = false) {
  const pts = smooth(toPx(line.points, W, H))
  if (pts.length < 2) return
  const parch = style === 'parchment'
  const w = line.width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const path = () => {
    ctx.beginPath()
    ctx.moveTo(pts[0][0], pts[0][1])
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
  }
  if (selected) {
    path()
    ctx.setLineDash([])
    ctx.strokeStyle = 'rgba(255, 214, 120, .55)'
    ctx.lineWidth = line.kind === 'canyon' ? w * CANYON_HALF * 2.6 + 8 : w * 4 + 8
    ctx.stroke()
  }
  if (line.kind === 'canyon') {
    drawCanyon(ctx, pts, line, parch, land, draft)
    return
  }
  if (line.kind === 'river') {
    // река расширяется от истока к устью: рисуем отрезками разной толщины
    let len = 0
    const acc = [0]
    for (let i = 1; i < pts.length; i++) acc.push((len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])))
    ctx.setLineDash([])
    ctx.strokeStyle = parch ? '#3c4d58' : '#2f6c8f'
    for (let i = 1; i < pts.length; i++) {
      const t = len ? acc[i] / len : 1
      ctx.lineWidth = w * (0.6 + 2.6 * Math.pow(t, 0.8))
      ctx.beginPath()
      ctx.moveTo(pts[i - 1][0], pts[i - 1][1])
      ctx.lineTo(pts[i][0], pts[i][1])
      ctx.stroke()
    }
    return
  }
  if (line.kind === 'road') {
    path()
    ctx.setLineDash(parch ? [1.5, 4.5] : [7, 5])
    ctx.strokeStyle = parch ? INK : '#6b4a2b'
    ctx.lineWidth = w * (parch ? 2 : 1.6)
    ctx.stroke()
    ctx.setLineDash([])
    return
  }
  // граница: широкая полупрозрачная кайма и штрих-пунктир
  path()
  ctx.setLineDash([])
  ctx.strokeStyle = parch ? 'rgba(110, 40, 30, .16)' : 'rgba(150, 40, 40, .22)'
  ctx.lineWidth = w * 8
  ctx.stroke()
  path()
  ctx.setLineDash([10 * w, 4 * w, 2 * w, 4 * w])
  ctx.strokeStyle = parch ? '#5a2318' : '#7a2525'
  ctx.lineWidth = w * 1.4
  ctx.stroke()
  ctx.setLineDash([])
}

// ---------- мосты ----------

interface Bridge {
  x: number
  y: number
  /** направление дороги (единичный вектор) */
  dx: number
  dy: number
  /** ширина реки в этом месте, px */
  span: number
}

const bridgeCache = new WeakMap<HomebrewMapLine[], { W: number; H: number; list: Bridge[] }>()

/** Где дорога пересекает реку — там мост (считается один раз на набор линий) */
export function findBridges(lines: HomebrewMapLine[], W: number, H: number): Bridge[] {
  const hit = bridgeCache.get(lines)
  if (hit && hit.W === W && hit.H === H) return hit.list
  const prep = (l: HomebrewMapLine) => {
    const pts = smooth(toPx(l.points, W, H))
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    for (const [x, y] of pts) {
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x)
      y1 = Math.max(y1, y)
    }
    return { l, pts, x0, y0, x1, y1 }
  }
  const roads = lines.filter((l) => l.kind === 'road').map(prep)
  const rivers = lines.filter((l) => l.kind === 'river').map(prep)
  const list: Bridge[] = []
  for (const rd of roads) {
    for (const rv of rivers) {
      if (rd.x1 < rv.x0 || rv.x1 < rd.x0 || rd.y1 < rv.y0 || rv.y1 < rd.y0) continue
      // ширина реки растёт к устью, как при рисовании
      let len = 0
      const acc = [0]
      for (let i = 1; i < rv.pts.length; i++) acc.push((len += Math.hypot(rv.pts[i][0] - rv.pts[i - 1][0], rv.pts[i][1] - rv.pts[i - 1][1])))
      for (let a = 1; a < rd.pts.length; a++) {
        const [px, py] = rd.pts[a - 1]
        const [qx, qy] = rd.pts[a]
        for (let b = 1; b < rv.pts.length; b++) {
          const [ux, uy] = rv.pts[b - 1]
          const [vx, vy] = rv.pts[b]
          const rx = qx - px
          const ry = qy - py
          const sx = vx - ux
          const sy = vy - uy
          const den = rx * sy - ry * sx
          if (Math.abs(den) < 1e-9) continue
          const t = ((ux - px) * sy - (uy - py) * sx) / den
          const u = ((ux - px) * ry - (uy - py) * rx) / den
          if (t < 0 || t > 1 || u < 0 || u > 1) continue
          const rl = Math.hypot(rx, ry) || 1
          const k = len ? (acc[b - 1] + u * (acc[b] - acc[b - 1])) / len : 1
          const span = rv.l.width * (0.6 + 2.6 * Math.pow(k, 0.8))
          const bx = px + t * rx
          const by = py + t * ry
          // соседние мосты одной реки и дороги — один мост
          if (list.some((o) => Math.hypot(o.x - bx, o.y - by) < 6)) continue
          list.push({ x: bx, y: by, dx: rx / rl, dy: ry / rl, span })
        }
      }
    }
  }
  bridgeCache.set(lines, { W, H, list })
  return list
}

/** Брод ближе этого (px карты) к пересечению — моста там нет */
const FORD_PX = 10

export type Ford = [number, number]

/** Брод ли на этом пересечении (x, y — пиксели карты) */
export function isFord(fords: readonly Ford[] | undefined, x: number, y: number, W: number, H: number): boolean {
  return !!fords?.some(([fx, fy]) => Math.hypot(fx * W - x, fy * H - y) <= FORD_PX)
}

/** id выбранного пересечения: доли карты */
export function bridgeId(b: { x: number; y: number }, W: number, H: number): string {
  return `${(b.x / W).toFixed(4)}:${(b.y / H).toFixed(4)}`
}

/** Убрать мост (станет брод) или вернуть его: брод рядом с пересечением убирается, иначе добавляется */
export function toggleFord(fords: readonly Ford[], id: string, W: number, H: number): Ford[] {
  const [fx, fy] = id.split(':').map(Number)
  const x = fx * W
  const y = fy * H
  if (isFord(fords, x, y, W, H)) return fords.filter(([a, b]) => Math.hypot(a * W - x, b * H - y) > FORD_PX)
  return [...fords, [fx, fy]]
}

function drawBridges(
  ctx: CanvasRenderingContext2D,
  lines: HomebrewMapLine[],
  fords: readonly Ford[] | undefined,
  style: MapStyle,
  W: number,
  H: number,
  sel: string | null,
) {
  const parch = style === 'parchment'
  ctx.save()
  ctx.setLineDash([])
  ctx.lineCap = 'butt'
  for (const b of findBridges(lines, W, H)) {
    const half = b.span / 2 + 3
    const nx = -b.dy
    const ny = b.dx
    if (sel === bridgeId(b, W, H)) {
      ctx.beginPath()
      ctx.arc(b.x, b.y, half + 5, 0, Math.PI * 2)
      ctx.setLineDash([4, 3])
      ctx.lineWidth = 1.5
      ctx.strokeStyle = '#ffd34d'
      ctx.stroke()
      ctx.setLineDash([])
    }
    if (isFord(fords, b.x, b.y, W, H)) {
      // брод: камни поперёк реки вдоль дороги
      const n = Math.max(3, Math.round(half / 2.6))
      ctx.fillStyle = parch ? '#d9c79c' : '#b9ad95'
      ctx.strokeStyle = parch ? INK : '#4d4538'
      ctx.lineWidth = 0.9
      for (let i = 0; i < n; i++) {
        const t = -half + ((i + 0.5) * 2 * half) / n
        const j = i % 2 ? 1.2 : -1.2
        ctx.beginPath()
        ctx.ellipse(b.x + b.dx * t + nx * j, b.y + b.dy * t + ny * j, 1.9, 1.5, Math.atan2(b.dy, b.dx), 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      }
      continue
    }
    const wdt = 2.6
    // настил поперёк реки и два перила вдоль дороги
    ctx.beginPath()
    ctx.moveTo(b.x - b.dx * half + nx * wdt, b.y - b.dy * half + ny * wdt)
    ctx.lineTo(b.x + b.dx * half + nx * wdt, b.y + b.dy * half + ny * wdt)
    ctx.lineTo(b.x + b.dx * half - nx * wdt, b.y + b.dy * half - ny * wdt)
    ctx.lineTo(b.x - b.dx * half - nx * wdt, b.y - b.dy * half - ny * wdt)
    ctx.closePath()
    ctx.fillStyle = parch ? '#e7d7b0' : '#c9a777'
    ctx.fill()
    ctx.lineWidth = 1.2
    ctx.strokeStyle = parch ? INK : '#4a3220'
    for (const sgn of [1, -1]) {
      ctx.beginPath()
      ctx.moveTo(b.x - b.dx * half + nx * wdt * sgn, b.y - b.dy * half + ny * wdt * sgn)
      ctx.lineTo(b.x + b.dx * half + nx * wdt * sgn, b.y + b.dy * half + ny * wdt * sgn)
      ctx.stroke()
    }
  }
  ctx.restore()
}

export const LABEL_LOOK: Record<
  MapLabelStyle,
  {
    label: string
    font: (px: number) => string
    px: number
    spacing: number
    upper: boolean
    color: string
    parchColor: string
    halo: string
  }
> = {
  realm: {
    label: 'Королевство',
    font: (px) => `700 ${px}px "Cormorant Unicase", Cormorant, serif`,
    px: 46,
    spacing: 0.2,
    upper: true,
    color: '#2a1d10',
    parchColor: INK,
    halo: 'rgba(246, 236, 208, .7)',
  },
  region: {
    label: 'Область',
    font: (px) => `600 ${px}px "Cormorant Unicase", Cormorant, serif`,
    px: 28,
    spacing: 0.14,
    upper: true,
    color: '#33240f',
    parchColor: INK,
    halo: 'rgba(246, 236, 208, .6)',
  },
  sea: {
    label: 'Море',
    font: (px) => `italic 500 ${px}px Cormorant, serif`,
    px: 32,
    spacing: 0.12,
    upper: false,
    color: '#173a52',
    parchColor: '#2c3e4a',
    halo: 'rgba(214, 232, 236, .45)',
  },
  mountains: {
    label: 'Горы',
    font: (px) => `italic 600 ${px}px Cormorant, serif`,
    px: 22,
    spacing: 0.08,
    upper: false,
    color: '#3a2a18',
    parchColor: INK,
    halo: 'rgba(246, 236, 208, .65)',
  },
  forest: {
    label: 'Лес',
    font: (px) => `italic 600 ${px}px Cormorant, serif`,
    px: 22,
    spacing: 0.08,
    upper: false,
    color: '#1f3a1b',
    parchColor: INK,
    halo: 'rgba(236, 240, 210, .6)',
  },
  city: {
    label: 'Город',
    font: (px) => `700 ${px}px Cormorant, serif`,
    px: 20,
    spacing: 0.02,
    upper: false,
    color: '#20160c',
    parchColor: INK,
    halo: 'rgba(246, 236, 208, .8)',
  },
}

export const MAP_FONTS = [
  '700 40px "Cormorant Unicase"',
  '600 40px "Cormorant Unicase"',
  'italic 500 40px Cormorant',
  'italic 600 40px Cormorant',
  '700 40px Cormorant',
]

/** Разрядка букв подписи в долях кегля: своя у вида плюс ручная */
const gapOf = (lb: HomebrewMapLabel, base: number) => base + (lb.spacing ?? 0) * 0.6

/** Насколько дуга подписи провисает по высоте */
function arcSag(width: number, curve: number): number {
  const theta = Math.abs(curve) * 1.8
  if (theta < 0.03) return 0
  const R = width / theta
  return R * (1 - Math.cos(theta / 2))
}

export interface LabelBox {
  cx: number
  cy: number
  w: number
  h: number
  angle: number
}

function labelBox(ctx: CanvasRenderingContext2D, lb: HomebrewMapLabel, W: number, H: number): LabelBox {
  const look = LABEL_LOOK[lb.style] ?? LABEL_LOOK.region
  const px = look.px * lb.size
  ctx.font = look.font(px)
  ctx.letterSpacing = `${gapOf(lb, look.spacing) * px}px`
  const text = look.upper ? lb.text.toUpperCase() : lb.text
  const w = ctx.measureText(text || ' ').width
  const sag = arcSag(w, lb.curve ?? 0)
  return {
    cx: lb.x * W,
    cy: lb.y * H,
    w: w + 8,
    h: px * 1.15 + sag,
    angle: (lb.angle * Math.PI) / 180,
  }
}

let measureCtx: CanvasRenderingContext2D | null = null
/** Рамка подписи (пиксели карты) без холста карты: для рамки трансформации и правки текста на месте */
export function labelFrame(lb: HomebrewMapLabel, W: number, H: number): LabelBox {
  measureCtx ??= document.createElement('canvas').getContext('2d')!
  const b = labelBox(measureCtx, lb, W, H)
  measureCtx.letterSpacing = '0px'
  return b
}

export function drawLabel(ctx: CanvasRenderingContext2D, lb: HomebrewMapLabel, style: MapStyle, W: number, H: number, selected: boolean) {
  if (!lb.text.trim() && !selected) return
  const look = LABEL_LOOK[lb.style] ?? LABEL_LOOK.region
  const px = look.px * lb.size
  const box = labelBox(ctx, lb, W, H)
  ctx.save()
  ctx.translate(box.cx, box.cy)
  ctx.rotate(box.angle)
  ctx.font = look.font(px)
  ctx.letterSpacing = `${gapOf(lb, look.spacing) * px}px`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const text = look.upper ? lb.text.toUpperCase() : lb.text
  if (selected) {
    ctx.setLineDash([5, 4])
    ctx.strokeStyle = 'rgba(255, 214, 120, .9)'
    ctx.lineWidth = 1.5
    ctx.strokeRect(-box.w / 2 - 4, -box.h / 2 - 2, box.w + 8, box.h + 4)
    ctx.setLineDash([])
  }
  ctx.lineJoin = 'round'
  ctx.strokeStyle = look.halo
  ctx.lineWidth = Math.max(3, px * 0.16)
  ctx.fillStyle = style === 'parchment' ? look.parchColor : look.color
  const curve = lb.curve ?? 0
  if (Math.abs(curve) * 1.8 < 0.03) {
    ctx.strokeText(text, 0, 0)
    ctx.fillText(text, 0, 0)
  } else {
    // по дуге: каждая буква на своём месте и повёрнута по касательной; сначала все ореолы, потом буквы
    const gap = gapOf(lb, look.spacing) * px
    ctx.letterSpacing = '0px'
    const chars = [...text]
    const widths = chars.map((ch) => ctx.measureText(ch).width + gap)
    const total = widths.reduce((a, b) => a + b, 0) - gap
    const theta = Math.abs(curve) * 1.8
    const R = total / theta
    const up = curve > 0
    const sag = R * (1 - Math.cos(theta / 2))
    const place: [number, number, number][] = []
    let at = 0
    for (const w of widths) {
      const a = (at + (w - gap) / 2 - total / 2) / R
      const x = R * Math.sin(a)
      const yy = R * (1 - Math.cos(a))
      place.push(up ? [x, yy - sag / 2, a] : [x, -yy + sag / 2, -a])
      at += w
    }
    for (const pass of ['stroke', 'fill'] as const) {
      chars.forEach((ch, i) => {
        const [x, y, a] = place[i]
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(a)
        if (pass === 'stroke') ctx.strokeText(ch, 0, 0)
        else ctx.fillText(ch, 0, 0)
        ctx.restore()
      })
    }
  }
  ctx.restore()
  ctx.letterSpacing = '0px'
}

// ---------- метки ----------

const PIN_R = 11
const pathCache = new Map<string, Path2D>()
const iconPath = (d: string) => {
  let p = pathCache.get(d)
  if (!p) pathCache.set(d, (p = new Path2D(d)))
  return p
}

function drawPin(ctx: CanvasRenderingContext2D, pin: HomebrewMapPin, W: number, H: number, selected: boolean, title: string) {
  const x = pin.x * W
  const y = pin.y * H
  const r = pin.icon === 'capital' ? PIN_R * 1.2 : PIN_R
  ctx.save()
  if (selected) {
    ctx.beginPath()
    ctx.arc(x, y, r + 5, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255, 214, 120, .45)'
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = '#1b1610'
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = pin.page_id ? '#e9c98a' : '#a8946a'
  ctx.stroke()
  const s = (r * 1.25) / 24
  ctx.translate(x - 12 * s, y - 12 * s)
  ctx.scale(s, s)
  ctx.strokeStyle = '#f3e6c4'
  ctx.lineWidth = 2.2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.stroke(iconPath((PIN_ICON[pin.icon] ?? PIN_ICON.poi).path))
  ctx.restore()
  if (title) {
    ctx.save()
    ctx.font = LABEL_LOOK.city.font(16)
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = 'rgba(20, 16, 10, .8)'
    ctx.lineWidth = 4
    ctx.strokeText(title, x + r + 5, y)
    ctx.fillStyle = '#f5ead0'
    ctx.fillText(title, x + r + 5, y)
    ctx.restore()
  }
}

// ---------- всё вместе ----------

export interface DrawOpts {
  style: MapStyle
  selection?: Selection
  /** метки рисуем только в редакторе */
  pins?: boolean
  /** подпись метки: своя или название статьи */
  pinTitle?: (p: HomebrewMapPin) => string
  /** подпись, текст которой правят прямо на карте: её рисует поле ввода */
  hideLabel?: string | null
  /** линия, которую сейчас ведут мышью (в пикселях карты) */
  draft?: { id: string; kind: HomebrewMapLine['kind']; width: number; points: Pt[] } | null
  /** где суша (пиксели карты): в море ущелье темнеет провалом дна */
  land?: LandAt
}

type VecMap = Pick<HomebrewWorldMap, 'pins' | 'labels' | 'lines' | 'fords'>

export function drawVectors(ctx: CanvasRenderingContext2D, map: VecMap, o: DrawOpts) {
  const W = ctx.canvas.width
  const H = ctx.canvas.height
  const sel = o.selection
  // порядок: границы, дороги, реки — чтобы реки лежали поверх дорог
  const order = { canyon: -1, border: 0, road: 1, river: 2 }
  for (const line of [...map.lines].sort((a, b) => order[a.kind] - order[b.kind]))
    drawLine(ctx, line, o.style, W, H, sel?.kind === 'line' && sel.id === line.id, o.land)
  drawBridges(ctx, map.lines, map.fords, o.style, W, H, sel?.kind === 'bridge' ? sel.id : null)
  if (o.draft && o.draft.points.length > 1) {
    drawLine(
      ctx,
      {
        id: o.draft.id,
        kind: o.draft.kind,
        width: o.draft.width,
        points: o.draft.points.map(([x, y]) => [x / W, y / H]),
      },
      o.style,
      W,
      H,
      false,
      o.land,
      true,
    )
  }
  for (const lb of map.labels) if (lb.id !== o.hideLabel) drawLabel(ctx, lb, o.style, W, H, sel?.kind === 'label' && sel.id === lb.id)
  if (o.pins) for (const p of map.pins) drawPin(ctx, p, W, H, sel?.kind === 'pin' && sel.id === p.id, o.pinTitle?.(p) ?? p.label)
}

/** Что под курсором (пиксели карты); tol — допуск в пикселях карты */
export function hitTest(ctx: CanvasRenderingContext2D, map: VecMap, x: number, y: number, tol: number): Selection {
  const W = ctx.canvas.width
  const H = ctx.canvas.height
  for (let i = map.pins.length - 1; i >= 0; i--) {
    const p = map.pins[i]
    if (Math.hypot(p.x * W - x, p.y * H - y) <= PIN_R + tol) return { kind: 'pin', id: p.id }
  }
  for (let i = map.labels.length - 1; i >= 0; i--) {
    const b = labelBox(ctx, map.labels[i], W, H)
    const c = Math.cos(-b.angle)
    const s = Math.sin(-b.angle)
    const dx = x - b.cx
    const dy = y - b.cy
    const lx = dx * c - dy * s
    const ly = dx * s + dy * c
    if (Math.abs(lx) <= b.w / 2 + tol && Math.abs(ly) <= b.h / 2 + tol) return { kind: 'label', id: map.labels[i].id }
  }
  ctx.letterSpacing = '0px'
  for (const b of findBridges(map.lines, W, H)) if (Math.hypot(b.x - x, b.y - y) <= b.span / 2 + 3 + tol) return { kind: 'bridge', id: bridgeId(b, W, H) }
  for (let i = map.lines.length - 1; i >= 0; i--) {
    const line = map.lines[i]
    const pts = toPx(line.points, W, H)
    for (let k = 1; k < pts.length; k++)
      if (segDist([x, y], pts[k - 1], pts[k]) <= line.width * (line.kind === 'canyon' ? CANYON_HALF : 3) + tol) return { kind: 'line', id: line.id }
  }
  return null
}
