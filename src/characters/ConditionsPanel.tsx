import { useEffect, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Minus, Plus, TriangleAlert, X } from 'lucide-react'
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

/* ---------- череп-созвездие истощения ---------- */

/**
 * Шесть звёзд — шесть уровней истощения, по порядку загорания: темя, виски,
 * углы челюсти и переносица. Слабый контур черепа виден всегда; на шестом
 * уровне (смерть) загораются глазницы.
 */
const SKULL_STARS: [number, number][] = [
  [50, 8],
  [13, 42],
  [87, 42],
  [31, 88],
  [69, 88],
  [50, 64],
]
const SKULL_EDGES: [number, number][] = [
  [0, 1],
  [0, 2],
  [1, 3],
  [2, 4],
  [3, 4],
  [3, 5],
  [4, 5],
]
const SKULL_OUTLINE =
  'M31,88 L31,76 C15,70 10,56 12,41 C15,19 32,7 50,7 C68,7 85,19 88,41 C90,56 85,70 69,76 L69,88 Z'
const STAR = 'M0,-7 C0.9,-1.4 1.4,-0.9 7,0 C1.4,0.9 0.9,1.4 0,7 C-0.9,1.4 -1.4,0.9 -7,0 C-1.4,-0.9 -0.9,-1.4 0,-7 Z'
const EXH_WORD = ['нет', 'лёгкое', 'заметное', 'тяжёлое', 'изнуряющее', 'на грани', 'смерть']

export function SkullConstellation({
  level,
  onSet,
  busy = false,
  className = '',
}: {
  level: number
  /** клик по звезде: до неё; по последней горящей — на уровень меньше */
  onSet?: (level: number) => void
  busy?: boolean
  className?: string
}) {
  const lit = (i: number) => i < level
  const dead = level >= 6
  const live = !!onSet && !busy
  const pick = (i: number) => onSet?.(level === i + 1 ? i : i + 1)
  const key = (i: number) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      pick(i)
    }
  }
  return (
    <svg
      viewBox="-4 -4 108 104"
      className={`cw-skull${dead ? ' is-dead' : ''}${level > 0 ? ' is-any' : ''} ${className}`}
      role={onSet ? 'group' : 'img'}
      aria-label={`Истощение: ${level} из 6`}
    >
      <path className="cw-skull-guide" d={SKULL_OUTLINE} />
      <ellipse className="cw-skull-eye" cx="34" cy="48" rx="10" ry="8.5" />
      <ellipse className="cw-skull-eye" cx="66" cy="48" rx="10" ry="8.5" />
      <path className="cw-skull-guide cw-skull-teeth" d="M41,78 V88 M50,78 V88 M59,78 V88" />
      {SKULL_EDGES.map(([a, b]) => (
        <line
          key={`${a}-${b}`}
          className={`cw-skull-edge${lit(a) && lit(b) ? ' is-on' : ''}`}
          x1={SKULL_STARS[a][0]}
          y1={SKULL_STARS[a][1]}
          x2={SKULL_STARS[b][0]}
          y2={SKULL_STARS[b][1]}
        />
      ))}
      {SKULL_STARS.map(([x, y], i) => (
        <g
          key={i}
          className={`cw-skull-star${lit(i) ? ' is-on' : ''}`}
          transform={`translate(${x} ${y})`}
          role={onSet ? 'button' : undefined}
          tabIndex={live ? 0 : undefined}
          aria-label={onSet ? `Истощение ${i + 1}` : undefined}
          aria-pressed={onSet ? lit(i) : undefined}
          onClick={live ? () => pick(i) : undefined}
          onKeyDown={live ? key(i) : undefined}
          style={{ '--twinkle': `${(i * 0.61) % 3}s` } as CSSProperties}
        >
          {onSet && <title>{level === i + 1 ? `Снять до ${i}` : `Истощение ${i + 1}`}</title>}
          {onSet && <circle className="cw-skull-hit" r="10" />}
          <circle className="cw-skull-ring" r="3.6" />
          <path className="cw-skull-flare" d={STAR} />
          <circle className="cw-skull-core" r="1.9" />
        </g>
      ))}
    </svg>
  )
}

/* ---------- значок в правой колонке сцены ---------- */

/** Значок «Состояния» рядом с вдохновением: маленький череп и сколько наложено */
export function ConditionsOrb({ model, busy, arc = 0 }: { model: StageConditions; busy: boolean; arc?: number }) {
  const [open, setOpen] = useState(false)
  const n = model.active.length
  const sub =
    [n > 0 && countLabel(n, ['состояние', 'состояния', 'состояний']), model.exhaustion > 0 && `истощение ${model.exhaustion}`]
      .filter(Boolean)
      .join(' · ') || 'нажмите — отметить'
  return (
    <>
      <button
        type="button"
        className={`cw-orb cw-orb--r cw-orb--conds${n || model.exhaustion ? ' is-on' : ''}${model.exhaustion >= 6 ? ' is-dead' : ''}`}
        style={{ '--arc': arc } as CSSProperties}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-tour="sheet-conditions"
      >
        <span className="hex-badge cw-orb-hex">
          <span className="hex-badge-inner">
            <SkullConstellation level={model.exhaustion} />
          </span>
        </span>
        <span className="cw-orb-text">
          <b>Состояния</b>
          <i>{sub}</i>
        </span>
      </button>
      {open && <ConditionsDrawer model={model} busy={busy} onClose={() => setOpen(false)} />}
    </>
  )
}

/* ---------- боковая панель ---------- */

function ConditionsDrawer({ model, busy, onClose }: { model: StageConditions; busy: boolean; onClose: () => void }) {
  const [remind, setRemind] = useState('')
  const on = new Map(model.active.map((a) => [a.code, a]))
  const label = (code: string) => model.labels[code] ?? code
  const remindRounds = Math.max(0, Math.min(999, Math.floor(Number(remind) || 0))) || null

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <div className="cw-cdrawer-layer" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="cw-cdrawer" role="dialog" aria-label="Состояния героя">
        <header className="cw-cdrawer-head">
          <TriangleAlert aria-hidden="true" />
          <b>Состояния</b>
          <button type="button" className="cw-cdrawer-x" onClick={onClose} aria-label="Закрыть">
            <X aria-hidden="true" />
          </button>
        </header>

        <div className="cw-cdrawer-body">
          <section className={`cw-cdrawer-exh${model.exhaustion >= 6 ? ' is-dead' : ''}`}>
            <SkullConstellation level={model.exhaustion} onSet={model.onExhaustion} busy={busy} className="cw-skull--big" />
            <div className="cw-cdrawer-exh-side">
              <span className="cw-cdrawer-kicker">Истощение</span>
              <span className="cw-cdrawer-exh-num">
                <b>{model.exhaustion}</b>
                <i>/6 · {EXH_WORD[model.exhaustion] ?? ''}</i>
              </span>
              <Stepper value={model.exhaustion} min={0} max={6} busy={busy} label="уровень истощения" onChange={model.onExhaustion} />
            </div>
            <p className="cw-cdrawer-exh-text">{exhaustionText(model.exhaustion, model.edition)}</p>
          </section>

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

          <ul className="cw-cdrawer-list">
            {CONDITION_ORDER.map((code) => {
              const cur = on.get(code)
              return (
                <li key={code} className={`cw-cdrawer-row${cur ? ' is-on' : ''}`}>
                  <label>
                    <input
                      type="checkbox"
                      checked={!!cur}
                      disabled={busy}
                      onChange={(e) => (e.target.checked ? model.onAdd(code, remindRounds) : model.onRemove(code))}
                    />
                    <span>
                      <b>{label(code)}</b>
                      <i>{conditionText(code, model.edition)}</i>
                    </span>
                  </label>
                  {cur && <RoundsCtl rounds={cur.rounds} label={cur.label} busy={busy} onRounds={(d) => model.onRounds(code, d)} />}
                </li>
              )
            })}
          </ul>
        </div>
      </aside>
    </div>,
    document.body,
  )
}

/* ---------- плашки под лентой ---------- */

/** Наложенные состояния под лентой: раунды с −/+ и снять */
export function ConditionChips({ model, busy }: { model: StageConditions; busy: boolean }) {
  if (model.active.length === 0) return null
  return (
    <ul className="cw-conds-chips" aria-label="Наложенные состояния">
      {model.active.map((a) => (
        <li key={a.code} className="cw-cond-chip" title={conditionText(a.code, model.edition)}>
          <span className="cw-cond-name">{a.label}</span>
          <RoundsCtl rounds={a.rounds} label={a.label} busy={busy} onRounds={(d) => model.onRounds(a.code, d)} />
          <button type="button" className="cw-cond-x" disabled={busy} onClick={() => model.onRemove(a.code)} aria-label={`Снять: ${a.label}`}>
            <X aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  )
}

function RoundsCtl({ rounds: left, label, busy, onRounds }: { rounds: number | null; label: string; busy: boolean; onRounds: (delta: number) => void }) {
  if (left == null)
    return (
      <button type="button" className="cw-cond-timer" disabled={busy} onClick={() => onRounds(1)} title="Напомнить: поставить счётчик раундов">
        <Plus aria-hidden="true" /> раунды
      </button>
    )
  return (
    <span className="cw-cond-rounds">
      <button type="button" disabled={busy} onClick={() => onRounds(-1)} aria-label={`${label}: на раунд меньше`}>
        <Minus aria-hidden="true" />
      </button>
      <b>{rounds(left)}</b>
      <button type="button" disabled={busy} onClick={() => onRounds(1)} aria-label={`${label}: на раунд больше`}>
        <Plus aria-hidden="true" />
      </button>
    </span>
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
