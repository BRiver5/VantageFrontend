/**
 * Сообщество: /homebrew. Сверху два переключателя словами: «Лента» и последний выбранный раздел
 * с шевроном (остальные разделы — в списке). «Лента» — посты мастеров; раздел — сами опубликованные
 * записи этого вида строками или плиткой. Справа — «Создать», авторы недели и мир недели.
 * Мастерская (?tab=mine) — свой рабочий стол: таблица своих записей. Раздел, вид и сортировка — в адресе.
 */
import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { LayoutGrid, List, Undo2 } from 'lucide-react'

import { useAuth } from '../auth/AuthContext'
import type { HomebrewFeedSort } from '../api'
import { CreateMenu } from './CreateMenu'
import { HotCarousel } from './HotCarousel'
import { useDelayedEffect } from '../hooks/useDelayedEffect'
import { KINDS, KIND_IDS, UNDO_MS, kindsOf, labelOf, mineScope, type Scope, type SectionId, type Status, type Toast, type View } from './workshop/model'
import { PickMenu, SearchToggle, SectionSwitch } from './workshop/WorkshopHeader'
import { MyLibrary } from './workshop/MyLibrary'
import { CommunityView, PostsFeed } from './workshop/CommunityView'
import { Aside } from './workshop/Aside'

export type { CardActions } from './browse'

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

  useDelayedEffect(toast?.undo ? UNDO_MS : 2600, [toast], () => {
    if (toast) setToast(null)
  })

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
