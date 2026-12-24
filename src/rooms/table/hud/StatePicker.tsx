/** Мастер вешает и снимает состояния: сетка значков рядом с портретом */
import { CloseButton } from '../../../ui/kit'
import { Glyph } from './Glyph'
import type { UnitState } from './States'

export function StatePicker({
  name,
  all,
  on,
  onToggle,
  onClose,
}: {
  name: string
  all: UnitState[]
  on: string[]
  onToggle: (code: string) => void
  onClose: () => void
}) {
  return (
    <aside className="bh-brief bh-pick" aria-label={`Состояния: ${name}`}>
      <CloseButton size="sm" className="bh-brief-x" onClick={onClose} />
      <h2>{name}</h2>
      <div>
        {all.map((s) => (
          <button key={s.code} type="button" className="bh-state-tile" aria-pressed={on.includes(s.code)} title={s.text} onClick={() => onToggle(s.code)}>
            <span>
              <Glyph src={s.icon} tone={s.tone} />
            </span>
            {s.label}
          </button>
        ))}
      </div>
    </aside>
  )
}
