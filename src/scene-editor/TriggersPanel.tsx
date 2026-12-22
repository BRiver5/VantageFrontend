/** Триггеры сценария карты */
import { useState } from 'react'
import { Play, Plus, Trash2 } from 'lucide-react'
import { BlockList, type BlockRefs } from '../maps/blocks'
import type { BattleMap, MapTrigger, SceneAction, TriggerEvent } from '../maps/types'
import { uid } from './batch'
import { useRefs } from './useRefs'
import { Button, Checkbox } from '../ui/kit'
import { Num, Pick } from './fields'

const EVENTS: { id: TriggerEvent; label: string; match?: 'zone_id' | 'wall_id' | 'object_id' | 'group' | 'variable' }[] = [
  { id: 'token_enters_zone', label: 'входит в зону', match: 'zone_id' },
  { id: 'token_leaves_zone', label: 'выходит из зоны', match: 'zone_id' },
  { id: 'turn_start_in_zone', label: 'начинает ход в зоне', match: 'zone_id' },
  { id: 'turn_end_in_zone', label: 'заканчивает ход в зоне', match: 'zone_id' },
  { id: 'door_opened', label: 'дверь открыли', match: 'wall_id' },
  { id: 'door_closed', label: 'дверь закрыли', match: 'wall_id' },
  { id: 'object_interacted', label: 'тронули объект', match: 'object_id' },
  { id: 'item_picked', label: 'подняли предмет' },
  { id: 'round_start', label: 'начался раунд' },
  { id: 'turn_start', label: 'начался ход' },
  { id: 'turn_end', label: 'закончился ход' },
  { id: 'combat_started', label: 'начался бой' },
  { id: 'combat_ended', label: 'бой окончен' },
  { id: 'creature_died', label: 'существо погибло' },
  { id: 'hp_below', label: 'хиты ниже порога' },
  { id: 'group_activated', label: 'группа проснулась', match: 'group' },
  { id: 'variable_changed', label: 'переменная изменилась', match: 'variable' },
  { id: 'manual', label: 'вручную (кнопкой)' },
]

export function TriggersPanel({ map, onChange, onFire }: { map: BattleMap; onChange: (list: MapTrigger[]) => void; onFire?: (id: string) => void }) {
  const refs = useRefs(map)
  const list = map.triggers ?? []
  const [open, setOpen] = useState<string | null>(null)
  const set = (id: string, patch: Partial<MapTrigger>) => onChange(list.map((t) => (t.id === id ? { ...t, ...patch } : t)))
  return (
    <section>
      <h3>Триггеры</h3>
      <ul className="me-list">
        {list.map((t) => {
          const ev = EVENTS.find((e) => e.id === t.event)
          const matchRefs = ev?.match ? (refs[ev.match as keyof BlockRefs] ?? null) : null
          return (
            <li key={t.id} className={open === t.id ? 'is-open' : ''}>
              <button type="button" className="me-list-row" onClick={() => setOpen(open === t.id ? null : t.id)}>
                <b>{t.name || 'Триггер'}</b>
                <i>Когда {ev?.label ?? t.event}</i>
              </button>
              {open === t.id && (
                <div className="me-trig">
                  <Num label="Название" value={t.name} onChange={(e) => set(t.id, { name: e.target.value })} />
                  <Pick<TriggerEvent>
                    label="Когда"
                    value={t.event}
                    options={EVENTS.map((e) => ({ value: e.id, label: e.label }))}
                    onChange={(event) => set(t.id, { event, match: {} })}
                  />
                  {ev?.match &&
                    (matchRefs ? (
                      <Pick
                        label="Какая"
                        value={String(t.match[ev.match] ?? '')}
                        options={[{ value: '', label: 'любая' }, ...matchRefs.map((r) => ({ value: r.id, label: r.label }))]}
                        onChange={(v) => set(t.id, { match: v ? { [ev.match!]: v } : {} })}
                      />
                    ) : (
                      <Num
                        label={ev.match === 'group' ? 'Группа' : 'Переменная'}
                        value={String(t.match[ev.match] ?? '')}
                        onChange={(e) => set(t.id, { match: e.target.value ? { [ev.match!]: e.target.value } : {} })}
                      />
                    ))}
                  <Num
                    label="Если"
                    className="is-expr"
                    placeholder="token.side == 'party'"
                    value={t.condition ?? ''}
                    onChange={(e) => set(t.id, { condition: e.target.value || null })}
                  />
                  <Checkbox checked={t.once} onChange={(v) => set(t.id, { once: v })}>
                    только один раз
                  </Checkbox>
                  <Checkbox checked={t.enabled} onChange={(v) => set(t.id, { enabled: v })}>
                    включён
                  </Checkbox>
                  <p className="me-say">Сделать:</p>
                  <BlockList value={t.actions} onChange={(actions: SceneAction[]) => set(t.id, { actions })} refs={refs} />
                  <span className="me-row">
                    {onFire && (
                      <Button variant="quiet" onClick={() => onFire(t.id)} title="Запустить сейчас (на сохранённой карте)">
                        <Play aria-hidden="true" /> Запустить
                      </Button>
                    )}
                    <Button variant="quiet" danger onClick={() => onChange(list.filter((x) => x.id !== t.id))}>
                      <Trash2 aria-hidden="true" /> Удалить
                    </Button>
                  </span>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <Button
        variant="quiet"
        onClick={() => {
          const t: MapTrigger = {
            id: uid('tr'),
            name: 'Новый триггер',
            enabled: true,
            event: 'token_enters_zone',
            match: {},
            condition: null,
            actions: [],
            once: false,
            cooldown_rounds: 0,
          }
          onChange([...list, t])
          setOpen(t.id)
        }}
      >
        <Plus aria-hidden="true" /> Триггер
      </Button>
    </section>
  )
}
