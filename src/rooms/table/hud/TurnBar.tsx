/**
 * Порядок хода вверху экрана. Порядок постоянный, крупнее — тот, чей ход. Мастер (onReorder)
 * перетаскивает портреты: место показывает золотая черта.
 */
import { useState } from 'react'
import { Glyph, type Tone } from './Glyph'

export interface TurnUnit {
  id: string
  name: string
  art: string | null
  side: 'party' | 'enemies' | 'neutral'
  initiative: number | null
  /** доля хитов; null — зритель её не знает */
  hp: number | null
  defeated?: boolean
  /** главное состояние: одно */
  state?: { label: string; icon: string; tone?: Tone }
}

export function TurnBar({
  units,
  current,
  round,
  onReorder,
  onPick,
}: {
  units: TurnUnit[]
  current: string | null
  round: number
  onReorder?: (ids: string[]) => void
  onPick?: (id: string) => void
}) {
  const [drag, setDrag] = useState<string | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const drop = () => {
    if (drag && over != null) {
      const ids = units.map((u) => u.id)
      const from = ids.indexOf(drag)
      ids.splice(from, 1)
      ids.splice(over > from ? over - 1 : over, 0, drag)
      if (ids.some((id, i) => id !== units[i].id)) onReorder?.(ids)
    }
    setDrag(null)
    setOver(null)
  }
  return (
    <div className="bh-turns">
      <b className="bh-round" title="Раунд">
        {round}
      </b>
      <ol aria-label="Порядок хода">
        {units.map((u, i) => (
          <li
            key={u.id}
            className={`bh-turn is-${u.side}${u.id === current ? ' is-now' : ''}${u.defeated ? ' is-defeated' : ''}${drag === u.id ? ' is-dragged' : ''}${over === i ? ' is-before' : ''}${over === i + 1 && i === units.length - 1 ? ' is-after' : ''}`}
            draggable={!!onReorder}
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = 'move'
              setDrag(u.id)
            }}
            onDragOver={(e) => {
              if (!drag) return
              e.preventDefault()
              const r = e.currentTarget.getBoundingClientRect()
              setOver(e.clientX > r.left + r.width / 2 ? i + 1 : i)
            }}
            onDrop={drop}
            onDragEnd={drop}
          >
            <button
              type="button"
              className="bh-card"
              onClick={() => onPick?.(u.id)}
              title={`${u.name} · ${u.initiative ?? '—'}`}
              aria-label={u.name}
              aria-current={u.id === current || undefined}
            >
              {u.art ? <img src={u.art} alt="" draggable={false} /> : <b>{u.name.charAt(0)}</b>}
              {u.hp != null && <i className="bh-card-hp" style={{ width: `${u.hp * 100}%` }} />}
            </button>
            {u.state && (
              <span className="bh-turn-state" title={u.state.label}>
                <Glyph src={u.state.icon} tone={u.state.tone} />
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}
