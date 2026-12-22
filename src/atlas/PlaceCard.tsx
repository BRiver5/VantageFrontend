/** Карточка места на карте атласа: сводка, статья, события хронологии со ссылкой на место */
import { useEffect, useState } from 'react'
import { BookOpen, Crosshair, Hourglass, X } from 'lucide-react'
import { FR_WIKI, getAtlasArticle, getEvents } from '../api/atlas'
import type { AtlasArticle, AtlasEvent, AtlasMarker } from '../api/atlas'
import { useAtlas, useWorldParams } from './AtlasContext'
import { AtlasText } from './AtlasText'
import { placeName } from './mapIcons'
import { Button, IconButton } from '../ui/kit'

export function PlaceCard({
  place,
  color,
  layerName,
  onClose,
  onFocus,
}: {
  place: AtlasMarker
  color?: string
  layerName: string
  onClose: () => void
  onFocus: () => void
}) {
  const { world, go, pick, fmtYear } = useAtlas()
  const wiki = world.wiki ?? FR_WIKI
  const { set } = useWorldParams()
  const [article, setArticle] = useState<Pick<AtlasArticle, 'title'> | null>(null)
  const [events, setEvents] = useState<{ total: number; items: AtlasEvent[] } | null>(null)

  useEffect(() => {
    let alive = true
    setArticle(null)
    setEvents(null)
    getAtlasArticle(world.world, place.id)
      .then((a) => alive && setArticle(a))
      .catch(() => undefined)
    if (place.wiki)
      getEvents(world.world, { link: place.wiki, limit: 40 })
        .then((r) => alive && setEvents(r))
        .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [world.world, place])

  return (
    <article className="atlas-place">
      <header>
        <span className="atlas-place-kind" style={{ color }}>
          <span className="atlas-dot" style={{ background: color }} />
          {layerName}
        </span>
        <IconButton label="Показать на карте" onClick={onFocus}>
          <Crosshair aria-hidden="true" />
        </IconButton>
        <button type="button" className="atlas-icon-btn" onClick={onClose} title="Закрыть">
          <X aria-hidden="true" />
        </button>
      </header>
      <div className="atlas-place-scroll">
        {place.image && <img className="atlas-place-img" src={place.image} alt={place.name} loading="lazy" />}
        <h3 className="gold-text">{placeName(place)}</h3>
        {place.name_ru && <div className="atlas-place-en">{place.name}</div>}
        {!place.wiki && !article && <p className="atlas-muted">О месте пока нет статьи в {wiki.name}.</p>}
        {place.summary && <p className="atlas-place-summary">{pick(place.summary_ru, place.summary)}</p>}

        {(article || place.wiki) && (
          <Button
            variant="frame"
            size="sm"
            className="atlas-place-read"
            onClick={() => set(article ? { article: place.id, page: null } : { page: place.wiki ?? null, article: null })}
          >
            <BookOpen aria-hidden="true" /> Вся статья
          </Button>
        )}

        {events && events.total > 0 && (
          <section className="atlas-place-events">
            <h4>
              <Hourglass aria-hidden="true" /> В хронологии · {events.total}
            </h4>
            <ol>
              {events.items.map((ev) => (
                <li key={ev.id}>
                  <Button variant="link" className="atlas-year-link" onClick={() => go({ kind: 'year', year: ev.year })}>
                    {fmtYear(ev.year)}
                  </Button>
                  <AtlasText src={pick(ev.text_ru, ev.text)} />
                </li>
              ))}
            </ol>
            {events.total > events.items.length && place.wiki && (
              <Button size="sm" onClick={() => set({ tab: 'timeline', link: place.wiki, year: null, era: null })}>
                Все {events.total} — в хронологии
              </Button>
            )}
          </section>
        )}
      </div>
    </article>
  )
}
