/**
 * Векторный слой карты мира: реки, дороги, границы, подписи и метки. Один и тот же код рисует
 * их в редакторе и в итоговую картинку (метки в картинку не попадают — на странице мира они
 * живые, по клику открывают статью).
 */
import type { HomebrewMapLabel, HomebrewMapLine, HomebrewMapPin, HomebrewWorldMap, MapLabelStyle } from '../../../api'
import type { MapStyle } from './terrainGL'
import { PIN_ICON } from './pinIcons'
import { vnoise } from './masks'

export type Pt = [number, number]

export type Selection = { kind: 'pin' | 'label' | 'line'; id: string } | null

const INK = '#2b2116'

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

function drawLine(ctx: CanvasRenderingContext2D, line: HomebrewMapLine, style: MapStyle, W: number, H: number, selected: boolean) {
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
    ctx.lineWidth = w * 4 + 8
    ctx.stroke()
  }
  if (line.kind === 'canyon') {
    drawCanyon(ctx, pts, line, parch)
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

// ---------- ущелье ----------

/** половина ширины ущелья при толщине 1, в пикселях карты */
const CANYON_HALF = 13

/** Точки ломаной через равные промежутки — чтобы шум края не зависел от того, как вели мышь */
function resample(pts: Pt[], step: number): Pt[] {
  const out: Pt[] = [pts[0]]
  let carry = 0
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1]
    const [bx, by] = pts[i]
    const d = Math.hypot(bx - ax, by - ay)
    let at = step - carry
    while (at <= d) {
      out.push([ax + ((bx - ax) * at) / d, ay + ((by - ay) * at) / d])
      at += step
    }
    carry = d - (at - step)
  }
  const last = pts[pts.length - 1]
  if (Math.hypot(last[0] - out[out.length - 1][0], last[1] - out[out.length - 1][1]) > step * 0.3) out.push(last)
  return out
}

const hashStr = (s: string) => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 0) % 100000
}

/**
 * Ущелье сверху: рваные кромки, две стены (на свету и в тени — свет слева сверху, как у гор),
 * извилистое тёмное дно и штрихи на теневой стене. К концам сужается до нуля.
 */
function drawCanyon(ctx: CanvasRenderingContext2D, smoothPts: Pt[], line: HomebrewMapLine, parch: boolean) {
  const pts = resample(smoothPts, 3)
  const n = pts.length
  if (n < 3) return
  const seed = hashStr(line.id)
  const half = CANYON_HALF * line.width
  const acc = [0]
  for (let i = 1; i < n; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const len = acc[n - 1] || 1
  const L: Pt[] = []
  const R: Pt[] = []
  const C: Pt[] = []
  const N: Pt[] = []
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)]
    const b = pts[Math.min(n - 1, i + 1)]
    const tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const nx = -(b[1] - a[1]) / tl
    const ny = (b[0] - a[0]) / tl
    const t = acc[i] / len
    const taper = Math.pow(Math.sin(Math.PI * t), 0.55)
    const s = acc[i]
    // кромки рваные: шум крупный и мелкий, у каждой стены свой
    // ширина гуляет по длине (расширения и теснины), край рвётся крупно и мелко
    // шум около 0.5 почти не виден — растягиваем его контраст
    const k = (v: number) => Math.min(1, Math.max(0, (v - 0.5) * 2.2 + 0.5))
    const body = 0.35 + 1.3 * k(vnoise(s / 70, 12.5, seed))
    const nl = k(vnoise(s / 12, 0.5, seed)) * 0.55 + vnoise(s / 4.5, 2.5, seed) * 0.3 + vnoise(s / 2, 5.5, seed) * 0.15
    const nr = k(vnoise(s / 12, 7.5, seed)) * 0.55 + vnoise(s / 4.5, 9.5, seed) * 0.3 + vnoise(s / 2, 11.5, seed) * 0.15
    const wl = half * taper * body * (0.3 + 1.2 * nl)
    const wr = half * taper * body * (0.3 + 1.2 * nr)
    // дно петляет между стенами
    const fo = (vnoise(s / 26, 4.5, seed) - 0.5) * (wl + wr) * 0.45
    const [px, py] = pts[i]
    L.push([px + nx * wl, py + ny * wl])
    R.push([px - nx * wr, py - ny * wr])
    C.push([px + nx * fo, py + ny * fo])
    N.push([nx, ny])
  }
  // вся выемка — цветом дна, поверх неё стены
  ctx.beginPath()
  ctx.moveTo(L[0][0], L[0][1])
  for (let i = 1; i < n; i++) ctx.lineTo(L[i][0], L[i][1])
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1])
  ctx.closePath()
  ctx.fillStyle = parch ? '#8c7858' : '#3e3024'
  ctx.fill()

  // освещённость стены: её склон смотрит к середине ущелья; свет приходит слева сверху
  const lx = -0.6
  const ly = -0.8
  const lit = parch ? [232, 219, 186] : [184, 158, 118]
  const dark = parch ? [150, 128, 96] : [88, 66, 46]
  const shadeOf = (side: 1 | -1, i: number) => {
    const d = -side * (N[i][0] * lx + N[i][1] * ly)
    return Math.min(1, Math.max(0, 0.5 + 0.6 * d))
  }
  const col = (k: number) =>
    `rgb(${Math.round(dark[0] + (lit[0] - dark[0]) * k)},${Math.round(dark[1] + (lit[1] - dark[1]) * k)},${Math.round(dark[2] + (lit[2] - dark[2]) * k)})`
  ctx.lineWidth = 0.6
  for (const [edge, side] of [
    [L, 1],
    [R, -1],
  ] as const) {
    // стена в две полосы: у кромки светлее, к дну темнее — так видна глубина
    const mid = (i: number, f: number): Pt => [edge[i][0] + (C[i][0] - edge[i][0]) * f, edge[i][1] + (C[i][1] - edge[i][1]) * f]
    for (let i = 0; i < n - 1; i++) {
      const sh = shadeOf(side, i)
      for (const [f0, f1, kk] of [
        [0, 0.5, sh],
        [0.5, 1, sh * 0.45],
      ] as const) {
        const c = col(kk)
        const a0 = mid(i, f0)
        const a1 = mid(i + 1, f0)
        const b1 = mid(i + 1, f1)
        const b0 = mid(i, f1)
        ctx.beginPath()
        ctx.moveTo(a0[0], a0[1])
        ctx.lineTo(a1[0], a1[1])
        ctx.lineTo(b1[0], b1[1])
        ctx.lineTo(b0[0], b0[1])
        ctx.closePath()
        ctx.fillStyle = c
        ctx.strokeStyle = c
        ctx.fill()
        ctx.stroke()
      }
    }
  }

  // штрихи по стенам от кромки к дну: в тени часто и длинно, на свету редко и коротко
  for (const dim of [true, false]) {
    ctx.strokeStyle = dim ? (parch ? 'rgba(43,33,22,.6)' : 'rgba(30,20,12,.5)') : parch ? 'rgba(43,33,22,.3)' : 'rgba(60,42,26,.3)'
    ctx.lineWidth = dim ? 0.8 : 0.7
    ctx.beginPath()
    for (const [edge, side] of [
      [L, 1],
      [R, -1],
    ] as const) {
      for (let i = 1; i < n - 1; i += dim ? 1 : 3) {
        if (dim !== shadeOf(side, i) < 0.5) continue
        const k = (dim ? 0.5 : 0.25) + 0.35 * vnoise(i * 0.9, side * 3, seed)
        ctx.moveTo(edge[i][0], edge[i][1])
        ctx.lineTo(edge[i][0] + (C[i][0] - edge[i][0]) * k, edge[i][1] + (C[i][1] - edge[i][1]) * k)
      }
    }
    ctx.stroke()
  }

  // дно
  ctx.beginPath()
  ctx.moveTo(C[0][0], C[0][1])
  for (let i = 1; i < n; i++) ctx.lineTo(C[i][0], C[i][1])
  ctx.strokeStyle = parch ? 'rgba(43,33,22,.8)' : '#22170e'
  ctx.lineWidth = Math.max(0.8, line.width * 0.9)
  ctx.stroke()

  // кромки — чернилами
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.3
  for (const edge of [L, R]) {
    ctx.beginPath()
    ctx.moveTo(edge[0][0], edge[0][1])
    for (let i = 1; i < n; i++) ctx.lineTo(edge[i][0], edge[i][1])
    ctx.stroke()
  }
}

// ---------- подписи ----------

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

/** Насколько дуга подписи провисает по высоте */
function arcSag(width: number, curve: number): number {
  const theta = Math.abs(curve) * 1.8
  if (theta < 0.03) return 0
  const R = width / theta
  return R * (1 - Math.cos(theta / 2))
}

interface LabelBox {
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
  ctx.letterSpacing = `${look.spacing * px}px`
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

function drawLabel(ctx: CanvasRenderingContext2D, lb: HomebrewMapLabel, style: MapStyle, W: number, H: number, selected: boolean) {
  if (!lb.text.trim() && !selected) return
  const look = LABEL_LOOK[lb.style] ?? LABEL_LOOK.region
  const px = look.px * lb.size
  const box = labelBox(ctx, lb, W, H)
  ctx.save()
  ctx.translate(box.cx, box.cy)
  ctx.rotate(box.angle)
  ctx.font = look.font(px)
  ctx.letterSpacing = `${look.spacing * px}px`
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
    const gap = look.spacing * px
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
  /** линия, которую сейчас ведут мышью (в пикселях карты) */
  draft?: { kind: HomebrewMapLine['kind']; width: number; points: Pt[] } | null
}

export function drawVectors(ctx: CanvasRenderingContext2D, map: Pick<HomebrewWorldMap, 'pins' | 'labels' | 'lines'>, o: DrawOpts) {
  const W = ctx.canvas.width
  const H = ctx.canvas.height
  const sel = o.selection
  // порядок: границы, дороги, реки — чтобы реки лежали поверх дорог
  const order = { canyon: -1, border: 0, road: 1, river: 2 }
  for (const line of [...map.lines].sort((a, b) => order[a.kind] - order[b.kind]))
    drawLine(ctx, line, o.style, W, H, sel?.kind === 'line' && sel.id === line.id)
  if (o.draft && o.draft.points.length > 1) {
    drawLine(
      ctx,
      {
        id: '_',
        kind: o.draft.kind,
        width: o.draft.width,
        points: o.draft.points.map(([x, y]) => [x / W, y / H]),
      },
      o.style,
      W,
      H,
      false,
    )
  }
  for (const lb of map.labels) drawLabel(ctx, lb, o.style, W, H, sel?.kind === 'label' && sel.id === lb.id)
  if (o.pins) for (const p of map.pins) drawPin(ctx, p, W, H, sel?.kind === 'pin' && sel.id === p.id, o.pinTitle?.(p) ?? p.label)
}

/** Что под курсором (пиксели карты); tol — допуск в пикселях карты */
export function hitTest(ctx: CanvasRenderingContext2D, map: Pick<HomebrewWorldMap, 'pins' | 'labels' | 'lines'>, x: number, y: number, tol: number): Selection {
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
  for (let i = map.lines.length - 1; i >= 0; i--) {
    const line = map.lines[i]
    const pts = toPx(line.points, W, H)
    for (let k = 1; k < pts.length; k++)
      if (segDist([x, y], pts[k - 1], pts[k]) <= line.width * (line.kind === 'canyon' ? CANYON_HALF : 3) + tol) return { kind: 'line', id: line.id }
  }
  return null
}
