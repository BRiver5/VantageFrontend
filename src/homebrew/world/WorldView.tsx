/**
 * Страница своего мира — как у миров справочника: вкладки «Обзор», «Карта», «Статьи»,
 * «Хронология», «Книги». Статья открывается на месте (?page=id): путь «Регион › Город»,
 * арт, текст с [[ссылками]], что внутри, где упоминается, события. Вкладка — в адресе (?w=map).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { ChevronLeft, MapPin } from 'lucide-react'
import { homebrewFeed, type HomebrewOf, type HomebrewWikiPage, type HomebrewWorldMap } from '../../api'
import { imageVariant } from '../../api/media'
import { Img } from '../../media'
import { MarkdownBody } from '../../rooms/kb/Markdown'
import { lookupOf } from '../lookup'
import { CATEGORIES, CATEGORY, breadcrumbs, categoryOf, categoryTree, worldMap, yearLabel } from './worldModel'
import { TimelineScale } from './TimelineScale'
import { pinSvg } from './map/pinIcons'
import { useAsync } from '../../hooks/useAsync'
import { Button, Tabs } from '../../ui/kit'

type Tab = 'overview' | 'map' | 'pages' | 'timeline' | 'books'
const TAB_IDS = new Set<string>(['overview', 'map', 'pages', 'timeline', 'books'])
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

export function WorldView({ h }: { h: HomebrewOf<'setting'> }) {
  const d = h.data
  const pages = useMemo(() => d.pages ?? [], [d.pages])
  const events = useMemo(() => [...(d.timeline ?? [])].sort((a, b) => a.year - b.year), [d.timeline])
  const map = worldMap(d)
  const [params, setParams] = useSearchParams()
  const pageId = params.get('page')
  const page = pageId ? pages.find((p) => p.id === pageId) ?? null : null
  const wParam = params.get('w') ?? ''
  const tab: Tab = TAB_IDS.has(wParam) ? (wParam as Tab) : 'overview'
  const books = useWorldBooks(h.id)

  const go = (next: { w?: Tab | null; page?: string | null }) => {
    const p = new URLSearchParams(params)
    if (next.w !== undefined) {
      if (next.w && next.w !== 'overview') p.set('w', next.w)
      else p.delete('w')
    }
    if (next.page !== undefined) {
      if (next.page) p.set('page', next.page)
      else p.delete('page')
    }
    setParams(p)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const openTitle = (title: string) => {
    const p = pages.find((x) => same(x.title, title))
    if (p) go({ page: p.id })
  }

  const tabs: { id: Tab; label: string; n?: number; show: boolean }[] = [
    { id: 'overview', label: 'Обзор', show: true },
    { id: 'map', label: 'Карта', show: !!map?.image },
    { id: 'pages', label: 'Статьи', n: pages.length, show: pages.length > 0 },
    { id: 'timeline', label: 'Хронология', n: events.length, show: events.length > 0 || !!d.eras?.length },
    { id: 'books', label: 'Книги', n: books?.length, show: !!books?.length },
  ]

  return (
    <div className="wv">
      <Tabs
        className="wv-tabs"
        label="Мир"
        value={tab}
        options={tabs
          .filter((t) => t.show)
          .map((t) => ({
            value: t.id,
            label: (
              <>
                {t.label}
                {!!t.n && <i>{t.n}</i>}
              </>
            ),
          }))}
        onChange={(w) => go({ w, page: null })}
      />

      {page ? (
        <ArticleView world={d} page={page} pages={pages} events={events} onOpen={(id) => go({ page: id })} onOpenTitle={openTitle} onBack={() => go({ page: null })} map={map} />
      ) : tab === 'map' && map?.image ? (
        <WorldMapView map={map} pages={pages} onOpen={(id) => go({ page: id })} />
      ) : tab === 'pages' ? (
        <AllPages pages={pages} onOpen={(id) => go({ page: id })} />
      ) : tab === 'timeline' ? (
        <>
          <TimelineScale eras={d.eras} events={events} current={d.current_year} era={d.era} />
          <TimelineView events={events} era={d.era} pages={pages} onOpen={(id) => go({ page: id })} />
        </>
      ) : tab === 'books' && books ? (
        <ul className="hb-books wv-books">
          {books.map((b) => (
            <li key={b.id}>
              <Link to={`/homebrew/${b.id}`} className="ws-slot-link">
                <span className="hb-book-cover-art">{b.data.image ? <Img src={imageVariant(b.data.image, 'medium')} alt="" /> : <span className="hb-book-cover-blank"><b>{b.name}</b></span>}</span>
                <b className="hb-book-cover-title">{b.name}</b>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Overview h={h} pages={pages} events={events} map={map} onOpen={(id) => go({ page: id })} onTab={(w) => go({ w })} />
      )}
    </div>
  )
}

/** Опубликованные книги, действие которых происходит в этом мире */
function useWorldBooks(worldId: string): HomebrewOf<'book'>[] | null {
  const [books, setBooks] = useState<HomebrewOf<'book'>[] | null>(null)
  useAsync(
    [worldId],
    () => homebrewFeed({ kind: 'book', limit: 60 }),
    (r) => setBooks(r.items.filter((b): b is HomebrewOf<'book'> => b.kind === 'book' && b.data.setting_id === worldId)),
    () => setBooks([]),
  )
  return books
}

/* ---------- обзор: о мире, разделы со статьями, карта, вехи ---------- */

function Overview({
  h,
  pages,
  events,
  map,
  onOpen,
  onTab,
}: {
  h: HomebrewOf<'setting'>
  pages: HomebrewWikiPage[]
  events: NonNullable<HomebrewOf<'setting'>['data']['timeline']>
  map: HomebrewWorldMap | null
  onOpen: (id: string) => void
  onTab: (t: Tab) => void
}) {
  const d = h.data
  const cats = CATEGORIES.map((c) => ({ c, list: categoryTree(pages, c.id).filter((n) => n.depth === 0) })).filter((x) => x.list.length)
  return (
    <div className="wv-overview">
      <div className="wv-overview-main">
        {d.description && (
          <div className="wv-lead">
            {d.description.split(/\n{2,}/).map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        )}
        {!!cats.length && (
          <div className="wv-portal">
            {cats.map(({ c, list }) => (
              <section key={c.id}>
                <h3>
                  <c.icon aria-hidden="true" /> {c.many}
                </h3>
                <ul>
                  {list.slice(0, 8).map(({ page }) => (
                    <li key={page.id}>
                      <button type="button" className="wd-link" onClick={() => onOpen(page.id)}>
                        {page.title}
                      </button>
                    </li>
                  ))}
                  {list.length > 8 && (
                    <li>
                      <Button variant="link" onClick={() => onTab('pages')}>
                        ещё {list.length - 8}
                      </Button>
                    </li>
                  )}
                </ul>
              </section>
            ))}
          </div>
        )}
        {!d.description && !cats.length && <p className="hb-note">Автор пока не рассказал об этом мире.</p>}
      </div>
      <aside className="wv-overview-side">
        {map?.image && (
          <button type="button" className="wv-map-thumb" onClick={() => onTab('map')}>
            <Img src={imageVariant(map.image, 'medium')} alt="Карта мира" />
            <span>
              <MapPin aria-hidden="true" /> Открыть карту{map.pins.length ? ` · ${map.pins.length} мест` : ''}
            </span>
          </button>
        )}
        {!!events.length && (
          <section className="wv-milestones">
            <h3>Вехи</h3>
            <ol>
              {events.slice(-6).map((e) => (
                <li key={e.id}>
                  <b>{yearLabel(e.year, d.era)}</b> {e.title}
                </li>
              ))}
            </ol>
            <Button variant="link" onClick={() => onTab('timeline')}>
              вся хронология
            </Button>
          </section>
        )}
      </aside>
    </div>
  )
}

/* ---------- все статьи ---------- */

function AllPages({ pages, onOpen }: { pages: HomebrewWikiPage[]; onOpen: (id: string) => void }) {
  return (
    <div className="wv-all">
      {CATEGORIES.map((c) => {
        const tree = categoryTree(pages, c.id)
        if (!tree.length) return null
        return (
          <section key={c.id} className="wv-cat">
            <h2>
              <c.icon aria-hidden="true" /> {c.many} <i>{tree.length}</i>
            </h2>
            <ul className="wv-cards">
              {tree.map(({ page, depth }) => (
                <li key={page.id} className={depth ? 'is-nested' : undefined}>
                  <button type="button" onClick={() => onOpen(page.id)}>
                    {page.image ? <Img src={imageVariant(page.image, 'low')} alt="" loading="lazy" /> : <c.icon aria-hidden="true" />}
                    <span>
                      <b>{page.title}</b>
                      {depth > 0 && <small>{breadcrumbs(pages, page).map((p) => p.title).join(' › ')}</small>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

/* ---------- статья ---------- */

function ArticleView({
  world,
  page,
  pages,
  events,
  map,
  onOpen,
  onOpenTitle,
  onBack,
}: {
  world: HomebrewOf<'setting'>['data']
  page: HomebrewWikiPage
  pages: HomebrewWikiPage[]
  events: NonNullable<HomebrewOf<'setting'>['data']['timeline']>
  map: HomebrewWorldMap | null
  onOpen: (id: string) => void
  onOpenTitle: (title: string) => void
  onBack: () => void
}) {
  const lookup = useMemo(() => lookupOf(pages), [pages])
  const crumbs = breadcrumbs(pages, page)
  const cat = CATEGORY[categoryOf(page)]
  const kids = pages.filter((p) => p.parent_id === page.id)
  const mentions = pages.filter((p) => p.id !== page.id && p.body.toLowerCase().includes(`[[${page.title.toLowerCase()}`))
  const related = events.filter((e) => e.page_id === page.id)
  const pin = map?.pins.find((p) => p.page_id === page.id)
  return (
    <article className="wv-article">
      <Button variant="link" className="wv-back" icon={<ChevronLeft aria-hidden="true" />} onClick={onBack}>
        К миру
      </Button>
      <p className="wd-crumbs">
        <cat.icon aria-hidden="true" /> {cat.many}
        {crumbs.map((c) => (
          <span key={c.id}>
            {' › '}
            <button type="button" className="wd-link" onClick={() => onOpen(c.id)}>
              {c.title}
            </button>
          </span>
        ))}
      </p>
      <h2 className="wv-article-title">{page.title}</h2>
      <div className="wv-article-grid">
        <div className="kb-page hb-md wv-article-text">
          {page.body.trim() ? (
            <MarkdownBody src={page.body} pages={lookup} onOpen={onOpenTitle} linkHint={(p, exists) => (exists ? `Статья «${p}»` : `Статьи «${p}» пока нет`)} />
          ) : (
            <p className="hb-note">Статья пока пустая.</p>
          )}
        </div>
        {(page.image || kids.length || mentions.length || related.length || pin) && (
          <aside className="wv-article-side">
            {page.image && <Img className="wv-article-art" src={page.image} alt="" />}
            {pin && map?.image && (
              <p className="wv-side-line">
                <MapPin aria-hidden="true" /> Есть на карте мира
              </p>
            )}
            {!!kids.length && (
              <section>
                <h4>Внутри</h4>
                <ul>
                  {kids.map((k) => (
                    <li key={k.id}>
                      <button type="button" className="wd-link" onClick={() => onOpen(k.id)}>
                        {k.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {!!related.length && (
              <section>
                <h4>События</h4>
                <ul>
                  {related.map((e) => (
                    <li key={e.id}>
                      <b>{yearLabel(e.year, world.era)}</b> {e.title}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {!!mentions.length && (
              <section>
                <h4>Упоминается</h4>
                <ul>
                  {mentions.map((m) => (
                    <li key={m.id}>
                      <button type="button" className="wd-link" onClick={() => onOpen(m.id)}>
                        {m.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>
        )}
      </div>
    </article>
  )
}

/* ---------- хронология ---------- */

function TimelineView({
  events,
  era,
  pages,
  onOpen,
}: {
  events: NonNullable<HomebrewOf<'setting'>['data']['timeline']>
  era: string | null | undefined
  pages: HomebrewWikiPage[]
  onOpen: (id: string) => void
}) {
  return (
    <ol className="wv-timeline">
      {events.map((e) => {
        const p = e.page_id ? pages.find((x) => x.id === e.page_id) : null
        return (
          <li key={e.id}>
            <b className="wv-year">{yearLabel(e.year, era)}</b>
            <div>
              <h3>{e.title || 'Событие'}</h3>
              {e.body && <p>{e.body}</p>}
              {p && (
                <button type="button" className="wd-link" onClick={() => onOpen(p.id)}>
                  {p.title} →
                </button>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/* ---------- карта: картинка в Leaflet, метки ведут в статьи ---------- */

export function WorldMapView({ map, pages, onOpen }: { map: HomebrewWorldMap; pages: HomebrewWikiPage[]; onOpen: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const openRef = useRef(onOpen)
  openRef.current = onOpen
  const [size, setSize] = useState<{ w: number; h: number } | null>(map.layers.length ? { w: map.width, h: map.height } : null)

  // у загруженной картинки размер узнаём при загрузке
  useEffect(() => {
    if (size || !map.image) return
    const img = new Image()
    img.onload = () => setSize({ w: img.naturalWidth, h: img.naturalHeight })
    img.src = map.image.split('#')[0]
  }, [map.image, size])

  useEffect(() => {
    const el = box.current
    if (!el || !size || !map.image) return
    const lmap = L.map(el, { crs: L.CRS.Simple, minZoom: -4, maxZoom: 3, zoomSnap: 0.25, attributionControl: false })
    const bounds = L.latLngBounds([0, 0], [size.h, size.w])
    L.imageOverlay(map.image.split('#')[0], bounds).addTo(lmap)
    lmap.fitBounds(bounds)
    lmap.setMaxBounds(bounds.pad(0.25))
    for (const pin of map.pins) {
      const page = pin.page_id ? pages.find((p) => p.id === pin.page_id) : null
      const name = pin.label || page?.title || ''
      const marker = L.marker([size.h * (1 - pin.y), size.w * pin.x], {
        icon: L.divIcon({ className: `wv-pin is-${pin.icon}${page ? ' has-page' : ''}`, html: pinSvg(pin.icon), iconSize: [26, 26], iconAnchor: [13, 13] }),
        title: name,
      }).addTo(lmap)
      if (name) marker.bindTooltip(name, { direction: 'top', offset: [0, -8], className: 'wv-pin-tip' })
      if (page) marker.on('click', () => openRef.current(page.id))
    }
    return () => {
      lmap.remove()
    }
  }, [map, pages, size])

  return <div ref={box} className="wv-map" style={{ background: '#0b0d12' }} role="application" aria-label="Карта мира" />
}

