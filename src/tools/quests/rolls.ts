/**
 * Таблицы бросков внутри обычного текста: «01–07 ааракокры, 08 Артус, …» или «1: лоток. 2: пайки. …».
 * Строкой считается только число, которое продолжает счёт без пропусков, поэтому цены, кости и страницы в таблицу не попадают.
 */
export interface RollRow {
  from: number
  to: number
  text: string
}
export interface RollTable {
  /** что написано до первой строки */
  intro: string
  rows: RollRow[]
}

const TOKEN = /(^|[.;:,!?»)]\s+|\n+)(\d{1,3})(?:\s?[–-]\s?(\d{1,3}))?(:?)\s+(?=\S)/g
const MIN_ROWS = 3
/** на к100 сотню пишут как 00 */
const num = (s: string) => (s === '00' ? 100 : Number(s))

export function parseRolls(text: string, min = MIN_ROWS): RollTable | null {
  const tokens = [...text.matchAll(TOKEN)].map((m) => ({
    at: m.index + m[1].length,
    end: m.index + m[0].length,
    from: num(m[2]),
    to: num(m[3] ?? m[2]),
    colon: m[4] === ':',
  }))
  for (const [i, first] of tokens.entries()) {
    // с середины счёт начинает только явная строка: «75–76: …»
    if (first.to < first.from || (first.from !== 1 && !first.colon)) continue
    const run = [first]
    for (const t of tokens.slice(i + 1)) {
      if (t.colon === first.colon && t.from === run[run.length - 1].to + 1 && t.to >= t.from) run.push(t)
    }
    if (run.length < min) continue
    return {
      intro: text.slice(0, first.at).trim(),
      rows: run.map((t, k) => ({
        from: t.from,
        to: t.to,
        text: text
          .slice(t.end, run[k + 1]?.at)
          .trim()
          .replace(/[,;.]$/, ''),
      })),
    }
  }
  return null
}

/** Список встреч акта: таблицы отдельно, обычные строки отдельно. Таблица, разбитая на несколько строк списка, собирается обратно */
export function splitRolls(list: string[]): (string | RollTable)[] {
  const out: (string | RollTable)[] = []
  for (let i = 0; i < list.length; i++) {
    let acc = list[i]
    let table = parseRolls(acc, 1)
    while (table && i + 1 < list.length) {
      const next = parseRolls(`${acc}\n${list[i + 1]}`, 1)
      const head = parseRolls(list[i + 1], 1)
      if (!next || !head || head.intro || next.rows.length !== table.rows.length + head.rows.length) break
      acc += `\n${list[++i]}`
      table = next
    }
    out.push(table && table.rows.length >= MIN_ROWS ? table : acc)
  }
  return out
}

/** Какой костью бросать: только если таблица полная, от 1 до граней кости */
export function dieOf(rows: RollRow[]): number | null {
  const last = rows[rows.length - 1].to
  return rows[0].from === 1 && [4, 6, 8, 10, 12, 20, 100].includes(last) ? last : null
}

/** Проверка «встретился ли кто-то» двумя строками таблицы */
export const checkRows = (die: number, from: number, low = false): RollRow[] => {
  const [met, none] = ['встреча, бросьте по таблице ниже', 'никого']
  const last = low ? from : from - 1
  return [
    { from: 1, to: last, text: low ? met : none },
    { from: last + 1, to: die, text: low ? none : met },
  ]
}

/** Таблицу от 2 бросают суммой двух костей: до 20 это к12 + к8, до 30 – к20 + к10 */
export function sumOf(rows: RollRow[]): number[] | null {
  if (rows[0].from !== 2) return null
  return { 20: [12, 8], 30: [20, 10] }[rows[rows.length - 1].to] ?? null
}

const pad = (n: number, wide: boolean) => (wide ? String(n % 100).padStart(2, '0') : String(n))
export const rangeOf = (r: RollRow, wide: boolean) => (r.from === r.to ? pad(r.from, wide) : `${pad(r.from, wide)}–${pad(r.to, wide)}`)

export interface RowDice {
  n: number
  sides: number
  bonus: number
  times: number
}

const DICE_IN_ROW = /(?<![\dк])(\d+)к(\d+)(?:([+−-])(\d+))?(?:\s?×\s?(\d+))?/g

/** Кости внутри выпавшей строки: «Аша и 1к4 дроу», «3к6×100 зм» */
export const diceIn = (text: string): RowDice[] =>
  [...text.matchAll(DICE_IN_ROW)].map(([, n, sides, sign, bonus, times]) => ({
    n: Number(n),
    sides: Number(sides),
    bonus: bonus ? (sign === '+' ? 1 : -1) * Number(bonus) : 0,
    times: Number(times ?? 1),
  }))

/** Та же строка с выпавшими суммами: «Аша и 1к4 (3) дроу» */
export function withRolled(text: string, sums: number[]): string {
  const dice = diceIn(text)
  let i = 0
  return text.replace(DICE_IN_ROW, (formula) => {
    const { bonus, times } = dice[i]
    return `${formula} (${Math.max(0, sums[i++] + bonus) * times})`
  })
}
