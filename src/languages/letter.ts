/**
 * Письмо на языке: лист бумаги на canvas и PDF из листов.
 *
 * Один рендер на предпросмотр и на файл: всё задаётся в долях ширины листа, а
 * случайности (волокна бумаги, дрожь руки) — от зерна, поэтому превью и PDF
 * совпадают. PDF собирается без библиотек: каждая страница — JPEG во весь лист.
 */
import { wordOps } from './draw'
import { isGlyphScript, layoutText, layoutWord, SCRIPTS, transliterate, type PlacedLine, type Script, type ScriptId } from './scripts'

export type Paper = 'parchment' | 'paper' | 'vellum' | 'night'
export type PageSize = 'a4' | 'a5'
export type TextSize = 's' | 'm' | 'l'

export interface LetterOptions {
  script: ScriptId
  text: string
  signature: string
  paper: Paper
  ink: string
  size: PageSize
  textSize: TextSize
  border: boolean
  seal: boolean
  /** страница с переводом для мастера */
  translation: boolean
  /** название языка — подпись страницы перевода */
  language: string
}

export const PAPERS: Record<Paper, { label: string; base: string; edge: string; speck: string; light: string; ink: string }> = {
  parchment: { label: 'Пергамент', base: '#e9d6aa', edge: '#9c6f37', speck: '70,45,20', light: '255,245,220', ink: '#2a1b10' },
  paper: { label: 'Старая бумага', base: '#efe5cf', edge: '#b7965f', speck: '80,60,35', light: '255,250,240', ink: '#1d2330' },
  vellum: { label: 'Веллум', base: '#f5efe2', edge: '#cdb991', speck: '90,75,55', light: '255,255,255', ink: '#3a2414' },
  night: { label: 'Ночной лист', base: '#1b2130', edge: '#05070b', speck: '0,0,0', light: '160,180,220', ink: '#d9b45c' },
}

export const INKS: { label: string; color: string }[] = [
  { label: 'Сепия', color: '#2a1b10' },
  { label: 'Чёрные', color: '#15161a' },
  { label: 'Синие', color: '#1d2f5c' },
  { label: 'Кровь', color: '#6e1010' },
  { label: 'Изумруд', color: '#174a34' },
  { label: 'Золото', color: '#d9b45c' },
  { label: 'Серебро', color: '#c9d3e3' },
]

export const PAGE_MM: Record<PageSize, [number, number]> = { a4: [210, 297], a5: [148, 210] }
const MM_TO_PT = 72 / 25.4
/** ширина листа в пикселях для PDF (~200 dpi) */
export const EXPORT_WIDTH: Record<PageSize, number> = { a4: 1654, a5: 1166 }

const GLYPH_H: Record<TextSize, number> = { s: 0.024, m: 0.031, l: 0.04 }

/* ---------- случайность от зерна ---------- */

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
function rng(seed: number) {
  let a = seed || 1
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/* ---------- бумага ---------- */

function drawPaper(ctx: CanvasRenderingContext2D, W: number, H: number, paper: Paper, seed: number) {
  const p = PAPERS[paper]
  const rand = rng(seed)
  ctx.fillStyle = p.base
  ctx.fillRect(0, 0, W, H)
  // пятна и разводы
  for (let i = 0; i < 9; i++) {
    const x = rand() * W
    const y = rand() * H
    const r = (0.08 + rand() * 0.25) * W
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    const a = paper === 'night' ? 0.18 : 0.07 + rand() * 0.06
    g.addColorStop(0, `rgba(${rand() > 0.5 ? p.speck : p.light},${a})`)
    g.addColorStop(1, `rgba(${p.speck},0)`)
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  // волокна
  ctx.lineWidth = Math.max(1, W / 1400)
  for (let i = 0; i < 260; i++) {
    const x = rand() * W
    const y = rand() * H
    const len = (0.02 + rand() * 0.06) * W
    const ang = rand() * Math.PI
    ctx.strokeStyle = `rgba(${rand() > 0.6 ? p.light : p.speck},${0.03 + rand() * 0.05})`
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + Math.cos(ang) * len * 0.5 + (rand() - 0.5) * len * 0.3, y + Math.sin(ang) * len * 0.5, x + Math.cos(ang) * len, y + Math.sin(ang) * len)
    ctx.stroke()
  }
  // крапинки
  const dots = Math.round((W * H) / 900)
  for (let i = 0; i < dots; i++) {
    const s = (0.4 + rand() * 1.6) * (W / 1200)
    ctx.fillStyle = `rgba(${rand() > 0.45 ? p.speck : p.light},${0.04 + rand() * 0.08})`
    ctx.fillRect(rand() * W, rand() * H, s, s)
  }
  // края темнее
  const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.hypot(W, H) * 0.56)
  v.addColorStop(0, 'rgba(0,0,0,0)')
  v.addColorStop(1, paper === 'night' ? 'rgba(0,0,0,0.65)' : hexA(p.edge, 0.55))
  ctx.fillStyle = v
  ctx.fillRect(0, 0, W, H)
}

function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

/* ---------- рамка и печать ---------- */

function drawBorder(ctx: CanvasRenderingContext2D, W: number, H: number, ink: string, script: Script | null, bg: string) {
  const a = W * 0.05
  const b = W * 0.064
  ctx.save()
  ctx.strokeStyle = hexA(ink, 0.6)
  ctx.lineWidth = W * 0.0022
  ctx.strokeRect(a, a, W - a * 2, H - a * 2)
  ctx.lineWidth = W * 0.0009
  ctx.strokeRect(b, b, W - b * 2, H - b * 2)
  // уголки: знак письма на «окошке» бумаги
  const corner = script?.glyphs.o ?? null
  const size = W * 0.034
  for (const [x, y] of [
    [b, b],
    [W - b, b],
    [b, H - b],
    [W - b, H - b],
  ]) {
    ctx.fillStyle = bg
    ctx.fillRect(x - size * 0.62, y - size * 0.62, size * 1.24, size * 1.24)
    ctx.strokeStyle = hexA(ink, 0.7)
    ctx.lineWidth = W * 0.0012
    ctx.strokeRect(x - size * 0.5, y - size * 0.5, size, size)
    if (corner && script) {
      ctx.save()
      const u = (size * 0.62) / 10
      const ops = wordOps(script, layoutWord(script, 'o'))
      const gw = ops.x1 - ops.x0
      ctx.translate(x - (gw * u) / 2, y - 5 * u)
      ctx.scale(u, u)
      strokeOps(ctx, script, ops)
      ctx.restore()
    } else {
      ctx.beginPath()
      ctx.moveTo(x, y - size * 0.3)
      ctx.lineTo(x + size * 0.3, y)
      ctx.lineTo(x, y + size * 0.3)
      ctx.lineTo(x - size * 0.3, y)
      ctx.closePath()
      ctx.fillStyle = hexA(ink, 0.7)
      ctx.fill()
    }
  }
  ctx.restore()
}

function drawSeal(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, script: Script | null, letter: string, seed: number) {
  const rand = rng(seed)
  ctx.save()
  // капля сургуча с неровным краем
  ctx.beginPath()
  const steps = 40
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2
    const rr = r * (1 + (rand() - 0.5) * 0.12 + (i % 7 === 0 ? 0.08 : 0))
    const px = x + Math.cos(t) * rr
    const py = y + Math.sin(t) * rr
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r * 1.1)
  g.addColorStop(0, '#c23a32')
  g.addColorStop(0.55, '#8c1a17')
  g.addColorStop(1, '#4e0b0a')
  ctx.shadowColor = 'rgba(0,0,0,0.35)'
  ctx.shadowBlur = r * 0.25
  ctx.shadowOffsetY = r * 0.06
  ctx.fillStyle = g
  ctx.fill()
  ctx.shadowColor = 'transparent'
  // оттиск: кольцо и знак
  ctx.lineWidth = r * 0.06
  ctx.strokeStyle = 'rgba(60,5,5,0.7)'
  ctx.beginPath()
  ctx.arc(x, y, r * 0.72, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,170,150,0.25)'
  ctx.beginPath()
  ctx.arc(x + r * 0.03, y + r * 0.03, r * 0.72, Math.PI * 0.1, Math.PI * 0.9)
  ctx.stroke()
  if (script && letter) {
    const placed = layoutWord(script, letter)
    if (placed.glyphs.length) {
      const ops = wordOps(script, placed)
      const u = (r * 0.9) / 10
      const gw = ops.x1 - ops.x0
      for (const [dx, color] of [
        [u * 0.5, 'rgba(255,170,150,0.35)'],
        [0, 'rgba(50,4,4,0.85)'],
      ] as const) {
        ctx.save()
        ctx.translate(x - (gw * u) / 2 + dx, y - 5 * u + dx)
        ctx.scale(u, u)
        ctx.strokeStyle = color
        ctx.fillStyle = color
        strokeOps(ctx, script, ops, 1.3)
        ctx.restore()
      }
    }
  } else if (letter) {
    ctx.fillStyle = 'rgba(50,4,4,0.85)'
    ctx.font = `italic 600 ${r * 0.9}px Cormorant, Georgia, serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(letter.toUpperCase(), x, y + r * 0.05)
  }
  ctx.restore()
}

/* ---------- знаки ---------- */

/** Нарисовать слово в единицах знака; стиль обводки — текущий у ctx */
function strokeOps(ctx: CanvasRenderingContext2D, script: Script, ops: ReturnType<typeof wordOps>, boost = 1, rand?: () => number) {
  const s = script.style
  ctx.lineCap = s.cap
  ctx.lineJoin = s.join
  ctx.lineWidth = s.width * boost
  if (ops.extra) {
    ctx.lineWidth = s.width * 0.8 * boost
    ctx.stroke(new Path2D(ops.extra))
    ctx.lineWidth = s.width * boost
  }
  for (const g of ops.glyphs) {
    ctx.save()
    if (rand) {
      // рука не робот: чуть повернуть и сдвинуть знак
      ctx.translate(g.cx, 5 + (rand() - 0.5) * 0.5)
      ctx.rotate((rand() - 0.5) * 0.05)
      ctx.translate(-g.cx, -5)
    }
    if (g.stroke) ctx.stroke(new Path2D(g.stroke))
    if (g.fill) ctx.fill(new Path2D(g.fill))
    ctx.restore()
  }
}

/* ---------- раскладка листа ---------- */

interface Metrics {
  W: number
  H: number
  left: number
  right: number
  top: number
  bottom: number
  /** пикселей на единицу знака; шаг строки */
  u: number
  step: number
  font: number
}

function metrics(W: number, opts: LetterOptions): Metrics {
  const [mw, mh] = PAGE_MM[opts.size]
  const H = Math.round((W * mh) / mw)
  const glyph = W * GLYPH_H[opts.textSize] * (opts.size === 'a5' ? 1.15 : 1)
  const u = glyph / 10
  const left = W * (opts.border ? 0.13 : 0.1)
  return { W, H, left, right: W - left, top: H * (opts.border ? 0.12 : 0.09), bottom: H * (opts.border ? 0.9 : 0.92), u, step: glyph * 2.05, font: glyph * 1.35 }
}

type Body = { kind: 'glyph'; lines: PlacedLine[] } | { kind: 'font'; lines: string[] }

function fontOf(m: Metrics, scale = 1) {
  return `italic 500 ${m.font * scale}px Cormorant, Georgia, serif`
}

/** Перенос строк обычным шрифтом (Общий и страница перевода) */
function wrapFont(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const out: string[] = []
  for (const para of text.split(/\n/)) {
    let line = ''
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word
      if (line && ctx.measureText(next).width > width) {
        out.push(line)
        line = word
      } else line = next
    }
    out.push(line)
  }
  return out
}

function body(ctx: CanvasRenderingContext2D, m: Metrics, opts: LetterOptions, script: Script | null): Body {
  if (script) return { kind: 'glyph', lines: layoutText(script, opts.text, (m.right - m.left) / m.u) }
  ctx.font = fontOf(m)
  return { kind: 'font', lines: wrapFont(ctx, opts.text, m.right - m.left) }
}

/** Сколько строк на каждой странице; подпись — место на последней */
function paginate(count: number, m: Metrics, needTail: boolean): [number, number][] {
  const per = Math.max(1, Math.floor((m.bottom - m.top) / m.step))
  const tail = needTail ? 3 : 0
  const pages: [number, number][] = []
  let i = 0
  while (i < count || pages.length === 0) {
    pages.push([i, Math.min(count, i + per)])
    i += per
  }
  const last = pages[pages.length - 1]
  if (last[1] - last[0] + tail > per && count > 0) pages.push([count, count])
  return pages
}

/* ---------- лист ---------- */

export interface Rendered {
  canvases: HTMLCanvasElement[]
  widthPt: number
  heightPt: number
}

export async function ensureFonts() {
  try {
    await Promise.all([document.fonts.load('italic 500 40px Cormorant'), document.fonts.load('600 40px "Cormorant Unicase"')])
  } catch {
    /* без шрифта — запасной Georgia */
  }
}

export function renderLetter(opts: LetterOptions, W: number): Rendered {
  const script = isGlyphScript(opts.script) ? SCRIPTS[opts.script] : null
  const m = metrics(W, opts)
  const seed = hash(`${opts.paper}|${opts.size}`)
  const handSeed = hash(opts.text + opts.signature)
  const scratch = document.createElement('canvas').getContext('2d')!
  const content = body(scratch, m, opts, script)
  const hasTail = !!opts.signature.trim() || opts.seal
  const pages = paginate(content.lines.length, m, hasTail)
  const canvases: HTMLCanvasElement[] = []
  const hand = rng(handSeed)

  const sheet = () => {
    const c = document.createElement('canvas')
    c.width = m.W
    c.height = m.H
    const ctx = c.getContext('2d')!
    drawPaper(ctx, m.W, m.H, opts.paper, seed)
    if (opts.border) drawBorder(ctx, m.W, m.H, opts.ink, script, PAPERS[opts.paper].base)
    canvases.push(c)
    return ctx
  }
  const inkStyle = (ctx: CanvasRenderingContext2D) => {
    ctx.strokeStyle = opts.ink
    ctx.fillStyle = opts.ink
    // чернила чуть расплываются по волокнам
    ctx.shadowColor = hexA(opts.ink, 0.35)
    ctx.shadowBlur = m.u * 1.2
  }

  pages.forEach(([from, to], pi) => {
    const ctx = sheet()
    inkStyle(ctx)
    let y = m.top
    for (let li = from; li < to; li++) {
      if (content.kind === 'glyph' && script) {
        const line = content.lines[li]
        for (const word of line.words) {
          const ops = wordOps(script, word)
          ctx.save()
          ctx.translate(m.left, y)
          ctx.scale(m.u, m.u)
          ctx.globalAlpha = 0.86 + hand() * 0.14
          strokeOps(ctx, script, ops, 1, hand)
          ctx.restore()
        }
      } else if (content.kind === 'font') {
        ctx.font = fontOf(m)
        ctx.textBaseline = 'top'
        ctx.fillText(content.lines[li], m.left, y)
      }
      y += m.step
    }
    if (pi === pages.length - 1 && hasTail) drawTail(ctx, m, opts, script, y, hand)
  })

  if (opts.translation) {
    const ctx = sheet()
    ctx.fillStyle = opts.ink
    ctx.textBaseline = 'top'
    ctx.textAlign = 'center'
    ctx.font = `600 ${m.font * 0.8}px "Cormorant Unicase", Cormorant, Georgia, serif`
    ctx.fillText(`Перевод · ${opts.language}`, m.W / 2, m.top - m.step * 0.4)
    ctx.textAlign = 'left'
    ctx.font = fontOf(m, 0.92)
    let y = m.top + m.step * 1.2
    for (const line of wrapFont(ctx, opts.text, m.right - m.left)) {
      if (y > m.bottom) break
      ctx.fillText(line, m.left, y)
      y += m.step * 0.92
    }
    if (opts.signature.trim()) {
      ctx.textAlign = 'right'
      ctx.fillText(`— ${opts.signature.trim()}`, m.right, Math.min(y + m.step * 0.6, m.bottom))
    }
    if (script) {
      ctx.textAlign = 'left'
      ctx.globalAlpha = 0.6
      ctx.font = `500 ${m.font * 0.5}px Cormorant, Georgia, serif`
      ctx.fillText(`Ключ к письму ${script.title.toLowerCase()}: русский текст записан по звукам — ${transliterate(opts.text).slice(0, 80)}…`, m.left, m.bottom + m.step * 0.3)
      ctx.globalAlpha = 1
    }
  }

  const [mw, mh] = PAGE_MM[opts.size]
  return { canvases, widthPt: mw * MM_TO_PT, heightPt: mh * MM_TO_PT }
}

/** Подпись и печать в конце письма */
function drawTail(ctx: CanvasRenderingContext2D, m: Metrics, opts: LetterOptions, script: Script | null, y: number, hand: () => number) {
  const sign = opts.signature.trim()
  const lineY = y + m.step * 0.5
  if (sign) {
    if (script) {
      const placed = layoutText(script, sign, 1e6)[0]
      const words = placed?.words ?? []
      const scale = 1.2
      const width = (placed?.width ?? 0) * m.u * scale
      const x = m.right - width
      ctx.save()
      ctx.translate(x, lineY)
      ctx.scale(m.u * scale, m.u * scale)
      for (const w of words) strokeOps(ctx, script, wordOps(script, w), 1, hand)
      ctx.restore()
      // росчерк под подписью
      ctx.save()
      ctx.lineWidth = m.u * 0.7
      ctx.beginPath()
      ctx.moveTo(x - m.u * 4, lineY + m.u * 14.5)
      ctx.bezierCurveTo(x + width * 0.3, lineY + m.u * 16.5, x + width * 0.7, lineY + m.u * 12.5, m.right + m.u * 3, lineY + m.u * 14)
      ctx.stroke()
      ctx.restore()
    } else {
      ctx.font = fontOf(m, 1.25)
      ctx.textBaseline = 'top'
      ctx.textAlign = 'right'
      ctx.fillText(sign, m.right, lineY)
      ctx.textAlign = 'left'
    }
  }
  if (opts.seal) {
    ctx.save()
    ctx.shadowColor = 'transparent'
    const r = m.W * 0.055
    const first = (script ? transliterate(sign || opts.language) : sign || opts.language).trim().charAt(0)
    drawSeal(ctx, m.left + r * 1.3, Math.min(lineY + r * 0.9, m.H - r * 1.6), r, script, first, hash(sign + opts.paper))
    ctx.restore()
  }
}

/* ---------- PDF ---------- */

async function jpegOf(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.9))
  if (!blob) throw new Error('Не удалось сохранить страницу')
  return new Uint8Array(await blob.arrayBuffer())
}

/** Строка PDF в UTF-16BE (кириллица в названии документа) */
function pdfText(s: string): string {
  let hex = 'FEFF'
  for (const ch of s) {
    const code = ch.codePointAt(0)!
    if (code > 0xffff) continue
    hex += code.toString(16).toUpperCase().padStart(4, '0')
  }
  return `<${hex}>`
}

export async function toPdf({ canvases, widthPt, heightPt }: Rendered, title: string): Promise<Blob> {
  const enc = new TextEncoder()
  const parts: Uint8Array[] = []
  let size = 0
  const offsets: number[] = []
  const put = (x: string | Uint8Array) => {
    const b = typeof x === 'string' ? enc.encode(x) : x
    parts.push(b)
    size += b.length
  }
  const w = widthPt.toFixed(2)
  const h = heightPt.toFixed(2)
  const n = canvases.length
  const pageId = (i: number) => 4 + i * 3
  put(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])) // %PDF-1.4 + бинарная метка
  const obj = (id: number, body: string) => {
    offsets[id] = size
    put(`${id} 0 obj\n${body}\nendobj\n`)
  }
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>')
  obj(2, `<< /Type /Pages /Kids [${canvases.map((_, i) => `${pageId(i)} 0 R`).join(' ')}] /Count ${n} >>`)
  obj(3, `<< /Title ${pdfText(title)} /Producer (Vantage) /Creator (Vantage) >>`)
  for (let i = 0; i < n; i++) {
    const c = canvases[i]
    const jpeg = await jpegOf(c)
    const [page, contents, image] = [pageId(i), pageId(i) + 1, pageId(i) + 2]
    obj(page, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${image} 0 R >> >> /Contents ${contents} 0 R >>`)
    const stream = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`
    obj(contents, `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`)
    offsets[image] = size
    put(`${image} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`)
    put(jpeg)
    put('\nendstream\nendobj\n')
  }
  const count = 3 + n * 3
  const xref = size
  let table = `xref\n0 ${count + 1}\n0000000000 65535 f \n`
  for (let id = 1; id <= count; id++) table += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`
  put(table)
  put(`trailer\n<< /Size ${count + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  return new Blob(parts as BlobPart[], { type: 'application/pdf' })
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}
