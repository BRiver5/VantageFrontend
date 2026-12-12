/**
 * Рисование дизайна: одна грань (редактор, превью) или весь атлас (3D-кубики).
 *
 * Грань рисуется в её координатах: перед вызовом контекст сдвинут в центр грани
 * и масштабирован `scale(k, -k)` (y вверх, единица — вписанный радиус).
 * Два прохода: цвет и высота. В карте высот белое — поверхность, тёмное —
 * углубление (гравировка); из неё строится карта нормалей и затенение впадин.
 */
import { bounds, noise1, polyPath, rng, type P2 } from './geom'
import { diceFont, fontCss, loadDiceFont } from './fonts'
import { glyphText, needsMark, pipLayout } from './numbers'
import { drawPattern } from './patterns'
import type { WrapFrame } from './wrap'
import {
  bodyOf,
  numbersOf,
  usesHollow,
  type DiceDesign,
  type DieKind,
  type DieShape,
  type Layer,
  type NumberStyle,
  type Paint,
  type ShapeLayer,
  type StrokeLayer,
} from './types'

export interface FaceLabel {
  x: number
  y: number
  /** куда смотрит верх знака: atan2(dx, dy) в координатах грани */
  a: number
  /** размер относительно обычного */
  s: number
  text: string
}
export interface FaceLayout {
  value: number
  rect: [number, number, number, number]
  /** пикселей атласа на единицу грани */
  k: number
  poly: P2[]
  labels: FaceLabel[]
  /** полая форма: сколько треугольников медальона этой грани (по ним 3D-превью узнаёт грань под щелчком) */
  tris?: number
  /** сколько поворотов переводят рисунок грани сам в себя (у круглого медальона — по числу углов грани) */
  sym?: number
  /** положение грани в пространстве: по нему узоры «через грани» проецируются со сферы */
  frame?: WrapFrame
  /** старшая грань кубика (отмечает loadModels) */
  top?: boolean
}
export interface DieLayout {
  die: DieKind
  shape: DieShape
  faces: FaceLayout[]
}
export interface ModelFile {
  meshes: { name: string; [k: string]: unknown }[]
  colliderFaceMap: Record<string, Record<string, number>>
  vantageLayout: { atlas: { size: number; cell: number; grid: number; blank: [number, number, number, number] }; dice: Record<string, DieLayout> }
}
export interface Models {
  solid: ModelFile
  crystal: ModelFile
  /** полые формы: файл тяжёлый, грузится, только когда дизайну он нужен */
  hollow?: ModelFile
}

const fetchModel = (name: string) =>
  fetch(`/assets/dice/${name}.json`)
    .then((r) => (r.ok ? (r.json() as Promise<ModelFile>) : Promise.reject(new Error(name))))
    .then(markTop)

/**
 * Старшая грань каждого кубика (у d100 — «00», значение 0): её положение кладём в рамку каждой
 * грани, чтобы узоры через грани могли встать на неё (глаз «ока бездны» — в центр старшей грани).
 */
function markTop(file: ModelFile): ModelFile {
  for (const layout of Object.values(file.vantageLayout.dice)) {
    const rank = (v: number) => (layout.die === 'd100' && v === 0 ? 100 : v)
    const top = layout.faces.reduce((a, b) => (rank(b.value) > rank(a.value) ? b : a), layout.faces[0])
    const t = top?.frame
    if (!t) continue
    const h = t.n[0] * t.o[0] + t.n[1] * t.o[1] + t.n[2] * t.o[2]
    // направление на центр грани (у «воздушных змеев» d10 нормаль через него не проходит)
    const l = Math.hypot(...t.o)
    const anchor = { n: t.o.map((x) => x / l) as [number, number, number], r: t.r, ang: Math.atan(t.s / h) }
    for (const f of layout.faces) if (f.frame) f.frame.top = anchor
    top.top = true
  }
  return file
}
let modelsJob: Promise<Models> | null = null
let hollowJob: Promise<ModelFile> | null = null
let hollowFile: ModelFile | undefined

/**
 * Модели и раскладки (public/assets/dice, их строит scripts/dice/build-dice-models.mjs).
 * Полые формы — только если они есть в дизайне (или их попросили явно).
 */
export function loadModels(need?: Pick<DiceDesign, 'dice'> | boolean | null): Promise<Models> {
  modelsJob ??= Promise.all([fetchModel('solid'), fetchModel('crystal')]).then(([solid, crystal]) => ({ solid, crystal }))
  modelsJob.catch(() => (modelsJob = null))
  const wantHollow = need === true || (!!need && typeof need === 'object' && usesHollow(need))
  if (!wantHollow) return modelsJob.then((m) => ({ ...m, hollow: hollowFile }))
  hollowJob ??= fetchModel('hollow').then((h) => (hollowFile = h))
  hollowJob.catch(() => (hollowJob = null))
  return Promise.all([modelsJob, hollowJob]).then(([m, hollow]) => ({ ...m, hollow }))
}

/** Файл моделей для формы; полых ещё нет — обычная форма (пока грузится) */
export const modelFileOf = (models: Models, shape: DieShape): ModelFile =>
  shape === 'crystal' ? models.crystal : shape === 'hollow' ? (models.hollow ?? models.solid) : models.solid

export const layoutOf = (models: Models, die: DieKind, shape: DieShape): DieLayout =>
  modelFileOf(models, shape).vantageLayout.dice[die] ?? models.solid.vantageLayout.dice[die]

type Ctx = CanvasRenderingContext2D

/* ---------- краска ---------- */

export function paintStyle(g: Ctx, paint: Paint, poly: P2[]): string | CanvasGradient {
  if (paint.kind === 'solid') return paint.color
  const R = bounds(poly).r
  let grad: CanvasGradient
  if (paint.kind === 'linear') {
    const a = (paint.angle * Math.PI) / 180
    const dx = Math.cos(a) * R
    const dy = Math.sin(a) * R
    grad = g.createLinearGradient(-dx, -dy, dx, dy)
  } else grad = g.createRadialGradient(paint.x, paint.y, 0, paint.x, paint.y, Math.max(0.01, paint.r * R))
  for (const s of paint.stops) grad.addColorStop(Math.min(1, Math.max(0, s.at)), s.color)
  return grad
}

/** Основной цвет краски (для кистей со смешиванием и для образцов) */
export const paintColor = (p: Paint) => (p.kind === 'solid' ? p.color : (p.stops[0]?.color ?? '#ffffff'))

/* ---------- фигуры ---------- */

export function shapePath(s: Pick<ShapeLayer, 'shape' | 'w' | 'h' | 'param'>): Path2D {
  const p = new Path2D()
  const w = s.w / 2
  const h = s.h / 2
  const poly = (n: number, rot = Math.PI / 2, inner?: number) => {
    const m = inner ? n * 2 : n
    for (let i = 0; i < m; i++) {
      const a = rot + (i / m) * Math.PI * 2
      const r = inner && i % 2 ? inner : 1
      const x = Math.cos(a) * w * r
      const y = Math.sin(a) * h * r
      if (i) p.lineTo(x, y)
      else p.moveTo(x, y)
    }
    p.closePath()
  }
  switch (s.shape) {
    case 'circle':
      p.ellipse(0, 0, w, h, 0, 0, Math.PI * 2)
      break
    case 'ring': {
      const k = s.param ?? 0.6
      p.ellipse(0, 0, w, h, 0, 0, Math.PI * 2)
      p.ellipse(0, 0, w * k, h * k, 0, Math.PI * 2, 0, true)
      break
    }
    case 'triangle':
      poly(3)
      break
    case 'square':
      poly(4, Math.PI / 4)
      break
    case 'diamond':
      poly(4)
      break
    case 'pentagon':
      poly(5)
      break
    case 'hexagon':
      poly(6, 0)
      break
    case 'star':
      poly(Math.max(3, Math.round(s.param ?? 5)), Math.PI / 2, 0.45)
      break
    case 'cross': {
      const t = (s.param ?? 0.3) / 2
      p.rect(-w, -h * t * 2, w * 2, h * t * 4)
      p.rect(-w * t * 2, -h, w * t * 4, h * 2)
      break
    }
    case 'crescent': {
      const k = s.param ?? 0.35
      p.ellipse(0, 0, w, h, 0, -Math.PI / 2, Math.PI / 2, true)
      p.ellipse(w * k, 0, w * (1 - k * 0.2), h, 0, Math.PI / 2, -Math.PI / 2, false)
      p.closePath()
      break
    }
    case 'line':
      p.moveTo(-w, 0)
      p.lineTo(w, 0)
      break
    case 'arc': {
      const sweep = ((s.param ?? 180) * Math.PI) / 180
      p.ellipse(0, 0, w, h, 0, Math.PI / 2 - sweep / 2, Math.PI / 2 + sweep / 2)
      break
    }
    case 'rect':
      p.rect(-w, -h, w * 2, h * 2)
      break
  }
  return p
}

const isOpenShape = (s: ShapeLayer['shape']) => s === 'line' || s === 'arc'

function drawShape(g: Ctx, s: ShapeLayer, poly: P2[], heightPass: boolean) {
  g.save()
  g.translate(s.x, s.y)
  g.rotate((s.rot * Math.PI) / 180)
  const path = shapePath(s)
  if (s.fill && !isOpenShape(s.shape)) {
    g.fillStyle = heightPass ? '#000' : paintStyle(g, s.fill, poly)
    g.fill(path, 'evenodd')
  }
  if (s.stroke || isOpenShape(s.shape)) {
    g.lineWidth = s.stroke?.width ?? 0.06
    g.lineJoin = 'round'
    g.lineCap = 'round'
    g.strokeStyle = heightPass ? '#000' : paintStyle(g, s.stroke?.paint ?? s.fill ?? { kind: 'solid', color: '#fff' }, poly)
    g.stroke(path)
  }
  g.restore()
}

/* ---------- кисть ---------- */

function mixColor(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16)
  const pb = parseInt(b.slice(1), 16)
  const ch = (p: number, s: number) => (p >> s) & 255
  const c = (s: number) => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * t)
  return `rgb(${c(16)},${c(8)},${c(0)})`
}

type SP = [number, number, number]

/** Сгладить ломаную из событий мыши: Катмулл—Ром, точки не реже step */
function smoothPts(pts: SP[], step: number): SP[] {
  if (pts.length < 3) return pts
  const out: SP[] = [pts[0]]
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[Math.max(0, i - 1)]
    const b = pts[i]
    const c = pts[i + 1]
    const d = pts[Math.min(pts.length - 1, i + 2)]
    const n = Math.min(16, Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)))
    for (let k = 1; k <= n; k++) {
      const t = k / n
      const t2 = t * t
      const t3 = t2 * t
      const cr = (p0: number, p1: number, p2: number, p3: number) =>
        0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3)
      out.push([cr(a[0], b[0], c[0], d[0]), cr(a[1], b[1], c[1], d[1]), b[2] + (c[2] - b[2]) * t])
    }
  }
  return out
}

/** Круг в общий путь: обход «против часовой» в координатах грани, как у отрезков */
function addDab(path: Path2D, p: SP, r: number) {
  path.moveTo(p[0] + r, p[1])
  path.arc(p[0], p[1], r, 0, Math.PI * 2)
}

/** Отрезок переменной толщины: четырёхугольник с тем же направлением обхода, что у кругов */
function addSegment(path: Path2D, a: SP, b: SP, ra: number, rb: number) {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const l = Math.hypot(dx, dy)
  if (l < 1e-6) return
  const nx = -dy / l
  const ny = dx / l
  let q: P2[] = [
    [a[0] - nx * ra, a[1] - ny * ra],
    [b[0] - nx * rb, b[1] - ny * rb],
    [b[0] + nx * rb, b[1] + ny * rb],
    [a[0] + nx * ra, a[1] + ny * ra],
  ]
  let area = 0
  for (let i = 0; i < 4; i++) area += q[i][0] * q[(i + 1) % 4][1] - q[(i + 1) % 4][0] * q[i][1]
  if (area < 0) q = q.reverse()
  path.moveTo(q[0][0], q[0][1])
  for (let i = 1; i < 4; i++) path.lineTo(q[i][0], q[i][1])
  path.closePath()
}

export function drawStroke(g: Ctx, s: StrokeLayer, poly: P2[], heightPass: boolean, body?: Paint) {
  const { brush, pts } = s
  if (pts.length === 0) return
  const ink = heightPass ? (s.erase ? '#fff' : '#000') : null
  const style = ink ?? paintStyle(g, s.erase && body ? body : brush.paint, poly)
  const base = paintColor(brush.paint)
  // длина пути — для перехода во второй цвет
  const lens = [0]
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const total = lens[lens.length - 1] || 1
  const colorAt = (i: number) => ink ?? (brush.mix && !s.erase ? mixColor(base, brush.mix, lens[i] / total) : style)

  if (brush.noise <= 0.01) {
    // гладкая линия: сглаженный путь, залитый одной фигурой — без «бусин» на стыках
    const line = smoothPts(pts, Math.max(brush.size * 0.2, 0.01))
    const rad = (p: number) => (brush.size / 2) * Math.max(0.15, p || 1)
    if (brush.softness > 0.01) g.filter = `blur(${(brush.softness * brush.size * 0.5 * Math.hypot(g.getTransform().a, g.getTransform().b)).toFixed(2)}px)`
    if (brush.mix && !s.erase && !ink) {
      // переход цвета вдоль мазка: кусками, каждый своим цветом
      const L = [0]
      for (let i = 1; i < line.length; i++) L.push(L[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))
      const T = L[L.length - 1] || 1
      for (let i = 0; i < line.length; i++) {
        const path = new Path2D()
        addDab(path, line[i], rad(line[i][2]))
        if (i > 0) addSegment(path, line[i - 1], line[i], rad(line[i - 1][2]), rad(line[i][2]))
        g.fillStyle = mixColor(base, brush.mix, L[i] / T)
        g.fill(path, 'nonzero')
      }
    } else {
      const path = new Path2D()
      for (let i = 0; i < line.length; i++) {
        addDab(path, line[i], rad(line[i][2]))
        if (i > 0) addSegment(path, line[i - 1], line[i], rad(line[i - 1][2]), rad(line[i][2]))
      }
      g.fillStyle = style
      g.fill(path, 'nonzero')
    }
    g.filter = 'none'
    return
  }
  // рваная кисть: отпечатки вдоль пути со случайным сдвигом, размером и прозрачностью
  const rand = rng(brush.seed)
  const wobble = noise1(brush.seed + 7)
  const step = Math.max(brush.size * 0.12, 0.004)
  let dist = 0
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0, p0] = pts[i - 1]
    const [x1, y1, p1] = pts[i]
    const seg = Math.hypot(x1 - x0, y1 - y0)
    for (let t = 0; t < seg; t += step) {
      const f = t / seg
      const x = x0 + (x1 - x0) * f
      const y = y0 + (y1 - y0) * f
      const pr = p0 + (p1 - p0) * f || 1
      const r = (brush.size / 2) * pr * (1 + (wobble((dist + t) * 6) - 0.5) * brush.noise)
      const jx = (rand() - 0.5) * brush.noise * brush.size * 0.5
      const jy = (rand() - 0.5) * brush.noise * brush.size * 0.5
      g.globalAlpha = Math.max(0.05, 1 - rand() * brush.noise * 0.85)
      const col = colorAt(i)
      if (brush.softness > 0.01 && typeof col === 'string') {
        const grad = g.createRadialGradient(x + jx, y + jy, 0, x + jx, y + jy, r)
        grad.addColorStop(Math.max(0, 1 - brush.softness), col)
        grad.addColorStop(1, 'rgba(0,0,0,0)')
        g.fillStyle = grad
      } else g.fillStyle = col
      g.beginPath()
      g.arc(x + jx, y + jy, Math.max(0.002, r), 0, Math.PI * 2)
      g.fill()
    }
    dist += seg
  }
  g.globalAlpha = 1
}

/* ---------- слои и числа ---------- */

/**
 * Проходы рисования: color — цвет; height — высота (гравировка тёмным по белому);
 * enamel — маска эмали для хрома: всё нарисованное поверх корпуса (слои, числа)
 * непрозрачным по прозрачному, ластик стирает.
 */
export type FacePass = 'color' | 'height' | 'enamel'

function drawLayer(g: Ctx, layer: Layer, poly: P2[], pass: FacePass, body: Paint, frame?: WrapFrame) {
  if (layer.hidden) return
  const ink = pass !== 'color'
  const erase = layer.t === 'stroke' && layer.erase
  if (pass === 'height' && layer.mode !== 'engrave' && !erase) return
  g.save()
  g.globalAlpha = layer.opacity
  if (!ink && !erase) g.globalCompositeOperation = layer.blend
  if (pass === 'enamel' && erase) g.globalCompositeOperation = 'destination-out'
  if (layer.t === 'shape') drawShape(g, layer, poly, ink)
  else if (layer.t === 'stroke') drawStroke(g, layer, poly, ink, body)
  else {
    const style = ink ? '#000' : paintStyle(g, layer.paint, poly)
    g.fillStyle = style
    g.strokeStyle = style
    drawPattern(g, layer, poly, frame)
  }
  g.restore()
}

/** Число на грани: шрифтом, точками или своим рисунком */
/**
 * Градиент цифры — по самому знаку, а не по грани: каждая цифра переливается целиком.
 * Строится в системе знака (y вниз), unit — сколько единиц этой системы в единице грани.
 */
function glyphPaint(g: Ctx, paint: Paint, size: number, unit: number): string | CanvasGradient {
  if (paint.kind === 'solid') return paint.color
  const R = size * 0.6 * unit
  let grad: CanvasGradient
  if (paint.kind === 'linear') {
    // угол задан в координатах грани (y вверх)
    const a = (paint.angle * Math.PI) / 180
    grad = g.createLinearGradient(-Math.cos(a) * R, Math.sin(a) * R, Math.cos(a) * R, -Math.sin(a) * R)
  } else grad = g.createRadialGradient(paint.x * R, -paint.y * R, 0, paint.x * R, -paint.y * R, Math.max(0.01, paint.r * R))
  for (const s of paint.stops) grad.addColorStop(Math.min(1, Math.max(0, s.at)), s.color)
  return grad
}

function drawLabel(g: Ctx, label: FaceLabel, style: NumberStyle, poly: P2[], k: number, die: DieKind, pass: FacePass, editor = false) {
  if (pass === 'height' && !style.engrave) return
  const tens = die === 'd100'
  g.save()
  g.translate(label.x, label.y)
  g.scale(1, -1) // дальше y вниз, как у текста
  g.rotate(label.a)
  const size = label.s * style.size
  const color = pass !== 'color' ? '#000' : glyphPaint(g, style.paint, size, 1)
  if (style.system === 'pips') {
    const { pts, r } = pipLayout(label.text, tens)
    g.fillStyle = color
    for (const [x, y] of pts) {
      g.beginPath()
      g.arc(x * size * 0.85, -y * size * 0.85, r * size, 0, Math.PI * 2)
      g.fill()
    }
  } else if (style.system === 'custom') {
    const strokes = style.custom[label.text]
    if (strokes?.length) {
      g.scale(size, -size) // свои знаки нарисованы в координатах грани (y вверх)
      // цвет — текущий цвет чисел, а не тот, каким знак рисовали
      for (const s of strokes) drawStroke(g, { ...s, brush: { ...s.brush, paint: style.paint } }, poly, pass !== 'color')
    } else {
      // ещё не нарисованный знак: на кубике — обычной цифрой, на столе — бледной подсказкой
      g.fillStyle = color
      if (editor) g.globalAlpha = 0.35
      drawText(g, label.text, style, size, k, poly, pass)
    }
  } else {
    g.fillStyle = color
    drawText(g, glyphText(style.system, label.text, tens) ?? label.text, style, size, k, poly, pass)
    if (needsMark(style.system, label.text) && style.mark69) {
      g.fillRect(-0.3 * size, 0.5 * size, 0.6 * size, 0.08 * size)
    }
  }
  g.restore()
}

/** Текст в пикселях атласа: canvas плохо рисует шрифт меньше пикселя */
function drawText(g: Ctx, text: string, style: NumberStyle, size: number, k: number, poly: P2[], pass: FacePass) {
  const font = style.system === 'runes' ? diceFont('runic') : diceFont(style.font)
  const px = Math.max(4, size * 1.05 * (font.scale ?? 1) * k)
  g.save()
  g.scale(1 / k, 1 / k)
  g.font = fontCss(font, px)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  // длинные подписи (римские, «100») сжимаются по ширине грани
  const maxW = Math.min(bounds(poly).w * 0.8, 1.75 * Math.max(1, size)) * k
  const w = g.measureText(text).width
  if (w > maxW) g.scale(maxW / w, maxW / w)
  if (pass === 'color' && style.paint.kind !== 'solid') g.fillStyle = glyphPaint(g, style.paint, size, k)
  // в карте высот обводки нет (гравируется только сам знак), в маске эмали она — тоже эмаль
  if (style.outline && pass !== 'height') {
    g.lineWidth = style.outline.width * k
    g.strokeStyle = pass === 'enamel' ? '#000' : style.outline.color
    g.lineJoin = 'round'
    g.strokeText(text, 0, px * 0.04)
  }
  g.fillText(text, 0, px * 0.04)
  g.restore()
}

export interface FaceDrawOpts {
  /** что рисуем: цвет, высоту (гравировку) или маску эмали */
  pass: FacePass
  /** пикселей на единицу грани (для текста) */
  k: number
  /** не рисовать числа (для отладки и образцов) */
  noNumbers?: boolean
  /** рисуем на столе: недорисованные свои знаки — бледной подсказкой */
  editor?: boolean
}

/** Нарисовать грань. Контекст: центр грани, scale(k, -k) */
export function drawFace(g: Ctx, design: DiceDesign, die: DieKind, face: FaceLayout, opts: FaceDrawOpts) {
  const poly = face.poly
  g.save()
  g.beginPath()
  polyPath(g, poly)
  g.clip()
  if (opts.pass === 'color') {
    g.fillStyle = paintStyle(g, bodyOf(design, die), poly)
    g.fillRect(-50, -50, 100, 100)
  } else if (opts.pass === 'height') {
    g.fillStyle = '#fff'
    g.fillRect(-50, -50, 100, 100)
    // мягкие стенки углублений
    g.filter = `blur(${(1.2 / opts.k).toFixed(4)}px)`
  }
  const layers = [...design.layers, ...design.dice[die].layers, ...(design.dice[die].faces[String(face.value)] ?? [])]
  const body = bodyOf(design, die)
  const style = numbersOf(design, die)
  // крит без числа: узорам через грани сообщаем об этом (у глаза тогда зрачок-щель, а не место под число)
  const blank = !!style.blankTop && die !== 'd4'
  const frame = blank && face.frame?.top ? { ...face.frame, top: { ...face.frame.top, blank: true } } : face.frame
  for (const layer of layers) drawLayer(g, layer, poly, opts.pass, body, frame)
  if (!opts.noNumbers && !(blank && face.top)) {
    for (const label of face.labels) drawLabel(g, label, style, poly, opts.k, die, opts.pass, opts.editor)
  }
  g.restore()
}

/** Есть ли в дизайне гравировка (иначе карту рельефа не строим) */
export function hasEngraving(design: DiceDesign): boolean {
  const any = (ls: Layer[]) => ls.some((l) => l.mode === 'engrave' && !l.hidden)
  if (design.numbers.engrave || any(design.layers)) return true
  return Object.values(design.dice).some((d) => d.numbers?.engrave || any(d.layers) || Object.values(d.faces).some(any))
}

/** Шрифты, нужные дизайну */
export async function loadDesignFonts(design: DiceDesign): Promise<void> {
  const ids = new Set<string>([design.numbers.font])
  for (const d of Object.values(design.dice)) if (d.numbers) ids.add(d.numbers.font)
  const systems = [design.numbers, ...Object.values(design.dice).map((d) => d.numbers)].filter(Boolean) as NumberStyle[]
  if (systems.some((s) => s.system === 'runes')) ids.add('runic')
  await Promise.all([...ids].map((id) => loadDiceFont(diceFont(id))))
}

export interface Atlas {
  color: HTMLCanvasElement
  /** карта нормалей (если есть гравировка) */
  normal: HTMLCanvasElement | null
  /**
   * хром: карта отражения (specularTexture) — металл цветом корпуса/рёбер (им тонируется
   * отражение), эмаль (слои и числа) — почти чёрная. В цветовой карте металл при этом затемнён:
   * цвет металла даёт отражение, а не рассеянный свет.
   */
  metal: HTMLCanvasElement | null
}

/** Доля рассеянного света у хрома: остальное — отражение */
const CHROME_DIFFUSE = 0.12
/** Отражение эмали (слоёв и чисел на хроме): чуть-чуть, как у глянцевой краски */
const ENAMEL_SHINE = '#262626'

/**
 * Весь атлас набора: грани всех кубиков в их ячейках.
 * scale — во сколько раз крупнее рисовать (UV те же, относительные): полка в профиле рисует d20 вдвое
 * чётче и вырезает его клетки (atlasCells), броскам хватает обычного размера.
 */
export async function renderAtlas(design: DiceDesign, models: Models, only?: DieKind[], scale = 1): Promise<Atlas> {
  await loadDesignFonts(design)
  const info = models.solid.vantageLayout.atlas
  const S = scale
  const size = info.size * S
  const color = document.createElement('canvas')
  color.width = color.height = size
  const g = color.getContext('2d')
  if (!g) throw new Error('canvas')
  const engraved = hasEngraving(design)
  const chrome = design.finish === 'chrome'
  const enamel = chrome ? document.createElement('canvas') : null
  const e = enamel?.getContext('2d') ?? null
  if (enamel) enamel.width = enamel.height = size
  const height = engraved ? document.createElement('canvas') : null
  const h = height?.getContext('2d', { willReadFrequently: true }) ?? null
  if (height) height.width = height.height = size
  if (h) ((h.fillStyle = '#fff'), h.fillRect(0, 0, size, size))

  // пустая ячейка — скосы рёбер и концы кристаллов: цвет рёбер
  const [bx, by, bw, bh] = info.blank.map((v) => v * S)
  g.fillStyle = design.edge
  g.fillRect(bx, by, bw, bh)
  for (const die of Object.keys(design.dice) as DieKind[]) {
    if (only && !only.includes(die)) continue
    const layout = layoutOf(models, die, design.dice[die].shape)
    for (const face of layout.faces) {
      const [x, y, w, hh] = face.rect.map((v) => v * S)
      // полая форма: вокруг круглого медальона — кромка цвета рёбер
      if (layout.shape === 'hollow') {
        g.fillStyle = design.edge
        g.fillRect(x, y, w, hh)
      }
      for (const [ctx, pass] of [
        [g, 'color'],
        [h, 'height'],
        [e, 'enamel'],
      ] as const) {
        if (!ctx) continue
        ctx.save()
        ctx.translate(x + w / 2, y + hh / 2)
        ctx.scale(face.k * S, -face.k * S)
        drawFace(ctx, design, die, face, { pass, k: face.k * S })
        ctx.restore()
      }
    }
  }
  if (h && height) {
    // впадины темнее: свет в них попадает хуже
    g.save()
    g.globalCompositeOperation = 'multiply'
    g.globalAlpha = 0.45
    g.drawImage(height, 0, 0)
    g.restore()
  }
  let soft = h
  if (h && height) {
    // чуть размытая высота — у впадин пологие стенки, а не лесенка пикселей
    const blurred = document.createElement('canvas')
    blurred.width = blurred.height = size
    const bg = blurred.getContext('2d', { willReadFrequently: true })
    if (bg) {
      bg.filter = `blur(${1.2 * S}px)`
      bg.drawImage(height, 0, 0)
      soft = bg
    }
  }
  let metal: HTMLCanvasElement | null = null
  if (enamel) {
    // отражение: цвет металла там, где нет эмали; под эмалью — почти чёрное
    metal = document.createElement('canvas')
    metal.width = metal.height = size
    const m = metal.getContext('2d')
    if (m) {
      m.drawImage(color, 0, 0)
      m.globalCompositeOperation = 'destination-out'
      m.drawImage(enamel, 0, 0)
      m.globalCompositeOperation = 'destination-over'
      m.fillStyle = ENAMEL_SHINE
      m.fillRect(0, 0, size, size)
    }
    // рассеянный цвет металла приглушаем, эмаль оставляем как есть
    const dim = document.createElement('canvas')
    dim.width = dim.height = size
    const dg = dim.getContext('2d')
    if (dg) {
      dg.fillStyle = `rgba(0,0,0,${1 - CHROME_DIFFUSE})`
      dg.fillRect(0, 0, size, size)
      dg.globalCompositeOperation = 'destination-out'
      dg.drawImage(enamel, 0, 0)
      g.drawImage(dim, 0, 0)
    }
  }
  return { color, normal: height && soft ? normalMap(soft, size) : null, metal }
}

/** Карта нормалей из карты высот (Собель) */
function normalMap(h: Ctx, size: number, strength = 3): HTMLCanvasElement {
  const src = h.getImageData(0, 0, size, size).data
  const out = document.createElement('canvas')
  out.width = out.height = size
  const o = out.getContext('2d')
  if (!o) return out
  const img = o.createImageData(size, size)
  const d = img.data
  const H = (x: number, y: number) => src[(Math.min(size - 1, Math.max(0, y)) * size + Math.min(size - 1, Math.max(0, x))) * 4] / 255
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1) - H(x - 1, y - 1) - 2 * H(x - 1, y) - H(x - 1, y + 1)
      const dy = H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1) - H(x - 1, y - 1) - 2 * H(x, y - 1) - H(x + 1, y - 1)
      let nx = -dx * strength
      let ny = dy * strength
      let nz = 1
      const l = Math.hypot(nx, ny, nz)
      nx /= l
      ny /= l
      nz /= l
      const i = (y * size + x) * 4
      d[i] = (nx * 0.5 + 0.5) * 255
      d[i + 1] = (ny * 0.5 + 0.5) * 255
      d[i + 2] = (nz * 0.5 + 0.5) * 255
      d[i + 3] = 255
    }
  o.putImageData(img, 0, 0)
  return out
}

/** Холст → адрес для текстуры Babylon */
export function canvasUrl(c: HTMLCanvasElement): Promise<string> {
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(URL.createObjectURL(b)) : reject(new Error('toBlob'))), 'image/png'))
}

export const seed = () => Math.floor(Math.random() * 1e9)
export { rng }
