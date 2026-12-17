/**
 * Оценки и обсуждение под записью каталога. Сверху — средняя оценка,
 * раскладка по звёздам и своя оценка (наведение подсвечивает, клик ставит);
 * ниже — поле комментария и ветки: первые три ответа, остальные по кнопке.
 * Гость читает всё, а вместо действий видит «Войдите».
 */
import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { MessageSquare, Star, X } from 'lucide-react'
import { ApiError } from '../api'
import { useAuth } from '../auth/AuthContext'
import { getReviews, postComment, rate, unrate, type RatingSummary, type ReviewComment, type ReviewEntity, type Reviews } from './api'
import { countLabel } from '../lib/plural'
import { PAGE, errText } from './reviewText'
import { Stars } from './Stars'
import { Avatar, Composer } from './CommentParts'
import { CommentItem } from './CommentItem'

export { RatingMark, Stars } from './Stars'

/** ``ratings={false}`` — только обсуждение, без звёзд (записи сообщества) */
export function ReviewsPanel({ entity, id, title, ratings = true }: { entity: ReviewEntity; id: string; title?: string; ratings?: boolean }) {
  title ??= ratings ? 'Оценки и обсуждение' : 'Обсуждение'
  const { user } = useAuth()
  const location = useLocation()
  const loginHref = `/login?next=${encodeURIComponent(location.pathname + location.search)}`
  const isAdmin = user?.role === 'admin'
  const [data, setData] = useState<Reviews | null>(null)
  const [sort, setSort] = useState<'new' | 'top'>('new')
  const [shown, setShown] = useState(PAGE)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [off, setOff] = useState(false)
  // все ответы раскрытых веток
  const [threads, setThreads] = useState<Record<string, ReviewComment[]>>({})

  const load = useCallback(
    async (limit = shown) => {
      try {
        const r = await getReviews(entity, id, { sort, limit: Math.min(100, limit) })
        setData(r)
        setOff(false)
      } catch (e) {
        if (e instanceof ApiError && (e.status === 404 || e.status === 405)) setOff(true)
        else setError(errText(e))
      }
    },
    [entity, id, sort, shown],
  )
  useEffect(() => {
    setThreads({})
    void load()
    // только при смене записи или сортировки
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entity, id, sort])

  const run = async <T,>(fn: () => Promise<T>): Promise<T | null> => {
    setBusy(true)
    setError(null)
    try {
      return await fn()
    } catch (e) {
      setError(errText(e))
      return null
    } finally {
      setBusy(false)
    }
  }
  const setSummary = (summary: RatingSummary) => setData((d) => (d ? { ...d, summary } : d))
  const reloadThread = async (cid: string) => {
    if (!threads[cid]) return
    const r = await getReviews(entity, id, { reply_to: cid, limit: 100 }).catch(() => null)
    if (r) setThreads((t) => ({ ...t, [cid]: r.items }))
  }
  const after = async (threadId?: string | null) => {
    await load()
    if (threadId) await reloadThread(threadId)
  }

  if (off) return null
  const s = data?.summary
  const maxBar = Math.max(1, ...Object.values(s?.histogram ?? { 1: 0 }))

  return (
    <section className="rv" aria-label={title}>
      <h2 className="detail-subtitle gold-text rv-title">
        <MessageSquare aria-hidden="true" /> {title}
      </h2>

      {ratings && (
        <div className="rv-summary">
          <div className="rv-avg">
            <b>{s?.average != null ? s.average.toFixed(1) : '—'}</b>
            <Stars value={s?.average ?? 0} size="md" />
            <i>{s?.count ? countLabel(s.count, ['оценка', 'оценки', 'оценок']) : 'оценок пока нет'}</i>
          </div>
          <ul className="rv-hist" aria-label="Распределение оценок">
            {[5, 4, 3, 2, 1].map((n) => {
              const c = s?.histogram?.[String(n) as '1'] ?? 0
              return (
                <li key={n}>
                  <span>{n}</span>
                  <Star aria-hidden="true" />
                  <span className="rv-bar">
                    <span style={{ width: `${(c / maxBar) * 100}%` }} />
                  </span>
                  <i>{c}</i>
                </li>
              )
            })}
          </ul>
          <div className="rv-mine">
            {user ? (
              <>
                <span className="rv-mine-label">{s?.mine ? 'Ваша оценка' : 'Оцените'}</span>
                <Stars value={s?.mine ?? null} size="lg" label="Ваша оценка" onPick={(v) => void run(() => rate(entity, id, v)).then((r) => r && setSummary(r))} />
                {s?.mine != null && (
                  <button type="button" className="rv-link" disabled={busy} onClick={() => void run(() => unrate(entity, id)).then((r) => r && setSummary(r))}>
                    убрать оценку
                  </button>
                )}
              </>
            ) : (
              <Link to={loginHref} className="rv-link">
                Войдите, чтобы оценить
              </Link>
            )}
          </div>
        </div>
      )}

      {user ? (
        <div className="rv-new">
          <Avatar user={{ id: user.id, nickname: user.nickname ?? null, display_name: user.display_name || user.nickname || 'Вы', avatar_url: (user as { avatar_url?: string | null }).avatar_url ?? null }} />
          <Composer placeholder="Поделитесь впечатлением или вопросом…" busy={busy} onSubmit={async (t) => !!(await run(() => postComment(entity, id, t)).then(async (c) => (c ? (await after(), c) : null)))} />
        </div>
      ) : (
        <p className="rv-guest">
          <Link to={loginHref}>Войдите</Link>, чтобы написать комментарий.
        </p>
      )}
      {error && (
        <p className="rv-error" role="alert">
          {error}
          <button type="button" onClick={() => setError(null)} aria-label="Скрыть">
            <X aria-hidden="true" />
          </button>
        </p>
      )}

      {data && data.total > 0 && (
        <div className="rv-bar-top">
          <span>
            {countLabel(data.total, ['обсуждение', 'обсуждения', 'обсуждений'])}
          </span>
          <span className="rv-sort" role="radiogroup" aria-label="Порядок">
            <button type="button" role="radio" aria-checked={sort === 'new'} className={sort === 'new' ? 'is-on' : ''} onClick={() => setSort('new')}>
              Новые
            </button>
            <button type="button" role="radio" aria-checked={sort === 'top'} className={sort === 'top' ? 'is-on' : ''} onClick={() => setSort('top')}>
              Лучшие
            </button>
          </span>
        </div>
      )}

      <ul className="rv-list">
        {(data?.items ?? []).map((c) => (
          <CommentItem
            key={c.id}
            c={c}
            entity={entity}
            entityId={id}
            canAct={!!user}
            isAdmin={isAdmin}
            loginHref={loginHref}
            run={run}
            onChanged={(threadId) => void after(threadId)}
            thread={threads[c.id]}
            onOpenThread={async () => {
              const r = await getReviews(entity, id, { reply_to: c.id, limit: 100 }).catch((e) => (setError(errText(e)), null))
              if (r) setThreads((t) => ({ ...t, [c.id]: r.items }))
            }}
          />
        ))}
      </ul>
      {data && data.items.length < data.total && (
        <button
          type="button"
          className="rv-more"
          onClick={() => {
            const next = shown + PAGE
            setShown(next)
            void load(next)
          }}
        >
          Ещё комментарии ({data.total - data.items.length})
        </button>
      )}
      {data && data.total === 0 && <p className="rv-empty">Обсуждения пока нет — будьте первым.</p>}
    </section>
  )
}
