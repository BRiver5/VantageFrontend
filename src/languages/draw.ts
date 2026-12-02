/**
 * Контуры для рисования: знаки слова с наклоном и сдвигом, клиновые штрихи, черта
 * над словом и линия-ствол. Всё в единицах знака (высота строки 10) — SVG и canvas
 * только масштабируют.
 */
import { layoutWord, segments, type PlacedWord, type Script } from './scripts'

export interface GlyphOps {
  /** контур для обводки и для заливки (клинья) */
  stroke: string
  fill: string
  /** центр знака — вокруг него canvas слегка «дрожит» рукой */
  cx: number
}
export interface WordOps {
  glyphs: GlyphOps[]
  /** черта над словом, ствол — обводкой */
  extra: string
  x0: number
  x1: number
}

const r2 = (n: number) => Math.round(n * 100) / 100

/** Сдвиг и наклон всех пар координат контура */
function place(d: string, dx: number, skew: number): string {
  // числа в контурах идут парами «x y» через пробел, пары разделены буквами команд или пробелом
  return d.replace(/(-?\d*\.?\d+)\s+(-?\d*\.?\d+)/g, (_m, xs: string, ys: string) => {
    const y = Number(ys)
    return `${r2(Number(xs) + dx + skew * (10 - y))} ${r2(y)}`
  })
}

/** Отрезок → клин: широкий у начала, узкий у конца */
function wedge([x0, y0, x1, y1]: [number, number, number, number], w: number): string {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1
  const nx = -(y1 - y0) / len
  const ny = (x1 - x0) / len
  const a = w / 2
  const b = w * 0.08
  return `M${r2(x0 + nx * a)} ${r2(y0 + ny * a)}L${r2(x1 + nx * b)} ${r2(y1 + ny * b)}L${r2(x1 - nx * b)} ${r2(y1 - ny * b)}L${r2(x0 - nx * a)} ${r2(y0 - ny * a)}Z`
}

export function wordOps(script: Script, word: PlacedWord): WordOps {
  const { skew, taper, width, headline, stem } = script.style
  const glyphs = word.glyphs.map((g): GlyphOps => {
    const d = place(g.d, g.dx, skew)
    if (!taper) return { stroke: d, fill: '', cx: g.x + g.w / 2 }
    // клинья только для прямых; точки и дуги (знаки препинания) — обводкой
    const segs = segments(d)
    const curved = /[CQZ]/.test(g.d)
    return {
      stroke: curved ? d : '',
      fill: curved ? '' : segs.filter(([a, b, c, e]) => Math.hypot(c - a, e - b) > 0.05).map((s) => wedge(s, width)).join(''),
      cx: g.x + g.w / 2,
    }
  })
  let extra = ''
  if (glyphs.length && headline) extra += `M${r2(word.x0 - 0.8)} 0L${r2(word.x1 + 0.8)} 0`
  if (glyphs.length && stem) extra += `M${r2(word.x0 - 1)} 5L${r2(word.x1 + 1)} 5`
  return { glyphs, extra, x0: word.x0, x1: word.x1 }
}

/** Одно слово целиком (образцы, заголовки, ячейки алфавита) */
export function textOps(script: Script, text: string): WordOps[] {
  const out: WordOps[] = []
  let x = 0
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const placed = layoutWord(script, w, x)
    if (!placed.glyphs.length) continue
    out.push(wordOps(script, placed))
    x = placed.x1 + script.style.space
  }
  return out
}
