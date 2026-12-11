/**
 * Сообщество: /homebrew. Слева — разделы, «Горячее» и лента строками; справа — «Создать»,
 * авторы недели и мир недели. «Моя мастерская» (?tab=mine) — та же страница со своими записями.
 * Раздел, вид (строки/плитка), тег, сортировка и открытый из «Горячего» пост — в адресе.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Heart, LayoutGrid, List, Loader2, LogIn, Search, ServerCrash, Undo2, X } from 'lucide-react'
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
  type HomebrewOf,
} from '../api'
import { imageVariant } from '../api/media'
import { Img } from '../media'
import { addToTracker } from '../tools/trackerBridge'
import { UserLink } from '../users/UserLink'
import { CreateMenu, ForgeDeck } from './CreateMenu'
import { HbSlot, type CardActions } from './browse'
import { worldStats } from './browseText'
import { HotCarousel } from './HotCarousel'
import { HbRow, HbRows, SaveButton } from './rows'
import { homebrewLink, toCreature } from './model'
import { PublishDialog } from './publish'

export type { CardActions } from './browse'

type Scope = 'community' | 'mine'
type View = 'rows' | 'grid'
type SectionId = 'feed' | HomebrewKind
const SECTIONS: { id: SectionId; label: string }[] = [
  { id: 'feed', label: 'Лента' },
  { id: 'setting', label: 'Миры' },
  { id: 'book', label: 'Приключения' },
  { id: 'subclass', label: 'Классы' },
  { id: 'race', label: 'Народы' },
  { id: 'creature', label: 'Бестиарий' },
  { id: 'spell', label: 'Заклинания' },
  { id: 'item', label: 'Предметы' },
  { id: 'feat', label: 'Черты' },
  { id: 'background', label: 'Предыстории' },
]
const SECTION_IDS = new Set<string>(SECTIONS.map((s) => s.id))
const kindsOf = (s: SectionId): HomebrewKind[] | undefined => (s === 'feed' ? undefined : [s])

const NO_API = 'Сервер ещё не обновлён — раздел заработает после выкладки.'
const errorText = (e: unknown) =>
  e instanceof ApiError && (e.status === 404 || e.status === 405) ? NO_API : e instanceof Error ? e.message : 'Не удалось загрузить'

const FEED_PAGE = 24
const UNDO_MS = 5000

interface Toast {
  text: string
  undo?: () => void
}

export default function HomebrewPage() {
  const { user, ready } = useAuth()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab')
  const scope: Scope = user && (tab === 'mine' || tab === 'published') ? 'mine' : 'community'
  // старые ссылки: ?kind=creature, ?s=hero, ?s=all
  const raw = params.get('s') === 'hero' ? 'subclass' : (params.get('s') ?? params.get('kind'))
  const section: SectionId = raw && SECTION_IDS.has(raw) ? (raw as SectionId) : 'feed'
  const view: View = params.get('view') === 'grid' ? 'grid' : 'rows'
  const onlyPublished = scope === 'mine' && (tab === 'published' || params.get('pub') === '1')
  const tag = params.get('tag') || null
  const sort: HomebrewFeedSort = params.get('sort') === 'top' ? 'top' : 'new'
  const from = scope === 'community' && section === 'feed' ? params.get('from') : null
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

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), toast.undo ? UNDO_MS : 2600)
    return () => window.clearTimeout(t)
  }, [toast])

  if (!ready) return null
  const mine = scope === 'mine'
  const title = mine ? 'Моя мастерская' : (SECTIONS.find((s) => s.id === section)?.label ?? 'Лента')

  return (
    <section className="hb-page cmty">
      <h1 className="cmty-sr">{mine ? 'Моя мастерская' : 'Сообщество'}</h1>
      <div className="cmty-main">
        <nav className="cmty-tabs" aria-label="Раздел">
          <div className="cmty-tabs-list">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                className={section === s.id ? 'is-on' : undefined}
                aria-current={section === s.id ? 'page' : undefined}
                onClick={() => setParam({ s: s.id === 'feed' ? null : s.id, from: null, tag: null })}
              >
                {s.id === 'feed' && mine ? 'Всё' : s.label}
              </button>
            ))}
          </div>
        </nav>

        {!mine && !q.trim() && !tag && !from && <HotCarousel kinds={kindsOf(section)} className="cmty-hot" />}

        <header className="sec-head cmty-feedhead">
          {mine && (
            <Link to="/homebrew" className="cmty-back" aria-label="В сообщество">
              <ArrowLeft aria-hidden="true" />
            </Link>
          )}
          <h2>{title}</h2>
          {tag && (
            <button type="button" className="cmty-tag" onClick={() => setParam({ tag: null })} title="Убрать фильтр">
              #{tag} <X aria-hidden="true" />
            </button>
          )}
          {mine ? (
            <label className="cmty-check">
              <input type="checkbox" checked={onlyPublished} onChange={(e) => setParam({ pub: e.target.checked ? '1' : null })} /> только опубликованное
            </label>
          ) : (
            !from && (
              <span className="cmty-sort">
                <button type="button" className={sort === 'new' ? 'is-on' : undefined} onClick={() => setParam({ sort: null })}>
                  Свежее
                </button>
                <button type="button" className={sort === 'top' ? 'is-on' : undefined} onClick={() => setParam({ sort: 'top' })}>
                  Популярное
                </button>
              </span>
            )
          )}
          <span className="cmty-tools">
            <label className="cmty-search">
              <Search aria-hidden="true" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск" aria-label="Поиск по названию" />
              {q && (
                <button type="button" onClick={() => setQ('')} aria-label="Очистить поиск">
                  <X aria-hidden="true" />
                </button>
              )}
            </label>
            <span className="cmty-view" role="radiogroup" aria-label="Вид">
              <button
                type="button"
                role="radio"
                aria-checked={view === 'rows'}
                className={view === 'rows' ? 'is-on' : undefined}
                onClick={() => setParam({ view: null })}
                title="Строками"
              >
                <List aria-hidden="true" />
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={view === 'grid'}
                className={view === 'grid' ? 'is-on' : undefined}
                onClick={() => setParam({ view: 'grid' })}
                title="Плиткой"
              >
                <LayoutGrid aria-hidden="true" />
              </button>
            </span>
          </span>
        </header>

        {mine ? (
          <MyLibrary q={q} section={section} view={view} published={onlyPublished} onToast={setToast} />
        ) : (
          <CommunityView
            q={q}
            section={section}
            view={view}
            tag={tag}
            sort={sort}
            from={from}
            onCloseFrom={() => setParam({ from: null })}
            onToast={setToast}
          />
        )}
      </div>

      <Aside mine={mine} />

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

/** Плитка — прежние карточки справочника; миры и книги — своим рядом */
function Grid({ items, actions }: { items: Homebrew[]; actions?: CardActions }) {
  return (
    <ul className="cmty-grid">
      {items.map((h) => (
        <li key={h.id} className={`is-${h.kind}`}>
          <HbSlot h={h} actions={actions} />
        </li>
      ))}
    </ul>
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

function Failed({ text }: { text: string }) {
  return (
    <div className="it-empty hb-error" role="alert">
      <ServerCrash aria-hidden="true" />
      <p>{text}</p>
    </div>
  )
}

const Loading = ({ text }: { text: string }) => (
  <p className="it-note ws-loading">
    <Loader2 className="it-spin" aria-hidden="true" /> {text}
  </p>
)

/* ---------- моё ---------- */

function MyLibrary({ q, section, view, published, onToast }: { q: string; section: SectionId; view: View; published: boolean; onToast: (t: Toast) => void }) {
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
    return (items ?? []).filter(
      (h) => (section === 'feed' || h.kind === section) && (!published || h.visibility === 'public') && (!needle || h.name.toLowerCase().includes(needle)),
    )
  }, [items, published, q, section])

  const replace = (next: Homebrew) =>
    setItems(
      (list) =>
        list?.map((h) => (h.id === next.id ? ({ ...next, data: { ...h.data, name: next.data.name, image: next.data.image ?? null } } as Homebrew) : h)) ?? null,
    )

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

  if (error) return <Failed text={error} />
  if (!items) return <Loading text="Открываем…" />
  if (!items.length)
    return (
      <div className="ws-start">
        <ForgeDeck autoFocus />
      </div>
    )

  return (
    <>
      {!shown.length ? (
        <p className="cmty-empty">{q.trim() ? `По запросу «${q.trim()}» ничего нет.` : 'Здесь пока пусто.'}</p>
      ) : view === 'grid' ? (
        <Grid items={shown} actions={actions} />
      ) : (
        <HbRows items={shown} actions={actions} />
      )}
      {publishing && (
        <PublishDialog
          h={publishing}
          onClose={() => setPublishing(null)}
          onDone={(next) => {
            replace(next)
            onToast({ text: `«${next.name}» опубликована` })
          }}
        />
      )}
    </>
  )
}

/* ---------- сообщество ---------- */

function CommunityView({
  q,
  section,
  view,
  tag,
  sort,
  from,
  onCloseFrom,
  onToast,
}: {
  q: string
  section: SectionId
  view: View
  tag: string | null
  sort: HomebrewFeedSort
  from: string | null
  onCloseFrom: () => void
  onToast: (t: Toast) => void
}) {
  const [items, setItems] = useState<Homebrew[] | null>(null)
  const [pinned, setPinned] = useState<Homebrew | null>(null)
  const [more, setMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const req = useRef(0)
  const actions = useTakeAndTrack(onToast)
  const kinds = kindsOf(section)
  // открыли пост из «Горячего»: под ним — популярное за месяц
  const order: HomebrewFeedSort = from ? 'top' : sort
  const days = from ? 30 : undefined

  const load = async (skip: number) => {
    const id = ++req.current
    setLoading(true)
    setError(null)
    if (!skip) setItems(null)
    try {
      const r = await homebrewFeed({ kind: kinds, q: q.trim() || undefined, tag: tag ?? undefined, sort: order, days, skip, limit: FEED_PAGE })
      if (id !== req.current) return
      setItems((prev) => (skip ? [...(prev ?? []), ...r.items] : r.items))
      setMore(r.has_more)
    } catch (e) {
      if (id === req.current) setError(e instanceof ApiError && e.status === 422 ? NO_API : errorText(e))
    } finally {
      if (id === req.current) setLoading(false)
    }
  }

  useEffect(() => {
    const t = window.setTimeout(() => void load(0), q ? 250 : 0)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, section, tag, order, days])

  useEffect(() => {
    setPinned(null)
    if (!from) return
    let alive = true
    window.scrollTo({ top: 0 })
    getHomebrew(from)
      .then((h) => alive && setPinned(h))
      .catch(() => alive && onCloseFrom())
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from])

  const list = pinned ? (items ?? []).filter((h) => h.id !== pinned.id) : items

  return (
    <>
      {pinned && (
        <div className="cmty-focus">
          <button type="button" className="cmty-focus-close" onClick={onCloseFrom} aria-label="Закрыть">
            <X aria-hidden="true" />
          </button>
          <HbRow h={pinned} actions={actions} author />
        </div>
      )}
      {error ? (
        <Failed text={error} />
      ) : list && !list.length && !loading && !pinned ? (
        <p className="cmty-empty">{q.trim() || tag || kinds ? 'Ничего не нашлось.' : 'Пока никто ничего не опубликовал.'}</p>
      ) : list?.length ? (
        view === 'grid' ? (
          <Grid items={list} actions={actions} />
        ) : (
          <HbRows items={list} actions={actions} author />
        )
      ) : null}
      {loading && <Loading text="Листаем…" />}
      {more && !loading && (
        <button type="button" className="cmty-more" onClick={() => void load(items?.length ?? 0)}>
          Показать ещё
        </button>
      )}
    </>
  )
}

/* ---------- сайдбар ---------- */

interface Author {
  nickname: string | null
  name: string
  avatar: string | null
  likes: number
  posts: number
}

function useWeek() {
  const [week, setWeek] = useState<{ authors: Author[]; world: HomebrewOf<'setting'> | null } | null>(null)
  useEffect(() => {
    let alive = true
    Promise.all([homebrewFeed({ sort: 'top', days: 7, limit: 60 }), homebrewFeed({ kind: ['setting'], sort: 'top', days: 30, limit: 1 })])
      .then(([top, worlds]) => {
        const by = new Map<string, Author>()
        for (const h of top.items) {
          const a = by.get(h.owner_id) ?? { nickname: h.owner_nickname ?? null, name: h.owner_name, avatar: h.owner_avatar ?? null, likes: 0, posts: 0 }
          a.likes += h.likes ?? 0
          a.posts += 1
          by.set(h.owner_id, a)
        }
        const authors = [...by.values()].sort((a, b) => b.likes - a.likes || b.posts - a.posts).slice(0, 5)
        if (alive) setWeek({ authors, world: (worlds.items[0] as HomebrewOf<'setting'> | undefined) ?? null })
      })
      .catch(() => alive && setWeek({ authors: [], world: null }))
    return () => {
      alive = false
    }
  }, [])
  return week
}

function Aside({ mine }: { mine: boolean }) {
  const { user } = useAuth()
  const week = useWeek()
  return (
    <aside className="cmty-side">
      <div className="cmty-me">
        {user ? (
          <>
            <CreateMenu />
            {mine ? (
              <Link to="/homebrew" className="cmty-btn">
                Сообщество
              </Link>
            ) : (
              <Link to="/homebrew?tab=mine" className="cmty-btn">
                Моя мастерская
              </Link>
            )}
          </>
        ) : (
          <Link to="/login" className="cmty-btn">
            <LogIn aria-hidden="true" /> Войти
          </Link>
        )}
      </div>

      {!!week?.authors.length && (
        <section className="side-box">
          <header className="sec-head">
            <h3>Авторы недели</h3>
          </header>
          <ol className="side-list">
            {week.authors.map((a) => (
              <li key={a.nickname ?? a.name}>
                <UserLink nickname={a.nickname} className="side-author">
                  {a.avatar ? <Img src={imageVariant(a.avatar, 'low')} alt="" /> : <span className="is-blank" aria-hidden="true" />}
                  <b>{a.name}</b>
                  <small>
                    <Heart aria-hidden="true" /> {a.likes}
                  </small>
                </UserLink>
              </li>
            ))}
          </ol>
        </section>
      )}

      {week?.world && <WorldOfWeek h={week.world} />}
    </aside>
  )
}

function WorldOfWeek({ h }: { h: HomebrewOf<'setting'> }) {
  const stats = worldStats(h).slice(0, 4)
  return (
    <section className="side-box">
      <header className="sec-head">
        <h3>Мир недели</h3>
      </header>
      <div className="wotw">
        <Link to={`/homebrew/${h.id}`} className="wotw-art" aria-hidden="true" tabIndex={-1}>
          {h.data.image ? <Img src={imageVariant(h.data.image, 'medium')} alt="" /> : <span className="is-blank" />}
        </Link>
        <div>
          <small>{h.owner_name}</small>
          <Link to={`/homebrew/${h.id}`} className="wotw-name">
            {h.name}
          </Link>
          <ul>
            {stats.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      </div>
      <div className="wotw-foot">
        <span>
          <b>{h.likes ?? 0}</b> нравится
        </span>
        <SaveButton h={h} />
      </div>
    </section>
  )
}
