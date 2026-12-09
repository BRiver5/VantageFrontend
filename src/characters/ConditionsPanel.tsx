import { useEffect, useId, useState, type CSSProperties, type KeyboardEvent } from 'react'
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
 * Череп истощения. Шесть звёзд — шесть уровней: темя, виски, скулы, подбородок;
 * загораясь, они обводят череп созвездием. Изнутри череп по уровню заливается
 * тёмно-красным снизу вверх, а глазницы, нос и зубы проступают ярче. На шестом
 * уровне (смерть) загораются глазницы.
 */
const SKULL_STARS: [number, number][] = [
  [50, 4],
  [11, 37],
  [89, 37],
  [18, 64],
  [82, 64],
  [50, 97],
]
/** рёбра созвездия: снаружи черепа, по кругу */
const SKULL_EDGES: [number, number][] = [
  [0, 1],
  [0, 2],
  [1, 3],
  [2, 4],
  [3, 5],
  [4, 5],
]
/** мелкие звёзды-пылинки вокруг: не уровни, просто небо */
const SKULL_DUST: [number, number, number][] = [
  [24, 10, 0.6],
  [78, 12, 0.5],
  [4, 58, 0.5],
  [96, 54, 0.6],
  [28, 99, 0.45],
  [74, 98, 0.5],
  [94, 22, 0.4],
  [6, 18, 0.45],
]
const mirror = (d: string) => d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, x: string, y: string) => `${100 - Number(x)},${y}`)
/** свод, виски, скулы и верхняя челюсть — одним контуром */
const SKULL_HEAD =
  'M50,7 C29,7 14,20 14,40 C14,49 16,55 19,60 C20,64 19,68 22,71 C25,73 28,73 30,74 L31,82 C35,84 42,84 50,84 C58,84 65,84 69,82 L70,74 C72,73 75,73 78,71 C81,68 80,64 81,60 C84,55 86,49 86,40 C86,20 71,7 50,7 Z'
/** нижняя челюсть */
const SKULL_JAW = 'M31,84 C31,90 35,95 42,96 C46,97 54,97 58,96 C65,95 69,90 69,84 C62,86 38,86 31,84 Z'
const EYE_L = 'M21,46 C22,38 31,35 39,38 C44,40 46,46 43,52 C40,57 31,58 26,55 C22,53 20,50 21,46 Z'
const EYE_R = mirror(EYE_L)
const NOSE = 'M50,56 C47,60 44,66 46,69 C47,70.5 49,69.5 50,67 C51,69.5 53,70.5 54,69 C56,66 53,60 50,56 Z'
const BROW = 'M19,40 C24,32 36,30 45,36 M81,40 C76,32 64,30 55,36'
const CHEEKS = `M22,64 C27,61 32,62 36,66 ${mirror('M22,64 C27,61 32,62 36,66')}`
const TEETH =
  'M33,79 L67,79 M37,75 V83 M41.5,75.5 V84 M46,76 V84 M50,76 V84 M54,76 V84 M58.5,75.5 V84 M63,75 V83 M38,86 V92 M43,86.5 V94 M48,87 V95 M52,87 V95 M57,86.5 V94 M62,86 V92'
const CRACK = 'M58,8 L55,15 L59,20 L56,27 M59,20 L64,23'
const TEMPLE = `M17,47 C22,44 25,40 26,33 ${mirror('M17,47 C22,44 25,40 26,33')}`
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
  const uid = useId().replace(/:/g, '')
  const lit = (i: number) => i < level
  const dead = level >= 6
  const live = !!onSet && !busy
  const fill = Math.max(0, Math.min(6, level)) / 6
  const pick = (i: number) => onSet?.(level === i + 1 ? i : i + 1)
  const key = (i: number) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      pick(i)
    }
  }
  return (
    <svg
      viewBox="-4 -4 108 108"
      className={`cw-skull${dead ? ' is-dead' : ''}${level > 0 ? ' is-any' : ''} ${className}`}
      style={{ '--fill': fill } as CSSProperties}
      role={onSet ? 'group' : 'img'}
      aria-label={`Истощение: ${level} из 6`}
    >
      <defs>
        <clipPath id={`${uid}-c`}>
          <path d={SKULL_HEAD} />
          <path d={SKULL_JAW} />
        </clipPath>
        <linearGradient id={`${uid}-g`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#7a1610" />
          <stop offset="0.7" stopColor="#c0392b" />
          <stop offset="1" stopColor="#ff7a5c" />
        </linearGradient>
        <radialGradient id={`${uid}-b`} cx="0.5" cy="0.4" r="0.6">
          <stop offset="0" stopColor="rgba(255,240,230,0.10)" />
          <stop offset="1" stopColor="rgba(255,240,230,0.02)" />
        </radialGradient>
      </defs>

      <g className="cw-skull-dust" aria-hidden="true">
        {SKULL_DUST.map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} />
        ))}
      </g>

      {/* кость и заливка истощением снизу вверх */}
      <path className="cw-skull-bone" d={SKULL_HEAD} fill={`url(#${uid}-b)`} />
      <path className="cw-skull-bone" d={SKULL_JAW} fill={`url(#${uid}-b)`} />
      <g clipPath={`url(#${uid}-c)`}>
        <rect className="cw-skull-fill" x="0" y="0" width="100" height="100" fill={`url(#${uid}-g)`} />
        {level > 0 && level < 6 && <rect className="cw-skull-surface" x="0" y={97 - fill * 92} width="100" height="1.2" />}
      </g>

      {/* рисунок кости */}
      <path className="cw-skull-line" d={SKULL_HEAD} />
      <path className="cw-skull-line" d={SKULL_JAW} />
      <path className="cw-skull-line cw-skull-thin cw-skull-detail" d={`${BROW} ${TEMPLE}`} />
      <path className="cw-skull-line cw-skull-thin" d={CHEEKS} />
      <path className="cw-skull-line cw-skull-thin cw-skull-detail" d={TEETH} />
      <path className="cw-skull-line cw-skull-thin cw-skull-detail cw-skull-crack" d={CRACK} />
      <path className="cw-skull-eye" d={EYE_L} />
      <path className="cw-skull-eye" d={EYE_R} />
      <circle className="cw-skull-pupil" cx="32.5" cy="47" r="2.4" />
      <circle className="cw-skull-pupil" cx="67.5" cy="47" r="2.4" />
      <path className="cw-skull-nose" d={NOSE} />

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
