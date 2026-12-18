/**
 * Плитки «С чего начать»: карта, хронология и разделы статей со счётчиками. Одни и те же в мастере
 * мира (развилка «С чего начнём?») и на «Обзоре» редактора — чтобы не было двух версий.
 */
import { CalendarRange, Check, Paintbrush } from 'lucide-react'
import type { HomebrewSettingData } from '../../api/homebrewTypes'
import { CATEGORY, categoryOf, worldMap } from './worldModel'
import type { HubPath } from './wizard/wizardModel'

const DEFAULT_ORDER: HubPath[] = ['place', 'people', 'faction', 'character', 'deity', 'lore', 'map', 'timeline']

export function WorldStarts({
  d,
  onPick,
  order = DEFAULT_ORDER,
  marks = false,
}: {
  d: HomebrewSettingData
  onPick: (p: HubPath) => void
  order?: readonly HubPath[]
  marks?: boolean
}) {
  const pages = d.pages ?? []
  const map = worldMap(d)
  return (
    <ul className="wd-starts">
      {order.map((path) => {
        let icon = Paintbrush
        let title: string
        let note: string
        let filled: boolean
        if (path === 'map') {
          title = 'Карта'
          filled = !!map?.image
          note = filled ? 'открыть' : 'нарисовать, сгенерировать или загрузить'
        } else if (path === 'timeline') {
          icon = CalendarRange
          title = 'Хронология'
          const n = d.timeline?.length ?? 0
          filled = n > 0
          note = n ? `${n} событий` : 'эпохи и события'
        } else {
          const c = CATEGORY[path]
          icon = c.icon
          title = c.many
          const n = pages.filter((p) => categoryOf(p) === path).length
          filled = n > 0
          note = n ? `${n} · добавить ещё` : c.hint
        }
        const Icon = icon
        return (
          <li key={path}>
            <button type="button" className={marks && filled ? 'is-filled' : undefined} onClick={() => onPick(path)}>
              {marks && filled ? <Check aria-hidden="true" /> : <Icon aria-hidden="true" />}
              <b>{title}</b>
              <small>{note}</small>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
