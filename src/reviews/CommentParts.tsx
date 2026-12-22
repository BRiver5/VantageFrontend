/** Части обсуждения: аватар автора, поле ввода комментария, текст со ссылками на термины */
import { useEffect, useRef, useState } from 'react'
import { UserRound, Send } from 'lucide-react'
import { RichText, useLinkedText } from '../terms/terms'
import type { ReviewComment } from './api'
import { matches } from '../input/keybindings'
import { parsePortrait } from '../characters/portrait'
import { MAX } from './reviewText'
import { Button, TextArea } from '../ui/kit'

export function Avatar({ user }: { user: ReviewComment['user'] }) {
  const [broken, setBroken] = useState(false)
  const initials = user.display_name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  // в адресе аватара может ехать кадр (как у портрета героя): картинке нужна сама ссылка
  const src = parsePortrait(user.avatar_url).src
  return (
    <span className="rv-avatar" aria-hidden="true">
      {src && !broken ? <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} /> : initials || <UserRound />}
    </span>
  )
}

/** Поле ввода: растёт по тексту, Ctrl+Enter отправляет */
export function Composer({
  initial = '',
  placeholder,
  busy,
  onSubmit,
  onCancel,
  autoFocus,
  submitLabel = 'Отправить',
}: {
  initial?: string
  placeholder: string
  busy?: boolean
  onSubmit: (text: string) => Promise<boolean>
  onCancel?: () => void
  autoFocus?: boolean
  submitLabel?: string
}) {
  const [text, setText] = useState(initial)
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(320, el.scrollHeight)}px`
  }, [text])
  useEffect(() => {
    if (autoFocus && ref.current) {
      ref.current.focus()
      ref.current.setSelectionRange(ref.current.value.length, ref.current.value.length)
    }
  }, [autoFocus])
  const trimmed = text.trim()
  const send = async () => {
    if (!trimmed || trimmed.length > MAX || busy) return
    if (await onSubmit(trimmed)) setText('')
  }
  return (
    <div className="rv-compose">
      <TextArea
        ref={ref}
        value={text}
        rows={2}
        maxLength={MAX + 200}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (matches(e, 'review.send')) {
            e.preventDefault()
            void send()
          }
          if (matches(e, 'dialog.close') && onCancel) onCancel()
        }}
        aria-label={placeholder}
      />
      <div className="rv-compose-bar">
        <span className={`rv-count${text.length > MAX ? ' is-over' : ''}`}>{text.length > MAX - 300 ? `${text.length} / ${MAX}` : ''}</span>
        {onCancel && (
          <Button size="sm" onClick={onCancel}>
            Отмена
          </Button>
        )}
        <Button variant="primary" size="sm" disabled={!trimmed || trimmed.length > MAX || busy} onClick={() => void send()} title="Ctrl+Enter">
          <Send aria-hidden="true" /> {submitLabel}
        </Button>
      </div>
    </div>
  )
}

/** Текст комментария со ссылками на термины D&D */
export function CommentText({ text }: { text: string }) {
  const links = useLinkedText(text)
  return (
    <div className="rv-text">
      <RichText text={text} links={links} />
    </div>
  )
}
