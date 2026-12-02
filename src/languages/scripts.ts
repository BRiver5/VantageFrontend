/**
 * Письменности языков D&D: наборы знаков, транслитерация и раскладка текста.
 *
 * Знаки — собственные (не копии официальных шрифтов): контуры в духе каждого письма в
 * системе координат «высота строки 10, базовая линия y=10». Письма фонетические:
 * русский текст сначала транслитерируется латиницей (ж → zh, ч → ch), затем каждая
 * латинская буква получает свой знак. Так письмо читается «ключом» из таблицы алфавита.
 *
 * Один и тот же разбор рисуют SVG (алфавит, образцы) и canvas (письмо в PDF).
 */

export type ScriptId = 'common' | 'dethek' | 'espruar' | 'iokharic' | 'infernal' | 'celestial' | 'druidic' | 'gith'

export interface ScriptStyle {
  /** толщина штриха в единицах знака (высота строки — 10) */
  width: number
  cap: CanvasLineCap
  join: CanvasLineJoin
  /** наклон: x += skew * (10 - y) */
  skew: number
  /** клин: штрих сужается от начала к концу (следы когтей) */
  taper?: boolean
  /** черта над словом, с которой свисают знаки (инфернальное письмо) */
  headline?: boolean
  /** линия-ствол через слово (друидические знаки) */
  stem?: boolean
  /** зазор между знаками и ширина пробела */
  gap: number
  space: number
}

export interface Script {
  id: ScriptId
  title: string
  style: ScriptStyle
  glyphs: Record<string, string>
}

/* ---------- транслитерация ---------- */

const RU: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm',
  н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch',
  ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
}
export const RU_LETTERS = Object.keys(RU)

/** «Привет, друг!» → «privet, drug!» — то, что потом записывается знаками */
export function transliterate(text: string): string {
  let out = ''
  for (const ch of text.toLowerCase()) out += RU[ch] ?? ch
  return out
}

/* ---------- контуры: помощники ---------- */

const f = (n: number) => Math.round(n * 100) / 100

/** Окружность кривыми Безье (SVG `A` не годится: границы знака считаются по точкам) */
function circle(cx: number, cy: number, r: number): string {
  const k = 0.5523 * r
  return (
    `M${f(cx)} ${f(cy - r)}C${f(cx + k)} ${f(cy - r)} ${f(cx + r)} ${f(cy - k)} ${f(cx + r)} ${f(cy)}` +
    `C${f(cx + r)} ${f(cy + k)} ${f(cx + k)} ${f(cy + r)} ${f(cx)} ${f(cy + r)}` +
    `C${f(cx - k)} ${f(cy + r)} ${f(cx - r)} ${f(cy + k)} ${f(cx - r)} ${f(cy)}` +
    `C${f(cx - r)} ${f(cy - k)} ${f(cx - k)} ${f(cy - r)} ${f(cx)} ${f(cy - r)}`
  )
}
/** Точка — короткий штрих с круглым концом */
const dot = (x: number, y: number) => `M${f(x)} ${f(y)}L${f(x + 0.01)} ${f(y)}`

/**
 * Буквы по частоте в русской транслитерации: самые частые получают самые простые
 * знаки (основа без пометки), редкие — основу с пометкой.
 */
const BY_FREQUENCY = 'oeaintsrvlkmdpuyzgbhcfjwxq'.split('')

/** Основа × пометка: 6 основ и 5 пометок дают 30 знаков на 26 букв */
function compose(spines: string[], marks: ((b: Box) => string)[]): Record<string, string> {
  const out: Record<string, string> = {}
  BY_FREQUENCY.forEach((letter, i) => {
    const spine = spines[i % spines.length]
    const mark = marks[Math.floor(i / spines.length)]
    out[letter] = spine + (mark ? mark(bbox(spine)) : '')
  })
  return out
}

/* ---------- дэтек: руны из прямых линий ---------- */

const DETHEK: Record<string, string> = {
  a: 'M3 0L3 10M3 0L0 4M3 0L6 4',
  b: 'M0 0L0 10M0 0L5 2.5L0 5L5 7.5L0 10',
  c: 'M6 0L0 5L6 10',
  d: 'M0 0L0 10M6 0L6 10M0 0L6 10M6 0L0 10',
  e: 'M0 0L0 10M6 0L6 10M0 0L3 4L6 0',
  f: 'M0 0L0 10M0 0L5 3M0 4L5 7',
  g: 'M0 0L6 10M6 0L0 10',
  h: 'M0 0L0 10M6 0L6 10M0 3L6 7',
  i: 'M2 0L2 10',
  j: 'M3 0L3 10M0 2L6 2M0 8L6 8',
  k: 'M0 0L0 10M0 5L5 0M0 5L5 10',
  l: 'M0 0L0 10M0 0L5 4',
  m: 'M0 0L0 10M6 0L6 10M0 0L6 5M6 0L0 5',
  n: 'M3 0L3 10M0 3L6 7',
  o: 'M3 0L6 4L3 8L0 4L3 0M0 10L3 8L6 10',
  p: 'M0 0L0 10M0 0L4 2.5L0 5M0 10L5 6',
  q: 'M0 0L6 0L6 10M0 0L0 5L6 5',
  r: 'M0 0L0 10M0 0L5 3L0 6L5 10',
  s: 'M5 0L1 3.5L5 6.5L1 10',
  t: 'M3 0L3 10M0 3L3 0L6 3',
  u: 'M0 10L0 0L6 4L6 10',
  v: 'M0 0L3 10L6 0',
  w: 'M0 10L0 0L5 3L0 6',
  x: 'M0 0L6 10M6 0L0 10M0 5L6 5',
  y: 'M3 10L3 4M0 0L3 4L6 0',
  z: 'M3 0L3 10M3 5L0 0M3 5L6 0',
}

/* ---------- эспруар: петли и лозы ---------- */

const ESPRUAR = compose(
  [
    'M1 10C0.5 6 1 2.5 3.5 1C5.5 0 6.5 2.5 5 3.6C3.8 4.5 2.6 3.4 3.2 2.4',
    'M0 7C0.6 3.5 3 3.5 3.2 6.5C3.4 9.6 6 9.6 6.4 6.5C6.6 4.8 5.6 3.6 4.6 4',
    'M5.8 1.2C2 -0.4 -0.6 5.2 1.2 8.2C2.6 10.4 5.6 10.2 6 7.8C6.2 6.4 4.8 5.8 4 6.6',
    'M3.2 10C3.2 7 3 4 1.4 2.8C0.2 1.8 1 0 2.6 0.4C4.4 0.8 5 3 6.2 3.2',
    'M0.6 1.4C3.6 1 6 3.4 4.8 6.6C3.8 9.4 1 10.4 0.4 8.4C0 7 1.6 6.4 2.4 7.4',
    'M0 9.4C1.6 10.6 3.8 9.8 4 6.4C4.2 2.6 5.6 0.6 7 1.2C7.8 1.6 7.4 2.8 6.6 2.6',
  ],
  [
    () => '',
    (b) => dot((b.x0 + b.x1) / 2, -1.6),
    (b) => `M${f(b.x1 - 1)} 9.6C${f(b.x1 - 1)} 12 ${f(b.x1 + 1)} 13 ${f(b.x1 + 2)} 12`,
    (b) => `M${f(b.x0 - 0.5)} -0.4C${f(b.x0 + 1.5)} -1.8 ${f(b.x1 - 1.5)} 0.6 ${f(b.x1 + 0.5)} -1`,
    (b) => `M${f(b.x0 + 0.6)} 5.6C${f(b.x0 + 1.6)} 4.6 ${f(b.x1 - 1.6)} 4.6 ${f(b.x1 - 0.6)} 5.6`,
  ],
)

/* ---------- иокарик: клиновые следы когтей ---------- */

const IOKHARIC = compose(
  ['M0 10L3 0L5 6', 'M1 0L1 10L6 7', 'M6 0L0 4L6 10', 'M0 3L6 0M0 8L6 5', 'M3 0L0 5L3 10L6 5', 'M0 0L6 3L0 6L6 10'],
  [
    () => '',
    (b) => `M${f(b.x0 - 1)} 6.5L${f(b.x1 + 1)} 3.5`,
    (b) => `M${f((b.x0 + b.x1) / 2 - 1)} -2.6L${f((b.x0 + b.x1) / 2 + 1)} -0.8`,
    (b) => `M${f(b.x0 + 1)} 11L${f(b.x0 + 2)} 13.2M${f(b.x0 + 3)} 11L${f(b.x0 + 4)} 13.2`,
    (b) => `M${f(b.x1 + 1.2)} 3L${f(b.x1 + 1.6)} 6.5`,
  ],
)

/* ---------- инфернальное: знаки свисают с верхней черты ---------- */

const INFERNAL = compose(
  ['M1 0L1 10L4 7', 'M3 0L0 5L5 10', 'M0 0L3 8L6 0', 'M1 0L1 6L5 6L5 10', 'M5 0L5 10M5 5L1 3', 'M0 0L3 4L0 8L3 10'],
  [
    () => '',
    (b) => `M${f((b.x0 + b.x1) / 2)} 10L${f((b.x0 + b.x1) / 2 + 1)} 13`,
    (b) => `M${f(b.x1 - 0.5)} 0L${f(b.x1 + 0.8)} -2.6`,
    (b) => dot((b.x0 + b.x1) / 2, 12),
    (b) => `M${f(b.x0 - 0.5)} 3.5L${f(b.x0 + 1.5)} 4.5`,
  ],
)

/* ---------- небесное: круги, дуги, лучи ---------- */

const CELESTIAL = compose(
  [
    circle(3, 6, 3),
    'M0 10L0 6C0 2 6 2 6 6L6 10',
    'M0 2L0 6C0 10 6 10 6 6L6 2',
    circle(3, 2.5, 2) + 'M3 4.5L3 10',
    'M5 1C1 1 1 9 5 9M4 3C2.5 3.5 2.5 6.5 4 7',
    'M3 0L3 7.5' + circle(3, 8.5, 1.5),
  ],
  [
    () => '',
    (b) => `M${f((b.x0 + b.x1) / 2)} ${f(b.y0)}L${f((b.x0 + b.x1) / 2)} ${f(b.y0 - 2.2)}`,
    (b) => dot((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2),
    (b) => `M${f(b.x0 - 1)} ${f(b.y0 + 1)}L${f(b.x0 - 2)} ${f(b.y0)}M${f(b.x1 + 1)} ${f(b.y0 + 1)}L${f(b.x1 + 2)} ${f(b.y0)}`,
    (b) => `M${f((b.x0 + b.x1) / 2)} ${f(b.y1 + 0.8)}L${f((b.x0 + b.x1) / 2)} ${f(b.y1 + 2.6)}`,
  ],
)

/* ---------- тир'су: скобки и столбцы ---------- */

const GITH = compose(
  ['M0 0L0 10L4 10', 'M4 0L0 0L0 10L4 10', 'M0 0L4 5L0 10', 'M2 0L2 10M0 0L4 0', 'M0 10L0 3L4 0L4 10', 'M0 0L4 0L4 6L0 6'],
  [
    () => '',
    (b) => dot(b.x1 + 1.5, 5),
    (b) => `M${f(b.x0)} 12L${f(b.x1)} 12`,
    (b) => `M${f(b.x0 - 0.5)} 8L${f(b.x1 + 0.5)} 2`,
    (b) => `M${f((b.x0 + b.x1) / 2)} -2.4L${f((b.x0 + b.x1) / 2)} -0.8`,
  ],
)

/* ---------- друидические знаки: черты на линии-стволе ---------- */

const STEP = 1.5
function druidic(): Record<string, string> {
  const out: Record<string, string> = {}
  const groups = [
    (x: number) => `M${f(x)} 5L${f(x)} 1`, // над стволом
    (x: number) => `M${f(x)} 5L${f(x)} 9`, // под стволом
    (x: number) => `M${f(x)} 1L${f(x)} 9`, // насквозь
    (x: number) => `M${f(x - 1.4)} 9L${f(x + 1.4)} 1`, // наискось
    (x: number) => dot(x, 5) + `M${f(x - 0.6)} 4.4L${f(x + 0.6)} 5.6`, // засечки
  ]
  BY_FREQUENCY.forEach((letter, i) => {
    if (i >= 25) {
      out[letter] = 'M0 1L4 9M4 1L0 9' // редкая буква — крест
      return
    }
    const g = groups[i % 5]
    const n = Math.floor(i / 5) + 1
    let d = ''
    for (let k = 0; k < n; k++) d += g(1.4 + k * STEP)
    out[letter] = d
  })
  return out
}

/* ---------- цифры и знаки препинания — общие для всех писем ---------- */

function numerals(): Record<string, string> {
  const out: Record<string, string> = { '0': 'M2 3L4 6.5L2 10L0 6.5L2 3' }
  for (let d = 1; d <= 9; d++) {
    let p = 'M0 2L0 10'
    for (let k = 0; k < d % 5; k++) p += `M0 ${f(3 + k * 1.8)}L3 ${f(3 + k * 1.8)}`
    if (d >= 5) p += 'M-1 10L3 2'
    out[String(d)] = p
  }
  return out
}
const PUNCT: Record<string, string> = {
  '.': 'M0 9L0.8 9.8L0 10.6L-0.8 9.8Z',
  ',': 'M0.6 9L-0.6 12',
  '!': 'M0 0L0 6.5' + dot(0, 9.6),
  '?': 'M-1 1.5C0 -0.5 3 0.5 1.5 3C0.5 4.5 0 5 0 6.5' + dot(0, 9.6),
  '-': 'M0 5L3 5',
  ':': dot(0, 4) + dot(0, 9),
  ';': dot(0, 4) + 'M0.6 8.6L-0.6 11.4',
}

/* ---------- реестр ---------- */

const base = { ...numerals(), ...PUNCT }

export const SCRIPTS: Record<Exclude<ScriptId, 'common'>, Script> = {
  dethek: {
    id: 'dethek',
    title: 'Дэтек',
    style: { width: 1.05, cap: 'square', join: 'miter', skew: 0, gap: 2.2, space: 5 },
    glyphs: { ...base, ...DETHEK },
  },
  espruar: {
    id: 'espruar',
    title: 'Эспруар',
    style: { width: 0.7, cap: 'round', join: 'round', skew: 0.14, gap: 1.3, space: 4.5 },
    glyphs: { ...base, ...ESPRUAR },
  },
  iokharic: {
    id: 'iokharic',
    title: 'Иокарик',
    style: { width: 1.6, cap: 'butt', join: 'miter', skew: 0.12, taper: true, gap: 1.8, space: 5 },
    glyphs: { ...base, ...IOKHARIC },
  },
  infernal: {
    id: 'infernal',
    title: 'Инфернальное письмо',
    style: { width: 0.9, cap: 'butt', join: 'miter', skew: 0, headline: true, gap: 1.2, space: 4.5 },
    glyphs: { ...base, ...INFERNAL },
  },
  celestial: {
    id: 'celestial',
    title: 'Небесное письмо',
    style: { width: 0.5, cap: 'round', join: 'round', skew: 0, gap: 2, space: 5 },
    glyphs: { ...base, ...CELESTIAL },
  },
  druidic: {
    id: 'druidic',
    title: 'Друидические знаки',
    style: { width: 0.75, cap: 'round', join: 'round', skew: 0, stem: true, gap: 1.6, space: 5 },
    glyphs: { ...base, ...druidic() },
  },
  gith: {
    id: 'gith',
    title: "Тир'су",
    style: { width: 1.1, cap: 'butt', join: 'miter', skew: 0.2, gap: 2, space: 5 },
    glyphs: { ...base, ...GITH },
  },
}

export const isGlyphScript = (id: string | null | undefined): id is Exclude<ScriptId, 'common'> =>
  !!id && id in SCRIPTS

/* ---------- границы контура ---------- */

export interface Box {
  x0: number
  y0: number
  x1: number
  y1: number
}

/** Все числа контура — пары координат (используются только M, L, C, Q, Z) */
export function bbox(d: string): Box {
  const nums = (d.match(/-?\d*\.?\d+/g) ?? []).map(Number)
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  for (let i = 0; i + 1 < nums.length; i += 2) {
    b.x0 = Math.min(b.x0, nums[i])
    b.x1 = Math.max(b.x1, nums[i])
    b.y0 = Math.min(b.y0, nums[i + 1])
    b.y1 = Math.max(b.y1, nums[i + 1])
  }
  if (!isFinite(b.x0)) return { x0: 0, y0: 0, x1: 0, y1: 0 }
  return b
}

const boxCache = new Map<string, Box>()
const boxOf = (d: string) => {
  let b = boxCache.get(d)
  if (!b) boxCache.set(d, (b = bbox(d)))
  return b
}

/* ---------- раскладка ---------- */

export interface PlacedGlyph {
  ch: string
  d: string
  /** левый край знака в строке (единицы знака) и сдвиг контура */
  x: number
  dx: number
  w: number
}
export interface PlacedWord {
  glyphs: PlacedGlyph[]
  x0: number
  x1: number
}
export interface PlacedLine {
  words: PlacedWord[]
  width: number
}

/** Слово → знаки подряд; ширина — по границам контуров (наклон учитывается) */
export function layoutWord(script: Script, word: string, x = 0): PlacedWord {
  const glyphs: PlacedGlyph[] = []
  const { gap, skew } = script.style
  let cur = x
  for (const ch of word) {
    const d = script.glyphs[ch]
    if (!d) continue
    const b = boxOf(d)
    // наклон сдвигает верх знака вправо: добавляем к ширине
    const lean = skew * Math.max(0, 10 - b.y0)
    const w = b.x1 - b.x0 + lean * 0.4
    glyphs.push({ ch, d, x: cur, dx: cur - b.x0, w })
    cur += w + gap
  }
  return { glyphs, x0: x, x1: glyphs.length ? cur - gap : x }
}

/** Текст → строки не шире maxWidth (единицы знака). Перевод строки в тексте — новая строка */
export function layoutText(script: Script, text: string, maxWidth: number): PlacedLine[] {
  const lines: PlacedLine[] = []
  const { space } = script.style
  for (const para of transliterate(text).split(/\n/)) {
    let line: PlacedWord[] = []
    let x = 0
    for (const raw of para.split(/\s+/).filter(Boolean)) {
      const probe = layoutWord(script, raw, 0)
      if (!probe.glyphs.length) continue
      const w = probe.x1
      if (line.length && x + w > maxWidth) {
        lines.push({ words: line, width: x - space })
        line = []
        x = 0
      }
      line.push(layoutWord(script, raw, x))
      x += w + space
    }
    lines.push({ words: line, width: Math.max(0, x - space) })
  }
  return lines
}

/** Отрезки контура для клинового штриха (только M и L) */
export function segments(d: string): [number, number, number, number][] {
  const out: [number, number, number, number][] = []
  let px = 0
  let py = 0
  for (const m of d.matchAll(/([ML])\s*(-?\d*\.?\d+)[\s,]+(-?\d*\.?\d+)/g)) {
    const x = Number(m[2])
    const y = Number(m[3])
    if (m[1] === 'L') out.push([px, py, x, y])
    px = x
    py = y
  }
  return out
}
