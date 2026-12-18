/**
 * Редактор мира — рабочее место, как в программах для ведения миров: слева дерево (обзор,
 * карта, хронология и статьи по разделам: места, народы, фракции…), справа — то, что выбрано.
 * Статья — заголовок, раздел, «входит в» (город в регионе), арт сбоку, текст в редакторе базы
 * знаний с [[ссылками]] на другие статьи. Хронология — события по годам со ссылкой на статью.
 * Карта рисуется на отдельной странице (/homebrew/:id/map) — здесь её вид и вход.
 */
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarRange, Compass, Map as MapIcon, Paintbrush, Plus, Search, Trash2, Wand2, X } from 'lucide-react'
import type { HomebrewSettingData, HomebrewTimelineEvent, HomebrewWikiPage, WorldCategory } from '../../api'
import { Img } from '../../media'
import { plural } from '../../lib/plural'
import { Editor } from '../../rooms/kb/Editor'
import { ImagePicker, type Setter } from '../fields'
import { newPartId } from '../model'
import { GenInput } from '../../tools/generators/genField'
import { slotOf } from '../../tools/generators/genNames'
import { CATEGORIES, CATEGORY, CATEGORY_NAMEGEN, WORLD_NAMEGEN, breadcrumbs, categoryOf, categoryTree, emptyMap, worldMap, yearLabel } from './worldModel'
import { WorldStarts } from './WorldStarts'
import { TimelineScale } from './TimelineScale'
import { EraRows } from './EraRows'

export type View = { at: 'overview' } | { at: 'map' } | { at: 'timeline' } | { at: 'page'; id: string }

export function WorldEditor({
  d,
  set,
  worldId,
  nameHint,
  needsName,
  initialView,
  onWizard,
  wizardOpen = false,
}: {
  d: HomebrewSettingData
  set: Setter<HomebrewSettingData>
  /** id сохранённого мира: без него карту рисовать негде */
  worldId: string | null
  nameHint: string
  needsName: boolean
  /** куда открыть редактор: мастер уводит сюда с развилки (хронология, новая статья) */
  initialView?: View
  /** вернуться в мастер настройки мира */
  onWizard?: () => void
  /** мастер не закончен — кнопка возврата заметнее */
  wizardOpen?: boolean
}) {
  const pages = useMemo(() => d.pages ?? [], [d.pages])
  const [view, setView] = useState<View>(initialView ?? { at: 'overview' })
  const [q, setQ] = useState('')
  const page = view.at === 'page' ? pages.find((p) => p.id === view.id) ?? null : null

  const patchPage = (id: string, p: Partial<HomebrewWikiPage>) => set({ pages: pages.map((x) => (x.id === id ? { ...x, ...p } : x)) })
  const addPage = (category: WorldCategory, parent_id: string | null = null) => {
    const p: HomebrewWikiPage = { id: newPartId(), title: '', body: '', tags: [], category, parent_id }
    set({ pages: [...pages, p] })
    setView({ at: 'page', id: p.id })
  }
  const removePage = (p: HomebrewWikiPage) => {
    if (p.body.trim() && !window.confirm(`Удалить статью «${p.title || 'без названия'}»?`)) return
    // вложенные статьи поднимаются на уровень выше, ссылки событий — снимаются
    set({
      pages: pages.filter((x) => x.id !== p.id).map((x) => (x.parent_id === p.id ? { ...x, parent_id: p.parent_id ?? null } : x)),
      timeline: (d.timeline ?? []).map((e) => (e.page_id === p.id ? { ...e, page_id: null } : e)),
    })
    setView({ at: 'overview' })
  }

  const needle = q.trim().toLowerCase()
  const found = needle ? pages.filter((p) => p.title.toLowerCase().includes(needle)) : null
  const map = worldMap(d)

  return (
    <div className="wd">
      <aside className="wd-side">
        <GenInput
          gen={WORLD_NAMEGEN}
          hint={nameHint}
          what="название мира"
          className="wd-name"
          value={d.name}
          maxLength={120}
          autoFocus={!d.name}
          aria-label="Название мира"
          onValue={(name) => set({ name })}
        />
        {needsName && <small className="hb-edit-need">Дайте миру название — и он сохранится сам</small>}
        {onWizard && (
          <button type="button" className={`wd-wizard${wizardOpen ? ' is-open' : ''}`} onClick={onWizard}>
            <Wand2 aria-hidden="true" /> {wizardOpen ? 'Продолжить настройку мира' : 'Мастер настройки'}
          </button>
        )}

        <nav className="wd-nav" aria-label="Мир">
          <button type="button" className={view.at === 'overview' ? 'is-on' : undefined} onClick={() => setView({ at: 'overview' })}>
            <Compass aria-hidden="true" /> Обзор
          </button>
          <button type="button" className={view.at === 'map' ? 'is-on' : undefined} onClick={() => setView({ at: 'map' })}>
            <MapIcon aria-hidden="true" /> Карта
            {map?.image && <i>есть</i>}
          </button>
          <button type="button" className={view.at === 'timeline' ? 'is-on' : undefined} onClick={() => setView({ at: 'timeline' })}>
            <CalendarRange aria-hidden="true" /> Хронология
            {!!d.timeline?.length && <i>{d.timeline.length}</i>}
          </button>
        </nav>

        <label className="wd-search">
          <Search aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Найти статью…" aria-label="Найти статью" />
          {q && (
            <button type="button" onClick={() => setQ('')} aria-label="Очистить">
              <X aria-hidden="true" />
            </button>
          )}
        </label>

        {found ? (
          <ul className="wd-tree">
            {found.map((p) => (
              <li key={p.id}>
                <button type="button" className={page?.id === p.id ? 'is-on' : undefined} onClick={() => setView({ at: 'page', id: p.id })}>
                  {p.title || 'Без названия'}
                </button>
              </li>
            ))}
            {!found.length && <li className="wd-tree-none">Ничего не нашлось</li>}
          </ul>
        ) : (
          CATEGORIES.map((c) => {
            const tree = categoryTree(pages, c.id)
            if (c.id === 'other' && !tree.length) return null
            return (
              <section key={c.id} className="wd-cat">
                <header>
                  <c.icon aria-hidden="true" />
                  <span>{c.many}</span>
                  {!!tree.length && <i>{tree.length}</i>}
                  <button type="button" onClick={() => addPage(c.id)} title={`${c.one}: новая статья`} aria-label={`Добавить: ${c.one}`}>
                    <Plus aria-hidden="true" />
                  </button>
                </header>
                {!!tree.length && (
                  <ul className="wd-tree">
                    {tree.map(({ page: p, depth }) => (
                      <li key={p.id} style={{ paddingLeft: depth * 14 }}>
                        <button type="button" className={page?.id === p.id ? 'is-on' : undefined} onClick={() => setView({ at: 'page', id: p.id })}>
                          {p.title || 'Без названия'}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )
          })
        )}
      </aside>

      <div className="wd-main">
        {view.at === 'overview' && <Overview d={d} set={set} onAdd={addPage} onView={setView} />}
        {view.at === 'map' && <MapPanel d={d} set={set} worldId={worldId} />}
        {view.at === 'timeline' && <Timeline d={d} set={set} onOpen={(id) => setView({ at: 'page', id })} />}
        {view.at === 'page' && page && (
          <Article
            key={page.id}
            page={page}
            pages={pages}
            onPatch={(p) => patchPage(page.id, p)}
            onRemove={() => removePage(page)}
            onOpen={(id) => setView({ at: 'page', id })}
            onAddChild={() => addPage(categoryOf(page), page.id)}
          />
        )}
        {view.at === 'page' && !page && <p className="hb-note">Статья удалена.</p>}
      </div>
    </div>
  )
}

/* ---------- обзор ---------- */

function Overview({ d, set, onAdd, onView }: { d: HomebrewSettingData; set: Setter<HomebrewSettingData>; onAdd: (c: WorldCategory) => void; onView: (v: View) => void }) {
  return (
    <div className="wd-overview">
      <ImagePicker value={d.image} onChange={(image) => set({ image })} query={d.name} shape="banner" label="Баннер мира — главная картинка" />
      <label className="wd-field">
        <span>О мире — пара абзацев: их увидят на баннере в ленте и на странице мира</span>
        <textarea rows={5} value={d.description ?? ''} maxLength={20000} onChange={(e) => set({ description: e.target.value })} placeholder="Каков этот мир, чем он отличается от других, где начинаются приключения…" />
      </label>
      <label className="wd-field is-short">
        <span>Летоисчисление — подпись к годам</span>
        <input value={d.era ?? ''} maxLength={40} onChange={(e) => set({ era: e.target.value })} placeholder="ЛД, год Долин, ПК…" />
      </label>

      <h3 className="wd-h">С чего начать</h3>
      <WorldStarts d={d} onPick={(p) => (p === 'map' || p === 'timeline' ? onView({ at: p }) : onAdd(p))} />
    </div>
  )
}

/* ---------- карта ---------- */

function MapPanel({ d, set, worldId }: { d: HomebrewSettingData; set: Setter<HomebrewSettingData>; worldId: string | null }) {
  const map = worldMap(d)
  const painted = !!map?.layers.length
  return (
    <div className="wd-map">
      <header className="wd-map-head">
        <h2>Карта мира</h2>
        {worldId ? (
          <Link to={`/homebrew/${worldId}/map`} className="cs-btn">
            <Paintbrush aria-hidden="true" /> {painted ? 'Открыть редактор карты' : 'Нарисовать карту'}
          </Link>
        ) : (
          <span className="hb-note">Дайте миру название — и можно рисовать карту</span>
        )}
      </header>
      {map?.image ? (
        <figure className="wd-map-pic">
          <Img src={map.image} alt="Карта мира" />
          <figcaption>
            {painted ? 'Нарисована в редакторе' : 'Загруженная картинка'}
            {!!map.pins.length && ` · ${map.pins.length} ${plural(map.pins.length, ['метка', 'метки', 'меток'])}`}
          </figcaption>
        </figure>
      ) : (
        <p className="wd-map-empty">
          Редактор карты — кисти суши, гор, лесов, пустынь и снегов: берег и рельеф сами получаются «живыми», с шумом. Сверху — реки, дороги, подписи и метки,
          связанные со статьями мира.
        </p>
      )}
      {!painted && (
        <div className="wd-map-upload">
          <h3 className="wd-h">Или загрузите готовую карту</h3>
          <ImagePicker
            value={map?.image ?? null}
            onChange={(image) => set({ map: { ...(map ?? emptyMap()), image }, map_image: null })}
            query={d.name}
            shape="map"
            label="Картинка карты"
          />
        </div>
      )}
    </div>
  )
}

/* ---------- хронология ---------- */

function Timeline({ d, set, onOpen }: { d: HomebrewSettingData; set: Setter<HomebrewSettingData>; onOpen: (id: string) => void }) {
  const events = d.timeline ?? []
  const pages = d.pages ?? []
  const sortByYear = (list: HomebrewTimelineEvent[]) => [...list].sort((a, b) => a.year - b.year)
  const patch = (id: string, p: Partial<HomebrewTimelineEvent>) => set({ timeline: events.map((e) => (e.id === id ? { ...e, ...p } : e)) })
  const add = () => {
    const last = events.length ? Math.max(...events.map((e) => e.year)) : 0
    set({ timeline: [...events, { id: newPartId(), year: last + 1, title: '', body: '', page_id: null }] })
  }
  return (
    <div className="wd-timeline">
      <header className="wd-map-head">
        <h2>Хронология</h2>
        <button type="button" className="cs-btn cs-btn--ghost" onClick={add}>
          <Plus aria-hidden="true" /> Событие
        </button>
      </header>
      <TimelineScale eras={d.eras} events={events} current={d.current_year} era={d.era} />
      <details className="wd-eras" open={!d.eras?.length ? undefined : true}>
        <summary>Эпохи{d.eras?.length ? ` · ${d.eras.length}` : ''}</summary>
        <EraRows d={d} set={set} />
      </details>
      {!events.length && <p className="wd-map-empty">Эпохи, войны, основания городов. Год — число (до начала летоисчисления — со знаком минус), событие можно связать со статьёй.</p>}
      <ol className="wd-events">
        {events.map((e) => (
          <li key={e.id}>
            <span className="wd-event-year">
              <input
                type="number"
                value={Number.isFinite(e.year) ? e.year : 0}
                onChange={(ev) => patch(e.id, { year: Math.trunc(Number(ev.target.value) || 0) })}
                onBlur={() => set({ timeline: sortByYear(events) })}
                aria-label="Год"
              />
              {d.era && <small>{d.era}</small>}
            </span>
            <div className="wd-event-body">
              <input className="wd-event-title" value={e.title} maxLength={200} placeholder="Что произошло" onChange={(ev) => patch(e.id, { title: ev.target.value })} aria-label="Событие" />
              <textarea rows={2} value={e.body} placeholder="Подробности (необязательно)" onChange={(ev) => patch(e.id, { body: ev.target.value })} aria-label="Подробности" />
              <span className="wd-event-link">
                <select value={e.page_id ?? ''} onChange={(ev) => patch(e.id, { page_id: ev.target.value || null })} aria-label="Статья">
                  <option value="">Без статьи</option>
                  {pages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title || 'Без названия'}
                    </option>
                  ))}
                </select>
                {e.page_id && pages.some((p) => p.id === e.page_id) && (
                  <button type="button" className="wd-link" onClick={() => onOpen(e.page_id!)}>
                    открыть
                  </button>
                )}
              </span>
            </div>
            <button type="button" className="wd-del" onClick={() => set({ timeline: events.filter((x) => x.id !== e.id) })} title="Удалить событие" aria-label="Удалить событие">
              <Trash2 aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>
      {events.length > 0 && (
        <p className="hb-work-hint">
          Годы показываются как «{yearLabel(events[0].year, d.era)}». Порядок выстраивается по годам сам.
        </p>
      )}
    </div>
  )
}

/* ---------- статья ---------- */

function Article({
  page,
  pages,
  onPatch,
  onRemove,
  onOpen,
  onAddChild,
}: {
  page: HomebrewWikiPage
  pages: HomebrewWikiPage[]
  onPatch: (p: Partial<HomebrewWikiPage>) => void
  onRemove: () => void
  onOpen: (id: string) => void
  onAddChild: () => void
}) {
  const titles = useMemo(() => pages.map((p) => p.title).filter(Boolean), [pages])
  const embedPages = useMemo(() => pages.map((p) => ({ id: p.id, title: p.title })), [pages])
  const crumbs = breadcrumbs(pages, page)
  const cat = CATEGORY[categoryOf(page)]
  // «входит в»: любая статья, кроме самой и её потомков
  const descendants = new Set<string>()
  const collect = (id: string) => {
    for (const p of pages) {
      if (p.parent_id !== id || descendants.has(p.id)) continue
      descendants.add(p.id)
      collect(p.id)
    }
  }
  collect(page.id)
  const parents = pages.filter((p) => p.id !== page.id && !descendants.has(p.id))
  const kids = pages.filter((p) => p.parent_id === page.id)

  return (
    <article className="wd-article">
      <p className="wd-crumbs">
        <cat.icon aria-hidden="true" /> {cat.many}
        {crumbs.map((c) => (
          <span key={c.id}>
            {' › '}
            <button type="button" className="wd-link" onClick={() => onOpen(c.id)}>
              {c.title || 'Без названия'}
            </button>
          </span>
        ))}
      </p>
      <GenInput
        gen={CATEGORY_NAMEGEN[categoryOf(page)]}
        sample={slotOf(page.id)}
        hint={cat.hint || 'Название статьи'}
        className="wd-title"
        value={page.title}
        maxLength={200}
        autoFocus={!page.title}
        aria-label="Название статьи"
        onValue={(title) => onPatch({ title })}
      />

      <div className="wd-article-grid">
        <div className="wd-article-text">
          <Editor value={page.body} onChange={(body) => onPatch({ body })} titles={titles} pages={embedPages} />
          <p className="hb-work-hint">[[Название статьи]] — ссылка на другую статью мира; если такой ещё нет, ссылка оживёт, когда она появится.</p>
        </div>
        <aside className="wd-article-side">
          <ImagePicker value={page.image} onChange={(image) => onPatch({ image })} query={page.title} shape="art" label="Арт статьи" />
          <label className="wd-field">
            <span>Раздел</span>
            <select value={categoryOf(page)} onChange={(e) => onPatch({ category: e.target.value as WorldCategory })}>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.many}
                </option>
              ))}
            </select>
          </label>
          <label className="wd-field">
            <span>Входит в</span>
            <select value={page.parent_id ?? ''} onChange={(e) => onPatch({ parent_id: e.target.value || null })}>
              <option value="">— ни во что —</option>
              {parents.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title || 'Без названия'}
                </option>
              ))}
            </select>
          </label>
          {!!kids.length && (
            <div className="wd-field">
              <span>Внутри</span>
              <p className="wd-kids">
                {kids.map((k, i) => (
                  <span key={k.id}>
                    {i > 0 && ', '}
                    <button type="button" className="wd-link" onClick={() => onOpen(k.id)}>
                      {k.title || 'Без названия'}
                    </button>
                  </span>
                ))}
              </p>
            </div>
          )}
          <button type="button" className="wd-side-act" onClick={onAddChild}>
            <Plus aria-hidden="true" /> Вложенная статья
          </button>
          <button type="button" className="wd-side-act is-danger" onClick={onRemove}>
            <Trash2 aria-hidden="true" /> Удалить статью
          </button>
        </aside>
      </div>
    </article>
  )
}
