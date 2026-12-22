/** Вид объекта в сцене: размер, поворот, отражение, оттенок, качание на ветру, тень. Игровые свойства — ObjectProps ниже. */
import type { MapObject } from '../maps/types'
import { isPlant } from '../scene/sway'
import { Check, Color, Range } from './fields'
import { Button } from '../ui/kit'

export function ObjectArtFields({ obj, onChange }: { obj: MapObject; onChange: (patch: Partial<MapObject>) => void }) {
  return (
    <section className="se-props" aria-label="Вид объекта">
      <h3>{obj.name || 'Объект'}</h3>
      <Range label="Размер" value={obj.scale ?? 1} min={0.1} max={10} step={0.05} onChange={(v) => onChange({ scale: v })} />
      <Range label="Поворот" value={Math.round(obj.rotation)} min={0} max={359} unit="°" onChange={(v) => onChange({ rotation: v })} />
      <Range label="Слой" value={obj.z} min={-20} max={50} onChange={(v) => onChange({ z: v })} />
      <Color label="Оттенок" value={obj.tint} onChange={(v) => onChange({ tint: v })} />
      <div className="se-row">
        <Check label="Отразить" checked={!!obj.flip_x} onChange={(v) => onChange({ flip_x: v })} />
        {isPlant(`${obj.name} ${obj.biome_key ?? ''}`) && (
          <Check label="Ветер" checked={!!obj.sway} onChange={(v) => onChange({ sway: v })} title="Качается на ветру (сила и направление — в «Мире»)" />
        )}
        <Check label="Тень" checked={(obj.shadow ?? 'auto') === 'auto'} onChange={(v) => onChange({ shadow: v ? 'auto' : 'none' })} />
      </div>
      {obj.group && (
        <Button variant="quiet" onClick={() => onChange({ group: null })}>
          Убрать из группы
        </Button>
      )}
    </section>
  )
}
