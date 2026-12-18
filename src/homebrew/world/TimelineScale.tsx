/** Шкала хронологии: эпохи полосами, события ромбами, «сейчас» — отметкой. Наведение на событие — подпись. */
import type { HomebrewEra, HomebrewTimelineEvent } from '../../api/homebrewTypes'
import { scaleLayout } from './timelineModel'
import { yearLabel } from './worldModel'

export function TimelineScale({
  eras,
  events,
  current,
  era,
  onOpen,
}: {
  eras?: readonly HomebrewEra[]
  events?: readonly HomebrewTimelineEvent[]
  current?: number | null
  /** подпись к годам: «ЛД» */
  era?: string | null
  onOpen?: (e: HomebrewTimelineEvent) => void
}) {
  const s = scaleLayout(eras, events, current)
  if (!s) return null
  const pct = (v: number) => `${(v * 100).toFixed(2)}%`
  return (
    <figure className="wt-scale" aria-label="Шкала хронологии">
      <div className="wt-eras">
        {s.eras.map(({ era: e, from, to }, i) => (
          <span
            key={e.id}
            className={`wt-era is-${i % 4}`}
            style={{ left: pct(from), width: pct(Math.max(0.01, to - from)) }}
            title={`${e.name || 'Эпоха'}: ${yearLabel(e.start, era)} — ${e.end != null ? yearLabel(e.end, era) : 'до сих пор'}`}
          >
            <b>{e.name || 'Эпоха'}</b>
          </span>
        ))}
      </div>
      <div className="wt-line">
        {s.events.map(({ event: ev, x }) => (
          <button
            key={ev.id}
            type="button"
            className="wt-dot"
            style={{ left: pct(x) }}
            title={`${yearLabel(ev.year, era)} — ${ev.title || 'событие'}`}
            aria-label={`${yearLabel(ev.year, era)}: ${ev.title || 'событие'}`}
            onClick={() => onOpen?.(ev)}
            disabled={!onOpen}
          />
        ))}
        {s.now != null && current != null && (
          <span className={`wt-now${s.now > 0.7 ? ' is-end' : ''}`} style={{ left: pct(s.now) }}>
            <i>сейчас · {yearLabel(current, era)}</i>
          </span>
        )}
      </div>
      <figcaption className="wt-ends">
        <span>{yearLabel(Math.round(s.min), era)}</span>
        <span>{yearLabel(Math.round(s.max), era)}</span>
      </figcaption>
    </figure>
  )
}
