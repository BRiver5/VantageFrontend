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
import { withEdges } from './edges'
import { prependShards } from './shards'
import { drawPattern } from './patterns'
import { FINISH } from './finish'
import type { WrapFrame } from './wrap'
import {
  CLARITY_DEFAULT,
  DIE_KINDS,
  bodyOf,
  isGlassy,
  numbersOf,
  usesHollow,
  type DiceDesign,
  type DieKind,
  type DieShape,
  type Layer,
  type Material,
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

/** ink — рисовать одним цветом (проходы-маски), null — своей краской */
function drawShape(g: Ctx, s: ShapeLayer, poly: P2[], ink: string | null) {
  g.save()
  g.translate(s.x, s.y)
  g.rotate((s.rot * Math.PI) / 180)
  const path = shapePath(s)
  if (s.fill && !isOpenShape(s.shape)) {
    g.fillStyle = ink ?? paintStyle(g, s.fill, poly)
    g.fill(path, 'evenodd')
  }
  if (s.stroke || isOpenShape(s.shape)) {
    g.lineWidth = s.stroke?.width ?? 0.06
    g.lineJoin = 'round'
    g.lineCap = 'round'
    g.strokeStyle = ink ?? paintStyle(g, s.stroke?.paint ?? s.fill ?? { kind: 'solid', color: '#fff' }, poly)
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

/** ink — весь мазок одним цветом (проходы-маски), null — краской кисти (ластик — краской корпуса body) */
export function drawStroke(g: Ctx, s: StrokeLayer, poly: P2[], ink: string | null, body?: Paint) {
  const { brush, pts } = s
  if (pts.length === 0) return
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
 * enamel — маска эмали для хрома: всё нарисованное поверх корпуса (слои и числа, кроме
 * металла) непрозрачным по прозрачному, ластик стирает;
 * metal / glow — слои и числа из этого материала своей краской, всё прочее поверх них
 * вырезает их (по альфе — маска, по цвету — оттенок металла или цвет свечения).
 */
export type FacePass = 'color' | 'height' | 'enamel' | 'metal' | 'glow'

/** Как слой или число рисуется в проходе: краской, одним цветом, вырезом или никак */
type How = 'paint' | 'ink' | 'cut' | 'skip'
function howIn(pass: FacePass, material: Material, erase: boolean, engrave: boolean): How {
  switch (pass) {
    case 'color':
      return 'paint'
    case 'height':
      return engrave || erase ? 'ink' : 'skip'
    case 'enamel':
      return erase || material === 'metal' ? 'cut' : 'ink'
    default:
      return !erase && material === pass ? 'paint' : 'cut'
  }
}

/** cut — ластик вырезает до прозрачности (картинка внутри хрусталя), а не возвращает корпус */
function drawLayer(g: Ctx, layer: Layer, poly: P2[], pass: FacePass, body: Paint, frame?: WrapFrame, cut = false) {
  if (layer.hidden) return
  const erase = layer.t === 'stroke' && !!layer.erase
  const how = howIn(pass, layer.material ?? 'paint', erase, layer.mode === 'engrave')
  if (how === 'skip') return
  const ink = how === 'paint' ? null : pass === 'height' && erase ? '#fff' : '#000'
  g.save()
  g.globalAlpha = layer.opacity
  if (pass === 'color' && !erase) g.globalCompositeOperation = layer.blend
  if (how === 'cut' || (cut && erase)) g.globalCompositeOperation = 'destination-out'
  if (layer.t === 'shape') drawShape(g, layer, poly, ink)
  else if (layer.t === 'stroke') drawStroke(g, layer, poly, ink, body)
  else {
    const style = ink ?? paintStyle(g, layer.paint, poly)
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

/** word — своё слово вместо числа (DieDesign.labels): шрифтом набора, ужатое по ширине грани */
function drawLabel(g: Ctx, label: FaceLabel, style: NumberStyle, poly: P2[], k: number, die: DieKind, pass: FacePass, editor = false, word?: string) {
  const how = howIn(pass, style.material ?? 'paint', false, style.engrave)
  if (how === 'skip') return
  const tens = die === 'd100'
  g.save()
  g.translate(label.x, label.y)
  g.scale(1, -1) // дальше y вниз, как у текста
  g.rotate(label.a)
  if (how === 'cut') g.globalCompositeOperation = 'destination-out'
  const size = label.s * style.size
  const color = how !== 'paint' ? '#000' : glyphPaint(g, style.paint, size, 1)
  const text = { how, pass, die }
  if (word) {
    g.fillStyle = color
    drawText(g, word, style, size, k, poly, text, true)
  } else if (style.system === 'pips') {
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
      for (const s of strokes) drawStroke(g, { ...s, brush: { ...s.brush, paint: style.paint } }, poly, how === 'paint' ? null : '#000')
    } else {
      // ещё не нарисованный знак: на кубике — обычной цифрой, на столе — бледной подсказкой
      g.fillStyle = color
      if (editor) g.globalAlpha = 0.35
      drawText(g, label.text, style, size, k, poly, text)
    }
  } else {
    g.fillStyle = color
    drawText(g, glyphText(style.system, label.text, tens) ?? label.text, style, size, k, poly, text)
    if (needsMark(style.system, label.text) && style.mark69) {
      g.fillRect(-0.3 * size, 0.5 * size, 0.6 * size, 0.08 * size)
    }
  }
  g.restore()
}

/**
 * Текст в пикселях атласа: canvas плохо рисует шрифт меньше пикселя.
 * word — своё слово: всегда шрифтом набора и ужимается по ширине всей грани.
 */
function drawText(g: Ctx, text: string, style: NumberStyle, size: number, k: number, poly: P2[], at: { how: How; pass: FacePass; die: DieKind }, word = false) {
  const { how, pass } = at
  const font = style.system === 'runes' && !word ? diceFont('runic') : diceFont(style.font)
  const px = Math.max(4, size * 1.05 * (font.scale ?? 1) * k)
  g.save()
  g.scale(1 / k, 1 / k)
  g.font = fontCss(font, px)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  // длинные подписи (римские, «100») сжимаются по ширине грани
  // слово — в пределах вписанного круга грани (единица — его радиус), у d4 — в своём углу
  const maxW = (word ? (at.die === 'd4' ? 0.95 : 1.6) : Math.min(bounds(poly).w * 0.8, 1.75 * Math.max(1, size))) * k
  const w = g.measureText(text).width
  if (w > maxW) g.scale(maxW / w, maxW / w)
  if (how === 'paint' && style.paint.kind !== 'solid') g.fillStyle = glyphPaint(g, style.paint, size, k)
  // в карте высот обводки нет (гравируется только сам знак), в масках она — часть числа
  if (style.outline && pass !== 'height') {
    g.lineWidth = style.outline.width * k
    g.strokeStyle = how === 'paint' ? style.outline.color : '#000'
    g.lineJoin = 'round'
    g.strokeText(text, 0, px * 0.04)
  }
  g.fillText(text, 0, px * 0.04)
  g.restore()
}

export interface FaceDrawOpts {
  /** что рисуем: цвет, высоту (гравировку), маску эмали или маски материалов */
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
    // хрусталь: корпус полупрозрачный, слои и числа поверх — плотные
    if (isGlassy(design.finish)) g.globalAlpha = glassBody(design)
    g.fillRect(-50, -50, 100, 100)
    g.globalAlpha = 1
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
  // свои слова: у d4 — по числу в каждом углу, у остальных — по значению грани
  const words = design.dice[die].labels
  const wordOf = (label: FaceLabel) => words?.[die === 'd4' ? label.text : String(face.value)]
  if (!opts.noNumbers) {
    for (const label of face.labels) {
      const word = wordOf(label)
      // крит без числа пуст, только если на нём нет своего слова
      if (blank && face.top && !word) continue
      drawLabel(g, label, style, poly, opts.k, die, opts.pass, opts.editor, word)
    }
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
  /** карта нормалей (если есть гравировка, блёстки или матовое стекло) */
  normal: HTMLCanvasElement | null
  /**
   * Карта материала (specularTexture): rgb — сила и цвет блика (им же тонируется отражение),
   * alpha — доля отражения окружения. Металл — цветом своей краски, alpha 1; остальное — как
   * корпус отделки (у хрома слои и числа — эмаль, почти не отражают). В цветовой карте металл
   * затемнён: его цвет даёт отражение, а не рассеянный свет. Только у хрома и у дизайнов
   * со слоями или числами из металла.
   */
  metal: HTMLCanvasElement | null
  /** Карта свечения (emissiveTexture): светящиеся слои и числа своим цветом, остальное чёрное */
  glow: HTMLCanvasElement | null
}

/** Есть ли в дизайне слои или числа из этого материала */
export function usesMaterial(design: DiceDesign, material: Material): boolean {
  const any = (ls: Layer[]) => ls.some((l) => l.material === material && !l.hidden)
  if (design.numbers.material === material || any(design.layers)) return true
  return Object.values(design.dice).some((d) => d.numbers?.material === material || any(d.layers) || Object.values(d.faces).some(any))
}

/** Доля рассеянного света у хрома: остальное — отражение */
const CHROME_DIFFUSE = 0.12
/** Рассеянный свет металлических слоёв на других отделках */
const METAL_DIFFUSE = 0.45
/** Рассеянный свет под свечением: цвет даёт само свечение, иначе на свету оно выгорает в белое */
const GLOW_DIFFUSE = 0.45
/** Отражение эмали (слоёв и чисел на хроме): чуть-чуть, как у глянцевой краски */
const ENAMEL_SHINE = '#262626'

/* ---------- хрусталь: картинка внутри ---------- */

/**
 * Прозрачность корпуса и рёбер хрусталя (альфа атласа): чем чище хрусталь, тем меньше краски
 * в корпусе. Остальное — блики и отражения по краям (Френель, theme.ts): так стекло и выглядит.
 */
const glassBody = (d: DiceDesign) => (d.finish === 'frost' ? 0.3 : 0.03) + (1 - (d.clarity ?? CLARITY_DEFAULT)) * 0.5
const glassEdge = (d: DiceDesign) => Math.min(1, glassBody(d) * 1.6 + 0.12)

type Rect = [number, number, number, number]

/**
 * Клетка атласа под картинку внутри хрусталя: свободный квадрат 2×2 клетки (не занятый
 * гранями кубиков этого набора и клеткой рёбер). Одна и та же для атласа и для модели (withCore).
 */
export function coreCell(models: Models, design: DiceDesign): Rect {
  const { cell, grid, blank } = models.solid.vantageLayout.atlas
  const used = new Set<string>()
  const mark = ([x, y, w, h]: number[]) => {
    for (let cx = Math.floor(x / cell); cx < Math.ceil((x + w) / cell); cx++)
      for (let cy = Math.floor(y / cell); cy < Math.ceil((y + h) / cell); cy++) used.add(`${cx},${cy}`)
  }
  mark(blank)
  for (const die of DIE_KINDS) for (const f of layoutOf(models, die, design.dice[die].shape).faces) mark(f.rect)
  const free = (cx: number, cy: number) => !used.has(`${cx},${cy}`)
  for (let cy = grid - 2; cy >= 0; cy--)
    for (let cx = grid - 2; cx >= 0; cx--) if (free(cx, cy) && free(cx + 1, cy) && free(cx, cy + 1) && free(cx + 1, cy + 1)) return [cx * cell, cy * cell, cell * 2, cell * 2]
  for (let cy = grid - 1; cy >= 0; cy--) for (let cx = grid - 1; cx >= 0; cx--) if (free(cx, cy)) return [cx * cell, cy * cell, cell, cell]
  return [0, 0, cell, cell]
}

/**
 * Плотная укладка клеток одного кубика: его грани, клетка рёбер и картинка хрусталя рядами
 * на маленьком холсте вместо целого атласа. Атлас набора — 2048² (на полке 4096²), а клетки
 * одного d20 — седьмая часть: рисовать и считать рельеф по всему атласу — секунды впустую.
 */
export interface Packing {
  /** сторона холста, px */
  size: number
  /** масштаб клеток относительно атласа */
  S: number
  /** сторона атласа модели (единицы UV) */
  atlas: number
  /** клетки в атласе и их место на холсте */
  cells: Rect[]
  dest: [number, number][]
  /** номер клетки рёбер (сразу за гранями) */
  edge: number
}

export function packDie(models: Models, design: DiceDesign, die: DieKind, S = 1): Packing {
  const info = models.solid.vantageLayout.atlas
  const faces = layoutOf(models, die, design.dice[die].shape).faces
  const cells: Rect[] = [...faces.map((f) => f.rect), info.blank]
  if (isGlassy(design.finish) && design.core) cells.push(coreCell(models, design))
  const full = info.size * S
  for (let size = 256; ; size *= 2) {
    let x = 0
    let y = 0
    let row = 0
    const dest = cells.map(([, , w, h]): [number, number] => {
      if (x + w * S > size) {
        x = 0
        y += row
        row = 0
      }
      const at: [number, number] = [x, y]
      x += w * S
      row = Math.max(row, h * S)
      return at
    })
    if (y + row <= size || size >= full) return { size, S, atlas: info.size, cells, dest, edge: faces.length }
  }
}

/** UV модели под укладку (текстура перевёрнута по высоте: y на холсте = (1 − v) · размер) */
export function packUvs(uvs: number[], p: Packing): number[] {
  const next = uvs.slice()
  for (let k = 0; k < uvs.length; k += 2) {
    // пометка картинки хрусталя — сдвиг u на 2 или 4 (theme.ts → CORE_VERTEX): сохраняем её
    const mark = uvs[k] > 1.5 ? Math.floor(uvs[k] / 2) * 2 : 0
    // осколки-переливы (u ≥ 6): текстуру не берут, их UV — данные для шейдера, не трогаем
    if (mark >= 6) continue
    const px = (uvs[k] - mark) * p.atlas
    const py = (1 - uvs[k + 1]) * p.atlas
    let j = p.cells.findIndex(([x, y, w, h]) => px >= x - 0.5 && px <= x + w + 0.5 && py >= y - 0.5 && py <= y + h + 0.5)
    // вне своих клеток — только скосы рёбер: их цвет в клетке рёбер
    if (j < 0) j = p.edge
    const [x, y] = p.cells[j]
    next[k] = (p.dest[j][0] + (px - x) * p.S) / p.size + mark
    next[k + 1] = 1 - (p.dest[j][1] + (py - y) * p.S) / p.size
  }
  return next
}

const rgba =(hex: string, a: number) => {
  const m = /^#?([0-9a-f]{6})/i.exec(hex)
  const n = m ? parseInt(m[1], 16) : 0xffb347
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

/** Квадрат картинки внутри: рисунок занимает ±1, клетка атласа — ±CORE_EXTENT */
const CORE_SQUARE: P2[] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
]
export const CORE_EXTENT = 1.1

/**
 * Картинка внутри: свечение и слои (координаты как у грани, контекст уже в них).
 * Ластик вырезает до прозрачности. Рисует и атлас, и холст редактора.
 */
export function paintCore(g: Ctx, design: DiceDesign) {
  const core = design.core
  if (!core) return
  if (core.glow) {
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, 1.08)
    glow.addColorStop(0, rgba(core.glow, 0.75))
    glow.addColorStop(0.45, rgba(core.glow, 0.32))
    glow.addColorStop(1, rgba(core.glow, 0))
    g.fillStyle = glow
    g.fillRect(-CORE_EXTENT, -CORE_EXTENT, CORE_EXTENT * 2, CORE_EXTENT * 2)
  }
  for (const layer of core.layers) drawLayer(g, layer, CORE_SQUARE, 'color', design.body, undefined, true)
}

/** Картинка внутри в клетке атласа */
function drawCore(g: Ctx, design: DiceDesign, [x, y, w, h]: Rect) {
  if (!design.core) return
  g.save()
  g.beginPath()
  g.rect(x, y, w, h)
  g.clip()
  g.clearRect(x, y, w, h)
  g.translate(x + w / 2, y + h / 2)
  const k = w / 2 / CORE_EXTENT
  g.scale(k, -k)
  paintCore(g, design)
  g.restore()
}

/**
 * Пластинка картинки у кубика: половина клетки рисунка (±CORE_EXTENT) в единицах модели и радиус
 * круга. Круг вписан в шар внутри кубика — ни под каким углом не выступает из граней.
 */
export function coreDisc(models: Models, design: DiceDesign, die: DieKind) {
  const faces = layoutOf(models, die, design.dice[die].shape).faces
  const top = faces.find((f) => f.top) ?? faces.reduce((a, b) => (b.value > a.value ? b : a), faces[0])
  const fr = top?.frame
  if (!fr || !design.core) return null
  const half = design.core.size * Math.hypot(...fr.o) * 0.95
  // вписанный шар: ближайшая к центру плоскость грани (скругление рёбер его не меняет)
  const inner = Math.min(...faces.map((f) => (f.frame ? Math.abs(f.frame.n[0] * f.frame.o[0] + f.frame.n[1] * f.frame.o[1] + f.frame.n[2] * f.frame.o[2]) : Infinity)))
  return { top, half, radius: Math.min(half, inner * 0.94) }
}

export interface MeshData {
  positions: number[]
  normals: number[]
  uvs: number[]
  indices: number[]
}

/** Сколько сторон у круглой пластинки картинки */
const CORE_SIDES = 32

/**
 * Модель хрустального кубика с картинкой внутри: в центре — круглая двусторонняя пластинка.
 * Круг вписан в шар внутри кубика, поэтому ни под каким углом не выступает из граней.
 * facing 'top' — пластинка параллельна старшей грани, верх картинки — как у числа этой грани;
 * 'camera' — в модели только смещения вершин, к зрителю её поворачивает шейдер (theme.ts → CORE_VERTEX).
 * Вершины пластинки помечены сдвигом u на 2 ('top') или 4 ('camera'): по нему шейдер берёт её
 * прозрачность только из рисунка. Текстура — coreCell атласа.
 * Пластинка идёт в модели первой: дальние грани рисуются в отдельном проходе раньше неё,
 * ближние — после, и картинка оказывается между ними. coreTris — сколько треугольников добавлено
 * (грани кубика сдвигаются на столько же — это нужно знать щелчку по грани).
 */
export function withCore<T extends MeshData>(json: T, models: Models, design: DiceDesign, die: DieKind): { mesh: T; coreTris: number } {
  if (!isGlassy(design.finish) || !design.core) return { mesh: json, coreTris: 0 }
  const disc = coreDisc(models, design, die)
  const fr = disc?.top.frame
  if (!disc || !fr) return { mesh: json, coreTris: 0 }
  const { top, half, radius } = disc
  const camera = design.core.facing === 'camera'
  const a = top.labels.length === 1 ? top.labels[0].a : 0
  const R = camera ? [1, 0, 0] : fr.r.map((v, i) => v * Math.cos(a) - fr.u[i] * Math.sin(a))
  const U = camera ? [0, 1, 0] : fr.r.map((v, i) => v * Math.sin(a) + fr.u[i] * Math.cos(a))
  const N = camera ? [0, 0, -1] : fr.n
  const [cx, cy, cw, ch] = coreCell(models, design)
  const size = models.solid.vantageLayout.atlas.size
  const mark = camera ? 4 : 2
  // текстура перевёрнута по высоте (invertY): v = 1 − y / размер
  const vert = (sx: number, sy: number) => ({
    p: [0, 1, 2].map((i) => R[i] * sx + U[i] * sy),
    uv: [(cx + (0.5 + sx / half / 2) * cw) / size + mark, 1 - (cy + (0.5 - sy / half / 2) * ch) / size],
  })
  const q = [vert(0, 0)]
  for (let k = 0; k < CORE_SIDES; k++) {
    const t = (k / CORE_SIDES) * Math.PI * 2
    q.push(vert(Math.cos(t) * radius, Math.sin(t) * radius))
  }
  // обход треугольников — как у граней самой модели (лицевая сторона смотрит наружу)
  const P = json.positions
  const [i0, i1, i2] = json.indices
  const sub = (j: number, k: number) => [0, 1, 2].map((t) => P[j * 3 + t] - P[k * 3 + t])
  const cr = (u: number[], v: number[]) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
  const dot = (u: number[], v: number[]) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2]
  const nModel = [json.normals[i0 * 3], json.normals[i0 * 3 + 1], json.normals[i0 * 3 + 2]]
  const sModel = Math.sign(dot(cr(sub(i1, i0), sub(i2, i0)), nModel)) || 1
  const qv = (j: number) => [0, 1, 2].map((t) => q[j].p[t] - q[0].p[t])
  const sQuad = Math.sign(dot(cr(qv(1), qv(2)), N)) || 1
  const tris: number[] = []
  for (let k = 1; k <= CORE_SIDES; k++) {
    const n = (k % CORE_SIDES) + 1
    tris.push(...(sQuad === sModel ? [0, k, n] : [0, n, k]))
  }
  const count = q.length
  const mesh = {
    ...json,
    positions: [...q.flatMap((c) => c.p), ...json.positions],
    normals: [...q.flatMap(() => [N[0], N[1], N[2]]), ...json.normals],
    uvs: [...q.flatMap((c) => c.uv), ...json.uvs],
    indices: [...tris, ...json.indices.map((i) => i + count)],
  }
  return { mesh, coreTris: CORE_SIDES }
}

/**
 * Модель кубика по дизайну: скругление рёбер (у полых форм его нет) и картинка внутри хрусталя.
 * Треугольники граней сдвинуты на coreTris (пластинка идёт первой).
 */
export function dieMesh<T extends MeshData>(json: T, models: Models, design: DiceDesign, die: DieKind): { mesh: T; coreTris: number } {
  const hollow = design.dice[die].shape === 'hollow'
  const shaped = hollow ? json : withEdges(json, design.bevel)
  const core = withCore(shaped, models, design, die)
  if (hollow || !isGlassy(design.finish) || !design.shards?.count) return core
  // осколки — перед пластинкой картинки: обе вещи внутри, грани рисуются после них
  const faces = layoutOf(models, die, design.dice[die].shape).faces
  const planes = faces.flatMap((f) => (f.frame ? [{ n: f.frame.n, d: f.frame.n[0] * f.frame.o[0] + f.frame.n[1] * f.frame.o[1] + f.frame.n[2] * f.frame.o[2] }] : []))
  const inner = Math.min(...planes.map((p) => Math.abs(p.d)))
  const sh = prependShards(core.mesh, planes, inner, design.shards)
  return { mesh: sh.mesh, coreTris: core.coreTris + sh.tris }
}

/**
 * Весь атлас набора: грани всех кубиков в их ячейках.
 * scale — во сколько раз крупнее рисовать (UV те же, относительные): полка в профиле рисует d20 вдвое
 * чётче и вырезает его клетки (atlasCells), броскам хватает обычного размера.
 */
export async function renderAtlas(design: DiceDesign, models: Models, only?: DieKind[], scale = 1, pack?: Packing): Promise<Atlas> {
  await loadDesignFonts(design)
  const info = models.solid.vantageLayout.atlas
  const S = pack ? pack.S : scale
  const size = pack ? pack.size : info.size * S
  /** где клетка атласа на холсте; с укладкой — только клетки из неё */
  const at = (r: Rect): Rect | null => {
    if (!pack) return r.map((v) => v * S) as Rect
    const j = pack.cells.findIndex((c) => c[0] === r[0] && c[1] === r[1] && c[2] === r[2] && c[3] === r[3])
    return j < 0 ? null : [pack.dest[j][0], pack.dest[j][1], r[2] * S, r[3] * S]
  }
  const color = document.createElement('canvas')
  color.width = color.height = size
  const g = color.getContext('2d', { willReadFrequently: design.finish === 'glitter' })
  if (!g) throw new Error('canvas')
  const engraved = hasEngraving(design)
  const chrome = design.finish === 'chrome'
  const glassy = isGlassy(design.finish)
  const layer = (on: boolean) => {
    if (!on) return [null, null] as const
    const c = document.createElement('canvas')
    c.width = c.height = size
    return [c, c.getContext('2d', { willReadFrequently: true })] as const
  }
  const [enamel, e] = layer(chrome)
  // металл у хрома и так металл: эмаль его не закрывает
  const [metalMask, mm] = layer(!chrome && usesMaterial(design, 'metal'))
  const [glowMask, gm] = layer(usesMaterial(design, 'glow'))
  const [height, h] = layer(engraved)
  if (h) ((h.fillStyle = '#fff'), h.fillRect(0, 0, size, size))

  // пустая ячейка — скосы рёбер и концы кристаллов: цвет рёбер
  const blank = at(info.blank)
  g.fillStyle = design.edge
  if (glassy) g.globalAlpha = glassEdge(design)
  if (blank) g.fillRect(...blank)
  g.globalAlpha = 1
  const core = glassy && design.core ? at(coreCell(models, design)) : null
  if (core) drawCore(g, design, core)
  for (const die of Object.keys(design.dice) as DieKind[]) {
    if (only && !only.includes(die)) continue
    const layout = layoutOf(models, die, design.dice[die].shape)
    for (const face of layout.faces) {
      const place = at(face.rect)
      if (!place) continue
      const [x, y, w, hh] = place
      // полая форма: вокруг круглого медальона — кромка цвета рёбер
      if (layout.shape === 'hollow') {
        g.fillStyle = design.edge
        g.fillRect(x, y, w, hh)
      }
      for (const [ctx, pass] of [
        [g, 'color'],
        [h, 'height'],
        [e, 'enamel'],
        [mm, 'metal'],
        [gm, 'glow'],
      ] as const) {
        if (!ctx) continue
        ctx.save()
        if (pack) {
          // соседи в укладке другие, чем в атласе: рисунок за краем клетки не должен на них залезать
          ctx.beginPath()
          ctx.rect(x, y, w, hh)
          ctx.clip()
        }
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
  /** Затемнить цветовую карту там, где маска (по её альфе): оставить долю keep */
  const dimUnder = (mask: HTMLCanvasElement, keep: number, invert = false) => {
    const dim = document.createElement('canvas')
    dim.width = dim.height = size
    const dg = dim.getContext('2d')
    if (!dg) return
    dg.fillStyle = `rgba(0,0,0,${1 - keep})`
    dg.fillRect(0, 0, size, size)
    dg.globalCompositeOperation = invert ? 'destination-out' : 'destination-in'
    dg.drawImage(mask, 0, 0)
    g.drawImage(dim, 0, 0)
  }
  let metal: HTMLCanvasElement | null = null
  if (enamel || metalMask) {
    metal = document.createElement('canvas')
    metal.width = metal.height = size
    const m = metal.getContext('2d')
    if (m && enamel) {
      // хром: отражение цвета металла там, где нет эмали; под эмалью — почти чёрное
      m.drawImage(color, 0, 0)
      m.globalCompositeOperation = 'destination-out'
      m.drawImage(enamel, 0, 0)
      m.globalCompositeOperation = 'destination-over'
      m.fillStyle = ENAMEL_SHINE
      m.fillRect(0, 0, size, size)
    } else if (m && metalMask) {
      // корпус — блик и отражение своей отделки, металл — своей краской и полным отражением
      const f = FINISH[design.finish]
      const spec = Math.round(f.specular * 255)
      m.fillStyle = `rgba(${spec},${spec},${spec},${Math.min(1, f.reflection / Math.max(f.specular, 0.01))})`
      m.fillRect(0, 0, size, size)
      m.drawImage(metalMask, 0, 0)
    }
    // рассеянный цвет металла приглушаем, эмаль оставляем как есть
    if (enamel) dimUnder(enamel, CHROME_DIFFUSE, true)
    if (metalMask) dimUnder(metalMask, METAL_DIFFUSE)
  }
  let glow: HTMLCanvasElement | null = null
  if (glowMask) {
    dimUnder(glowMask, GLOW_DIFFUSE)
    // свечение берёт только цвет: полупрозрачное (края, слабый слой) — по чёрному, иначе вспыхнет целиком
    glow = document.createElement('canvas')
    glow.width = glow.height = size
    const gg = glow.getContext('2d')
    if (gg) {
      gg.fillStyle = '#000'
      gg.fillRect(0, 0, size, size)
      gg.drawImage(glowMask, 0, 0)
    }
  }
  const grain = design.finish === 'glitter' || design.finish === 'frost' ? design.finish : null
  let normal = height && soft ? normalMap(soft, size) : null
  if (grain) normal = grainNormals(normal, size, grain, S, g)
  return { color, normal, metal, glow }
}

/**
 * Зерно на поверхности поверх карты нормалей (или плоской): блёстки — редкие крупинки
 * с сильным случайным наклоном (вспыхивают узким бликом, каждая под своим углом), в цвете
 * они чуть светлее; матовое стекло — мелкая частая рябь, рассеивает блик и отражение.
 */
function grainNormals(base: HTMLCanvasElement | null, size: number, kind: 'glitter' | 'frost', S: number, color: Ctx): HTMLCanvasElement {
  const out = document.createElement('canvas')
  out.width = out.height = size
  const o = out.getContext('2d', { willReadFrequently: true })
  if (!o) return out
  if (base) o.drawImage(base, 0, 0)
  else {
    o.fillStyle = 'rgb(128,128,255)'
    o.fillRect(0, 0, size, size)
  }
  const img = o.getImageData(0, 0, size, size)
  const d = img.data
  const rand = rng(kind === 'glitter' ? 70707 : 31313)
  const put = (i: number, nx: number, ny: number) => {
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
    // смешать с тем, что было (гравировка не пропадает)
    const bx = d[i] / 127.5 - 1
    const by = d[i + 1] / 127.5 - 1
    const bz = d[i + 2] / 127.5 - 1
    let x = bx + nx
    let y = by + ny
    let z = bz * nz
    const l = Math.hypot(x, y, z) || 1
    x /= l
    y /= l
    z /= l
    d[i] = (x * 0.5 + 0.5) * 255
    d[i + 1] = (y * 0.5 + 0.5) * 255
    d[i + 2] = (z * 0.5 + 0.5) * 255
  }
  if (kind === 'frost') {
    for (let i = 0; i < d.length; i += 4) put(i, (rand() - 0.5) * 0.35, (rand() - 0.5) * 0.35)
  } else {
    // крупинка — квадратик 2×2 (на полке вдвое крупнее), одна нормаль на всю крупинку
    const px = Math.max(2, Math.round(2 * S))
    const count = Math.round((size * size) / (px * px) / 7)
    const col = color.getImageData(0, 0, size, size)
    const c = col.data
    for (let n = 0; n < count; n++) {
      const x0 = Math.floor(rand() * (size - px))
      const y0 = Math.floor(rand() * (size - px))
      const a = rand() * Math.PI * 2
      const t = 0.25 + rand() * 0.55
      const nx = Math.cos(a) * t
      const ny = Math.sin(a) * t
      // каждая десятая крупинка заметна и без блика: чуть светлее корпуса
      const lift = n % 10 === 0 ? 0.18 : 0
      for (let yy = 0; yy < px; yy++)
        for (let xx = 0; xx < px; xx++) {
          const i = ((y0 + yy) * size + x0 + xx) * 4
          put(i, nx, ny)
          if (lift) for (let k = 0; k < 3; k++) c[i + k] += (255 - c[i + k]) * lift
        }
    }
    color.putImageData(col, 0, 0)
  }
  o.putImageData(img, 0, 0)
  return out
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
