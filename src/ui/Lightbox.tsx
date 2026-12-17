/**
 * Просмотр картинки на весь экран: стрелки и свайп листают, Esc и клик по фону закрывают.
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { mediaUrl } from '../media'

/** Картинка на весь экран: стрелки и свайп листают, Esc и клик по фону закрывают. */
export function Lightbox({
  images,
  index,
  title,
  onIndex,
  onClose,
}: {
  images: string[]
  index: number
  title?: string
  onIndex: (i: number) => void
  onClose: () => void
}) {
  const [loaded, setLoaded] = useState(false)
  const touchX = useRef<number | null>(null)
  const count = images.length
  const go = (d: number) => onIndex((index + d + count) % count)

  useEffect(() => setLoaded(false), [index])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  })

  // соседние картинки заранее, чтобы листалось без ожидания
  useEffect(() => {
    for (const d of [1, -1]) {
      const img = new Image()
      img.src = mediaUrl(images[(index + d + count) % count], 'high')
    }
  }, [images, index, count])

  return createPortal(
    <div
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={title ?? 'Иллюстрация'}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current == null) return
        const dx = e.changedTouches[0].clientX - touchX.current
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
        touchX.current = null
      }}
    >
      <div className="lightbox-top">
        <span className="lightbox-count">
          {index + 1} / {count}
          {title && <> · {title}</>}
        </span>
        <button type="button" className="lightbox-btn" onClick={onClose} aria-label="Закрыть">
          <X aria-hidden="true" />
        </button>
      </div>
      {count > 1 && (
        <button type="button" className="lightbox-btn lightbox-nav lightbox-nav--prev" onClick={() => go(-1)} aria-label="Предыдущая">
          <ChevronLeft aria-hidden="true" />
        </button>
      )}
      <figure className="lightbox-figure" onClick={(e) => e.target === e.currentTarget && onClose()}>
        {/* сначала средняя копия (уже в кеше из сетки), поверх — оригинал */}
        {!loaded && <img className="lightbox-preview" src={mediaUrl(images[index], 'medium')} alt="" aria-hidden="true" />}
        <img
          className={`lightbox-img${loaded ? ' is-loaded' : ''}`}
          src={mediaUrl(images[index], 'high')}
          alt={title ? `${title}, иллюстрация ${index + 1}` : `Иллюстрация ${index + 1}`}
          onLoad={() => setLoaded(true)}
        />
      </figure>
      {count > 1 && (
        <button type="button" className="lightbox-btn lightbox-nav lightbox-nav--next" onClick={() => go(1)} aria-label="Следующая">
          <ChevronRight aria-hidden="true" />
        </button>
      )}
    </div>,
    document.body,
  )
}
