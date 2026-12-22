/** Поля панелей редактора сцены. Ползунок держит значение у себя и отдаёт его, когда отпустили: один шаг отмены. */
import { useEffect, useState } from 'react'
import { CloseButton } from '../ui/kit'

type RangeProps = {
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  onChange: (v: number) => void
}

export function Range({ label, value, min, max, step = 1, unit, onChange }: RangeProps) {
  const [v, setV] = useState(value)
  useEffect(() => setV(value), [value])
  const commit = (x: number) => {
    if (Number.isFinite(x) && x !== value) onChange(Math.max(min, Math.min(max, x)))
  }
  return (
    <label className="se-range">
      <span className="se-label">{label}</span>
      <input type="range" min={min} max={max} step={step} value={v} onChange={(e) => setV(Number(e.target.value))} onPointerUp={() => commit(v)} onKeyUp={() => commit(v)} onBlur={() => commit(v)} />
      <input
        type="number"
        className="se-num"
        min={min}
        max={max}
        step={step}
        value={Number.isInteger(v) ? v : Number(v.toFixed(2))}
        onChange={(e) => setV(Number(e.target.value))}
        onBlur={() => commit(v)}
        onKeyDown={(e) => e.key === 'Enter' && commit(v)}
        aria-label={label}
      />
      {unit && <span className="se-unit">{unit}</span>}
    </label>
  )
}

export function Check({ label, checked, onChange, title }: { label: string; checked: boolean; onChange: (v: boolean) => void; title?: string }) {
  return (
    <label className="se-check" title={title}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}

export function Color({ label, value, onChange, fallback = '#ffffff' }: { label: string; value: string | null | undefined; onChange: (v: string | null) => void; fallback?: string }) {
  return (
    <label className="se-color">
      <span className="se-label">{label}</span>
      <input type="color" value={value ?? fallback} onChange={(e) => onChange(e.target.value)} />
      <input
        className="se-hex"
        value={value ?? ''}
        placeholder="нет"
        onChange={(e) => onChange(/^#[0-9a-f]{6}$/i.test(e.target.value) ? e.target.value : e.target.value ? (value ?? null) : null)}
        aria-label={`${label}: HEX`}
      />
      {value && <CloseButton size="sm" className="se-x" onClick={() => onChange(null)} label="Сбросить" />}
    </label>
  )
}

export function Tabs<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <nav className="se-tabs" aria-label={label}>
      {options.map(([id, text]) => (
        <button key={id} type="button" className={value === id ? 'is-on' : ''} aria-pressed={value === id} onClick={() => onChange(id)}>
          {text}
        </button>
      ))}
    </nav>
  )
}
