/** Свойства предмета на карте */
import { Trash2 } from 'lucide-react'
import type { BattleMap, MapItem } from '../maps/types'
import { Button, Checkbox } from '../ui/kit'
import { Num, Pick } from './fields'

export function ItemProps({ item, map, onChange, onRemove }: { item: MapItem; map: BattleMap; onChange: (i: Partial<MapItem>) => void; onRemove: () => void }) {
  const boxes = map.objects.filter((o) => o.container)
  return (
    <section>
      <h3>Предмет на карте</h3>
      <Num label="Название" value={item.name} onChange={(e) => onChange({ name: e.target.value })} />
      {boxes.length > 0 && (
        <Pick
          label="Лежит в"
          value={item.container_object_id ?? ''}
          options={[{ value: '', label: 'на полу' }, ...boxes.map((o) => ({ value: o.id, label: o.name || 'контейнер' }))]}
          onChange={(v) => onChange({ container_object_id: v || null })}
        />
      )}
      <Checkbox checked={!!item.hidden} onChange={(v) => onChange({ hidden: v })}>
        спрятан
      </Checkbox>
      <Button variant="quiet" danger onClick={onRemove}>
        <Trash2 aria-hidden="true" /> Убрать
      </Button>
    </section>
  )
}
