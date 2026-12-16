/** Редактор карты мира: мелкие элементы боковой панели — заголовок, ползунок, стиль подписи, значки, удаление. */
import { Trash2, type LucideIcon } from 'lucide-react'

import type { MapLabelStyle, MapPinIcon } from '../../../api'
import { LABEL_LOOK } from './vectors'
import { PIN_ICONS } from './pinIcons'

export function DockTitle({ icon: Icon, title }: { icon: LucideIcon; title: string }) {
  return (
    <span className="wm-dock-title">
      <Icon aria-hidden="true" /> {title}
    </span>
  )
}

export function Slider({
  label,
  min,
  max,
  step,
  value,
  show,
  onChange,
}: {
  label: string
  min: number
  max: number
  step: number
  value: number
  show: string
  onChange: (v: number) => void
}) {
  return (
    <label className="wm-slider">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <output>{show}</output>
    </label>
  )
}

export function StyleSelect({ value, onChange }: { value: MapLabelStyle; onChange: (s: MapLabelStyle) => void }) {
  return (
    <label className="wm-field">
      <span>Вид</span>
      <select value={value} onChange={(e) => onChange(e.target.value as MapLabelStyle)}>
        {(Object.keys(LABEL_LOOK) as MapLabelStyle[]).map((s) => (
          <option key={s} value={s}>
            {LABEL_LOOK[s].label}
          </option>
        ))}
      </select>
    </label>
  )
}

export function IconRow({ value, onPick }: { value: MapPinIcon; onPick: (i: MapPinIcon) => void }) {
  return (
    <div className="wm-icons" role="radiogroup" aria-label="Значок">
      {PIN_ICONS.map((p) => (
        <button
          key={p.id}
          type="button"
          role="radio"
          aria-checked={value === p.id}
          className={value === p.id ? 'is-on' : ''}
          title={p.label}
          aria-label={p.label}
          onClick={() => onPick(p.id)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={p.path} />
          </svg>
        </button>
      ))}
    </div>
  )
}

export function DeleteBtn({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="wm-btn wm-danger" onClick={onClick} title="Удалить (Delete)">
      <Trash2 aria-hidden="true" /> Удалить
    </button>
  )
}
