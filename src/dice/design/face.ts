/**
 * Одна грань дизайна: слои (фигуры, мазки, узоры) и число в нужном проходе — цвет, высота (гравировка),
 * эмаль, металл, свечение. Контекст уже сдвинут в центр грани и масштабирован scale(k, -k).
 */
import { bounds, polyPath, type P2 } from './geom'
import { diceFont, fontCss, loadDiceFont } from './fonts'
import { glyphText, needsMark, pipLayout } from './numbers'
import { drawPattern } from './patterns'
import type { WrapFrame } from './wrap'
import { CLARITY_DEFAULT, bodyOf, isGlassy, numbersOf, type DiceDesign, type DieKind, type Layer, type Material, type NumberStyle, type Paint } from './types'
import type { FaceLabel, FaceLayout } from './models'
import { type Ctx, paintStyle, drawShape, drawStroke } from './brush'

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
export function drawLayer(g: Ctx, layer: Layer, poly: P2[], pass: FacePass, body: Paint, frame?: WrapFrame, cut = false) {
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

/* ---------- хрусталь ---------- */

/**
 * Прозрачность корпуса и рёбер хрусталя (альфа атласа): чем чище хрусталь, тем меньше краски
 * в корпусе. Остальное — блики и отражения по краям (Френель, theme.ts): так стекло и выглядит.
 */
export const glassBody = (d: DiceDesign) => (d.finish === 'frost' ? 0.3 : 0.03) + (1 - (d.clarity ?? CLARITY_DEFAULT)) * 0.5
export const glassEdge = (d: DiceDesign) => Math.min(1, glassBody(d) * 1.6 + 0.12)
