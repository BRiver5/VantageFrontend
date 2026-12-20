/** Части меню кубиков (DiceRoller): кнопка, которую на телефоне можно смахнуть, и строка одного кубика. */
import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react'
import type { DieType } from './DiceShapeIcons'
import { DieImage } from './diceAssets'
import { useAppShell } from '../shell'
import { readString, writeString } from '../lib/storage'
import type { Mode } from './rollMath'

const MAX_QTY = 10

/* ---------- кнопка, которую на телефоне можно смахнуть ---------- */

const STASH_KEY = 'vantage-dice-stashed'
/** Сколько пикселей вправо нужно протянуть кнопку, чтобы она спряталась */
const STASH_DISTANCE = 44

function readStashed(): boolean {
  return readString(STASH_KEY) === '1'
}

/**
 * Кнопка кубика. На телефоне её можно смахнуть за правый край — остаётся
 * маленькая стрелка, которая возвращает кнопку. Выбор переживает перезагрузку.
 * progress (0…1) — кости ещё готовятся: кнопка заполняется снизу вверх; null — готовы.
 */
export function StashableFab({
  open,
  busy,
  progress = null,
  onToggle,
  children,
}: {
  open: boolean
  busy: boolean
  progress?: number | null
  onToggle: () => void
  children: ReactNode
}) {
  const { app } = useAppShell()
  const [stashed, setStashedState] = useState(readStashed)
  const [dragX, setDragX] = useState<number | null>(null)
  const start = useRef<number | null>(null)
  const swiped = useRef(false)

  const setStashed = (value: boolean) => {
    setStashedState(value)
    writeString(STASH_KEY, value ? '1' : '0')
  }

  if (app && stashed) {
    return (
      <button type="button" className="dice-stash-tab" aria-label="Показать кнопку кубика" onClick={() => setStashed(false)}>
        <ChevronLeft aria-hidden="true" />
      </button>
    )
  }

  return (
    <button
      type="button"
      className={`dice-fab is-visible${open ? ' is-open' : ''}${busy ? ' is-busy' : ''}${dragX !== null ? ' is-dragging' : ''}`}
      style={dragX ? { transform: `translateX(${dragX}px)`, opacity: Math.max(0.3, 1 - dragX / 90) } : undefined}
      title={progress !== null ? `Кубики готовятся… ${Math.round(progress * 100)}%` : 'Кубики'}
      aria-label="Кубики"
      aria-busy={progress !== null}
      aria-expanded={open}
      onPointerDown={(e) => {
        if (!app) return
        start.current = e.clientX
        swiped.current = false
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (start.current === null) return
        const dx = e.clientX - start.current
        if (Math.abs(dx) > 6) swiped.current = true
        if (swiped.current) setDragX(Math.max(0, dx))
      }}
      onPointerUp={(e) => {
        if (start.current === null) return
        const dx = e.clientX - start.current
        start.current = null
        setDragX(null)
        if (dx >= STASH_DISTANCE) setStashed(true)
      }}
      onPointerCancel={() => {
        start.current = null
        swiped.current = false
        setDragX(null)
      }}
      onClick={() => {
        // жест смахивания не должен открывать меню
        if (swiped.current) {
          swiped.current = false
          return
        }
        onToggle()
      }}
    >
      {progress !== null && (
        <span className="dice-fab-fill" aria-hidden="true">
          <i style={{ height: `${Math.round(progress * 100)}%` }} />
        </span>
      )}
      {children}
    </button>
  )
}

/* ---------- один кубик в меню ---------- */

export function DieRow({
  type,
  index,
  count,
  mode,
  active,
  touch,
  disabled,
  onActive,
  onRoll,
  onCount,
  onMode,
}: {
  type: DieType
  index: number
  count: number
  mode: Mode
  active: boolean
  touch: boolean
  disabled: boolean
  onActive: (on: boolean) => void
  onRoll: () => void
  onCount: (n: number) => void
  onMode: (m: Mode) => void
}) {
  const label = mode && type === 20 ? `d20 с ${mode === 'adv' ? 'преимуществом' : 'помехой'}` : `${count}d${type}`
  return (
    <li className={`dq-row${active ? ' is-active' : ''}`} style={{ '--i': index } as CSSProperties} onPointerEnter={touch ? undefined : () => onActive(true)}>
      <button type="button" className="dq-die" disabled={disabled} onClick={onRoll} title={`Бросить ${label}`} aria-label={`Бросить ${label}`}>
        <DieImage type={type} size={30} />
      </button>
      {(count > 1 || (type === 20 && mode)) && <em className={`dq-badge${mode && type === 20 ? ` is-${mode}` : ''}`}>{mode && type === 20 ? (mode === 'adv' ? 'П' : 'Пм') : `×${count}`}</em>}
      {touch && (
        <button type="button" className="dq-tab" onClick={() => onActive(!active)} aria-label={`Настроить d${type}`} aria-expanded={active}>
          <ChevronRight aria-hidden="true" />
        </button>
      )}
      <div className="dq-side" aria-hidden={!active}>
        <div className="dq-qty" role="group" aria-label={`Сколько d${type}`}>
          <button type="button" onClick={() => onCount(Math.max(1, count - 1))} disabled={count <= 1 || (type === 20 && !!mode)} tabIndex={active ? 0 : -1} aria-label="Меньше">
            <Minus aria-hidden="true" />
          </button>
          <b>{type === 20 && mode ? 2 : count}</b>
          <button type="button" onClick={() => onCount(Math.min(MAX_QTY, count + 1))} disabled={count >= MAX_QTY || (type === 20 && !!mode)} tabIndex={active ? 0 : -1} aria-label="Больше">
            <Plus aria-hidden="true" />
          </button>
        </div>
        {type === 20 && (
          <div className="dq-mode" role="radiogroup" aria-label="Преимущество или помеха">
            <button type="button" role="radio" aria-checked={mode === 'adv'} className={`is-adv${mode === 'adv' ? ' is-on' : ''}`} tabIndex={active ? 0 : -1} onClick={() => onMode(mode === 'adv' ? null : 'adv')}>
              Преимущество
            </button>
            <button type="button" role="radio" aria-checked={mode === 'dis'} className={`is-dis${mode === 'dis' ? ' is-on' : ''}`} tabIndex={active ? 0 : -1} onClick={() => onMode(mode === 'dis' ? null : 'dis')}>
              Помеха
            </button>
          </div>
        )}
      </div>
    </li>
  )
}
