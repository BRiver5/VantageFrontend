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
import { Button, Segmented, buttonClass, type TabOption } from '../ui/kit'

export type { CardActions } from './browse'

const STATUS_OPTIONS: TabOption<Status>[] = [
  { value: 'all', label: 'Все' },
  { value: 'draft', label: 'Черновики' },
  { value: 'pub', label: 'Опубликованные' },
]
const SORT_OPTIONS: TabOption<HomebrewFeedSort>[] = [
  { value: 'new', label: 'Свежее' },
  { value: 'top', label: 'Популярное' },
]
const VIEW_OPTIONS: TabOption<View>[] = [
  { value: 'rows', label: <List aria-hidden="true" />, title: 'Постами' },
  { value: 'grid', label: <LayoutGrid aria-hidden="true" />, title: 'Плиткой' },
]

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
              <span className="cmty-sort" data-tour="ws-status">
                <Segmented
                  label="Состояние"
                  value={status}
                  options={STATUS_OPTIONS}
                  onChange={(id) => setParam({ st: id === 'all' ? null : id, pub: null, tab: null })}
                />
              </span>
            ) : (
              <Segmented
                className="cmty-sort"
                label="Порядок"
                value={sort}
                options={SORT_OPTIONS}
                onChange={(id) => setParam({ sort: id === 'new' ? null : id })}
              />
            )}
            {!posts && <SearchToggle q={q} onChange={setQ} />}
            {!mine && !posts && <Segmented label="Вид" value={view} options={VIEW_OPTIONS} onChange={(v) => setParam({ view: v === 'rows' ? null : v })} />}
            {mine && (
              <>
                <CreateMenu />
                <Link to="/feed" className={buttonClass({ variant: 'frame' })}>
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
            <Button
              variant="link"
              icon={<Undo2 aria-hidden="true" />}
              onClick={() => {
                toast.undo?.()
                setToast(null)
              }}
            >
              Отменить
            </Button>
          )}
        </div>
      )}
    </section>
  )
}
