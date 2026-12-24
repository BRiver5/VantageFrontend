/** Проверки героя: шесть характеристик дугой, над выбранной — её проверка, спасбросок и навыки с бонусами */
import { useState, type CSSProperties } from 'react'
import { ChevronsDown, ChevronsUp } from 'lucide-react'
import { IconButton } from '../../../ui/kit'
import { signed } from './signed'

export interface CheckLine {
  key: string
  label: string
  bonus: number
  /** владение: 1 — есть, 2 — компетентность */
  prof?: 0 | 1 | 2
}

export interface CheckAbility {
  key: string
  label: string
  short: string
  mod: number
  lines: CheckLine[]
}

export type RollMode = 'adv' | 'dis' | null

export function CheckFan({ abilities, onRoll }: { abilities: CheckAbility[]; onRoll: (a: CheckAbility, line: CheckLine, mode: RollMode) => void }) {
  const [on, setOn] = useState(abilities.find((a) => a.lines.some((l) => l.prof))?.key ?? abilities[0].key)
  const [mode, setMode] = useState<RollMode>(null)
  const cur = abilities.find((a) => a.key === on)!
  return (
    <div className="bh-fan" role="group" aria-label="Проверки">
      <div className="bh-fan-lines">
        <ul key={cur.key}>
          {cur.lines.map((l) => (
            <li key={l.key}>
              <button type="button" className="bh-fan-row" onClick={() => onRoll(cur, l, mode)}>
                <i className={`is-prof${l.prof ?? 0}`} />
                <span>{l.label}</span>
                <b>{signed(l.bonus)}</b>
              </button>
            </li>
          ))}
        </ul>
        <div className="bh-fan-mode">
          <IconButton label="Помеха" on={mode === 'dis'} danger={mode === 'dis'} onClick={() => setMode((m) => (m === 'dis' ? null : 'dis'))}>
            <ChevronsDown aria-hidden="true" />
          </IconButton>
          <IconButton
            label="Преимущество"
            on={mode === 'adv'}
            tone={mode === 'adv' ? 'success' : undefined}
            onClick={() => setMode((m) => (m === 'adv' ? null : 'adv'))}
          >
            <ChevronsUp aria-hidden="true" />
          </IconButton>
        </div>
      </div>
      <div className="bh-fan-arc">
        {abilities.map((a, i) => (
          <button
            key={a.key}
            type="button"
            className="bh-fan-hex"
            style={{ '--lift': 1 - ((i - 2.5) / 2.5) ** 2 } as CSSProperties}
            aria-pressed={a.key === on}
            title={a.label}
            onClick={() => setOn(a.key)}
          >
            <i>{a.short}</i>
            <b>{signed(a.mod)}</b>
          </button>
        ))}
      </div>
    </div>
  )
}
