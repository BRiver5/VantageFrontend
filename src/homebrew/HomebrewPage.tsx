/**
 * Сообщество: Лента (/feed) и Мастерская (/homebrew) — одна раскладка. Сверху два заголовка, поиск и
 * «Создать», слева список разделов. В Ленте «Посты» — посты мастеров и справа «Новое»; раздел или поиск —
 * сами опубликованные записи строками или плиткой. В Мастерской — последняя работа и таблица своих записей.
 * Раздел, вид и состояние — в адресе.
 */
import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { LayoutGrid, List, Undo2 } from 'lucide-react'

import { useAuth } from '../auth/AuthContext'
import { useDelayedEffect } from '../hooks/useDelayedEffect'
import { KIND_IDS, UNDO_MS, mineScope, type Scope, type SectionId, type Status, type Toast, type View } from './workshop/model'
import { CmtyHead, SectionNav } from './workshop/WorkshopHeader'
import { MyLibrary } from './workshop/MyLibrary'
import { CommunityView, PostsFeed } from './workshop/CommunityView'
import { Aside } from './workshop/Aside'
import { Button, Segmented, type TabOption } from '../ui/kit'

export type { CardActions } from './browse'

const VIEW_OPTIONS: TabOption<View>[] = [
  { value: 'rows', label: <List aria-hidden="true" />, title: 'Постами' },
  { value: 'grid', label: <LayoutGrid aria-hidden="true" />, title: 'Плиткой' },
]

/** /feed — лента сообщества и разделы опубликованного */
export function FeedPage() {
  return <HomebrewPage scope="community" />
}

/** Старые адреса ленты: /homebrew?kind=…, ?sort=, ?view=, ?tag= — теперь /feed. Раздел s есть и у Мастерской */
const FEED_PARAMS = ['kind', 'sort', 'view', 'tag', 'from']

/** /homebrew — Мастерская: только своё. Лента — отдельная страница /feed */
export default function WorkshopPage() {
  const { user, ready } = useAuth()
  const [params] = useSearchParams()
  const tab = params.get('tab')
  if (tab !== 'mine' && tab !== 'published' && FEED_PARAMS.some((k) => params.has(k))) return <Navigate to={`/feed?${params}`} replace />
  if (!ready) return null
  if (!user)
    return (
      <section className="hb-page cmty">
        <h1 className="cmty-sr">Мастерская</h1>
        <CmtyHead scope="mine" />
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
  const [q, setQ] = useState('')
  const [counts, setCounts] = useState<Partial<Record<SectionId, number>>>({})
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
  const mine = mineScope(scope)
  // поиск из «Постов» ищет по записям всех видов: по тексту постов сервер не ищет
  const posts = !mine && section === 'feed' && !q.trim()

  useDelayedEffect(toast?.undo ? UNDO_MS : 2600, [toast], () => {
    if (toast) setToast(null)
  })

  if (!ready) return null

  return (
    <section className="hb-page cmty">
      <h1 className="cmty-sr">{mine ? 'Мастерская' : 'Лента'}</h1>
      <CmtyHead scope={scope} q={q} onSearch={setQ} />
      <div className={`cmty-cols${posts ? '' : ' is-wide'}`}>
        <SectionNav first={mine ? 'Всё' : 'Посты'} section={section} counts={mine ? counts : undefined} onPick={pick} />
        <div className="cmty-main">
          {mine ? (
            <MyLibrary
              q={q}
              section={section}
              status={status}
              onStatus={(id) => setParam({ st: id === 'all' ? null : id, pub: null, tab: null })}
              onCounts={setCounts}
              onToast={setToast}
            />
          ) : posts ? (
            <PostsFeed onToast={setToast} />
          ) : (
            <>
              <Segmented
                className="cmty-view"
                label="Вид"
                value={view}
                options={VIEW_OPTIONS}
                onChange={(v) => setParam({ view: v === 'rows' ? null : v })}
              />
              <CommunityView q={q} section={section} view={view} onToast={setToast} />
            </>
          )}
        </div>
        {posts && <Aside />}
      </div>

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
