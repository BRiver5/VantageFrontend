/**
 * Публикация своих записей: переключатель доступа (черновик / по ссылке / опубликовано), окно
 * публикации с подписью и тегами, «нравится» и жалоба. Используют страница записи, редактор и карточки.
 */
import { useRef, useState, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { Flag, Globe, Heart, Link2, Loader2, Lock, X } from 'lucide-react'
import { likeHomebrew, reportHomebrew, updateHomebrew, type Homebrew, type HomebrewVisibility } from '../api'
import { useAuth } from '../auth/AuthContext'
import { useKeybinding } from '../input/useKeybinding'
import { useFocusTrap } from '../ui/focusTrap'
import { KIND_LABEL, homebrewLink } from './model'

const ACCESS: { value: HomebrewVisibility; icon: typeof Lock; label: string; hint: string }[] = [
  { value: 'private', icon: Lock, label: 'Черновик', hint: 'Видите только вы' },
  { value: 'link', icon: Link2, label: 'По ссылке', hint: 'Откроет любой, у кого есть ссылка; в лентах не видна' },
  { value: 'public', icon: Globe, label: 'Опубликовано', hint: 'Видят все: лента «Сообщество», главная, ваш профиль' },
]

/**
 * Кто видит запись. Публикация открывает окно с подписью и тегами; переход в «по ссылке» копирует ссылку.
 * onChange получает обновлённую запись, onNotice — короткое сообщение для тоста.
 */
export function AccessSwitch({
  h,
  onChange,
  onNotice,
  compact,
}: {
  h: Homebrew
  onChange: (next: Homebrew) => void
  onNotice?: (text: string) => void
  compact?: boolean
}) {
  const [busy, setBusy] = useState(false)
  const [publishing, setPublishing] = useState(false)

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

  return (
    <>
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
      {h.hidden && <p className="hb-hidden-note">Администратор снял запись с публикации по жалобам: сейчас её видите только вы.</p>}
      {publishing && (
        <PublishDialog
          h={h}
          onClose={() => setPublishing(false)}
          onDone={(next) => {
            onChange(next)
            onNotice?.('Опубликовано — запись в ленте «Сообщество»')
          }}
        />
      )}
    </>
  )
}

const MAX_TAGS = 8

/** Окно публикации: как запись будет выглядеть в ленте — подпись и теги */
export function PublishDialog({ h, onClose, onDone }: { h: Homebrew; onClose: () => void; onDone: (next: Homebrew) => void }) {
  const [summary, setSummary] = useState(h.summary ?? '')
  const [tags, setTags] = useState<string[]>(h.tags ?? [])
  const [tagText, setTagText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ref = useRef<HTMLFormElement>(null)
  useFocusTrap(ref)
  useKeybinding('dialog.close', onClose)

  const addTag = (raw: string) => {
    const t = raw.trim().replace(/^#/, '').toLowerCase()
    if (t && !tags.includes(t) && tags.length < MAX_TAGS) setTags([...tags, t])
    setTagText('')
  }

  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      const all = tagText.trim() ? [...tags, tagText.trim().toLowerCase()] : tags
      onDone(await updateHomebrew(h.id, { visibility: 'public', summary: summary.trim(), tags: all.slice(0, MAX_TAGS) }))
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
          <Globe aria-hidden="true" />
          <div>
            <h2 className="gold-text">Опубликовать</h2>
            <p>
              {KIND_LABEL[h.kind].one} «{h.name}» увидят все мастера: в ленте «Сообщество», на главной и в вашем профиле. Снять с публикации можно в любой момент.
            </p>
          </div>
          <button type="button" className="ig-close" onClick={onClose} aria-label="Закрыть">
            <X aria-hidden="true" />
          </button>
        </header>
        <label className="it-field is-wide">
          <span>Пара слов для ленты</span>
          <textarea
            className="hb-area"
            rows={3}
            maxLength={300}
            autoFocus
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Болотный тролль для низкоуровневой группы: регенерация гасится только кислотой"
          />
          <small className="hb-count-hint">{summary.length}/300</small>
        </label>
        <div className="it-field is-wide">
          <span>Теги — по ним найдут в ленте</span>
          <div className="hb-tags-input">
            {tags.map((t) => (
              <button key={t} type="button" className="hb-tag is-on" onClick={() => setTags(tags.filter((x) => x !== t))} title="Убрать тег">
                #{t} <X aria-hidden="true" />
              </button>
            ))}
            {tags.length < MAX_TAGS && (
              <input
                value={tagText}
                onChange={(e) => (e.target.value.endsWith(',') ? addTag(e.target.value.slice(0, -1)) : setTagText(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && tagText.trim()) {
                    e.preventDefault()
                    addTag(tagText)
                  } else if (e.key === 'Backspace' && !tagText && tags.length) setTags(tags.slice(0, -1))
                }}
                placeholder={tags.length ? 'ещё тег…' : 'нежить, болото, низкий уровень'}
                aria-label="Новый тег"
              />
            )}
          </div>
        </div>
        {error && <p className="fav-note is-error">{error}</p>}
        <footer className="hb-publish-foot">
          <button type="button" className="it-btn" onClick={onClose}>
            Отмена
          </button>
          <button type="submit" className="cs-btn" disabled={busy}>
            {busy ? <Loader2 className="it-spin" aria-hidden="true" /> : <Globe aria-hidden="true" />} Опубликовать
          </button>
        </footer>
      </form>
    </div>,
    document.body,
  )
}

/** «Нравится»: сразу меняет счётчик, при ошибке откатывает */
export function LikeButton({ h, onChange, compact }: { h: Homebrew; onChange?: (likes: number, liked: boolean) => void; compact?: boolean }) {
  const { user } = useAuth()
  const [liked, setLiked] = useState(!!h.liked_by_me)
  const [likes, setLikes] = useState(h.likes ?? 0)
  const [busy, setBusy] = useState(false)
  if (h.visibility !== 'public') return null
  const toggle = async (e: MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!user || busy) return
    const next = !liked
    setLiked(next)
    setLikes((n) => Math.max(0, n + (next ? 1 : -1)))
    setBusy(true)
    try {
      const r = await likeHomebrew(h.id, next)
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
      title={user ? (liked ? 'Больше не нравится' : 'Нравится') : 'Войдите, чтобы отметить'}
    >
      <Heart aria-hidden="true" />
      <span>{likes}</span>
    </button>
  )
}

/** Жалоба на чужую опубликованную запись: причина — одной строкой */
export function ReportButton({ h, onNotice }: { h: Homebrew; onNotice?: (text: string) => void }) {
  const { user } = useAuth()
  if (!user || h.is_mine || h.visibility !== 'public') return null
  const report = async () => {
    const reason = window.prompt('Что не так с записью? Администратор посмотрит и при необходимости снимет её с публикации.')
    if (reason === null) return
    try {
      await reportHomebrew(h.id, reason)
      onNotice?.('Спасибо — жалоба отправлена администратору')
    } catch (e) {
      onNotice?.(e instanceof Error ? e.message : 'Не удалось отправить жалобу')
    }
  }
  return (
    <button type="button" className="it-btn hb-report" onClick={() => void report()} title="Пожаловаться">
      <Flag aria-hidden="true" /> Пожаловаться
    </button>
  )
}
