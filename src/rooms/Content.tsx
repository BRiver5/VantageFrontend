/**
 * «Контент всем»: мастер заранее раздаёт картинки (карта, портрет, письмо),
 * все скачивают их тихо и сообщают «готов», после чего мастер (или таймер)
 * одним событием показывает всем одно и то же в один момент.
 *
 * preload → клиент грузит файлы и шлёт client.ready → reveal → полноэкранный показ.
 * Мастер видит, сколько клиентов уже готовы (content.ready_status, без seq).
 */
import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import type { RoomEventMessage } from '../types/rooms'
import { useRoom, useRoomEvents } from './RoomProvider'
import { Img } from '../media'

interface Shown {
  id: string
  title: string
  urls: string[]
}

/** Скачать картинки в кэш браузера; ошибка или зависшая загрузка не держат остальных дольше PRELOAD_LIMIT_MS */
const PRELOAD_LIMIT_MS = 20000
function preloadImages(urls: string[]): Promise<void> {
  const limit = new Promise<void>((resolve) => setTimeout(resolve, PRELOAD_LIMIT_MS))
  return Promise.race([all(urls), limit])
}
function all(urls: string[]): Promise<void> {
  return Promise.all(
    urls.map(
      (u) =>
        new Promise<void>((resolve) => {
          const img = new Image()
          img.onload = () => resolve()
          img.onerror = () => resolve()
          img.src = u
        }),
    ),
  ).then(() => undefined)
}

/** У всех участников: тихая загрузка и показ на весь экран */
export function ContentOverlay() {
  const { sendClientReady } = useRoom()
  const [shown, setShown] = useState<Shown | null>(null)
  const pending = useRef(new Map<string, { title: string; urls: string[]; loaded: Promise<void> }>())

  useRoomEvents((msg: RoomEventMessage) => {
    const p = (msg.payload ?? {}) as { content_id?: string; urls?: string[]; title?: string }
    if (msg.type === 'content.preload' && p.content_id && Array.isArray(p.urls)) {
      const id = p.content_id
      const loaded = preloadImages(p.urls).then(() => sendClientReady(id))
      pending.current.set(id, { title: p.title ?? '', urls: p.urls, loaded })
    } else if (msg.type === 'content.reveal' && p.content_id) {
      const item = pending.current.get(p.content_id)
      if (item) {
        pending.current.delete(p.content_id)
        setShown({ id: p.content_id, title: item.title, urls: item.urls })
      }
    }
  })

  if (!shown) return null
  // в body: у родителей страницы бывают transform/filter, из-за них fixed «приклеивается» не к окну
  return createPortal(
    <div className="rm-content" role="dialog" aria-modal="true" aria-label={shown.title || 'Показ мастера'} onClick={() => setShown(null)}>
      <button type="button" className="rm-content-close" aria-label="Закрыть" onClick={() => setShown(null)}>
        <X aria-hidden="true" />
      </button>
      {shown.title && <h2>{shown.title}</h2>}
      <div className={`rm-content-grid${shown.urls.length > 1 ? ' is-many' : ''}`} onClick={(e) => e.stopPropagation()}>
        {shown.urls.map((u) => (
          <Img key={u} src={u} alt={shown.title || 'Показ мастера'} />
        ))}
      </div>
    </div>,
    document.body,
  )
}
