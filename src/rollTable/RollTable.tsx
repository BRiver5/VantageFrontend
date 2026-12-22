/**
 * Таблицы случайностей в React-разметке (RichText, Markdown терминов и базы знаний).
 *
 *   const roll = useTableRoll(head[0], rows.map((r) => r[0]), rows.map((r) => r.slice(1).join(' — ')))
 *   <RollBanner roll={roll} />                         — над таблицей
 *   <th>{roll ? <RollButton roll={roll} /> : …}</th>    — вместо текста «к10»
 *   <table className={roll ? 'roll-table' : …}>, <tr className={roll?.rolled === i ? 'is-rolled' : …}>
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BANNER_LEAVE_MS, BANNER_MS, dieLabel, parseRollTable, rollDie, rowForValue } from './core'
import { Button } from '../ui/kit'

interface Banner {
  value: number
  text: string
  /** новый бросок — новая плашка (заново анимация и полоска) */
  n: number
  leaving: boolean
}

export interface TableRoll {
  sides: number
  busy: boolean
  /** номер выпавшей строки; -1 — ещё не бросали или числа нет в таблице */
  rolled: number
  /** растёт с каждым броском: ключ строки, чтобы вспышка повторилась на той же строке */
  n: number
  banner: Banner | null
  roll: () => void
  /** ref выпавшей строки: докрутить к ней (вызывается один раз на бросок — строка перемонтируется) */
  reveal: (el: HTMLTableRowElement | null) => void
}

/**
 * Бросок по таблице: head — текст заголовка первого столбца, firstCells — первые ячейки строк,
 * rowTexts — что показать в плашке для каждой строки. null — таблица не случайностей.
 */
export function useTableRoll(head: string, firstCells: string[], rowTexts: string[]): TableRoll | null {
  const key = `${head}\n${firstCells.join('\n')}`
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const parsed = useMemo(() => parseRollTable(head, firstCells), [key])
  const [busy, setBusy] = useState(false)
  const [rolled, setRolled] = useState(-1)
  const [n, setN] = useState(0)
  const [banner, setBanner] = useState<Banner | null>(null)
  const timers = useRef<number[]>([])
  const texts = useRef(rowTexts)
  texts.current = rowTexts

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reveal = useCallback((el: HTMLTableRowElement | null) => el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), [n])

  if (!parsed) return null
  const roll = () => {
    if (busy) return
    setBusy(true)
    void rollDie(parsed.sides).then((value) => {
      const i = rowForValue(parsed.ranges, value)
      setBusy(false)
      setRolled(i)
      setN((x) => x + 1)
      timers.current.forEach((t) => window.clearTimeout(t))
      setBanner((b) => ({ value, text: i >= 0 ? (texts.current[i] ?? '') : '', n: (b?.n ?? 0) + 1, leaving: false }))
      timers.current = [
        window.setTimeout(() => setBanner((b) => (b ? { ...b, leaving: true } : b)), BANNER_MS),
        window.setTimeout(() => setBanner(null), BANNER_MS + BANNER_LEAVE_MS),
      ]
    })
  }
  return { sides: parsed.sides, busy, rolled, n, banner, roll, reveal }
}

/** Кость в заголовке таблицы: нажатие — бросок */
export function RollButton({ roll }: { roll: TableRoll }) {
  const label = dieLabel(roll.sides)
  return (
    <Button variant="quiet" className="roll-btn" onClick={roll.roll} disabled={roll.busy} title={`Бросить ${label}`} aria-label={`Бросить ${label} по таблице`}>
      {label}
    </Button>
  )
}

/** Плашка с результатом над таблицей — на несколько секунд */
export function RollBanner({ roll }: { roll: TableRoll | null }) {
  const b = roll?.banner
  if (!roll || !b) return null
  return (
    <div key={b.n} className={`roll-banner${b.leaving ? ' is-leaving' : ''}`} role="status">
      <span className="roll-banner-die">{dieLabel(roll.sides)}</span>
      <b className="roll-banner-value">{b.value}</b>
      <span className="roll-banner-text">{b.text || 'нет строки с таким числом'}</span>
    </div>
  )
}

/** Выпавшая строка: класс и ключ (ключ меняется с броском — вспышка повторяется) */
export function rolledRow(roll: TableRoll | null, i: number): { className?: string; key?: string; ref?: (el: HTMLTableRowElement | null) => void } {
  return roll && roll.rolled === i ? { className: 'is-rolled', key: `rolled-${roll.n}`, ref: roll.reveal } : {}
}

/** Текст ячейки Markdown для плашки: без **жирного**, `кода` и [ссылок](…) */
export const plainMd = (s: string) =>
  s
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(\*{1,3}|_{1,3}|`|~~)/g, '')
    .replace(/\s+/g, ' ')
    .trim()
