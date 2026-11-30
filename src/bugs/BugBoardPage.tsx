/**
 * Баг-репорты (только админ): канбан-доска «Новые → В работе → Готово / Отклонено».
 * Карточки перетаскиваются между колонками и внутри колонки (место — поле order,
 * середина между соседями). Клик по карточке — панель с полным текстом, приоритетом,
 * заметкой и повторной отправкой в Telegram. ?bug=<id> открывает карточку по ссылке
 * из сообщения бота.
 */
import { useCallback, useEffect, useMemo, useState, type DragEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, Bug, ExternalLink, Image as ImageIcon, RefreshCw, Search, Send, Trash2, UserRound, X } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { deleteBug, getBugBoard, patchBug, resendBug, type BugPatch, type BugPriority, type BugReport, type BugStatus } from './api'

const COLUMNS: BugStatus[] = ['new', 'in_progress', 'done', 'rejected']
const STATUS_RU: Record<BugStatus, string> = { new: 'Новые', in_progress: 'В работе', done: 'Готово', rejected: 'Отклонено' }
const PRIORITY_RU: Record<BugPriority, string> = { high: 'Срочно', normal: 'Обычный', low: 'Не горит' }

const fmtDate = (iso: string) =>
  new Date(iso.endsWith('Z') ? iso : `${iso}Z`).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

const byOrder = (a: BugReport, b: BugReport) => a.order - b.order || b.created_at.localeCompare(a.created_at)

export default function BugBoardPage() {
  const { user } = useAuth()
  const [items, setItems] = useState<BugReport[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [priority, setPriority] = useState<BugPriority | ''>('')
  const [drag, setDrag] = useState<string | null>(null)
  const [drop, setDrop] = useState<{ status: BugStatus; before: string | null } | null>(null)
  const [params, setParams] = useSearchParams()
  const openId = params.get('bug')

  const load = useCallback(() => {
    setError(null)
    getBugBoard().then((r) => setItems(r.items), (e) => setError(e instanceof Error ? e.message : 'Не загрузилось'))
  }, [])
  const admin = user?.role === 'admin'
  useEffect(() => {
    if (admin) load()
  }, [admin, load])

  const update = useCallback(async (id: string, patch: BugPatch) => {
    setItems((list) => list?.map((b) => (b.id === id ? { ...b, ...patch } : b)) ?? list)
    try {
      const fresh = await patchBug(id, patch)
      setItems((list) => list?.map((b) => (b.id === id ? fresh : b)) ?? list)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не сохранилось')
      load()
    }
  }, [load])

  const visible = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    return (items ?? []).filter(
      (b) =>
        (!priority || b.priority === priority) &&
        words.every((w) => `#${b.number} ${b.title} ${b.text} ${b.user_name} ${b.contact} ${b.page_url}`.toLowerCase().includes(w)),
    )
  }, [items, query, priority])

  const columns = useMemo(() => {
    const out = new Map<BugStatus, BugReport[]>(COLUMNS.map((c) => [c, []]))
    for (const b of visible) out.get(b.status)?.push(b)
    for (const list of out.values()) list.sort(byOrder)
    return out
  }, [visible])

  if (!admin) return <p className="status-line">Раздел только для администраторов.</p>

  /** куда встать: перед карточкой `before` (null — в конец колонки) → order посередине между соседями */
  const place = (id: string, status: BugStatus, before: string | null) => {
    const list = (columns.get(status) ?? []).filter((b) => b.id !== id)
    const idx = before ? list.findIndex((b) => b.id === before) : list.length
    const at = idx < 0 ? list.length : idx
    const prev = list[at - 1]?.order
    const next = list[at]?.order
    const order = prev == null && next == null ? 0 : prev == null ? next! - 1 : next == null ? prev + 1 : (prev + next) / 2
    const cur = items?.find((b) => b.id === id)
    if (cur && cur.status === status && cur.order === order) return
    void update(id, { status, order })
  }

  const onDrop = (e: DragEvent, status: BugStatus) => {
    e.preventDefault()
    const id = drag ?? e.dataTransfer.getData('text/plain')
    if (id) place(id, status, drop?.status === status ? drop.before : null)
    setDrag(null)
    setDrop(null)
  }

  const opened = openId ? items?.find((b) => b.id === openId) ?? null : null
  const setOpen = (id: string | null) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p)
        if (id) n.set('bug', id)
        else n.delete('bug')
        return n
      },
      { replace: true },
    )

  return (
    <section className="bug-board-page">
      <Link to="/me" className="back-link">
        <ArrowLeft aria-hidden="true" /> в профиль
      </Link>
      <header className="bug-board-head">
        <div>
          <span className="setting-kicker">Админка</span>
          <h1 className="book-title gold-text">
            <Bug aria-hidden="true" /> Баг-репорты
          </h1>
        </div>
        <div className="bug-board-tools">
          <label className="bug-search">
            <Search aria-hidden="true" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Поиск: текст, автор, #номер" />
          </label>
          <select value={priority} onChange={(e) => setPriority(e.target.value as BugPriority | '')} aria-label="Приоритет">
            <option value="">Любой приоритет</option>
            {(Object.keys(PRIORITY_RU) as BugPriority[]).map((p) => (
              <option key={p} value={p}>
                {PRIORITY_RU[p]}
              </option>
            ))}
          </select>
          <button type="button" className="bug-btn" onClick={load} title="Обновить">
            <RefreshCw aria-hidden="true" />
          </button>
        </div>
      </header>

      {error && <p className="status-line is-error">{error}</p>}
      {!items && !error && <p className="status-line">Загружаем доску…</p>}

      {items && (
        <div className="bug-board">
          {COLUMNS.map((status) => {
            const list = columns.get(status) ?? []
            return (
              <section
                key={status}
                className={`bug-col is-${status}${drop?.status === status ? ' is-drop' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault()
                  if (drop?.status !== status || (e.target as HTMLElement).classList.contains('bug-col-list'))
                    setDrop({ status, before: drop?.status === status ? drop.before : null })
                }}
                onDrop={(e) => onDrop(e, status)}
              >
                <header>
                  <h2>{STATUS_RU[status]}</h2>
                  <span>{list.length}</span>
                </header>
                <ol className="bug-col-list">
                  {list.map((b) => (
                    <li
                      key={b.id}
                      className={`bug-card is-${b.priority}${drag === b.id ? ' is-dragging' : ''}${drop?.before === b.id ? ' is-drop-before' : ''}`}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', b.id)
                        e.dataTransfer.effectAllowed = 'move'
                        setDrag(b.id)
                      }}
                      onDragEnd={() => {
                        setDrag(null)
                        setDrop(null)
                      }}
                      onDragOver={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        const r = e.currentTarget.getBoundingClientRect()
                        const after = e.clientY > r.top + r.height / 2
                        const idx = list.findIndex((x) => x.id === b.id)
                        setDrop({ status, before: after ? list[idx + 1]?.id ?? null : b.id })
                      }}
                    >
                      <button type="button" onClick={() => setOpen(b.id)}>
                        <span className="bug-card-top">
                          <b>#{b.number}</b>
                          {b.priority !== 'normal' && <i className={`bug-prio is-${b.priority}`}>{PRIORITY_RU[b.priority]}</i>}
                          {b.images.length > 0 && (
                            <span className="bug-card-shots" title="Скриншоты">
                              <ImageIcon aria-hidden="true" />
                              {b.images.length}
                            </span>
                          )}
                          {b.telegram_error && <AlertTriangle className="bug-warn" aria-label="Не ушло в Telegram" />}
                          <time>{fmtDate(b.created_at)}</time>
                        </span>
                        <span className="bug-card-title">{b.title}</span>
                        <span className="bug-card-who">
                          <UserRound aria-hidden="true" /> {b.user_name || b.contact || 'гость'}
                        </span>
                        {b.admin_note && <span className="bug-card-note">{b.admin_note}</span>}
                      </button>
                    </li>
                  ))}
                  {list.length === 0 && <li className="bug-col-empty">Перетащите сюда</li>}
                </ol>
              </section>
            )
          })}
        </div>
      )}

      {opened && (
        <BugDrawer
          key={opened.id}
          bug={opened}
          onClose={() => setOpen(null)}
          onPatch={(p) => update(opened.id, p)}
          onReplace={(fresh) => setItems((list) => list?.map((b) => (b.id === fresh.id ? fresh : b)) ?? list)}
          onDelete={async () => {
            if (!window.confirm(`Удалить репорт #${opened.number}?`)) return
            await deleteBug(opened.id)
            setItems((list) => list?.filter((b) => b.id !== opened.id) ?? list)
            setOpen(null)
          }}
        />
      )}
    </section>
  )
}

function BugDrawer({
  bug,
  onClose,
  onPatch,
  onReplace,
  onDelete,
}: {
  bug: BugReport
  onClose: () => void
  onPatch: (p: BugPatch) => void
  onReplace: (b: BugReport) => void
  onDelete: () => void
}) {
  const [note, setNote] = useState(bug.admin_note)
  const [sending, setSending] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <>
      <button type="button" className="bug-scrim" aria-label="Закрыть" onClick={onClose} />
      <aside className="bug-drawer" role="dialog" aria-label={`Репорт #${bug.number}`}>
        <header>
          <b>#{bug.number}</b>
          <span>{fmtDate(bug.created_at)}</span>
          <button type="button" className="bug-close" onClick={onClose} aria-label="Закрыть">
            <X aria-hidden="true" />
          </button>
        </header>
        <h2>{bug.title}</h2>
        <div className="bug-drawer-row">
          <label>
            Колонка
            <select value={bug.status} onChange={(e) => onPatch({ status: e.target.value as BugStatus })}>
              {COLUMNS.map((s) => (
                <option key={s} value={s}>
                  {STATUS_RU[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Приоритет
            <select value={bug.priority} onChange={(e) => onPatch({ priority: e.target.value as BugPriority })}>
              {(Object.keys(PRIORITY_RU) as BugPriority[]).map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_RU[p]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="bug-drawer-text">{bug.text}</p>
        {bug.images.length > 0 && (
          <div className="bug-drawer-shots">
            {bug.images.map((src, i) => (
              <a key={src} href={src} target="_blank" rel="noreferrer" title="Открыть в полном размере">
                <img src={src} alt={`Скриншот ${i + 1}`} loading="lazy" />
              </a>
            ))}
          </div>
        )}
        <dl className="bug-drawer-meta">
          <dt>От</dt>
          <dd>
            {bug.user_name || 'гость'}
            {bug.contact && ` · ${bug.contact}`}
          </dd>
          {bug.page_url && (
            <>
              <dt>Страница</dt>
              <dd>
                <a href={bug.page_url} target="_blank" rel="noreferrer">
                  {bug.page_url} <ExternalLink aria-hidden="true" />
                </a>
              </dd>
            </>
          )}
          {bug.user_agent && (
            <>
              <dt>Браузер</dt>
              <dd className="bug-ua">{bug.user_agent}</dd>
            </>
          )}
          <dt>Telegram</dt>
          <dd>
            {bug.telegram_sent ? 'отправлено в группу' : bug.telegram_error ? `не ушло: ${bug.telegram_error}` : 'не отправлялось'}
          </dd>
        </dl>
        <label className="bug-field">
          <span>Заметка (видна только админам)</span>
          <textarea value={note} rows={4} maxLength={5000} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== bug.admin_note && onPatch({ admin_note: note })} />
        </label>
        <footer className="bug-actions">
          <button
            type="button"
            className="bug-btn"
            disabled={sending}
            onClick={async () => {
              setSending(true)
              try {
                onReplace(await resendBug(bug.id))
              } finally {
                setSending(false)
              }
            }}
          >
            <Send aria-hidden="true" /> {sending ? 'Отправляем…' : 'В Telegram ещё раз'}
          </button>
          <button type="button" className="bug-btn is-danger" onClick={onDelete}>
            <Trash2 aria-hidden="true" /> Удалить
          </button>
        </footer>
      </aside>
    </>
  )
}
