/** Таблица бросков: диапазон и результат строками, кнопка бросает кость и подсвечивает выпавшее */
import { useState, type ReactNode } from 'react'
import { Dices } from 'lucide-react'
import { useDice } from '../../dice/diceControl'
import { rollDie, rollSum } from '../../rollTable/core'
import { Button } from '../../ui/kit'
import { dieOf, parseRolls, rangeOf, sumOf, type RollRow, type RollTable as Table } from './rolls'

/** короткие строки идут в несколько колонок, длинные читаются одной */
const isShort = (rows: RollRow[]) => rows.length > 12 && rows.every((r) => r.text.length <= 34)

interface Props {
  rows: RollRow[]
  label: string
  context?: string
  /** строка выпала или выбрана щелчком */
  onPick?: (row: RollRow) => void
  /** какие строки можно выбрать щелчком */
  canPick?: (row: RollRow) => boolean
}

export function RollTable({ rows, label, context = '', onPick, canPick }: Props) {
  const [hit, setHit] = useState<{ row: RollRow; value?: number } | null>(null)
  const { rolling } = useDice()
  const sides = dieOf(rows)
  // шаги «1, 2, 3, 4» — не таблица: у неё есть диапазоны или кость названа рядом
  const die = sides && (rows.some((r) => r.to > r.from) || new RegExp(`к${sides}(?!\\d)`).test(context)) ? sides : null
  const sum = sumOf(rows)
  const wide = rows[rows.length - 1].to > 20
  const pick = (row: RollRow, value?: number) => {
    setHit({ row, value })
    onPick?.(row)
  }
  const roll = async () => {
    const value = sum ? await rollSum(sum) : await rollDie(die!)
    pick(
      rows.find((r) => value >= r.from && value <= r.to)!,
      value,
    )
  }
  return (
    <div className="qb-roll">
      {(die || sum) && (
        <p className="qb-roll-bar">
          <Button size="sm" disabled={rolling} onClick={() => void roll()}>
            <Dices aria-hidden="true" /> Бросить {sum ? sum.map((s) => `к${s}`).join(' + ') : `к${die}`}
          </Button>
          <span role="status">{hit?.value && `${hit.value}: ${hit.row.text}`}</span>
        </p>
      )}
      <ul className={`qb-roll-rows${isShort(rows) ? ' is-short' : ''}`} aria-label={label}>
        {rows.map((r) => (
          <li key={r.from} className={r.from === hit?.row.from ? 'is-hit' : undefined}>
            <b>{rangeOf(r, wide)}</b>
            {canPick?.(r) ? (
              <Button variant="link" className="qb-roll-pick" onClick={() => !rolling && pick(r)}>
                {r.text}
              </Button>
            ) : (
              <span>{r.text}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Абзацы, в которых списки «1–4: …, 5–8: …» показаны таблицами */
export function RollParas({ text, label, show }: { text: string; label: string; show?: (t: Table) => ReactNode }) {
  return text.split('\n\n').map((p, i) => {
    const t = parseRolls(p)
    return t ? (
      <div key={i}>
        {t.intro && <p>{t.intro}</p>}
        {show?.(t) || <RollTable rows={t.rows} label={label} context={`${label} ${text}`} />}
      </div>
    ) : (
      <p key={i}>{p}</p>
    )
  })
}
