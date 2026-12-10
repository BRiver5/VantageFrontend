/**
 * Мастерская: /homebrew — свой контент мастера и лента сообщества.
 *
 * Сообщество: по умолчанию — лента постов (кто что выложил), разделы — те же записи в своём
 * виде: миры баннерами, книги обложками, монстры, заклинания и предметы — карточками справочника.
 * Моё: всё своё полками по разделам. Действия над записью — в меню «⋯» на карточке.
 * Раздел, тег и сортировка — в адресе (?tab=mine&s=creature&tag=нежить&sort=top).
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, FlaskConical, Globe, Loader2, LogIn, Search, ServerCrash, Undo2, X } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import {
  ApiError,
  copyHomebrew,
  deleteHomebrew,
  getHomebrew,
  homebrewFeed,
  listHomebrew,
  updateHomebrew,
  type Homebrew,
  type HomebrewFeedSort,
  type HomebrewKind,
} from '../api'
import { addToTracker } from '../tools/trackerBridge'
import { OrnateTitle } from '../ui/Ornate'
import { CreateMenu, ForgeDeck } from './CreateMenu'
import { FeedPost, HbSlot, type CardActions } from './browse'
import { KIND_LABEL, homebrewLink, isHomebrewKind, newPath, toCreature } from './model'
import { PublishDialog } from './publish'

export type { CardActions } from './browse'

type Scope = 'community' | 'mine'
type SectionId = 'feed' | 'all' | 'setting' | 'book' | 'creature' | 'spell' | 'item' | 'hero'
interface Section {
  id: SectionId
  label: string
  kinds?: readonly HomebrewKind[]
}
const HERO_KINDS = ['race', 'subclass', 'feat', 'background'] as const
const SECTIONS: Section[] = [
  { id: 'setting', label: 'Миры', kinds: ['setting'] },
  { id: 'book', label: 'Книги', kinds: ['book'] },
  { id: 'creature', label: 'Бестиарий', kinds: ['creature'] },
  { id: 'spell', label: 'Заклинания', kinds: ['spell'] },
  { id: 'item', label: 'Предметы', kinds: ['item'] },
  { id: 'hero', label: 'Для героев', kinds: HERO_KINDS },
]
const sectionOf = (k: HomebrewKind): SectionId => (HERO_KINDS as readonly string[]).includes(k) ? 'hero' : (k as SectionId)
const SECTION_IDS = new Set<string>(['feed', 'all', ...SECTIONS.map((s) => s.id)])

const NO_API = 'Сервер ещё не обновлён — раздел заработает после выкладки.'
const errorText = (e: unknown) =>
  e instanceof ApiError && (e.status === 404 || e.status === 405) ? NO_API : e instanceof Error ? e.message : 'Не удалось загрузить'

const FEED_PAGE = 24
// удаление можно отменить, пока висит тост
const UNDO_MS = 5000

interface Toast {
  text: string
  undo?: () => void
}

export default function HomebrewPage() {
  const { user, ready } = useAuth()
  const [params, setParams] = useSearchParams()
  const tabParam = params.get('tab')
  const scope: Scope = user && (tabParam === 'mine' || tabParam === 'published' || (!tabParam && !params.get('s'))) ? 'mine' : 'community'
  // старые ссылки: ?kind=creature, ?tab=published
  const kindParam = params.get('kind')
  const sParam = params.get('s') ?? (isHomebrewKind(kindParam) ? sectionOf(kindParam) : null)
  const section: SectionId = sParam && SECTION_IDS.has(sParam) && !(scope === 'mine' && sParam === 'feed') && !(scope === 'community' && sParam === 'all') ? (sParam as SectionId) : scope === 'mine' ? 'all' : 'feed'
  const onlyPublished = scope === 'mine' && (tabParam === 'published' || params.get('pub') === '1')
  const tag = params.get('tag') || null
  const sort: HomebrewFeedSort = params.get('sort') === 'top' ? 'top' : 'new'
  const [q, setQ] = useState('')
  const [toast, setToast] = useState<Toast | null>(null)

  const setParam = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    next.delete('kind')
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    setParams(next, { replace: true })
  }
  const go = (nextScope: Scope, s: SectionId | null) => {
    const next = new URLSearchParams()
    next.set('tab', nextScope)
    if (s && s !== 'feed' && s !== 'all') next.set('s', s)
    setParams(next, { replace: true })
  }

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), toast.undo ? UNDO_MS : 2600)
    return () => window.clearTimeout(t)
  }, [toast])

  if (!ready) return null

  return (
    <section className="hb-page ws">
      <OrnateTitle className="ws-title">Мастерская</OrnateTitle>

      <div className="ws-bar">
        <nav className="o-tabs ws-tabs" role="tablist" aria-label="Чьё" data-tour="ws-tabs">
          <button type="button" role="tab" aria-selected={scope === 'community'} className={`o-tab${scope === 'community' ? ' is-on' : ''}`} onClick={() => go('community', null)}>
            <Globe aria-hidden="true" /> Сообщество
          </button>
          {user && (
            <button type="button" role="tab" aria-selected={scope === 'mine'} className={`o-tab${scope === 'mine' ? ' is-on' : ''}`} onClick={() => go('mine', null)}>
              Моё
            </button>
          )}
        </nav>
        <label className="o-search ws-search">
          <Search aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={scope === 'community' ? 'Найти в сообществе…' : 'Найти у себя…'} aria-label="Поиск по названию" />
          {q && (
            <button type="button" onClick={() => setQ('')} aria-label="Очистить поиск">
              <X aria-hidden="true" />
            </button>
          )}
        </label>
        {user ? (
          <CreateMenu />
        ) : (
          <Link to="/login" className="cs-btn">
            <LogIn aria-hidden="true" /> Войти, чтобы создавать
          </Link>
        )}
      </div>

      <nav className="ws-sections" aria-label="Раздел">
        {[{ id: scope === 'mine' ? 'all' : 'feed', label: scope === 'mine' ? 'Всё' : 'Лента' } as Section, ...SECTIONS].map((s) => (
          <button key={s.id} type="button" className={section === s.id ? 'is-on' : undefined} aria-current={section === s.id ? 'page' : undefined} onClick={() => go(scope, s.id)}>
            {s.label}
          </button>
        ))}
        <span className="ws-sections-end">
          {scope === 'community' ? (
            <button type="button" className="ws-sort" onClick={() => setParam({ sort: sort === 'top' ? null : 'top' })} title="Порядок">
              {sort === 'top' ? 'Сначала популярные' : 'Сначала новые'}
            </button>
          ) : (
            <label className="ws-check">
              <input type="checkbox" checked={onlyPublished} onChange={(e) => setParam({ pub: e.target.checked ? '1' : null, tab: 'mine' })} /> только опубликованное
            </label>
          )}
          {tag && (
            <button type="button" className="ws-sort" onClick={() => setParam({ tag: null })} title="Убрать фильтр по тегу">
              #{tag} <X aria-hidden="true" />
            </button>
          )}
        </span>
      </nav>

      {scope === 'community' ? (
        <CommunityView q={q} section={section} tag={tag} sort={sort} onToast={setToast} />
      ) : (
        <MyLibrary q={q} section={section} published={onlyPublished} onToast={setToast} onSection={(s) => go('mine', s)} />
      )}

      {toast && (
        <div className="o-toast" role="status">
          <span>{toast.text}</span>
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                toast.undo?.()
                setToast(null)
              }}
            >
              <Undo2 aria-hidden="true" /> Отменить
            </button>
          )}
        </div>
      )}
    </section>
  )
}

/* ---------- раскладка раздела: каждый вид — в своём виде ---------- */

function SectionGrid({ section, items, actions }: { section: SectionId; items: Homebrew[]; actions?: CardActions }) {
  if (section === 'setting')
    return (
      <ul className="hb-worlds">
        {items.map((h) => (
          <li key={h.id}>
            <HbSlot h={h} actions={actions} />
          </li>
        ))}
      </ul>
    )
  if (section === 'book')
    return (
      <ul className="hb-books">
        {items.map((h) => (
          <li key={h.id}>
            <HbSlot h={h} actions={actions} />
          </li>
        ))}
      </ul>
    )
  if (section === 'hero')
    return (
      <>
        {HERO_KINDS.map((k) => {
          const list = items.filter((h) => h.kind === k)
          if (!list.length) return null
          return (
            <section key={k} className="ws-group">
              <h3 className="ws-group-title">{KIND_LABEL[k].many}</h3>
              <div className="card-grid ws-card-grid">
                {list.map((h) => (
                  <HbSlot key={h.id} h={h} actions={actions} />
                ))}
              </div>
            </section>
          )
        })}
      </>
    )
  return (
    <div className={`card-grid ws-card-grid is-${section}`}>
      {items.map((h) => (
        <HbSlot key={h.id} h={h} actions={actions} />
      ))}
    </div>
  )
}

function useTakeAndTrack(onToast: (t: Toast) => void): CardActions {
  const navigate = useNavigate()
  const { user } = useAuth()
  return {
    onTake: user
      ? async (h) => {
          try {
            const mine = await copyHomebrew(h.id)
            onToast({ text: `«${h.name}» теперь и в вашей Мастерской` })
            navigate(`/homebrew/${mine.id}`)
          } catch (e) {
            onToast({ text: errorText(e) })
          }
        }
      : undefined,
    onTracker: async (h) => {
      try {
        const full = await getHomebrew(h.id)
        if (full.kind === 'creature') addToTracker([toCreature(full.id, full.data)])
        onToast({ text: `«${h.name}» в трекере инициативы` })
      } catch (e) {
        onToast({ text: errorText(e) })
      }
    },
  }
}

/* ---------- моё ---------- */

function MyLibrary({
  q,
  section,
  published,
  onToast,
  onSection,
}: {
  q: string
  section: SectionId
  published: boolean
  onToast: (t: Toast) => void
  onSection: (s: SectionId) => void
}) {
  const { user } = useAuth()
  const [items, setItems] = useState<Homebrew[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [publishing, setPublishing] = useState<Homebrew | null>(null)
  const pendingDelete = useRef(new Map<string, number>())
  const track = useTakeAndTrack(onToast)

  const userId = user?.id ?? null
  useEffect(() => {
    if (!userId) return
    let alive = true
    setItems(null)
    setError(null)
    listHomebrew({ card: true })
      .then((list) => alive && setItems([...list].sort((a, b) => b.updated_at.localeCompare(a.updated_at))))
      .catch((e: unknown) => alive && setError(errorText(e)))
    return () => {
      alive = false
    }
  }, [userId])

  // ушли со страницы, пока висел тост «Отменить», — удаляем сразу
  useEffect(() => {
    const pending = pendingDelete.current
    return () => {
      for (const [id, t] of pending) {
        window.clearTimeout(t)
        void deleteHomebrew(id).catch(() => undefined)
      }
    }
  }, [])

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (items ?? []).filter((h) => (!published || h.visibility === 'public') && (!needle || h.name.toLowerCase().includes(needle)))
  }, [items, published, q])

  const replace = (next: Homebrew) =>
    setItems((list) => list?.map((h) => (h.id === next.id ? ({ ...next, data: { ...h.data, name: next.data.name, image: next.data.image ?? null } } as Homebrew) : h)) ?? null)

  const actions: CardActions = {
    onTracker: track.onTracker,
    onPublish: (h) => setPublishing(h),
    onUnpublish: async (h) => {
      try {
        replace(await updateHomebrew(h.id, { visibility: 'private' }))
        onToast({ text: `«${h.name}» снята с публикации`, undo: () => void updateHomebrew(h.id, { visibility: 'public' }).then(replace) })
      } catch (e) {
        onToast({ text: errorText(e) })
      }
    },
    onLink: async (h) => {
      try {
        if (h.visibility === 'private') replace(await updateHomebrew(h.id, { visibility: 'link' }))
        await navigator.clipboard?.writeText(homebrewLink(h.id))
        onToast({ text: h.visibility === 'private' ? 'Доступ по ссылке открыт — ссылка скопирована' : 'Ссылка скопирована' })
      } catch (e) {
        onToast({ text: errorText(e) })
      }
    },
    onDuplicate: async (h) => {
      try {
        const copy = await copyHomebrew(h.id)
        setItems((list) => (list ? [copy, ...list] : list))
        onToast({ text: `Копия «${h.name}» готова` })
      } catch (e) {
        onToast({ text: errorText(e) })
      }
    },
    onDelete: (h) => {
      setItems((list) => list?.filter((x) => x.id !== h.id) ?? null)
      const t = window.setTimeout(() => {
        pendingDelete.current.delete(h.id)
        deleteHomebrew(h.id).catch((e: unknown) => {
          setItems((list) => (list ? [h, ...list] : list))
          onToast({ text: errorText(e) })
        })
      }, UNDO_MS)
      pendingDelete.current.set(h.id, t)
      onToast({
        text: `«${h.name}» удалена`,
        undo: () => {
          window.clearTimeout(pendingDelete.current.get(h.id))
          pendingDelete.current.delete(h.id)
          setItems((list) => (list ? [h, ...list].sort((a, b) => b.updated_at.localeCompare(a.updated_at)) : list))
        },
      })
    },
  }

  if (error)
    return (
      <div className="it-empty hb-error" role="alert">
        <ServerCrash aria-hidden="true" />
        <p>{error}</p>
      </div>
    )
  if (!items)
    return (
      <p className="it-note ws-loading">
        <Loader2 className="it-spin" aria-hidden="true" /> Открываем Мастерскую…
      </p>
    )
  if (!items.length) return <QuickStart />

  const dialog = publishing && (
    <PublishDialog
      h={publishing}
      onClose={() => setPublishing(null)}
      onDone={(next) => {
        replace(next)
        onToast({ text: `«${next.name}» опубликована — она в ленте сообщества` })
      }}
    />
  )

  if (section === 'all') {
    const shelves = SECTIONS.map((s) => ({ s, list: shown.filter((h) => s.kinds!.includes(h.kind)) })).filter((x) => x.list.length)
    return (
      <div className="ws-shelves">
        {!shelves.length && <Empty text={q.trim() ? `По запросу «${q.trim()}» ничего не нашлось.` : 'Опубликованного пока нет: откройте запись и опубликуйте её.'} />}
        {shelves.map(({ s, list }) => {
          const cap = s.id === 'setting' ? 2 : s.id === 'book' ? 6 : 4
          return (
            <section key={s.id} className="ws-shelf">
              <header className="ws-shelf-head">
                <h2>{s.label}</h2>
                <span>{list.length}</span>
                {list.length > cap && (
                  <button type="button" onClick={() => onSection(s.id)}>
                    все <ArrowRight aria-hidden="true" />
                  </button>
                )}
              </header>
              <SectionGrid section={s.id} items={list.slice(0, cap)} actions={actions} />
            </section>
          )
        })}
        {dialog}
      </div>
    )
  }

  const kinds = SECTIONS.find((s) => s.id === section)?.kinds ?? []
  const list = shown.filter((h) => kinds.includes(h.kind))
  return (
    <div className="ws-section">
      {list.length ? (
        <SectionGrid section={section} items={list} actions={actions} />
      ) : (
        <Empty text={q.trim() ? `По запросу «${q.trim()}» ничего не нашлось.` : 'Здесь пока пусто.'}>
          {!q.trim() &&
            kinds.map((k) => (
              <Link key={k} to={newPath(k)} className="cs-btn cs-btn--ghost">
                {KIND_LABEL[k].new}
              </Link>
            ))}
        </Empty>
      )}
      {dialog}
    </div>
  )
}

function Empty({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className="it-empty ws-empty">
      <FlaskConical aria-hidden="true" />
      <p>{text}</p>
      {children && <div className="ws-empty-acts">{children}</div>}
    </div>
  )
}

/* ---------- пустая Мастерская: сразу колода ---------- */

function QuickStart() {
  return (
    <div className="ws-start">
      <p className="ws-start-lead">Здесь пока пусто. Выберите, что создать первым:</p>
      <ForgeDeck autoFocus />
      <p className="ws-start-note">
        Монстра можно выставить в трекер, расу и черту — выбрать в конструкторе героя, а опубликованное увидят все мастера.{' '}
        <Link to="/homebrew?tab=community">Посмотреть, что делают другие →</Link>
      </p>
    </div>
  )
}

/* ---------- сообщество ---------- */

function CommunityView({ q, section, tag, sort, onToast }: { q: string; section: SectionId; tag: string | null; sort: HomebrewFeedSort; onToast: (t: Toast) => void }) {
  const [items, setItems] = useState<Homebrew[] | null>(null)
  const [more, setMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const req = useRef(0)
  const actions = useTakeAndTrack(onToast)
  const kinds = SECTIONS.find((s) => s.id === section)?.kinds

  const load = async (skip: number) => {
    const id = ++req.current
    setLoading(true)
    setError(null)
    if (!skip) setItems(null)
    try {
      const r = await homebrewFeed({ kind: kinds, q: q.trim() || undefined, tag: tag ?? undefined, sort, skip, limit: FEED_PAGE })
      if (id !== req.current) return
      setItems((prev) => (skip ? [...(prev ?? []), ...r.items] : r.items))
      setMore(r.has_more)
    } catch (e) {
      // старый сервер принимает «feed» за id записи и отвечает 422
      if (id === req.current) setError(e instanceof ApiError && e.status === 422 ? NO_API : errorText(e))
    } finally {
      if (id === req.current) setLoading(false)
    }
  }

  useEffect(() => {
    const t = window.setTimeout(() => void load(0), q ? 250 : 0)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, section, tag, sort])

  const body = error ? (
    <div className="it-empty hb-error" role="alert">
      <ServerCrash aria-hidden="true" />
      <p>{error}</p>
    </div>
  ) : items && !items.length && !loading ? (
    <Empty text={q.trim() || tag || kinds ? 'Ничего не нашлось.' : 'В сообществе пока тихо. Опубликуйте что-нибудь первым!'} />
  ) : items?.length ? (
    section === 'feed' ? (
      <ol className="hb-feed">
        {items.map((h) => (
          <li key={h.id}>
            <FeedPost h={h} actions={actions} />
          </li>
        ))}
      </ol>
    ) : (
      <SectionGrid section={section} items={items} actions={actions} />
    )
  ) : null

  return (
    <div className={section === 'feed' ? 'ws-feed-layout' : 'ws-section'}>
      <div className="ws-feed-main">
        {body}
        {loading && (
          <p className="it-note ws-loading">
            <Loader2 className="it-spin" aria-hidden="true" /> Листаем…
          </p>
        )}
        {more && !loading && (
          <button type="button" className="it-btn ws-more" onClick={() => void load(items?.length ?? 0)}>
            Показать ещё
          </button>
        )}
      </div>
      {section === 'feed' && <FeedAside />}
    </div>
  )
}

/** Справа от ленты: популярное за неделю — коротким списком */
function FeedAside() {
  const [top, setTop] = useState<Homebrew[] | null>(null)
  useEffect(() => {
    let alive = true
    homebrewFeed({ sort: 'top', days: 7, limit: 6 })
      .then((r) => alive && setTop(r.items.filter((h) => (h.likes ?? 0) > 0)))
      .catch(() => alive && setTop([]))
    return () => {
      alive = false
    }
  }, [])
  return (
    <aside className="ws-aside">
      <h2>Популярное за неделю</h2>
      {top === null ? (
        <p className="ws-aside-note">…</p>
      ) : !top.length ? (
        <p className="ws-aside-note">Пока никто ничего не отметил — будьте первым.</p>
      ) : (
        <ol>
          {top.map((h) => (
            <li key={h.id}>
              <Link to={`/homebrew/${h.id}`}>
                <b>{h.name}</b>
                <small>
                  {KIND_LABEL[h.kind].one} · {h.owner_name} · ♥ {h.likes}
                </small>
              </Link>
            </li>
          ))}
        </ol>
      )}
      <h2>Что можно сделать</h2>
      <p className="ws-aside-note">
        Монстров — в трекер, расы и черты — в конструктор героя, книгу — на стол в комнату. Понравилось чужое — «Забрать себе» и правьте под свой стол.
      </p>
    </aside>
  )
}
