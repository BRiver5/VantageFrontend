/**
 * «Сообщить о баге»: кнопка в боковой панели и пункт меню открывают окно с формой.
 * Сообщение уходит на сервер (база + группа Telegram) вместе с адресом страницы и
 * скриншотами: их можно вставить из буфера (Ctrl+V в любом месте окна), перетащить
 * или выбрать файлом. Гость может оставить контакт, вошедший подписан своим профилем.
 */
import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type DragEvent, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Bug, CheckCircle2, ImagePlus, Send, X } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { useFocusTrap } from '../ui/focusTrap'
import { MAX_SHOTS, sendBugReport } from './api'

const OPEN_EVENT = 'vantage-bug-report-open'
const MAX_MB = 10

export function openBugReport(): void {
  window.dispatchEvent(new Event(OPEN_EVENT))
}

/** Держит окно: монтируется один раз (в боковой панели) и открывается событием */
export function BugReportHost() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const on = () => setOpen(true)
    window.addEventListener(OPEN_EVENT, on)
    return () => window.removeEventListener(OPEN_EVENT, on)
  }, [])
  return open ? createPortal(<BugReportDialog onClose={() => setOpen(false)} />, document.body) : null
}

function BugReportDialog({ onClose }: { onClose: () => void }) {
  const { user } = useAuth()
  const box = useRef<HTMLFormElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  useFocusTrap(box)
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [contact, setContact] = useState('')
  const [shots, setShots] = useState<File[]>([])
  const [dragOver, setDragOver] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<number | null>(null)
  const page = window.location.pathname + window.location.search

  const previews = useMemo(() => shots.map((f) => URL.createObjectURL(f)), [shots])
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  const addFiles = (files: Iterable<File>) => {
    const images = [...files].filter((f) => f.type.startsWith('image/'))
    if (!images.length) return
    const big = images.find((f) => f.size > MAX_MB * 1024 * 1024)
    if (big) {
      setError(`Файл «${big.name}» больше ${MAX_MB} МБ`)
      return
    }
    setError(null)
    setShots((cur) => {
      const next = [...cur, ...images].slice(0, MAX_SHOTS)
      if (cur.length + images.length > MAX_SHOTS) setError(`Не больше ${MAX_SHOTS} скриншотов`)
      return next
    })
  }

  const onPaste = (e: ClipboardEvent) => {
    const files = [...e.clipboardData.items].filter((i) => i.kind === 'file').map((i) => i.getAsFile()).filter((f): f is File => !!f)
    if (files.some((f) => f.type.startsWith('image/'))) {
      e.preventDefault()
      addFiles(files.map((f, i) => (f.name && f.name !== 'image.png' ? f : new File([f], `screenshot-${Date.now()}-${i}.png`, { type: f.type }))))
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    addFiles(e.dataTransfer.files)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const r = await sendBugReport({ title: title.trim(), text: text.trim(), page_url: page, contact: contact.trim(), shots })
      setDone(r.number)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось отправить')
    } finally {
      setBusy(false)
    }
  }

  const ok = title.trim().length >= 3 && text.trim().length >= 5

  return (
    <>
      <button type="button" className="bug-scrim" aria-label="Закрыть" onClick={() => !busy && onClose()} />
      <form
        ref={box}
        className={`bug-dialog${dragOver ? ' is-drag' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="bug-title"
        onSubmit={submit}
        onPaste={onPaste}
        onDragOver={(e) => {
          if ([...e.dataTransfer.types].includes('Files')) {
            e.preventDefault()
            setDragOver(true)
          }
        }}
        onDragLeave={(e) => e.currentTarget === e.target && setDragOver(false)}
        onDrop={onDrop}
      >
        <header className="bug-head">
          <Bug aria-hidden="true" />
          <h2 id="bug-title">Сообщить о баге</h2>
          <button type="button" className="bug-close" onClick={onClose} aria-label="Закрыть" disabled={busy}>
            <X aria-hidden="true" />
          </button>
        </header>

        {done != null ? (
          <div className="bug-done">
            <CheckCircle2 aria-hidden="true" />
            <p>
              Спасибо! Сообщение <b>#{done}</b> отправлено разработчикам.
            </p>
            <button type="button" className="bug-btn is-primary" onClick={onClose} data-autofocus>
              Готово
            </button>
          </div>
        ) : (
          <>
            <label className="bug-field">
              <span>Заголовок</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} placeholder="Коротко о проблеме" required data-autofocus />
            </label>
            <label className="bug-field">
              <span>Описание</span>
              <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={5000} rows={8} placeholder="Подробности" required />
            </label>

            <div className="bug-field">
              <span>Скриншоты</span>
              <div className="bug-shots">
                {previews.map((src, i) => (
                  <figure key={src} className="bug-shot">
                    <img src={src} alt={`Скриншот ${i + 1}`} />
                    <button type="button" onClick={() => setShots((cur) => cur.filter((_, j) => j !== i))} aria-label="Убрать скриншот">
                      <X aria-hidden="true" />
                    </button>
                  </figure>
                ))}
                {shots.length < MAX_SHOTS && (
                  <button type="button" className="bug-shot-add" onClick={() => picker.current?.click()}>
                    <ImagePlus aria-hidden="true" />
                    <span>
                      Вставьте <kbd>Ctrl</kbd>+<kbd>V</kbd>, перетащите
                      <br />
                      или выберите файл
                    </span>
                  </button>
                )}
              </div>
              <input
                ref={picker}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                multiple
                hidden
                onChange={(e) => {
                  addFiles(e.target.files ?? [])
                  e.target.value = ''
                }}
              />
            </div>

            {!user && (
              <label className="bug-field">
                <span>Контакт для ответа</span>
                <input value={contact} onChange={(e) => setContact(e.target.value)} maxLength={120} placeholder="Необязательно" />
              </label>
            )}
            {error && <p className="status-line is-error">{error}</p>}
            <footer className="bug-actions">
              <button type="button" className="bug-btn" onClick={onClose} disabled={busy}>
                Отмена
              </button>
              <button type="submit" className="bug-btn is-primary" disabled={!ok || busy}>
                <Send aria-hidden="true" /> {busy ? 'Отправляем…' : 'Отправить'}
              </button>
            </footer>
          </>
        )}
      </form>
    </>
  )
}
