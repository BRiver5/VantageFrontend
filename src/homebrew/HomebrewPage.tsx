/**
 * Сообщество: /homebrew. Сверху два переключателя словами: «Лента» и последний выбранный раздел
 * с шевроном (остальные разделы — в списке). «Лента» — посты мастеров; раздел — сами опубликованные
 * записи этого вида строками или плиткой. Справа — «Создать», авторы недели и мир недели.
 * Мастерская (?tab=mine) — свой рабочий стол: таблица своих записей. Раздел, вид и сортировка — в адресе.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronDown, Heart, LayoutGrid, List, Loader2, LogIn, Search, ServerCrash, Undo2, X } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import {
  ApiError,
  copyHomebrew,
  deleteHomebrew,
  getHomebrew,
  homebrewFeed,
  listHomebrew,
  listPosts,
  updateHomebrew,
  type Homebrew,
  type HomebrewFeedSort,
  type HomebrewKind,
  type HomebrewOf,
  type Post,
} from '../api'
import { imageVariant } from '../api/media'
import { Img } from '../media'
import { addToTracker } from '../tools/trackerBridge'
import { UserLink } from '../users/UserLink'
import { CreateList, CreateMenu } from './CreateMenu'
import { HbSlot, type CardActions } from './browse'
import { worldStats } from './browseText'
import { HotCarousel } from './HotCarousel'
import { HbRows, SaveButton } from './rows'
import { PostComposer, PostItem, ShareDialog, confirmDeletePost } from './posts'
import { homebrewLink, toCreature } from './model'
import { PublishDialog } from './publish'
import { Workbench } from './Workbench'

export type { CardActions } from './browse'

type Scope = 'community' | 'mine'
type View = 'rows' | 'grid'
type SectionId = 'feed' | HomebrewKind
type Status = 'all' | 'draft' | 'pub'
const KINDS: { id: HomebrewKind; label: string }[] = [
  { id: 'setting', label: 'Миры' },
  { id: 'book', label: 'Приключения' },
  { id: 'quest', label: 'Задания' },
  { id: 'subclass', label: 'Классы' },
  { id: 'race', label: 'Народы' },
  { id: 'creature', label: 'Бестиарий' },
  { id: 'spell', label: 'Заклинания' },
  { id: 'item', label: 'Предметы' },
  { id: 'feat', label: 'Черты' },
  { id: 'background', label: 'Предыстории' },
]
const KIND_IDS = new Set<string>(KINDS.map((k) => k.id))
const labelOf = (id: SectionId) => KINDS.find((k) => k.id === id)?.label ?? 'Лента'
const kindsOf = (s: SectionId): HomebrewKind[] | undefined => (s === 'feed' ? undefined : [s])

const NO_API = 'Сервер ещё не обновлён — раздел заработает после выкладки.'
const errorText = (e: unknown) =>
  e instanceof ApiError && (e.status === 404 || e.status === 405) ? NO_API : e instanceof Error ? e.message : 'Не удалось загрузить'

const FEED_PAGE = 24
const UNDO_MS = 5000
const LAST_SECTION = 'vantage.community.section'

interface Toast {
  text: string
  undo?: () => void
}

/** /feed — лента сообщества и разделы опубликованного */
export function FeedPage() {
  return <HomebrewPage scope="community" />
}

/** Старые адреса ленты: /homebrew?s=…, ?sort=, ?view=, ?tag= — теперь /feed */
const FEED_PARAMS = ['s', 'kind', 'sort', 'view', 'tag', 'from']

/** /homebrew — Мастерская: только своё. Лента — отдельная страница /feed */
export default function WorkshopPage() {
  const { user, ready } = useAuth()
  const [params] = useSearchParams()
  const tab = params.get('tab')
  if (tab !== 'mine' && tab !== 'published' && FEED_PARAMS.some((k) => params.has(k))) return <Navigate to={`/feed?${params}`} replace />
  if (!ready) return null
  if (!user)
    return (
      <section className="hb-page cmty is-work">
        <h1 className="cmty-title">Мастерская</h1>
        <p className="cmty-empty">
          <Link to="/login">Войдите</Link>, чтобы собирать своих монстров, предметы, книги и миры.
        </p>
      </section>
    )
  return <HomebrewPage scope="mine" />
}

function HomebrewPage({ scope }: { scope: Scope }) {
  const { ready } = useAuth()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab')
  // старые ссылки: ?kind=creature, ?s=hero, ?s=all
  const raw = params.get('s') === 'hero' ? 'subclass' : (params.get('s') ?? params.get('kind'))
  const section: SectionId = raw && KIND_IDS.has(raw) ? (raw as SectionId) : 'feed'
  const view: View = params.get('view') === 'grid' ? 'grid' : 'rows'
  const st = params.get('st')
  const status: Status = tab === 'published' || params.get('pub') === '1' || st === 'pub' ? 'pub' : st === 'draft' ? 'draft' : 'all'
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
  const pick = (s: SectionId) => setParam({ s: s === 'feed' ? null : s, from: null, tag: null })
  const posts = !mineScope(scope) && section === 'feed'

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), toast.undo ? UNDO_MS : 2600)
    return () => window.clearTimeout(t)
  }, [toast])

  if (!ready) return null
  const mine = mineScope(scope)

  return (
    <section className={`hb-page cmty${mine ? ' is-work' : ''}`}>
      <h1 className="cmty-sr">{mine ? 'Мастерская' : 'Сообщество'}</h1>
      <div className="cmty-main">
        <header className="cmty-bar">
          {mine ? (
            <div className="cmty-switch">
              <span className="cmty-title">Мастерская</span>
              <PickMenu
                label={section === 'feed' ? 'Всё' : labelOf(section)}
                on
                options={[{ id: 'feed', label: 'Всё' }, ...KINDS]}
                value={section}
                onPick={pick}
              />
            </div>
          ) : (
            <SectionSwitch section={section} onPick={pick} />
          )}
          <span className="cmty-bar-end">
            {mine ? (
              <span className="cmty-sort" role="radiogroup" aria-label="Состояние" data-tour="ws-status">
                {(
                  [
                    ['all', 'Все'],
                    ['draft', 'Черновики'],
                    ['pub', 'Опубликованные'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={status === id}
                    className={status === id ? 'is-on' : undefined}
                    onClick={() => setParam({ st: id === 'all' ? null : id, pub: null, tab: null })}
                  >
                    {label}
                  </button>
                ))}
              </span>
            ) : (
              <span className="cmty-sort" role="radiogroup" aria-label="Порядок">
                <button
                  type="button"
                  role="radio"
                  aria-checked={sort === 'new'}
                  className={sort === 'new' ? 'is-on' : undefined}
                  onClick={() => setParam({ sort: null })}
                >
                  Свежее
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={sort === 'top'}
                  className={sort === 'top' ? 'is-on' : undefined}
                  onClick={() => setParam({ sort: 'top' })}
                >
                  Популярное
                </button>
              </span>
            )}
            {!posts && <SearchToggle q={q} onChange={setQ} />}
            {!mine && !posts && (
              <span className="cmty-view" role="radiogroup" aria-label="Вид">
                <button
                  type="button"
                  role="radio"
                  aria-checked={view === 'rows'}
                  className={view === 'rows' ? 'is-on' : undefined}
                  onClick={() => setParam({ view: null })}
                  title="Постами"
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
            )}
            {mine && (
              <>
                <CreateMenu />
                <Link to="/feed" className="cmty-btn is-quiet">
                  Лента
                </Link>
              </>
            )}
          </span>
        </header>

        {!mine && !q.trim() && <HotCarousel kinds={kindsOf(section)} className="cmty-hot" />}

        {mine ? (
          <MyLibrary q={q} section={section} status={status} onToast={setToast} />
        ) : posts ? (
          <PostsFeed sort={sort} onToast={setToast} />
        ) : (
          <CommunityView q={q} section={section} view={view} sort={sort} onToast={setToast} />
        )}
      </div>

      {!mine && <Aside />}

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

const mineScope = (s: Scope) => s === 'mine'

/* ---------- шапка: «Лента» и раздел с шевроном ---------- */

function storedSection(): HomebrewKind {
  try {
    const v = localStorage.getItem(LAST_SECTION)
    if (v && KIND_IDS.has(v)) return v as HomebrewKind
  } catch {
    /* хранилище недоступно */
  }
  return 'book'
}

function SectionSwitch({ section, onPick }: { section: SectionId; onPick: (s: SectionId) => void }) {
  const [last, setLast] = useState<HomebrewKind>(storedSection)
  useEffect(() => {
    if (section === 'feed') return
    setLast(section)
    try {
      localStorage.setItem(LAST_SECTION, section)
    } catch {
      /* не запомнили — не беда */
    }
  }, [section])
  const cur = section === 'feed' ? last : section
  return (
    <nav className="cmty-switch" aria-label="Раздел">
      <button
        type="button"
        className={`cmty-switch-btn${section === 'feed' ? ' is-on' : ''}`}
        aria-current={section === 'feed' ? 'page' : undefined}
        onClick={() => onPick('feed')}
      >
        Лента
      </button>
      <PickMenu label={labelOf(cur)} on={section !== 'feed'} onLabel={() => onPick(cur)} options={KINDS} value={section} onPick={onPick} />
    </nav>
  )
}

/** Слово-переключатель с шевроном: по слову — перейти, по шеврону — выбрать другое */
function PickMenu({
  label,
  on,
  onLabel,
  options,
  value,
  onPick,
}: {
  label: string
  on: boolean
  onLabel?: () => void
  options: { id: SectionId; label: string }[]
  value: SectionId
  onPick: (s: SectionId) => void
}) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])
  return (
    <span className={`cmty-pick${open ? ' is-open' : ''}`} ref={box}>
      <button
        type="button"
        className={`cmty-switch-btn${on ? ' is-on' : ''}`}
        aria-current={on ? 'page' : undefined}
        onClick={() => (onLabel && !on ? onLabel() : setOpen((v) => !v))}
      >
        {label}
      </button>
      <button type="button" className="cmty-pick-chev" aria-haspopup="menu" aria-expanded={open} aria-label="Другой раздел" onClick={() => setOpen((v) => !v)}>
        <ChevronDown aria-hidden="true" />
      </button>
      {open && (
        <span className="cmty-pick-list" role="menu">
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              role="menuitemradio"
              aria-checked={value === o.id}
              className={value === o.id ? 'is-on' : undefined}
              onClick={() => {
                setOpen(false)
                onPick(o.id)
              }}
            >
              {o.label}
            </button>
          ))}
        </span>
      )}
    </span>
  )
}

/** Поиск — значком; по клику раскрывается в поле */
function SearchToggle({ q, onChange }: { q: string; onChange: (q: string) => void }) {
  const [open, setOpen] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (open) input.current?.focus()
  }, [open])
  if (!open && !q)
    return (
      <button type="button" className="cmty-icon" onClick={() => setOpen(true)} aria-label="Поиск" title="Поиск">
        <Search aria-hidden="true" />
      </button>
    )
  return (
    <label className="cmty-search">
      <Search aria-hidden="true" />
      <input
        ref={input}
        value={q}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => !q && setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            onChange('')
            setOpen(false)
          }
        }}
        placeholder="Поиск по названию"
        aria-label="Поиск по названию"
      />
      {q && (
        <button
          type="button"
          onClick={() => {
            onChange('')
            setOpen(false)
          }}
          aria-label="Очистить поиск"
        >
          <X aria-hidden="true" />
        </button>
      )}
    </label>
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

function MyLibrary({ q, section, status, onToast }: { q: string; section: SectionId; status: Status; onToast: (t: Toast) => void }) {
  const { user } = useAuth()
  const [items, setItems] = useState<Homebrew[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [publishing, setPublishing] = useState<Homebrew | null>(null)
  const [sharing, setSharing] = useState<Homebrew | null>(null)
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
      (h) =>
        (section === 'feed' || h.kind === section) &&
        (status === 'all' || (status === 'pub') === (h.visibility === 'public')) &&
        (!needle || h.name.toLowerCase().includes(needle)),
    )
  }, [items, status, q, section])

  const replace = (next: Homebrew) =>
    setItems(
      (list) =>
        list?.map((h) => (h.id === next.id ? ({ ...next, data: { ...h.data, name: next.data.name, image: next.data.image ?? null } } as Homebrew) : h)) ?? null,
    )

  const actions: CardActions = {
    onTracker: track.onTracker,
    onPublish: (h) => setPublishing(h),
    onShare: (h) => setSharing(h),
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
        <CreateList autoFocus />
      </div>
    )

  return (
    <>
      {!shown.length ? (
        <p className="cmty-empty">{q.trim() ? `По запросу «${q.trim()}» ничего нет.` : 'Здесь пока пусто.'}</p>
      ) : (
        <Workbench items={shown} actions={actions} />
      )}
      {sharing && <ShareDialog h={sharing} onClose={() => setSharing(null)} onDone={() => onToast({ text: 'Пост в ленте' })} />}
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

/** Раздел: опубликованные записи одного вида */
function CommunityView({
  q,
  section,
  view,
  sort,
  onToast,
}: {
  q: string
  section: SectionId
  view: View
  sort: HomebrewFeedSort
  onToast: (t: Toast) => void
}) {
  const [items, setItems] = useState<Homebrew[] | null>(null)
  const [more, setMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const req = useRef(0)
  const actions = useTakeAndTrack(onToast)
  const kinds = kindsOf(section)

  const load = async (skip: number) => {
    const id = ++req.current
    setLoading(true)
    setError(null)
    if (!skip) setItems(null)
    try {
      const r = await homebrewFeed({ kind: kinds, q: q.trim() || undefined, sort, skip, limit: FEED_PAGE })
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
  }, [q, section, sort])

  return (
    <>
      {error ? (
        <Failed text={error} />
      ) : items && !items.length && !loading ? (
        <p className="cmty-empty">{q.trim() ? 'Ничего не нашлось.' : 'Пока никто ничего не опубликовал.'}</p>
      ) : items?.length ? (
        view === 'grid' ? (
          <Grid items={items} actions={actions} />
        ) : (
          <HbRows items={items} actions={actions} author />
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

/** Лента: посты мастеров, сверху — поле нового поста */
function PostsFeed({ sort, onToast }: { sort: HomebrewFeedSort; onToast: (t: Toast) => void }) {
  const [items, setItems] = useState<Post[] | null>(null)
  const [more, setMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const req = useRef(0)

  const load = async (skip: number) => {
    const id = ++req.current
    setLoading(true)
    setError(null)
    if (!skip) setItems(null)
    try {
      const r = await listPosts({ sort, skip, limit: FEED_PAGE })
      if (id !== req.current) return
      setItems((prev) => (skip ? [...(prev ?? []), ...r.items] : r.items))
      setMore(r.has_more)
    } catch (e) {
      if (id === req.current) setError(errorText(e))
    } finally {
      if (id === req.current) setLoading(false)
    }
  }

  useEffect(() => {
    void load(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sort])

  const remove = async (p: Post) => {
    try {
      if (await confirmDeletePost(p)) setItems((list) => list?.filter((x) => x.id !== p.id) ?? null)
    } catch (e) {
      onToast({ text: errorText(e) })
    }
  }

  return (
    <>
      <PostComposer onPosted={(p) => setItems((list) => [p, ...(list ?? [])])} />
      {error ? (
        <Failed text={error} />
      ) : items && !items.length && !loading ? (
        <p className="cmty-empty">Постов пока нет.</p>
      ) : items?.length ? (
        <ol className="posts">
          {items.map((p) => (
            <li key={p.id}>
              <PostItem
                p={p}
                onDelete={(x) => void remove(x)}
                onChange={(next) => setItems((list) => list?.map((x) => (x.id === next.id ? next : x)) ?? null)}
              />
            </li>
          ))}
        </ol>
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

function Aside() {
  const { user } = useAuth()
  const week = useWeek()
  return (
    <aside className="cmty-side">
      <div className="cmty-me">
        {user ? (
          <>
            <CreateMenu />
            <Link to="/homebrew" className="cmty-btn">
              Мастерская
            </Link>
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
                  <span className="hex-ava" aria-hidden="true">
                    {a.avatar ? <Img src={imageVariant(a.avatar, 'low')} alt="" /> : <b>{a.name.charAt(0).toUpperCase()}</b>}
                  </span>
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
        <span className="wotw-likes" title="Нравится">
          <Heart aria-hidden="true" /> <b>{h.likes ?? 0}</b>
        </span>
        <SaveButton h={h} />
      </div>
    </section>
  )
}
