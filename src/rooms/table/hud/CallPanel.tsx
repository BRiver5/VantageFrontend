/** Мастер просит проверку: кому, какую, Сл и видна ли она игрокам */
import { useState } from 'react'
import { Button, Checkbox, CloseButton, NumberStepper, Select } from '../../../ui/kit'

export interface AskedCheck {
  to: string[]
  check: string
  dc: number
  hidden: boolean
}

export function CallPanel({
  units,
  checks,
  onAsk,
  onClose,
}: {
  units: { id: string; name: string; art: string | null }[]
  checks: { value: string; label: string; hint?: string }[]
  onAsk: (a: AskedCheck) => void
  onClose: () => void
}) {
  const [to, setTo] = useState(units.map((u) => u.id))
  const [check, setCheck] = useState('skill:perception')
  const [dc, setDc] = useState(15)
  const [hidden, setHidden] = useState(false)
  return (
    <aside className="bh-bag bh-ask" aria-label="Проверка">
      <CloseButton size="sm" className="bh-brief-x" onClick={onClose} />
      <h2>Проверка</h2>
      <div className="bh-ask-to">
        {units.map((u) => (
          <button
            key={u.id}
            type="button"
            className="bh-card"
            title={u.name}
            aria-label={u.name}
            aria-pressed={to.includes(u.id)}
            onClick={() => setTo((t) => (t.includes(u.id) ? t.filter((x) => x !== u.id) : [...t, u.id]))}
          >
            {u.art ? <img src={u.art} alt="" /> : <b>{u.name.charAt(0)}</b>}
          </button>
        ))}
      </div>
      <Select label="Что бросают" value={check} options={checks} onChange={setCheck} />
      <div className="bh-ask-dc">
        <span>Сл</span>
        <NumberStepper label="Сложность" value={dc} min={1} max={30} onChange={setDc} />
        <Checkbox checked={hidden} onChange={setHidden}>
          Скрыть
        </Checkbox>
      </div>
      <Button variant="frame" disabled={!to.length} onClick={() => onAsk({ to, check, dc, hidden })}>
        Попросить
      </Button>
    </aside>
  )
}
