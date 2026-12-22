/** Редактор карты мира: мелкие элементы боковой панели — заголовок, ползунок, стиль подписи, значки, удаление. */
import { Trash2, type LucideIcon } from 'lucide-react'

import type { MapLabelStyle, MapPinIcon } from '../../../api'
import { LABEL_LOOK } from './vectors'
import { PIN_ICONS } from './pinIcons'
import { Button, Segmented, Select, Slider as KitSlider } from '../../../ui/kit'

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
  return <KitSlider className="wm-slider" label={label} showLabel min={min} max={max} step={step} value={value} onChange={onChange} format={() => show} />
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

export function IconRow({ value, onPick }: { value: MapPinIcon; onPick: (i: MapPinIcon) => void }) {
  return (
    <Segmented
      className="wm-icons"
      label="Значок"
      value={value}
      onChange={onPick}
      options={PIN_ICONS.map((p) => ({
        value: p.id,
        label: null,
        title: p.label,
        icon: (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={p.path} />
          </svg>
        ),
      }))}
    />
  )
}

export function DeleteBtn({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="quiet" danger onClick={onClick} title="Удалить (Delete)">
      <Trash2 aria-hidden="true" /> Удалить
    </Button>
  )
}
