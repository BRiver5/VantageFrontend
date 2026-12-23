/** Редактор карты мира: мелкие элементы боковой панели — ползунок, стиль подписи, значки, удаление. */
import type { ComponentProps } from 'react'
import { Trash2 } from 'lucide-react'

import type { MapLabelStyle, MapPinIcon } from '../../../api'
import { LABEL_LOOK } from './vectors'
import { PIN_ICONS } from './pinIcons'
import { GenInput } from '../../../tools/generators/genField'
import { Button, Select, Slider as KitSlider } from '../../../ui/kit'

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
  return <KitSlider label={label} showLabel min={min} max={max} step={step} value={value} onChange={onChange} format={() => show} />
}

export function StyleSelect({ value, onChange }: { value: MapLabelStyle; onChange: (s: MapLabelStyle) => void }) {
  return (
    <div className="wm-field">
      <span>Вид</span>
      <Select
        size="sm"
        label="Вид"
        value={value}
        onChange={onChange}
        options={(Object.keys(LABEL_LOOK) as MapLabelStyle[]).map((s) => ({ value: s, label: LABEL_LOOK[s].label }))}
      />
    </div>
  )
}

export function PinGlyph({ icon }: { icon: MapPinIcon }) {
  return (
    <svg className="wm-pin-svg" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PIN_ICONS.find((p) => p.id === icon)?.path} />
    </svg>
  )
}

export function IconRow({ value, onPick }: { value: MapPinIcon; onPick: (i: MapPinIcon) => void }) {
  return (
    <div className="wm-pick" role="group" aria-label="Что это за место">
      {PIN_ICONS.map((p) => (
        <Button key={p.id} variant="flat" size="sm" on={value === p.id} aria-pressed={value === p.id} onClick={() => onPick(p.id)}>
          <PinGlyph icon={p.id} /> {p.label}
        </Button>
      ))}
    </div>
  )
}

export function DeleteBtn({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="quiet" danger onClick={onClick} title="Удалить (Delete)">
      <Trash2 aria-hidden="true" /> Удалить
    </Button>
  )
}

/** Поле названия с генератором внутри рамки поля кита */
export function NameInput(props: ComponentProps<typeof GenInput>) {
  return (
    <div className="ui-field ui-field--plain ui-field--sm wm-name-input">
      <GenInput {...props} wrapClass="ui-field-box" />
    </div>
  )
}
