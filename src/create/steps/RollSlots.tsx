/** Ячейки броска 4к6 на шаге характеристик: грань к6 с точками, пустая ячейка и ячейка с результатом. */
import { Dices } from 'lucide-react'
import { ABILITY_LABELS } from '../../types/character'
import type { AbilityName } from '../../types/character'

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI']

/** Точки на грани к6 — номера ячеек сетки 3×3 */
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
}

/** Маленькая грань к6 с точками; отброшенная — перечёркнута и приглушена */
function DieFace({ value, dropped }: { value: number; dropped?: boolean }) {
  const on = new Set(PIPS[value] ?? [])
  return (
    <span
      className={`cw-d6${dropped ? ' is-dropped' : ''}`}
      title={dropped ? `${value} — отброшено` : String(value)}
    >
      {Array.from({ length: 9 }, (_, i) => (
        <i key={i} className={on.has(i) ? 'is-on' : undefined} />
      ))}
    </span>
  )
}

/** Ещё не брошенная ячейка: тусклый гекс с римским номером */
export function EmptySlot({ index, rolling }: { index: number; rolling: boolean }) {
  return (
    <div className={`cw-rollslot is-empty${rolling ? ' is-rolling' : ''}`}>
      <span className="cw-rollslot-hex">
        <span>{rolling ? <Dices aria-hidden="true" /> : ROMAN[index]}</span>
      </span>
      <span className="cw-rollslot-caption">{rolling ? 'катятся…' : 'не брошено'}</span>
    </div>
  )
}

/**
 * Карточка значения: итог в гексе, под ним кости (у бросков). Клик по свободной
 * карточке выбирает её, по назначенной — возвращает значение с характеристики.
 */
export function ValueSlot({
  index,
  total,
  values,
  owner,
  picked,
  onClick,
}: {
  index: number
  total: number
  values: number[] | null
  owner: AbilityName | null
  picked: boolean
  onClick: () => void
}) {
  const sorted = values ? [...values].sort((a, b) => b - a) : null
  const state = owner ? ' is-assigned' : picked ? ' is-picked' : ''
  return (
    <button
      type="button"
      className={`cw-rollslot${state}`}
      onClick={onClick}
      aria-pressed={picked}
      title={
        owner
          ? `Назначено: ${ABILITY_LABELS[owner].label}. Нажмите, чтобы вернуть`
          : 'Выберите, затем нажмите на характеристику'
      }
    >
      <span className="cw-rollslot-num">{ROMAN[index]}</span>
      {owner && <span className="cw-rollslot-owner">→ {ABILITY_LABELS[owner].abbr}</span>}
      <span className="cw-rollslot-hex">
        <span>
          <b className="gold-text">{total}</b>
        </span>
      </span>
      {sorted && (
        <span className="cw-rollslot-dice">
          {sorted.map((v, j) => (
            <DieFace key={j} value={v} dropped={j === sorted.length - 1} />
          ))}
        </span>
      )}
    </button>
  )
}
