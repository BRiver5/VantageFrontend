/** Эпохи мира: название, год начала и конца (пусто — до сих пор). Общие для мастера мира и редактора. */
import { Plus, Sparkles, Trash2 } from 'lucide-react'
import type { HomebrewEra, HomebrewSettingData } from '../../api/homebrewTypes'
import type { Setter } from '../fields'
import { newPartId } from '../model'
import { exampleEras } from './timelineModel'
import { GenInput } from '../../tools/generators/genField'
import { ERA_NAMEGEN } from './worldModel'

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
        <button type="button" className="cs-btn cs-btn--ghost" onClick={() => set({ eras: exampleEras(d.current_year ?? 0, newPartId) })}>
          <Sparkles aria-hidden="true" /> Подставить пример: три эпохи
        </button>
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
              <input
                type="number"
                value={e.start}
                aria-label="Год начала"
                title="Год начала"
                onChange={(ev) => patch(e.id, { start: toYear(ev.target.value) })}
              />
              <span aria-hidden="true">—</span>
              <input
                type="number"
                value={e.end ?? ''}
                placeholder="до сих пор"
                aria-label="Год конца"
                title="Год конца; пусто — эпоха длится до сих пор"
                onChange={(ev) => patch(e.id, { end: ev.target.value === '' ? null : toYear(ev.target.value) })}
              />
              <button
                type="button"
                className="wd-del"
                onClick={() => set({ eras: eras.filter((x) => x.id !== e.id) })}
                title="Удалить эпоху"
                aria-label="Удалить эпоху"
              >
                <Trash2 aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="cs-btn cs-btn--ghost" onClick={add}>
        <Plus aria-hidden="true" /> Эпоха
      </button>
      {eras.some((e) => e.end != null && e.end < e.start) && <p className="hb-edit-need">У эпохи конец раньше начала — так её не сохранить.</p>}
    </div>
  )
}
