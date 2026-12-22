/**
 * Поля панелей редактора сцены на компонентах кита (шкурка scene). Ползунок держит значение у себя и отдаёт его,
 * когда отпустили: один шаг отмены. Pick и Num — строка «подпись слева, поле справа» форм свойств.
 */
import { useEffect, useState, type InputHTMLAttributes } from 'react'
import { Checkbox, CloseButton, Select, Slider, TextField } from '../ui/kit'

const isRange = (t: EventTarget) => t instanceof HTMLInputElement && t.type === 'range'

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
    <div
      className="se-range"
      onPointerUp={(e) => isRange(e.target) && commit(v)}
      onKeyUp={(e) => isRange(e.target) && commit(v)}
      onBlur={(e) => isRange(e.target) && commit(v)}
    >
      <span className="se-label">{label}</span>
      <Slider label={label} value={v} min={min} max={max} step={step} format={null} onChange={setV} />
      <TextField
        look="plain"
        size="sm"
        className="se-num"
        type="number"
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
    </div>
  )
}

export function Check({ label, checked, onChange, title }: { label: string; checked: boolean; onChange: (v: boolean) => void; title?: string }) {
  return (
    <Checkbox className="se-check" title={title} checked={checked} onChange={onChange}>
      {label}
    </Checkbox>
  )
}

export function Color({
  label,
  value,
  onChange,
  fallback = '#ffffff',
}: {
  label: string
  value: string | null | undefined
  onChange: (v: string | null) => void
  fallback?: string
}) {
  return (
    <label className="se-color">
      <span className="se-label">{label}</span>
      <input type="color" value={value ?? fallback} onChange={(e) => onChange(e.target.value)} />
      <TextField
        look="plain"
        size="sm"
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

export type PickOption<T extends string> = { value: T; label: string }

/** Список строкой формы: подпись слева, Select кита справа. Пункт со значением '' показывается подписью-заглушкой */
export function Pick<T extends string>({
  label,
  value,
  options,
  onChange,
  title,
}: {
  label: string
  value: T
  options: readonly PickOption<T>[]
  onChange: (v: T) => void
  title?: string
}) {
  return (
    <div className="se-pick" title={title}>
      <span>{label}</span>
      <Select size="sm" label={label} value={value} options={options} onChange={onChange} placeholder={options.find((o) => o.value === '')?.label ?? value} />
    </div>
  )
}

/** Поле строкой формы: подпись слева, TextField кита справа */
export function Num({ label, ...rest }: { label: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'size'>) {
  return <TextField look="plain" size="sm" className="se-frow" label={label} {...rest} />
}
