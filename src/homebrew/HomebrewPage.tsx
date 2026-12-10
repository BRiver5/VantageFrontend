/**
 * Мастерская: /homebrew — свой контент мастера и лента сообщества.
 *
 * Мои — всё своё: монстры, предметы, заклинания, расы, подклассы, черты, предыстории, книги и миры.
 * Опубликованные — своё, что видят все. Сообщество — опубликованное всеми мастерами.
 * Создать — одна кнопка (и клавиша N); действия над записью — на карточке при наведении.
 * Вкладка, вид, тег и сортировка — в адресе (?tab=community&kind=creature&tag=нежить&sort=top).
 */
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Copy, FlaskConical, Globe, Link2, Loader2, Lock, LogIn, Pencil, Search, ServerCrash, Swords, Trash2, Undo2, X } from 'lucide-react'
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
import { imageVariant } from '../api/media'
import { Img } from '../media'
import { plural } from '../lib/plural'
import { FavoriteStar } from '../favorites/FavoriteStar'
import { addToTracker } from '../tools/trackerBridge'
import { CreateMenu } from './CreateMenu'
import { KIND_HINT, KIND_ICON } from './kinds'
import { HOMEBREW_KINDS, KIND_LABEL, homebrewLink, isHomebrewKind, newPath, subtitleOf, toCreature } from './model'
import { LikeButton, PublishDialog } from './publish'

type Tab = 'mine' | 'published' | 'community'
const TABS: { value: Tab; label: string }[] = [
  { value: 'mine', label: 'Мои' },
  { value: 'published', label: 'Опубликованные' },
  { value: 'community', label: 'Сообщество' },
]
const isTab = (v: string | null): v is Tab => v === 'mine' || v === 'published' || v === 'community'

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
  const tab: Tab = user ? (isTab(tabParam) ? tabParam : 'mine') : 'community'
  const kindParam = params.get('kind')
  const kind: HomebrewKind | null = isHomebrewKind(kindParam) ? kindParam : null
  const tag = params.get('tag') || null
  const sort: HomebrewFeedSort = params.get('sort') === 'top' ? 'top' : 'new'
  const [q, setQ] = useState('')
  const [toast, setToast] = useState<Toast | null>(null)

  const setParam = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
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

  return (
    <section className="hb-page hb-workshop">
      <header className="ws-head">
        <div className="ws-head-text">
          <h1 className="ws-title gold-text">Мастерская</h1>
          <p className="ws-sub">Свои монстры, предметы, книги и миры — для стола, героев и сообщества</p>
        </div>
        <div className="ws-head-actions">
          <label className="ws-search">
            <Search aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tab === 'community' ? 'Найти в сообществе' : 'Найти у себя'} aria-label="Поиск по названию" />
            {q && (
              <button type="button" className="ws-search-clear" onClick={() => setQ('')} aria-label="Очистить поиск">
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
      </header>

      {user && (
        <nav className="ws-tabs" role="tablist" aria-label="Что показать" data-tour="ws-tabs">
          {TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={tab === t.value}
              className={tab === t.value ? 'is-on' : undefined}
              onClick={() => setParam({ tab: t.value === 'mine' ? null : t.value, tag: null })}
            >
              {t.value === 'community' && <Globe aria-hidden="true" />}
              {t.label}
            </button>
          ))}
        </nav>
      )}

      {tab === 'community' ? (
        <CommunityFeed q={q} kind={kind} tag={tag} sort={sort} setParam={setParam} onToast={setToast} />
      ) : (
        <MyLibrary q={q} kind={kind} published={tab === 'published'} setParam={setParam} onToast={setToast} />
      )}

      {toast && (
        <div className="ws-toast" role="status">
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

/* ---------- фильтр видов: иконки со счётчиками ---------- */

function KindFilter({ kinds, counts, kind, onPick }: { kinds: HomebrewKind[]; counts?: Partial<Record<HomebrewKind, number>>; kind: HomebrewKind | null; onPick: (k: HomebrewKind | null) => void }) {
  if (kinds.length < 2 && !kind) return null
  return (
    <div className="ws-kinds" role="group" aria-label="Вид записей">
      <button type="button" className={!kind ? 'is-on' : undefined} aria-pressed={!kind} onClick={() => onPick(null)}>
        Всё
      </button>
      {kinds.map((k) => {
        const Icon = KIND_ICON[k]
        return (
          <button
            key={k}
            type="button"
            className={`is-${k}${kind === k ? ' is-on' : ''}`}
            aria-pressed={kind === k}
            onClick={() => onPick(kind === k ? null : k)}
            title={KIND_LABEL[k].many}
            aria-label={KIND_LABEL[k].many}
          >
            <Icon aria-hidden="true" />
            {counts?.[k] != null && <small>{counts[k]}</small>}
            <span className="ws-kinds-label">{KIND_LABEL[k].many}</span>
          </button>
        )
      })}
    </div>
  )
}

/* ---------- моё ---------- */

function MyLibrary({
  q,
  kind,
  published,
  setParam,
  onToast,
}: {
  q: string
  kind: HomebrewKind | null
  published: boolean
  setParam: (p: Record<string, string | null>) => void
  onToast: (t: Toast) => void
}) {
  const { user } = useAuth()
  const [items, setItems] = useState<Homebrew[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [publishing, setPublishing] = useState<Homebrew | null>(null)
  const pendingDelete = useRef(new Map<string, number>())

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

  const base = useMemo(() => (items ?? []).filter((h) => !published || h.visibility === 'public'), [items, published])
  const counts = useMemo(() => {
    const c: Partial<Record<HomebrewKind, number>> = {}
    for (const h of base) c[h.kind] = (c[h.kind] ?? 0) + 1
    return c
  }, [base])
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return base.filter((h) => (!kind || h.kind === kind) && (!needle || h.name.toLowerCase().includes(needle)))
  }, [base, kind, q])

  const replace = (next: Homebrew) => setItems((list) => list?.map((h) => (h.id === next.id ? { ...next, data: { ...h.data, ...pickCard(next) } } as Homebrew : h)) ?? null)

  const actions: CardActions = {
    onPublish: (h) => setPublishing(h),
    onUnpublish: async (h) => {
      try {
        replace(await updateHomebrew(h.id, { visibility: 'private' }))
        onToast({
          text: `«${h.name}» снята с публикации`,
          undo: () => void updateHomebrew(h.id, { visibility: 'public' }).then(replace),
        })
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
    onTracker: async (h) => {
      try {
        const full = await getHomebrew(h.id)
        if (full.kind === 'creature') addToTracker([toCreature(full.id, full.data)])
        onToast({ text: `«${h.name}» в трекере инициативы` })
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

  const kinds = HOMEBREW_KINDS.filter((k) => counts[k])
  return (
    <>
      <div className="ws-bar">
        <KindFilter kinds={kinds} counts={counts} kind={kind} onPick={(k) => setParam({ kind: k })} />
        <span className="ws-count">
          {shown.length} {plural(shown.length, ['запись', 'записи', 'записей'])}
        </span>
      </div>
      {!shown.length ? (
        <div className="it-empty">
          <FlaskConical aria-hidden="true" />
          <p>
            {q.trim()
              ? `По запросу «${q.trim()}» ничего не нашлось.`
              : published
                ? 'Опубликованного пока нет. Откройте запись и выберите «Опубликовано» — её увидят все мастера.'
                : 'Здесь пусто.'}
          </p>
          {kind && !q.trim() && (
            <Link to={newPath(kind)} className="cs-btn">
              {KIND_LABEL[kind].new}
            </Link>
          )}
        </div>
      ) : (
        <ul className="ws-grid">
          {shown.map((h) => (
            <li key={h.id}>
              <HomebrewCard h={h} actions={actions} />
            </li>
          ))}
        </ul>
      )}
      {publishing && (
        <PublishDialog
          h={publishing}
          onClose={() => setPublishing(null)}
          onDone={(next) => {
            replace(next)
            onToast({ text: `«${next.name}» опубликована — она в ленте «Сообщество»` })
          }}
        />
      )}
    </>
  )
}

/** Ответ правки отдаёт данные целиком — в списке держим только поля карточки */
const pickCard = (h: Homebrew) => ({ name: h.data.name, image: h.data.image ?? null })

/* ---------- быстрый старт: пустая Мастерская ---------- */

const START: { kind: HomebrewKind; title: string; text: string }[] = [
  { kind: 'creature', title: 'Монстр', text: 'Статблок за пару минут — и сразу в трекер инициативы' },
  { kind: 'item', title: 'Предмет', text: 'Артефакт с историей, который найдут ваши игроки' },
  { kind: 'book', title: 'Книга', text: 'Своё приключение: главы, а в них — ваши монстры и добыча' },
]

function QuickStart() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<HomebrewKind>('creature')
  return (
    <div className="ws-start">
      <h2 className="ws-start-title">С чего начнём?</h2>
      <form
        className="ws-start-form"
        onSubmit={(e) => {
          e.preventDefault()
          navigate(newPath(kind, name))
        }}
      >
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Болотный тролль, Кольцо тишины, Тени Невервинтера…" aria-label="Название" autoFocus />
        <div className="ws-start-kinds" role="radiogroup" aria-label="Что это">
          {HOMEBREW_KINDS.map((k) => {
            const Icon = KIND_ICON[k]
            return (
              <button key={k} type="button" role="radio" aria-checked={kind === k} className={kind === k ? 'is-on' : undefined} onClick={() => setKind(k)} title={KIND_HINT[k]}>
                <Icon aria-hidden="true" /> {KIND_LABEL[k].one}
              </button>
            )
          })}
        </div>
        <button type="submit" className="cs-btn">
          Создать ⏎
        </button>
      </form>
      <ul className="ws-start-tiles">
        {START.map((s) => {
          const Icon = KIND_ICON[s.kind]
          return (
            <li key={s.kind}>
              <Link to={newPath(s.kind)} className={`ws-start-tile is-${s.kind}`}>
                <Icon aria-hidden="true" />
                <b>{s.title}</b>
                <span>{s.text}</span>
              </Link>
            </li>
          )
        })}
      </ul>
      <p className="ws-start-note">
        Монстра можно выставить в трекер, расу и черту — выбрать в конструкторе героя, а опубликованное увидят все мастера.{' '}
        <Link to="/homebrew?tab=community">Посмотреть, что делают другие →</Link>
      </p>
    </div>
  )
}

/* ---------- сообщество ---------- */

function CommunityFeed({
  q,
  kind,
  tag,
  sort,
  setParam,
  onToast,
}: {
  q: string
  kind: HomebrewKind | null
  tag: string | null
  sort: HomebrewFeedSort
  setParam: (p: Record<string, string | null>) => void
  onToast: (t: Toast) => void
}) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [items, setItems] = useState<Homebrew[] | null>(null)
  const [more, setMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const req = useRef(0)

  const load = async (skip: number) => {
    const id = ++req.current
    setLoading(true)
    setError(null)
    try {
      const r = await homebrewFeed({ kind: kind ?? undefined, q: q.trim() || undefined, tag: tag ?? undefined, sort, skip, limit: FEED_PAGE })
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
  }, [q, kind, tag, sort])

  const actions: CardActions = {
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

  return (
    <>
      <div className="ws-bar">
        <KindFilter kinds={HOMEBREW_KINDS} kind={kind} onPick={(k) => setParam({ kind: k })} />
        <div className="ws-sort" role="group" aria-label="Порядок">
          <button type="button" className={sort === 'new' ? 'is-on' : undefined} aria-pressed={sort === 'new'} onClick={() => setParam({ sort: null })}>
            Новые
          </button>
          <button type="button" className={sort === 'top' ? 'is-on' : undefined} aria-pressed={sort === 'top'} onClick={() => setParam({ sort: 'top' })}>
            Популярные
          </button>
        </div>
      </div>
      {tag && (
        <p className="ws-tagline">
          Тег{' '}
          <button type="button" className="hb-tag is-on" onClick={() => setParam({ tag: null })} title="Убрать фильтр">
            #{tag} <X aria-hidden="true" />
          </button>
        </p>
      )}
      {error && (
        <div className="it-empty hb-error" role="alert">
          <ServerCrash aria-hidden="true" />
          <p>{error}</p>
        </div>
      )}
      {items && !items.length && !loading && !error && (
        <div className="it-empty">
          <Globe aria-hidden="true" />
          <p>{q.trim() || kind || tag ? 'Ничего не нашлось — попробуйте другой запрос.' : 'В сообществе пока тихо. Опубликуйте что-нибудь первым!'}</p>
        </div>
      )}
      {!!items?.length && (
        <ul className="ws-grid">
          {items.map((h) => (
            <li key={h.id}>
              <HomebrewCard h={h} actions={actions} community />
            </li>
          ))}
        </ul>
      )}
      {loading && (
        <p className="it-note ws-loading">
          <Loader2 className="it-spin" aria-hidden="true" /> Листаем ленту…
        </p>
      )}
      {more && !loading && (
        <button type="button" className="it-btn ws-more" onClick={() => void load(items?.length ?? 0)}>
          Показать ещё
        </button>
      )}
    </>
  )
}

/* ---------- карточка ---------- */

export interface CardActions {
  onPublish?: (h: Homebrew) => void
  onUnpublish?: (h: Homebrew) => void
  onLink?: (h: Homebrew) => void
  onDuplicate?: (h: Homebrew) => void
  onTracker?: (h: Homebrew) => void
  onDelete?: (h: Homebrew) => void
  onTake?: (h: Homebrew) => void
}

const VISIBILITY_ICON = { private: Lock, link: Link2, public: Globe } as const
const VISIBILITY_LABEL = { private: 'черновик', link: 'по ссылке', public: 'опубликовано' } as const

/**
 * Карточка записи: арт крупно, название поверх. В «Моих» при наведении — править, опубликовать,
 * ссылка, копия, трекер, удалить; в ленте — автор, «нравится», «забрать себе».
 */
export function HomebrewCard({ h, showVisibility = true, actions, community }: { h: Homebrew; showVisibility?: boolean; actions?: CardActions; community?: boolean }) {
  const navigate = useNavigate()
  const Icon = KIND_ICON[h.kind]
  const image = h.data.image ?? null
  const subtitle = subtitleOf(h)
  const VisIcon = VISIBILITY_ICON[h.visibility] ?? Lock
  const act = (fn?: (h: Homebrew) => void) => (e: MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    fn?.(h)
  }
  const wide = h.kind === 'setting'
  return (
    <Link to={`/homebrew/${h.id}`} className={`ws-card is-${h.kind}${image ? ' has-art' : ''}${wide ? ' is-wide' : ''}${h.hidden ? ' is-hidden' : ''}`}>
      <span className="ws-card-art" aria-hidden="true">
        {image ? <Img src={imageVariant(image, 'medium')} alt="" loading="lazy" /> : <Icon />}
      </span>
      <span className="ws-card-body">
        <span className="ws-card-kind">
          <Icon aria-hidden="true" /> {KIND_LABEL[h.kind].one}
          {showVisibility && !community && h.visibility !== 'private' && (
            <span className={`ws-card-vis is-${h.visibility}`} title={VISIBILITY_LABEL[h.visibility]}>
              <VisIcon aria-hidden="true" />
            </span>
          )}
        </span>
        <b className="ws-card-name">{h.name || 'Без названия'}</b>
        {subtitle && <span className="ws-card-sub">{subtitle}</span>}
        {community && h.summary && <span className="ws-card-summary">{h.summary}</span>}
        {community && (
          <span className="ws-card-author">
            {h.owner_avatar ? <Img className="ws-card-ava" src={imageVariant(h.owner_avatar, 'low')} alt="" /> : <span className="ws-card-ava is-blank" />}
            {h.owner_name}
          </span>
        )}
      </span>

      {h.visibility === 'public' && (community || (h.likes ?? 0) > 0) && (
        <span className="ws-card-like">
          <LikeButton h={h} compact />
        </span>
      )}
      {!community && <FavoriteStar compact className="ws-card-star" target={{ kind: 'homebrew', id: h.id, title: h.name, subtitle, image }} />}

      {actions && (
        <span className="ws-card-actions" role="group" aria-label="Действия">
          {!community && (
            <button type="button" onClick={(e) => (e.preventDefault(), e.stopPropagation(), navigate(`/homebrew/${h.id}/edit`))} title="Править" aria-label="Править">
              <Pencil aria-hidden="true" />
            </button>
          )}
          {actions.onPublish && h.visibility !== 'public' && (
            <button type="button" onClick={act(actions.onPublish)} title="Опубликовать" aria-label="Опубликовать">
              <Globe aria-hidden="true" />
            </button>
          )}
          {actions.onUnpublish && h.visibility === 'public' && (
            <button type="button" className="is-on" onClick={act(actions.onUnpublish)} title="Снять с публикации" aria-label="Снять с публикации">
              <Globe aria-hidden="true" />
            </button>
          )}
          {actions.onLink && (
            <button type="button" onClick={act(actions.onLink)} title={h.visibility === 'private' ? 'Открыть по ссылке и скопировать' : 'Скопировать ссылку'} aria-label="Ссылка">
              <Link2 aria-hidden="true" />
            </button>
          )}
          {actions.onTracker && h.kind === 'creature' && (
            <button type="button" onClick={act(actions.onTracker)} title="В трекер инициативы" aria-label="В трекер инициативы">
              <Swords aria-hidden="true" />
            </button>
          )}
          {actions.onDuplicate && (
            <button type="button" onClick={act(actions.onDuplicate)} title="Дублировать" aria-label="Дублировать">
              <Copy aria-hidden="true" />
            </button>
          )}
          {actions.onTake && (
            <button type="button" onClick={act(actions.onTake)} title="Забрать себе — копия в вашу Мастерскую" aria-label="Забрать себе">
              <Copy aria-hidden="true" />
            </button>
          )}
          {actions.onDelete && (
            <button type="button" className="is-danger" onClick={act(actions.onDelete)} title="Удалить" aria-label="Удалить">
              <Trash2 aria-hidden="true" />
            </button>
          )}
        </span>
      )}
    </Link>
  )
}
