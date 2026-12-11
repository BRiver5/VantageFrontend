/**
 * Публикация своих записей: переключатель доступа (черновик / по ссылке / опубликовано), окно
 * публикации с постом в ленту, отметка. Используют страница записи, редактор и карточки.
 */
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, Globe, Heart, Link2, Loader2, Lock, X } from 'lucide-react'
import { createPost, likeHomebrew, updateHomebrew, type Homebrew, type HomebrewVisibility } from '../api'
import { useAuth } from '../auth/AuthContext'
import { useKeybinding } from '../input/useKeybinding'
import { useFocusTrap } from '../ui/focusTrap'
import { KIND_LABEL, homebrewLink } from './model'

const ACCESS: { value: HomebrewVisibility; icon: typeof Lock; label: string; hint: string }[] = [
  { value: 'private', icon: Lock, label: 'Черновик', hint: 'Видите только вы' },
  { value: 'link', icon: Link2, label: 'По ссылке', hint: 'Откроет любой, у кого есть ссылка; в лентах не видна' },
  { value: 'public', icon: Globe, label: 'Опубликовано', hint: 'Видят все: раздел сообщества и ваш профиль' },
]

/**
 * Кто видит запись. Публикация открывает окно с постом в ленту; переход в «по ссылке» копирует ссылку.
 * onChange получает обновлённую запись, onNotice — короткое сообщение для тоста.
 */
export function AccessSwitch({
  h,
  onChange,
  onNotice,
  compact,
  menu,
}: {
  h: Homebrew
  onChange: (next: Homebrew) => void
  onNotice?: (text: string) => void
  compact?: boolean
  /** одним словом с шевроном («● Опубликовано ⌄»), варианты — в списке */
  menu?: boolean
}) {
  const [busy, setBusy] = useState(false)
  const [publishing, setPublishing] = useState(false)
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

  const set = async (visibility: HomebrewVisibility) => {
    if (h.visibility === visibility) return
    if (visibility === 'public') return setPublishing(true)
    setBusy(true)
    try {
      const next = await updateHomebrew(h.id, { visibility })
      onChange(next)
      if (visibility === 'link') {
        await navigator.clipboard?.writeText(homebrewLink(h.id)).catch(() => undefined)
        onNotice?.('Доступ по ссылке открыт — ссылка скопирована')
      } else onNotice?.(h.visibility === 'public' ? 'Снято с публикации — теперь это черновик' : 'Теперь запись видите только вы')
    } catch (e) {
      onNotice?.(e instanceof Error ? e.message : 'Не получилось')
    } finally {
      setBusy(false)
    }
  }

  const current = ACCESS.find((a) => a.value === h.visibility) ?? ACCESS[0]
  return (
    <>
      {menu ? (
        <span className={`hb-access-menu is-${h.visibility}${open ? ' is-open' : ''}`} ref={box}>
          <button type="button" aria-haspopup="menu" aria-expanded={open} disabled={busy} onClick={() => setOpen((v) => !v)} title="Кто видит запись">
            {current.label} <ChevronDown aria-hidden="true" />
          </button>
          {open && (
            <span className="hb-access-list" role="menu">
              {ACCESS.map(({ value, label, hint }) => (
                <button
                  key={value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={h.visibility === value}
                  className={h.visibility === value ? 'is-on' : undefined}
                  onClick={() => {
                    setOpen(false)
                    void set(value)
                  }}
                >
                  <b>{value === 'public' && h.visibility !== 'public' ? 'Опубликовать' : label}</b>
                  <small>{hint}</small>
                </button>
              ))}
            </span>
          )}
        </span>
      ) : (
        <span className={`hb-access${compact ? ' is-compact' : ''}`} role="radiogroup" aria-label="Кто видит запись">
          {ACCESS.map(({ value, icon: Icon, label, hint }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={h.visibility === value}
              className={h.visibility === value ? 'is-on' : undefined}
              onClick={() => void set(value)}
              disabled={busy}
              title={hint}
            >
              <Icon aria-hidden="true" />
              {!compact && <span>{label}</span>}
            </button>
          ))}
        </span>
      )}
      {h.hidden && <p className="hb-hidden-note">Администратор снял запись с публикации по жалобам: сейчас её видите только вы.</p>}
      {publishing && (
        <PublishDialog
          h={h}
          onClose={() => setPublishing(false)}
          onDone={(next) => {
            onChange(next)
            onNotice?.('Опубликовано')
          }}
        />
      )}
    </>
  )
}

/** Публикация: запись появится в разделе и профиле; пост в ленту — по желанию, с текстом */
export function PublishDialog({ h, onClose, onDone }: { h: Homebrew; onClose: () => void; onDone: (next: Homebrew) => void }) {
  const [share, setShare] = useState(true)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ref = useRef<HTMLFormElement>(null)
  useFocusTrap(ref)
  useKeybinding('dialog.close', onClose)

  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      const next = await updateHomebrew(h.id, { visibility: 'public' })
      if (share) await createPost({ text: text.trim(), homebrew_id: h.id })
      onDone(next)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не получилось опубликовать')
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <div className="ig-layer" onClick={onClose}>
      <form
        ref={ref}
        className="ig-box hb-publish"
        role="dialog"
        aria-modal="true"
        aria-label="Опубликовать"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <header className="hb-publish-head">
          <div>
            <h2>Опубликовать</h2>
            <p>
              {KIND_LABEL[h.kind].one} «{h.name}»
            </p>
          </div>
          <button type="button" className="ig-close" onClick={onClose} aria-label="Закрыть">
            <X aria-hidden="true" />
          </button>
        </header>
        <label className="hb-publish-check">
          <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} />
          <span>Пост в ленту</span>
        </label>
        {share && (
          <textarea
            className="hb-area"
            rows={4}
            maxLength={4000}
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label="Текст поста"
          />
        )}
        {error && <p className="fav-note is-error">{error}</p>}
        <footer className="hb-publish-foot">
          <button type="button" className="it-btn" onClick={onClose}>
            Отмена
          </button>
          <button type="submit" className="cs-btn" disabled={busy}>
            {busy && <Loader2 className="it-spin" aria-hidden="true" />} Опубликовать
          </button>
        </footer>
      </form>
    </div>,
    document.body,
  )
}

/** Отметка записи: сразу меняет счётчик, при ошибке откатывает */
export function LikeButton({ h, onChange, compact }: { h: Homebrew; onChange?: (likes: number, liked: boolean) => void; compact?: boolean }) {
  if (h.visibility !== 'public') return null
  return <HeartToggle liked={!!h.liked_by_me} likes={h.likes ?? 0} send={(on) => likeHomebrew(h.id, on)} onChange={onChange} compact={compact} />
}

/** Сердце со счётчиком для записи или поста: send шлёт отметку на сервер */
export function HeartToggle({
  liked: liked0,
  likes: likes0,
  send,
  onChange,
  compact,
}: {
  liked: boolean
  likes: number
  send: (on: boolean) => Promise<{ likes: number; liked_by_me: boolean }>
  onChange?: (likes: number, liked: boolean) => void
  compact?: boolean
}) {
  const { user } = useAuth()
  const [liked, setLiked] = useState(liked0)
  const [likes, setLikes] = useState(likes0)
  const [busy, setBusy] = useState(false)
  const toggle = async (e: MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!user || busy) return
    const next = !liked
    setLiked(next)
    setLikes((n) => Math.max(0, n + (next ? 1 : -1)))
    setBusy(true)
    try {
      const r = await send(next)
      setLiked(r.liked_by_me)
      setLikes(r.likes)
      onChange?.(r.likes, r.liked_by_me)
    } catch {
      setLiked(!next)
      setLikes((n) => Math.max(0, n + (next ? -1 : 1)))
    } finally {
      setBusy(false)
    }
  }
  return (
    <button
      type="button"
      className={`hb-like${liked ? ' is-on' : ''}${compact ? ' is-compact' : ''}`}
      aria-pressed={liked}
      onClick={(e) => void toggle(e)}
      disabled={!user}
      title={user ? (liked ? 'Убрать отметку' : 'Отметить') : 'Войдите, чтобы отметить'}
    >
      <Heart aria-hidden="true" />
      <span>{likes}</span>
    </button>
  )
}
