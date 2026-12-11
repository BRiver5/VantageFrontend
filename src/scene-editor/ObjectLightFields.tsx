/** Свет объекта (факел, лампа): горит ли, пламя, радиусы, цвет. Свет — свойство объекта (MapObject.light) */
import { defaultLight, lightFor } from '../maps/objectLight'
import type { MapObject, ObjectLight } from '../maps/types'
import { Check, Color, Range } from './fields'

type Props = { obj: MapObject; onChange: (light: ObjectLight | null) => void }

export function ObjectLightFields({ obj, onChange }: Props) {
  const light = obj.light
  if (!light)
    return (
      <section className="se-props" aria-label="Свет объекта">
        <button
          type="button"
          className="se-btn"
          onClick={() => onChange(lightFor(obj) ?? defaultLight(false))}
          title="Объект станет источником света: ярко на 5 фт, тускло ещё на 15"
        >
          Светит
        </button>
      </section>
    )
  const set = (patch: Partial<ObjectLight>) => onChange({ ...light, ...patch })
  return (
    <section className="se-props" aria-label="Свет объекта">
      <h3>Свет</h3>
      <div className="se-row">
        <Check label="Горит" checked={light.enabled} onChange={(v) => set({ enabled: v })} />
        <Check label="Пламя" checked={light.flicker} onChange={(v) => set({ flicker: v, animation: v ? 'torch' : 'none' })} title="Свет дрожит, как от огня" />
      </div>
      <Range label="Яркий" value={light.bright_ft} min={0} max={60} step={5} unit=" фт" onChange={(v) => set({ bright_ft: v })} />
      <Range label="Тусклый, ещё" value={light.dim_ft} min={0} max={60} step={5} unit=" фт" onChange={(v) => set({ dim_ft: v })} />
      <Color label="Цвет" value={light.color} fallback="#ffd27a" onChange={(v) => set({ color: v })} />
      <button type="button" className="se-btn" onClick={() => onChange(null)}>
        Не светит
      </button>
    </section>
  )
}
