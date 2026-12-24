/** Состояния героя значками: у портрета в отряде и крупнее над панелью. Что делает — в подсказке */
import { Button } from '../../../ui/kit'
import { Glyph, type Tone } from './Glyph'

export interface UnitState {
  /** id эффекта на сервере: по нему снимают */
  id?: string
  code: string
  label: string
  icon: string
  tone?: Tone
  text?: string
  /** сколько раундов осталось */
  rounds?: number
}

export function States({
  list,
  max = 4,
  side = 'right',
  onRemove,
}: {
  list: UnitState[]
  max?: number
  side?: 'right' | 'top'
  onRemove?: (s: UnitState) => void
}) {
  if (!list.length) return null
  // «+N» занимает место значка
  const shown = list.length > max ? list.slice(0, max - 1) : list
  const rest = list.slice(shown.length)
  return (
    <ul className={`bh-states is-${side}`} aria-label="Состояния">
      {shown.map((s) => (
        <li key={s.id ?? s.code} tabIndex={0} aria-label={s.label}>
          <Glyph src={s.icon} tone={s.tone} />
          {s.rounds != null && <b>{s.rounds}</b>}
          <span className="bh-tip" role="tooltip">
            <strong>{s.label}</strong>
            {s.text && <span>{s.text}</span>}
            {s.rounds != null && <em>Раундов: {s.rounds}</em>}
            {onRemove && (
              <Button variant="quiet" onClick={() => onRemove(s)}>
                Снять
              </Button>
            )}
          </span>
        </li>
      ))}
      {!!rest.length && (
        <li className="is-more" tabIndex={0}>
          +{rest.length}
          <span className="bh-tip" role="tooltip">
            {rest.map((s) => (
              <strong key={s.code}>{s.label}</strong>
            ))}
          </span>
        </li>
      )}
    </ul>
  )
}
