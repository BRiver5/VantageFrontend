/**
 * Содержимое в отдельном окне браузера: портал того же React-дерева в документ
 * окна, поэтому состояние комнаты, сокет и данные общие с главным окном.
 * Закрыли окно — содержимое возвращается на место.
 */
import { IconButton } from '../ui/kit'
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ExternalLink, Undo2 } from 'lucide-react'
import { mirrorStyles } from './mirrorStyles'
import { closePopout, dismissPopoutNotice, openPopout, usePopout, usePopoutNotice, type PopoutEntry, type PopoutKind } from './store'
import { useDelayedEffect } from '../hooks/useDelayedEffect'
import { CloseButton } from '../ui/kit'

export function PopOutWindow({ entry, children }: { entry: PopoutEntry; children: ReactNode }) {
  const [host, setHost] = useState<HTMLElement | null>(null)

  useLayoutEffect(() => {
    const { win } = entry
    if (win.closed) {
      closePopout(entry.key, true)
      return
    }
    const doc = win.document
    // окно с тем же именем могло остаться от прошлой загрузки страницы
    doc.head.innerHTML = '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
    doc.body.innerHTML = ''
    doc.title = `${entry.title} — Vantage`
    const stop = mirrorStyles(document, doc)
    const root = doc.createElement('div')
    root.className = `po-root po-root--${entry.kind}`
    doc.body.appendChild(root)
    setHost(root)

    const onGone = () => closePopout(entry.key, true)
    win.addEventListener('pagehide', onGone)
    // pagehide приходит не везде: подстраховка опросом
    const poll = window.setInterval(() => win.closed && onGone(), 800)
    return () => {
      stop()
      window.clearInterval(poll)
      win.removeEventListener('pagehide', onGone)
      root.remove()
      setHost(null)
    }
  }, [entry])

  // главное окно закрывается — дочерние вместе с ним
  useEffect(() => {
    const onUnload = () => {
      if (!entry.win.closed) entry.win.close()
    }
    window.addEventListener('pagehide', onUnload)
    return () => window.removeEventListener('pagehide', onUnload)
  }, [entry])

  if (!host) return null
  return createPortal(children, host)
}

/** Кнопка «вынести в окно» */
export function PopOutButton({
  kind,
  id,
  title,
  onOpened,
  onReturn,
  className = 'po-btn',
  compact = false,
}: {
  kind: PopoutKind
  id: string
  title: string
  onOpened?: () => void
  onReturn?: () => void
  className?: string
  compact?: boolean
}) {
  const open = () => {
    if (openPopout(kind, id, title, onReturn)) onOpened?.()
  }
  if (compact)
    return (
      <IconButton label="Вынести в отдельное окно" className={className} onClick={open}>
        <ExternalLink aria-hidden="true" />
      </IconButton>
    )
  return (
    <button
      type="button"
      className={className}
      title="Вынести в отдельное окно"
      aria-label="Вынести в отдельное окно"
      onClick={open}
    >
      <ExternalLink aria-hidden="true" />
      <span>вынести в окно</span>
    </button>
  )
}

/**
 * Место, откуда содержимое можно вынести: обычно рисует его на месте, а пока
 * открыто окно — в окне, оставляя здесь заглушку «вернуть».
 */
export function PopOutSlot({ kind, id, title, children }: { kind: PopoutKind; id: string; title: string; children: ReactNode }) {
  const entry = usePopout(kind, id)
  // место исчезло (например, начался бой) — окно закрывается
  useEffect(() => () => closePopout(`${kind}:${id}`), [kind, id])
  if (!entry) return <>{children}</>
  return (
    <>
      <div className="po-placeholder" role="status">
        <ExternalLink aria-hidden="true" />
        <p>{title}: открыто в отдельном окне</p>
        <button type="button" className="po-btn" onClick={() => closePopout(entry.key)}>
          <Undo2 aria-hidden="true" /> <span>вернуть сюда</span>
        </button>
      </div>
      <PopOutWindow entry={entry}>{children}</PopOutWindow>
    </>
  )
}

/** Сообщение, если браузер заблокировал окно */
export function PopoutNotice() {
  const text = usePopoutNotice()
  useDelayedEffect(9000, [text], () => {
    if (text) dismissPopoutNotice()
  })
  if (!text) return null
  return (
    <div className="po-notice" role="alert">
      <p>{text}</p>
      <CloseButton className="tb-card-x" onClick={dismissPopoutNotice} />
    </div>
  )
}
