/**
 * Таблицы случайностей «к10 | Амплуа»: кость в заголовке первого столбца бросается по нажатию.
 * Здесь общее для всех таблиц сайта: разбор кости и диапазонов строк, бросок, найденная строка.
 *
 * Где таблицы рисуются:
 *  - HTML-статьи dnd.su (классы, предыстории, расы, черты) — ./dom.ts;
 *  - React: RichText (описания каталога), Markdown терминов и базы знаний — ./RollTable.tsx.
 * Оформление общее: src/styles/components/roll-table.css.
 */
import { rollDice } from '../dice/diceControl'

/** Сколько держится плашка с результатом над таблицей (= длительность полоски roll-banner-timer в roll-table.css) */
export const BANNER_MS = 8000
export const BANNER_LEAVE_MS = 300
/** Грани, которые есть у 3D-костей */
const DICE_SIDES = new Set([4, 6, 8, 10, 12, 20, 100])

/** «к10», «К8», «1к100», «d6» */
const DIE_HEAD = /^(?:1\s*)?[кkдd]\s*(\d{1,3})$/i
/** «7», «2–3», «01–05», «96–00» */
const RANGE = /^(\d{1,3})(?:\s*[–—-]\s*(\d{1,3}))?$/

export type Range = [from: number, to: number]

/** Заголовок первого столбца → грани кости; null — не кость */
export function parseDieHead(text: string): number | null {
  const m = text.replace(/\s+/g, ' ').trim().match(DIE_HEAD)
  const sides = m ? Number(m[1]) : 0
  return sides >= 2 ? sides : null
}

/** «00» у к100 — это 100 */
const face = (s: string, sides: number) => {
  const n = Number(s)
  return n === 0 && sides === 100 ? 100 : n
}

/** Первая ячейка строки → диапазон выпавших чисел; null — строка не из таблицы случайностей */
export function parseRange(text: string, sides: number): Range | null {
  const m = text.trim().match(RANGE)
  return m ? [face(m[1], sides), face(m[2] ?? m[1], sides)] : null
}

/** Таблица бросается, если в заголовке кость, а у всех строк (не меньше двух) — числа или диапазоны */
export function parseRollTable(head: string, firstCells: string[]): { sides: number; ranges: Range[] } | null {
  const sides = parseDieHead(head)
  if (!sides || firstCells.length < 2) return null
  const ranges = firstCells.map((c) => parseRange(c, sides))
  return ranges.every((r): r is Range => !!r) ? { sides, ranges } : null
}

/** Номер строки, в диапазон которой попало число; -1 — такой нет */
export const rowForValue = (ranges: Range[], value: number) => ranges.findIndex(([a, b]) => value >= a && value <= b)

const random = (sides: number) => 1 + Math.floor(Math.random() * sides)

/** Общими 3D-костями, если можно; нестандартная грань, кости заняты или не загрузились — просто число */
export async function rollDie(sides: number): Promise<number> {
  if (!DICE_SIDES.has(sides)) return random(sides)
  try {
    const values = await rollDice(`1d${sides}`)
    // к100 — две кости (десятки и единицы): складываем, «00 + 0» — это 100
    let v = values.reduce((s, x) => s + x, 0)
    if (sides === 100 && v === 0) v = 100
    return v >= 1 && v <= sides ? v : random(sides)
  } catch {
    return random(sides)
  }
}

/** Сумма разных костей одним броском: «1к12 + 1к8» */
export async function rollSum(sides: number[]): Promise<number> {
  try {
    const values = await rollDice(sides.map((s) => `1d${s}`))
    if (values.length === sides.length) return values.reduce((a, x) => a + x, 0)
  } catch {
    // костей нет: просто числа
  }
  return sides.reduce((a, s) => a + random(s), 0)
}

export const dieLabel = (sides: number) => `к${sides}`
