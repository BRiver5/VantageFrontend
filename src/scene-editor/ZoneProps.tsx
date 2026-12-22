/** Свойства зоны: шаблоны, частота, сценарии входа, хода и выхода */
import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { BlockList } from '../maps/blocks'
import type { BattleMap, MapZone } from '../maps/types'
import { useRefs } from './useRefs'
import { Button, Checkbox, Tabs } from '../ui/kit'
import { Num, Pick } from './fields'
import { ZONE_TEMPLATES } from './zoneTemplates'

const ZONE_TABS: { key: 'on_enter' | 'on_start_turn' | 'on_end_turn' | 'on_leave'; label: string }[] = [
  { key: 'on_enter', label: 'Вход' },
  { key: 'on_start_turn', label: 'Начало хода' },
  { key: 'on_end_turn', label: 'Конец хода' },
  { key: 'on_leave', label: 'Выход' },
]

export function ZoneProps({ zone, map, onChange, onRemove }: { zone: MapZone; map: BattleMap; onChange: (z: Partial<MapZone>) => void; onRemove: () => void }) {
  const refs = useRefs(map)
  const [tab, setTab] = useState<(typeof ZONE_TABS)[number]['key']>('on_enter')
  const zonePresets = (refs.preset ?? []).filter((p) => /^(zone|aura)\./.test(p.id))
  return (
    <section>
      <h3>Зона</h3>
      <Num label="Название" value={zone.name} onChange={(e) => onChange({ name: e.target.value })} />
      <div className="me-chips">
        {ZONE_TEMPLATES.map((t) => (
          <Button key={t.label} variant="quiet" onClick={() => onChange(t.patch)}>
            {t.label}
          </Button>
        ))}
      </div>
      <Pick
        label="Эффект"
        value={zone.vfx_preset ?? ''}
        options={[{ value: '', label: 'без эффекта' }, ...zonePresets.map((p) => ({ value: p.id, label: p.label }))]}
        onChange={(v) => onChange({ vfx_preset: v || null })}
      />
      <Pick<NonNullable<MapZone['frequency']>>
        label="Срабатывает"
        value={zone.frequency ?? 'every_time'}
        options={[
          { value: 'every_time', label: 'каждый раз' },
          { value: 'once_per_turn', label: 'раз за ход' },
          { value: 'once_per_creature', label: 'раз на существо' },
          { value: 'once', label: 'один раз' },
        ]}
        onChange={(frequency) => onChange({ frequency })}
      />
      <Pick<NonNullable<MapZone['affects']>>
        label="На кого"
        value={zone.affects ?? 'all'}
        options={[
          { value: 'all', label: 'на всех' },
          { value: 'party', label: 'на отряд' },
          { value: 'enemies', label: 'на врагов' },
        ]}
        onChange={(affects) => onChange({ affects })}
      />
      <Pick<NonNullable<MapZone['obscured']>>
        label="Заслоняет обзор"
        value={zone.obscured ?? 'none'}
        options={[
          { value: 'none', label: 'нет' },
          { value: 'lightly', label: 'слегка' },
          { value: 'heavily', label: 'сильно' },
        ]}
        onChange={(obscured) => onChange({ obscured })}
      />
      <Num
        label="Раундов"
        type="number"
        min={0}
        placeholder="∞"
        value={zone.duration_rounds ?? ''}
        onChange={(e) => onChange({ duration_rounds: e.target.value ? Number(e.target.value) : null })}
      />
      <Checkbox checked={!!zone.difficult_terrain} onChange={(v) => onChange({ difficult_terrain: v })}>
        сложная местность
      </Checkbox>
      <Checkbox checked={!!zone.no_weather} onChange={(v) => onChange({ no_weather: v })} title="Навес, пещера: дождь и снег сюда не падают">
        без погоды
      </Checkbox>
      <Checkbox checked={zone.visible_to_players} onChange={(v) => onChange({ visible_to_players: v })}>
        видна игрокам
      </Checkbox>
      <Checkbox checked={zone.enabled} onChange={(v) => onChange({ enabled: v })}>
        включена
      </Checkbox>
      <Tabs
        className="me-tabs"
        label="Сценарии зоны"
        value={tab}
        onChange={setTab}
        options={ZONE_TABS.map((t) => ({
          value: t.key,
          label: (
            <>
              {t.label}
              {(zone[t.key]?.length ?? 0) > 0 && <small>{zone[t.key]!.length}</small>}
            </>
          ),
        }))}
      />
      <BlockList key={tab} value={zone[tab] ?? []} onChange={(v) => onChange({ [tab]: v })} refs={refs} />
      <Button variant="quiet" danger onClick={onRemove}>
        <Trash2 aria-hidden="true" /> Удалить зону
      </Button>
    </section>
  )
}
