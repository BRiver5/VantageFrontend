/**
 * Статья на всю страницу: метка карты (?article=<id>) или любая статья вики мира,
 * на которую ссылаются тексты атласа (?page=<название>). Статьи вики сервер берёт
 * из вики при первом открытии и кэширует; если статья на деле есть в атласе
 * (редирект на метку, раздел лора, эпоху) — переходим туда.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Crosshair, ExternalLink, Hourglass, Images, Languages } from 'lucide-react'
import { getAtlasArticle, getAtlasPage, getEvents } from '../api/atlas'
import type { AtlasArticle, AtlasEvent, AtlasMarker } from '../api/atlas'
import { useAtlas, useWorldParams } from './AtlasContext'
import { AtlasText, InfoboxCard, WikiSource } from './AtlasText'

const EVENTS_LIMIT = 60

export default function AtlasReader({ page, article }: { page: string | null; article: string | null }) {
  const { world, map, lang, pick, fmtYear, go } = useAtlas()
  const { tab, set } = useWorldParams()
  const navigate = useNavigate()
  const [doc, setDoc] = useState<AtlasArticle | null>(null)
  const [error, setError] = useState<string | null>(null)
  // set меняется с адресом — эффекту загрузки нужен последний, но не как повод перезагрузить
  const setRef = useRef(set)
  setRef.current = set
  const [events, setEvents] = useState<{ total: number; items: AtlasEvent[]; link: string } | null>(null)

  const marker: AtlasMarker | null = useMemo(
    () => (article ? map?.markers.find((m) => m.id === article) ?? null : null),
    [article, map],
  )

  useEffect(() => {
    document.querySelector('.atlas-tabs')?.scrollIntoView({ block: 'start' })
  }, [])

  useEffect(() => {
    let alive = true
    const load = async () => {
      if (article) return getAtlasArticle(world.world, article)
      const r = await getAtlasPage(world.world, page as string)
      if (r.target) {
        // статья есть в атласе — открыть её там, не оставляя промежуточный шаг в истории
        const t = r.target
        const set = setRef.current
        if (t.kind === 'place') set({ tab: 'map', place: t.id, page: null, article: null }, true)
        else if (t.kind === 'lore') set({ tab: 'lore', section: t.id, page: null, article: null }, true)
        else set({ tab: 'timeline', era: t.index, year: null, page: null, article: null }, true)
        return null
      }
      return r.page
    }
    load()
      .then((d) => alive && setDoc(d))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : String(e)))
    return () => {
      alive = false
    }
  }, [world.world, page, article])

  // события хронологии со ссылкой на статью: сначала по названию из текста, потом по итоговому
  useEffect(() => {
    const titles = [...new Set([marker?.wiki, page, doc?.title].filter((t): t is string => Boolean(t)))]
    if (!doc || titles.length === 0 || !world.has.timeline) return
    let alive = true
    ;(async () => {
      for (const link of titles) {
        const r = await getEvents(world.world, { link, limit: EVENTS_LIMIT })
        if (r.total > 0) return alive && setEvents({ ...r, link })
      }
    })().catch(() => undefined)
    return () => {
      alive = false
    }
  }, [doc, marker, page, world])

  const back = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else set({ page: null, article: null })
  }

  const title = marker ? marker.name_ru ?? marker.name : doc?.title ?? page ?? ''
  const subtitle = marker?.name_ru ? marker.name : null
  const body = doc ? pick(doc.body_ru, doc.body) : ''
  const summary = doc ? pick(doc.summary_ru, doc.summary) : ''
  const untranslated = lang === 'ru' && doc && !doc.body_ru
  const hero = marker?.image ?? doc?.infobox?.image ?? doc?.images[0]?.src ?? null
  const gallery = (doc?.images ?? []).filter((i) => i.src && i.src !== hero && i.src !== doc?.infobox?.image).slice(0, 9)
  const from = { map: 'к карте', lore: 'к лору', graph: 'к связям', timeline: 'к хронологии', overview: 'назад', library: 'к библиотеке' }[tab]

  return (
    <div className="atlas-reader">
      <nav className="atlas-reader-bar">
        <button type="button" className="atlas-btn is-ghost" onClick={back}>
          <ArrowLeft aria-hidden="true" /> Назад
        </button>
        <button type="button" className="atlas-reader-crumb" onClick={() => set({ page: null, article: null })}>
          {world.title_ru} · {from}
        </button>
        <span className="atlas-reader-spacer" />
        {marker && (
          <button type="button" className="atlas-btn is-ghost" onClick={() => go({ kind: 'place', id: marker.id })}>
            <Crosshair aria-hidden="true" /> На карте
          </button>
        )}
        {doc?.url && (
          <a className="atlas-btn is-ghost" href={doc.url} target="_blank" rel="noreferrer noopener" title="Оригинал статьи">
            <ExternalLink aria-hidden="true" /> Оригинал
          </a>
        )}
      </nav>

      {error && <p className="status-line is-error">Статья не открылась: {error}</p>}
      {!doc && !error && <p className="status-line">Открываем статью «{page ?? marker?.name ?? ''}»…</p>}

      {doc && (
        <>
          <header className={`atlas-reader-hero${hero ? ' has-image' : ''}`}>
            {hero && <img className="atlas-reader-hero-img" src={hero} alt="" loading="lazy" />}
            <div className="atlas-reader-head">
              <h1 className="book-title gold-text">{title}</h1>
              {subtitle && <div className="atlas-place-en">{subtitle}</div>}
              {summary && <p className="atlas-reader-lead">{summary}</p>}
            </div>
          </header>

          <div className="atlas-reader-grid">
            <article className="atlas-reader-body">
              {untranslated && (
                <p className="atlas-reader-note">
                  <Languages aria-hidden="true" /> Перевода этой статьи пока нет — показан английский оригинал.
                </p>
              )}
              <AtlasText src={body} />
              {doc.url && <WikiSource url={doc.url} title={doc.title} />}
            </article>

            <aside className="atlas-reader-side">
              {doc.infobox && <InfoboxCard box={pick(doc.infobox_ru, doc.infobox)} title={doc.title} />}

              {events && (
                <section className="atlas-reader-card atlas-place-events">
                  <h4>
                    <Hourglass aria-hidden="true" /> В хронологии · {events.total}
                  </h4>
                  <ol>
                    {events.items.map((ev) => (
                      <li key={ev.id}>
                        <button type="button" className="atlas-year-link" onClick={() => go({ kind: 'year', year: ev.year })}>
                          {fmtYear(ev.year)}
                        </button>
                        <AtlasText src={pick(ev.text_ru, ev.text)} />
                      </li>
                    ))}
                  </ol>
                  {events.total > events.items.length && (
                    <button
                      type="button"
                      className="atlas-btn is-ghost"
                      onClick={() => set({ tab: 'timeline', link: events.link, year: null, era: null, page: null, article: null })}
                    >
                      Все {events.total} — в хронологии
                    </button>
                  )}
                </section>
              )}

              {gallery.length > 0 && (
                <section className="atlas-reader-card">
                  <h4>
                    <Images aria-hidden="true" /> Иллюстрации
                  </h4>
                  <div className="atlas-reader-gallery">
                    {gallery.map((img) => (
                      <a key={img.src} href={img.src} target="_blank" rel="noreferrer noopener" title={img.caption ?? ''}>
                        <img src={img.src} alt={img.caption ?? ''} loading="lazy" />
                      </a>
                    ))}
                  </div>
                </section>
              )}

              {doc.categories.length > 0 && (
                <section className="atlas-reader-card">
                  <h4>Рубрики вики</h4>
                  <div className="atlas-reader-tags">
                    {doc.categories.map((c) => (
                      <span key={c}>{c}</span>
                    ))}
                  </div>
                </section>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  )
}
