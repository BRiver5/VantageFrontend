/**
 * Отряд столбцом слева: портрет, хиты, состояния, последний бросок. Клик — лист героя, двойной — камера
 * на жетон; предмет из сумки можно бросить на портрет.
 */
import { useEffect, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { IconButton } from '../../../ui/kit'
import { DRAG_ITEM } from './BagPanel'
import { States, type UnitState } from './States'

export interface PartyUnit {
  id: string
  name: string
  art: string | null
  hp: number
  max: number
  temp?: number
  states?: UnitState[]
  /** спасброски от смерти: успехи и провалы */
  death?: { ok: number; fail: number }
  /** только что брошенная проверка */
  roll?: { total: number; ok: boolean | null } | null
  mine?: boolean
  current?: boolean
}

export function PartyColumn({
  units,
  picked,
  onPick,
  onFocus,
  onGive,
  onState,
  onStateOff,
}: {
  units: PartyUnit[]
  picked?: string | null
  onPick: (id: string) => void
  onFocus: (id: string) => void
  onGive?: (item: string, to: string) => void
  /** мастер: повесить состояние, снять состояние */
  onState?: (id: string) => void
  onStateOff?: (id: string, state: UnitState) => void
}) {
  const [over, setOver] = useState<string | null>(null)
  // одно нажатие ждёт мгновение: вдруг это двойное, к жетону
  const wait = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(wait.current), [])
  return (
    <ol className="bh-party" data-tour="party-bar" aria-label="Отряд">
      {units.map((u) => {
        const k = Math.max(0, u.hp / Math.max(1, u.max))
        const has = (code: string) => u.states?.some((s) => s.code === code)
        const cls = [
          u.current && 'is-now',
          picked === u.id && 'is-picked',
          u.hp <= 0 && 'is-down',
          has('concentration') && 'is-focus',
          has('petrified') && 'is-stone',
          over === u.id && 'is-over',
        ]
        return (
          <li
            key={u.id}
            data-seat={u.id}
            className={cls.filter(Boolean).join(' ')}
            onDragOver={(e) => {
              if (!onGive || u.mine || !e.dataTransfer.types.includes(DRAG_ITEM)) return
              e.preventDefault()
              setOver(u.id)
            }}
            onDragLeave={() => setOver(null)}
            onDrop={(e) => {
              setOver(null)
              const id = e.dataTransfer.getData(DRAG_ITEM)
              if (id && !u.mine) onGive?.(id, u.id)
            }}
          >
            <button
              type="button"
              className="bh-card"
              onClick={(e) => {
                clearTimeout(wait.current)
                if (e.detail < 2) wait.current = setTimeout(() => onPick(u.id), e.detail ? 220 : 0)
              }}
              onDoubleClick={() => onFocus(u.id)}
              title={u.name}
              aria-label={`${u.name}: ${u.hp} из ${u.max}`}
            >
              {u.art ? <img src={u.art} alt="" draggable={false} /> : <b>{u.name.charAt(0)}</b>}
              {/* рана заливает портрет сверху вниз */}
              <i className="bh-wound" style={{ height: `${(1 - k) * 100}%` }} />
              {u.hp <= 0 && u.death && (
                <span className="bh-death" title="Спасброски от смерти">
                  {(['ok', 'fail'] as const).map((side) => (
                    <span key={side}>
                      {[0, 1, 2].map((i) => (
                        <i key={i} className={i < u.death![side] ? `is-${side}` : ''} />
                      ))}
                    </span>
                  ))}
                </span>
              )}
              {u.roll && <b className={`bh-rolled${u.roll.ok === true ? ' is-ok' : u.roll.ok === false ? ' is-fail' : ''}`}>{u.roll.total}</b>}
            </button>
            <span className="bh-hp">
              <i style={{ width: `${k * 100}%` }} className={k <= 0.3 ? 'is-low' : ''} />
              <b>
                {u.hp}
                {!!u.temp && <em>+{u.temp}</em>}/{u.max}
              </b>
            </span>
            <States list={u.states ?? []} onRemove={onStateOff && ((s) => onStateOff(u.id, s))} />
            {onState && (
              <IconButton label={`Состояние: ${u.name}`} className="bh-state-add" onClick={() => onState(u.id)}>
                <Plus aria-hidden="true" />
              </IconButton>
            )}
          </li>
        )
      })}
    </ol>
  )
}
