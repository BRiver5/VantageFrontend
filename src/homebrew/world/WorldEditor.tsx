/**
 * Редактор мира — рабочее место, как в программах для ведения миров: слева дерево (обзор,
 * карта, хронология и статьи по разделам: места, народы, фракции…), справа — то, что выбрано.
 * Статья — заголовок, раздел, «входит в» (город в регионе), арт сбоку, текст в редакторе базы
 * знаний с [[ссылками]] на другие статьи. Хронология — события по годам со ссылкой на статью.
 * Карта рисуется на отдельной странице (/homebrew/:id/map) — здесь её вид и вход.
 */
import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarRange, Compass, CornerLeftUp, ExternalLink, FileText, ImageUp, ListTree, Map as MapIcon, MoreHorizontal, Paintbrush, Plus, Search, Sparkles, Trash2, X } from 'lucide-react'
import type { HomebrewSettingData, HomebrewTimelineEvent, HomebrewWikiPage, WorldCategory } from '../../api'
import { Img } from '../../media'
import { plural } from '../../lib/plural'
import { LiveEditor } from '../../rooms/kb/live/LiveEditor'
import { Button, IconButton, Select, TextArea, TextField, buttonClass } from '../../ui/kit'
import { DirMenu } from '../../ui/directory/ContextMenu'
import { lookupOf, same } from '../lookup'
import { ImagePicker, type Setter } from '../fields'
import { newPartId } from '../model'
import { GenInput } from '../../tools/generators/genField'
import { slotOf } from '../../tools/generators/genNames'
import { CATEGORIES, CATEGORY, CATEGORY_NAMEGEN, WORLD_NAMEGEN, breadcrumbs, categoryOf, categoryTree, emptyMap, worldMap } from './worldModel'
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

  // статьи меняются по несколько раз за тик (ссылка на новую статью: текст + новая статья) — копим в ref
  const live = useRef(pages)
  live.current = pages
  const setPages = (next: HomebrewWikiPage[]) => {
    live.current = next
    set({ pages: next })
  }
  const patchPage = (id: string, p: Partial<HomebrewWikiPage>) => setPages(live.current.map((x) => (x.id === id ? { ...x, ...p } : x)))
  const addPage = (category: WorldCategory, parent_id: string | null = null, title = '', open = true) => {
    const p: HomebrewWikiPage = { id: newPartId(), title, body: '', tags: [], category, parent_id }
    setPages([...live.current, p])
    if (open) setView({ at: 'page', id: p.id })
    return p
  }
  /** [[ссылка]] по названию: есть статья — открыть, нет — создать в том же разделе */
  const openTitle = (title: string, category: WorldCategory) => {
    const hit = live.current.find((p) => same(p.title, title))
    setView({ at: 'page', id: hit ? hit.id : addPage(category, null, title, false).id })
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

  return (
    <div className="wd">
      <aside className="wd-side">
        <div className="wd-name-row">
          <GenInput
            gen={WORLD_NAMEGEN}
            hint={nameHint}
            what="название мира"
            className="wd-name"
            wrapClass="wd-name-gen"
            value={d.name}
            maxLength={120}
            autoFocus={!d.name}
            aria-label="Название мира"
            onValue={(name) => set({ name })}
          />
          {onWizard && (
            <IconButton className={`wd-wizard${wizardOpen ? ' is-on' : ''}`} onClick={onWizard} label={wizardOpen ? 'Продолжить настройку мира' : 'Мастер настройки'}>
              <Sparkles aria-hidden="true" />
            </IconButton>
          )}
        </div>
        {needsName && <small className="hb-edit-need">Нужно название</small>}

        <nav className="wd-nav" aria-label="Мир">
          <button type="button" className={view.at === 'overview' ? 'is-on' : undefined} onClick={() => setView({ at: 'overview' })}>
            <Compass aria-hidden="true" /> Обзор
          </button>
          <button type="button" className={view.at === 'map' ? 'is-on' : undefined} onClick={() => setView({ at: 'map' })}>
            <MapIcon aria-hidden="true" /> Карта
            
          </button>
          <button type="button" className={view.at === 'timeline' ? 'is-on' : undefined} onClick={() => setView({ at: 'timeline' })}>
            <CalendarRange aria-hidden="true" /> Хронология
            {!!d.timeline?.length && <i>{d.timeline.length}</i>}
          </button>
        </nav>

        <TextField
          look="plain"
          size="sm"
          className="wd-search"
          icon={<Search aria-hidden="true" />}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Найти статью…"
          aria-label="Найти статью"
          end={
            q && (
              <IconButton label="Очистить" onClick={() => setQ('')}>
                <X aria-hidden="true" />
              </IconButton>
            )
          }
        />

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
                  <IconButton onClick={() => addPage(c.id)} label={`Добавить: ${c.one}`} title={`${c.one}: новая статья`}>
                    <Plus aria-hidden="true" />
                  </IconButton>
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
            onOpenTitle={(t) => openTitle(t, categoryOf(page))}
            onCreate={(t) => void addPage(categoryOf(page), null, t, false)}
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
      <div className="wd-overview-top">
        <ImagePicker value={d.image} onChange={(image) => set({ image })} query={d.name} shape="banner" label="Баннер мира" />
        <div className="wd-overview-text">
          <TextArea rows={6} value={d.description ?? ''} maxLength={20000} onChange={(e) => set({ description: e.target.value })} placeholder="О мире…" aria-label="О мире" />
          <TextField
            look="plain"
            className="wd-era"
            value={d.era ?? ''}
            maxLength={40}
            onChange={(e) => set({ era: e.target.value })}
            placeholder="Летоисчисление"
            aria-label="Летоисчисление"
          />
        </div>
      </div>
      <WorldStarts d={d} onPick={(p) => (p === 'map' || p === 'timeline' ? onView({ at: p }) : onAdd(p))} />
    </div>
  )
}

/* ---------- карта ---------- */

function MapPanel({ d, set, worldId }: { d: HomebrewSettingData; set: Setter<HomebrewSettingData>; worldId: string | null }) {
  const map = worldMap(d)
  const painted = !!map?.layers.length
  const [upload, setUpload] = useState(false)
  const editorUrl = worldId ? `/homebrew/${worldId}/map` : null
  return (
    <div className="wd-map">
      <header className="wd-map-head">
        <h2>Карта</h2>
        {map?.image && editorUrl && (
          <Link to={editorUrl} className={buttonClass({ variant: 'primary' })}>
            <Paintbrush aria-hidden="true" /> {painted ? 'Редактор карты' : 'Нарисовать свою'}
          </Link>
        )}
      </header>
      {map?.image ? (
        <figure className="wd-map-pic">
          <Img src={map.image} alt="Карта мира" />
          {!!map.pins.length && <figcaption>{`${map.pins.length} ${plural(map.pins.length, ['метка', 'метки', 'меток'])}`}</figcaption>}
        </figure>
      ) : upload ? (
        <div className="wd-map-upload">
          <ImagePicker value={null} onChange={(image) => set({ map: { ...(map ?? emptyMap()), image }, map_image: null })} query={d.name} shape="map" label="Загрузить карту" />
        </div>
      ) : editorUrl ? (
        <Link to={editorUrl} className="wd-map-cta">
          <Paintbrush aria-hidden="true" />
          <b>Нарисовать карту</b>
        </Link>
      ) : (
        <div className="wd-map-cta is-off">
          <Paintbrush aria-hidden="true" />
          <b>Нарисовать карту</b>
          <small>Сначала дайте миру название</small>
        </div>
      )}
      {!painted && (
        <Button
          variant="quiet"
          className="wd-map-alt"
          icon={upload ? <Paintbrush aria-hidden="true" /> : <ImageUp aria-hidden="true" />}
          onClick={() => setUpload((v) => !v)}
        >
          {upload ? 'Лучше нарисовать' : map?.image ? 'Заменить картинку' : 'Или загрузить готовую'}
        </Button>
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
  const pageOptions = useMemo(
    () => [{ value: '', label: 'Без статьи' }, ...pages.map((p) => ({ value: p.id, label: p.title || 'Без названия', icon: (() => { const C = CATEGORY[categoryOf(p)].icon; return <C aria-hidden="true" /> })() }))],
    [pages],
  )
  const now = d.current_year
  return (
    <div className="wd-timeline">
      <header className="wd-map-head">
        <h2>Хронология</h2>
      </header>
      <TimelineScale eras={d.eras} events={events} current={d.current_year} era={d.era} />
      <details className="wd-eras" open={!d.eras?.length ? undefined : true}>
        <summary>Эпохи{d.eras?.length ? ` · ${d.eras.length}` : ''}</summary>
        <EraRows d={d} set={set} />
      </details>
      <ol className="wd-line">
        {events.map((e) => (
          <li key={e.id} className={`wd-line-item${now != null && e.year > now ? ' is-future' : ''}`}>
            <div className="wd-line-year">
              <TextField
                look="plain"
                size="sm"
                type="number"
                value={Number.isFinite(e.year) ? e.year : 0}
                onChange={(ev) => patch(e.id, { year: Math.trunc(Number(ev.target.value) || 0) })}
                onBlur={() => set({ timeline: sortByYear(events) })}
                aria-label="Год"
              />
              {d.era && <small>{d.era}</small>}
            </div>
            <span className="wd-line-dot" aria-hidden="true" />
            <div className="wd-line-card">
              <TextField
                look="plain"
                size="sm"
                value={e.title}
                maxLength={200}
                placeholder="Что произошло"
                onChange={(ev) => patch(e.id, { title: ev.target.value })}
                aria-label="Событие"
              />
              <TextArea rows={1} value={e.body} placeholder="Подробности" onChange={(ev) => patch(e.id, { body: ev.target.value })} aria-label="Подробности" />
              <div className="wd-line-foot">
                <Select
                  look="bare"
                  value={e.page_id ?? ''}
                  options={pageOptions}
                  onChange={(v) => patch(e.id, { page_id: v || null })}
                  label="Статья"
                  placeholder="Статья"
                  icon={<FileText aria-hidden="true" />}
                />
                {e.page_id && pages.some((p) => p.id === e.page_id) && (
                  <IconButton onClick={() => onOpen(e.page_id!)} label="Открыть статью">
                    <ExternalLink aria-hidden="true" />
                  </IconButton>
                )}
                <IconButton danger onClick={() => set({ timeline: events.filter((x) => x.id !== e.id) })} label="Удалить событие">
                  <Trash2 aria-hidden="true" />
                </IconButton>
              </div>
            </div>
          </li>
        ))}
        <li className="wd-line-item is-add">
          <span className="wd-line-year" />
          <span className="wd-line-dot" aria-hidden="true" />
          <Button variant="quiet" className="wd-line-add" icon={<Plus aria-hidden="true" />} onClick={add}>
            Событие
          </Button>
        </li>
      </ol>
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
  onOpenTitle,
  onCreate,
}: {
  page: HomebrewWikiPage
  pages: HomebrewWikiPage[]
  onPatch: (p: Partial<HomebrewWikiPage>) => void
  onRemove: () => void
  onOpen: (id: string) => void
  onAddChild: () => void
  onOpenTitle: (title: string) => void
  onCreate: (title: string) => void
}) {
  const embedPages = useMemo(() => pages.filter((p) => p.id !== page.id).map((p) => ({ id: p.id, title: p.title })), [pages, page.id])
  const lookup = useMemo(() => lookupOf(pages), [pages])
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const crumbs = breadcrumbs(pages, page)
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
      <div className="wd-card">
        <div className="wd-card-main">
          {crumbs.length > 0 && (
            <p className="wd-crumbs">
              {crumbs.map((c, i) => (
                <span key={c.id}>
                  {i > 0 && ' › '}
                  <button type="button" className="wd-link" onClick={() => onOpen(c.id)}>
                    {c.title || 'Без названия'}
                  </button>
                </span>
              ))}
            </p>
          )}
          <div className="wd-title-row">
            <GenInput
              gen={CATEGORY_NAMEGEN[categoryOf(page)]}
              sample={slotOf(page.id)}
              hint="Новая статья"
              what="название"
              className="wd-title"
              wrapClass="wd-title-gen"
              value={page.title}
              maxLength={200}
              autoFocus={!page.title}
              aria-label="Название статьи"
              onValue={(title) => onPatch({ title })}
            />
            <IconButton
              className="wd-more"
              label="Действия со статьёй"
              aria-haspopup="menu"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                setMenu({ x: r.left, y: r.bottom + 4 })
              }}
            >
              <MoreHorizontal aria-hidden="true" />
            </IconButton>
            {menu && (
              <DirMenu
                x={menu.x}
                y={menu.y}
                label="Статья"
                onClose={() => setMenu(null)}
                entries={[
                  { id: 'child', label: 'Вложенная статья', icon: <Plus />, run: onAddChild },
                  { id: 'del', label: 'Удалить статью', icon: <Trash2 />, danger: true, sep: true, run: onRemove },
                ]}
              />
            )}
          </div>

          <div className="wd-props">
            <Select
              look="bare"
              value={categoryOf(page)}
              options={CATEGORIES.map((c) => ({ value: c.id, label: c.one, icon: <c.icon aria-hidden="true" /> }))}
              onChange={(v) => onPatch({ category: v })}
              label="Раздел"
            />
            <Select
              look="bare"
              value={page.parent_id ?? ''}
              options={[{ value: '', label: 'Ни во что' }, ...parents.map((p) => ({ value: p.id, label: p.title || 'Без названия' }))]}
              onChange={(v) => onPatch({ parent_id: v || null })}
              label="Входит в"
              icon={<CornerLeftUp aria-hidden="true" />}
              placeholder="Входит в…"
            />
            {!!kids.length && (
              <span className="wd-prop" title="Внутри">
                <ListTree aria-hidden="true" />
                {kids.map((k, i) => (
                  <span key={k.id}>
                    {i > 0 && ', '}
                    <button type="button" className="wd-link" onClick={() => onOpen(k.id)}>
                      {k.title || 'Без названия'}
                    </button>
                  </span>
                ))}
              </span>
            )}
          </div>
        </div>
        <ImagePicker value={page.image} onChange={(image) => onPatch({ image })} query={page.title} shape="art" label="Арт" />
      </div>

      <div className="wd-text">
        <LiveEditor
          value={page.body}
          onChange={(body) => onPatch({ body })}
          pages={embedPages}
          ctx={{ pages: lookup, onOpen: onOpenTitle, revealed: [], onReveal: () => {} }}
          toolbar
          placeholder="Начните писать…"
          onCreate={onCreate}
        />
      </div>
    </article>
  )
}
