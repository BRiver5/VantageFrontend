/** Перед боем: кто с какой инициативой. Мастер вписывает числа и отмечает застигнутых врасплох */
import { useState } from 'react'
import { Dices, Swords, Zap } from 'lucide-react'
import { Button, Checkbox, IconButton, TextField } from '../../../ui/kit'
import type { TurnUnit } from './TurnBar'

export function Setup({
  units,
  isDm,
  canRoll,
  busy,
  onRollMine,
  onRollAll,
  onSet,
  onSurprise,
  onBegin,
}: {
  units: (TurnUnit & { surprised?: boolean })[]
  isDm: boolean
  /** игроку: его герой ещё не бросил */
  canRoll: boolean
  busy: boolean
  onRollMine: () => void
  onRollAll: (group: boolean) => void
  onSet: (id: string, value: number) => void
  onSurprise: (id: string, on: boolean) => void
  onBegin: () => void
}) {
  const [group, setGroup] = useState(true)
  const [draft, setDraft] = useState<Record<string, string>>({})
  const save = (u: TurnUnit) => {
    const v = draft[u.id]
    if (v != null && v !== '' && Number(v) !== u.initiative) onSet(u.id, Number(v))
    setDraft(({ [u.id]: _, ...rest }) => rest)
  }
  return (
    <section className="bh-setup" aria-label="Инициатива">
      <h2>Инициатива</h2>
      <ol>
        {units.map((u) => (
          <li key={u.id} className={`bh-turn is-${u.side}`}>
            <span className="bh-card" title={u.name}>
              {u.art ? <img src={u.art} alt="" draggable={false} /> : <b>{u.name.charAt(0)}</b>}
            </span>
            {isDm ? (
              <TextField
                look="plain"
                size="sm"
                type="number"
                aria-label={`Инициатива: ${u.name}`}
                placeholder="—"
                disabled={busy}
                value={draft[u.id] ?? u.initiative ?? ''}
                onChange={(e) => setDraft((d) => ({ ...d, [u.id]: e.target.value }))}
                onBlur={() => save(u)}
              />
            ) : (
              <b className="bh-setup-n">{u.initiative ?? '—'}</b>
            )}
            {isDm && (
              <IconButton label={`Врасплох: ${u.name}`} on={!!u.surprised} disabled={busy} onClick={() => onSurprise(u.id, !u.surprised)}>
                <Zap aria-hidden="true" />
              </IconButton>
            )}
          </li>
        ))}
      </ol>
      {(isDm || canRoll) && (
        <footer>
          {canRoll && (
            <Button variant="frame" disabled={busy} onClick={onRollMine}>
              <Dices aria-hidden="true" /> Бросить
            </Button>
          )}
          {isDm && (
            <>
              <Checkbox checked={group} onChange={setGroup}>
                Одинаковые вместе
              </Checkbox>
              <Button disabled={busy} onClick={() => onRollAll(group)}>
                <Dices aria-hidden="true" /> Бросить за всех
              </Button>
              <Button variant="frame" disabled={busy} onClick={onBegin}>
                <Swords aria-hidden="true" /> Начать бой
              </Button>
            </>
          )}
        </footer>
      )}
    </section>
  )
}
