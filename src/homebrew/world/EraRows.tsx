/** Эпохи мира: название, год начала и конца (пусто — до сих пор). Общие для мастера мира и редактора. */
import { Plus, Sparkles, Trash2 } from 'lucide-react'
import type { HomebrewEra, HomebrewSettingData } from '../../api/homebrewTypes'
import type { Setter } from '../fields'
import { newPartId } from '../model'
import { exampleEras } from './timelineModel'
import { GenInput } from '../../tools/generators/genField'
import { ERA_NAMEGEN } from './worldModel'
import { Button, IconButton, TextField } from '../../ui/kit'

const toYear = (v: string) => Math.max(-1e6, Math.min(1e6, Math.trunc(Number(v) || 0)))

export function EraRows({ d, set }: { d: HomebrewSettingData; set: Setter<HomebrewSettingData> }) {
  const eras = d.eras ?? []
  const patch = (id: string, p: Partial<HomebrewEra>) => set({ eras: eras.map((e) => (e.id === id ? { ...e, ...p } : e)) })
  const add = () => {
    const last = eras.at(-1)
    const start = last ? (last.end ?? last.start) : (d.current_year ?? 0)
    // прежняя «до сих пор» теперь кончается там, где начинается новая
    const closed = eras.map((e) => (e === last && e.end == null ? { ...e, end: start } : e))
    set({ eras: [...closed, { id: newPartId(), name: '', start, end: null }] })
  }
  return (
    <div className="wt-eras-edit">
      {!eras.length && (
        <Button icon={<Sparkles aria-hidden="true" />} onClick={() => set({ eras: exampleEras(d.current_year ?? 0, newPartId) })}>
          Подставить пример: три эпохи
        </Button>
      )}
      {!!eras.length && (
        <ul className="wt-era-rows">
          {eras.map((e, i) => (
            <li key={e.id}>
              <GenInput
                gen={ERA_NAMEGEN}
                sample={i}
                hint="Эпоха Драконов"
                what="название эпохи"
                value={e.name}
                maxLength={200}
                aria-label="Название эпохи"
                onValue={(name) => patch(e.id, { name })}
              />
              <TextField
                look="plain"
                size="sm"
                type="number"
                value={e.start}
                aria-label="Год начала"
                title="Год начала"
                onChange={(ev) => patch(e.id, { start: toYear(ev.target.value) })}
              />
              <span aria-hidden="true">—</span>
              <TextField
                look="plain"
                size="sm"
                type="number"
                value={e.end ?? ''}
                placeholder="до сих пор"
                aria-label="Год конца"
                title="Год конца; пусто — эпоха длится до сих пор"
                onChange={(ev) => patch(e.id, { end: ev.target.value === '' ? null : toYear(ev.target.value) })}
              />
              <IconButton danger onClick={() => set({ eras: eras.filter((x) => x.id !== e.id) })} label="Удалить эпоху">
                <Trash2 aria-hidden="true" />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      <Button icon={<Plus aria-hidden="true" />} onClick={add}>
        Эпоха
      </Button>
      {eras.some((e) => e.end != null && e.end < e.start) && <p className="hb-edit-need">У эпохи конец раньше начала — так её не сохранить.</p>}
    </div>
  )
}
