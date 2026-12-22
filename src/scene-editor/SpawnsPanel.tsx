/** Циклы появления (подкрепления) */
import { Plus, Trash2 } from 'lucide-react'
import type { BattleMap, SpawnCycle } from '../maps/types'
import { uid } from './batch'
import { Button, Checkbox, IconButton, TextField } from '../ui/kit'
import { Pick } from './fields'

export function SpawnsPanel({
  map,
  creatures,
  onChange,
}: {
  map: BattleMap
  creatures: { ref: string; name: string }[]
  onChange: (list: SpawnCycle[]) => void
}) {
  const list = map.spawns ?? []
  const set = (id: string, patch: Partial<SpawnCycle>) => onChange(list.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  return (
    <section>
      <h3>Подкрепления</h3>
      {list.map((s) => (
        <div key={s.id} className="me-spawn">
          <p className="me-say">
            Каждые
            <TextField
              look="plain"
              size="sm"
              className="se-inl"
              aria-label="Каждые, раундов"
              type="number"
              min={1}
              value={s.every_rounds}
              onChange={(e) => set(s.id, { every_rounds: Number(e.target.value) || 1 })}
            />
            раунда с
            <TextField
              look="plain"
              size="sm"
              className="se-inl"
              aria-label="С раунда"
              type="number"
              min={1}
              value={s.start_round}
              onChange={(e) => set(s.id, { start_round: Number(e.target.value) || 1 })}
            />
            -го —
            <TextField
              look="plain"
              size="sm"
              className="se-inl"
              aria-label="Сколько"
              type="number"
              min={1}
              value={s.count}
              onChange={(e) => set(s.id, { count: Number(e.target.value) || 1 })}
            />
            шт., не больше
            <TextField
              look="plain"
              size="sm"
              className="se-inl"
              aria-label="Не больше"
              type="number"
              min={1}
              value={s.max_total}
              onChange={(e) => set(s.id, { max_total: Number(e.target.value) || 1 })}
            />
          </p>
          <Pick
            label="Кто"
            value={s.creature.catalog_ref ?? ''}
            options={[{ value: '', label: '—' }, ...creatures.map((c) => ({ value: c.ref, label: c.name }))]}
            onChange={(v) => set(s.id, { creature: { catalog_ref: v || null, name: creatures.find((c) => c.ref === v)?.name ?? null } })}
          />
          <Pick
            label="Где"
            value={s.at.zone_id ?? ''}
            options={[{ value: '', label: '—' }, ...map.zones.map((z) => ({ value: z.id, label: z.name || 'зона' }))]}
            onChange={(v) => set(s.id, { at: { zone_id: v || null } })}
          />
          <span className="me-row">
            <Checkbox checked={s.enabled} onChange={(v) => set(s.id, { enabled: v })}>
              включено
            </Checkbox>
            <IconButton label="Удалить подкрепление" danger onClick={() => onChange(list.filter((x) => x.id !== s.id))}>
              <Trash2 aria-hidden="true" />
            </IconButton>
          </span>
        </div>
      ))}
      <Button
        variant="quiet"
        disabled={map.zones.length === 0}
        title={map.zones.length === 0 ? 'Сначала нарисуйте зону появления' : undefined}
        onClick={() =>
          onChange([
            ...list,
            {
              id: uid('sp'),
              name: 'Подкрепление',
              enabled: true,
              start_round: 2,
              every_rounds: 2,
              max_total: 4,
              count: 1,
              creature: {},
              at: { zone_id: map.zones[0]?.id ?? null },
              side: 'enemies',
            },
          ])
        }
      >
        <Plus aria-hidden="true" /> Подкрепление
      </Button>
    </section>
  )
}
