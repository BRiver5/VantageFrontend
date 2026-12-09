import { useEffect, useRef, useState } from 'react'
import { BatteryLow, ChevronDown, Minus, Plus, TriangleAlert, X } from 'lucide-react'
import { countLabel } from '../lib/plural'
import { CONDITION_ORDER, conditionText, exhaustionText, type Edition } from '../rules/conditionInfo'

/** Состояния героя на листе: что наложено, сколько раундов осталось, уровень истощения */
export interface StageConditions {
  edition: Edition
  active: { code: string; label: string; rounds: number | null }[]
  exhaustion: number
  /** код → подпись (словарь движка) */
  labels: Record<string, string>
  onAdd: (code: string, rounds: number | null) => void
  onRemove: (code: string) => void
  /** прибавить/убавить раунды; ноль снимает состояние */
  onRounds: (code: string, delta: number) => void
  onExhaustion: (level: number) => void
}

const rounds = (n: number) => countLabel(n, ['раунд', 'раунда', 'раундов'])

/**
 * Выпадающий список с галочками (и напоминанием на N раундов для новых), а под ним —
 * плашки наложенных состояний с оставшимися раундами и кнопками +/−.
 */
export function ConditionsPanel({ model, busy }: { model: StageConditions; busy: boolean }) {
  const [open, setOpen] = useState(false)
  const [remind, setRemind] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const on = new Map(model.active.map((a) => [a.code, a]))
  const label = (code: string) => model.labels[code] ?? code
  const count = model.active.length + (model.exhaustion > 0 ? 1 : 0)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const remindRounds = Math.max(0, Math.min(999, Math.floor(Number(remind) || 0))) || null

  return (
    <div className="cw-conds" ref={ref}>
      <button
        type="button"
        className={`cw-conds-btn${count ? ' has-any' : ''}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
        data-tour="sheet-conditions"
      >
        <TriangleAlert aria-hidden="true" /> Состояния{count > 0 && <b>{count}</b>}
        <ChevronDown className="cw-conds-caret" aria-hidden="true" />
      </button>

      {open && (
        <div className="cw-burger-pop cw-conds-pop" role="dialog" aria-label="Состояния героя">
          <label className="cw-conds-remind">
            Длительность
            <input
              type="number"
              min={1}
              max={999}
              inputMode="numeric"
              placeholder="—"
              value={remind}
              onChange={(e) => setRemind(e.target.value)}
              aria-label="Сколько раундов действует новое состояние"
            />
            р.
            <small>для новых галочек; пусто — без срока</small>
          </label>
          <ul className="cw-conds-list">
            {CONDITION_ORDER.map((code) => {
              const cur = on.get(code)
              return (
                <li key={code}>
                  <label className={`cw-conds-row${cur ? ' is-on' : ''}`} title={conditionText(code, model.edition)}>
                    <input
                      type="checkbox"
                      checked={!!cur}
                      disabled={busy}
                      onChange={(e) => (e.target.checked ? model.onAdd(code, remindRounds) : model.onRemove(code))}
                    />
                    <span>{label(code)}</span>
                    {cur?.rounds != null && <em>{rounds(cur.rounds)}</em>}
                  </label>
                </li>
              )
            })}
          </ul>
          <div className="cw-conds-exh" title={exhaustionText(model.exhaustion, model.edition)}>
            <BatteryLow aria-hidden="true" />
            <span>Истощение</span>
            <Stepper
              value={model.exhaustion}
              min={0}
              max={6}
              busy={busy}
              label="уровень истощения"
              onChange={(v) => model.onExhaustion(v)}
            />
          </div>
          <p className="cw-conds-hint">{exhaustionText(model.exhaustion, model.edition)}</p>
        </div>
      )}

      {!open && count > 0 && (
        <ul className="cw-conds-chips" aria-label="Наложенные состояния">
          {model.active.map((a) => (
            <li key={a.code} className="cw-cond-chip" title={conditionText(a.code, model.edition)}>
              <span className="cw-cond-name">{a.label}</span>
              {a.rounds != null ? (
                <span className="cw-cond-rounds">
                  <button type="button" disabled={busy} onClick={() => model.onRounds(a.code, -1)} aria-label={`${a.label}: на раунд меньше`}>
                    <Minus aria-hidden="true" />
                  </button>
                  <b>{rounds(a.rounds)}</b>
                  <button type="button" disabled={busy} onClick={() => model.onRounds(a.code, 1)} aria-label={`${a.label}: на раунд больше`}>
                    <Plus aria-hidden="true" />
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  className="cw-cond-timer"
                  disabled={busy}
                  onClick={() => model.onRounds(a.code, 1)}
                  title="Напомнить: поставить счётчик раундов"
                >
                  <Plus aria-hidden="true" /> раунды
                </button>
              )}
              <button type="button" className="cw-cond-x" disabled={busy} onClick={() => model.onRemove(a.code)} aria-label={`Снять: ${a.label}`}>
                <X aria-hidden="true" />
              </button>
            </li>
          ))}
          {model.exhaustion > 0 && (
            <li className={`cw-cond-chip is-exh${model.exhaustion >= 6 ? ' is-dead' : ''}`} title={exhaustionText(model.exhaustion, model.edition)}>
              <span className="cw-cond-name">
                <BatteryLow aria-hidden="true" /> Истощение
              </span>
              <Stepper value={model.exhaustion} min={0} max={6} busy={busy} label="уровень истощения" onChange={model.onExhaustion} />
            </li>
          )}
        </ul>
      )}
    </div>
  )
}

function Stepper({ value, min, max, busy, label, onChange }: { value: number; min: number; max: number; busy: boolean; label: string; onChange: (v: number) => void }) {
  return (
    <span className="cw-cond-rounds">
      <button type="button" disabled={busy || value <= min} onClick={() => onChange(value - 1)} aria-label={`Уменьшить ${label}`}>
        <Minus aria-hidden="true" />
      </button>
      <b aria-label={label}>{value}</b>
      <button type="button" disabled={busy || value >= max} onClick={() => onChange(value + 1)} aria-label={`Увеличить ${label}`}>
        <Plus aria-hidden="true" />
      </button>
    </span>
  )
}
