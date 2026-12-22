/** Конструктор: на каком этаже вещь («на всех этажах» — без level_id), у зоны — лестница на другой этаж */
import { sortedLevels } from '../maps/levels'
import type { MapLevel } from '../maps/types'
import { Pick } from './fields'

export function LevelField({
  levels,
  value,
  onChange,
  stairs,
  onStairs,
}: {
  levels: MapLevel[]
  value: string | null | undefined
  onChange: (id: string | null) => void
  stairs?: string | null
  onStairs?: (id: string | null) => void
}) {
  if (!levels.length) return null
  const opts = sortedLevels(levels)
    .reverse()
    .map((l) => ({ value: l.id, label: l.name || 'Этаж' }))
  return (
    <section>
      <Pick label="Этаж" value={value ?? ''} options={[{ value: '', label: 'на всех этажах' }, ...opts]} onChange={(v) => onChange(v || null)} />
      {onStairs && (
        <Pick
          label="Лестница на этаж"
          title="Жетон, вошедший в зону, встаёт на пол выбранного этажа"
          value={stairs ?? ''}
          options={[{ value: '', label: 'нет' }, ...opts]}
          onChange={(v) => onStairs(v || null)}
        />
      )}
    </section>
  )
}
