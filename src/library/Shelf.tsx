/**
 * Книжная полка саги: корешки, нарисованные кодом (без обложек), сгруппированные по циклам
 * табличками-разделителями. Цвет корешков — оттенок саги, толщина и высота — от id книги,
 * чтобы полка выглядела живой, но одинаково при каждом заходе.
 */
import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { BookOpenText } from 'lucide-react'
import { RU_STATUS_LABEL } from '../api/library'
import type { LibrarySaga, Novel } from '../api/library'

function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

export function spineLook(book: Novel, hue: number): CSSProperties {
  const h = hash(book.id)
  return {
    '--spine-w': `${28 + (h % 17)}px`,
    '--spine-h': `${150 + ((h >>> 5) % 38)}px`,
    '--spine-hue': hue + (((h >>> 11) % 15) - 7),
    '--spine-sat': `${32 + ((h >>> 15) % 22)}%`,
    '--spine-lit': `${20 + ((h >>> 19) % 13)}%`,
  } as CSSProperties
}

export const novelPath = (world: string, book: Novel) => `/library/${world}/${book.id}`

type Hover = { book: Novel; saga: LibrarySaga; rect: DOMRect }

/** Подсказка над корешком: одна на страницу, не обрезается краями полки. */
function SpineTip({ hover }: { hover: Hover }) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number; below: boolean } | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const { rect } = hover
    const w = el.offsetWidth
    const h = el.offsetHeight
    const left = Math.min(window.innerWidth - w - 8, Math.max(8, rect.left + rect.width / 2 - w / 2))
    const below = rect.top - h - 14 < 8
    setPos({ left, top: below ? rect.bottom + 10 : rect.top - h - 14, below })
  }, [hover])
  const { book, saga } = hover
  const cycle = saga.cycles[book.cycle]?.title_ru
  return createPortal(
    <div
      ref={ref}
      className={`lib-tip${pos?.below ? ' is-below' : ''}`}
      style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999, '--spine-hue': saga.hue } as CSSProperties}
      role="tooltip"
    >
      <span className="lib-tip-kicker">
        {saga.title_ru}
        {cycle ? ` · ${cycle}` : ''} · №{book.order}
      </span>
      <strong className="lib-tip-title">
        {book.title_ru}
        {book.title_ru_guess && <sup title="Русского издания нет — перевод названия"> *</sup>}
      </strong>
      <span className="lib-tip-en">{book.title_en}</span>
      <span className="lib-tip-meta">
        {book.author} · {book.year}
      </span>
      <span className={`lib-status lib-status--${book.ru_status}`}>{RU_STATUS_LABEL[book.ru_status]}</span>
      {book.epub_size != null && (
        <span className="lib-tip-epub">
          <BookOpenText aria-hidden="true" /> можно читать на сайте
        </span>
      )}
    </div>,
    document.body,
  )
}

export function useSpineHover() {
  const [hover, setHover] = useState<Hover | null>(null)
  const show = useCallback((book: Novel, saga: LibrarySaga, el: HTMLElement) => setHover({ book, saga, rect: el.getBoundingClientRect() }), [])
  const hide = useCallback(() => setHover(null), [])
  useLayoutEffect(() => {
    if (!hover) return
    window.addEventListener('scroll', hide, { passive: true, capture: true })
    return () => window.removeEventListener('scroll', hide, { capture: true })
  }, [hover, hide])
  return { hover, show, hide, tip: hover ? <SpineTip hover={hover} /> : null }
}

function Spine({
  world,
  book,
  saga,
  dim,
  current,
  onHover,
  onLeave,
}: {
  world: string
  book: Novel
  saga: LibrarySaga
  dim?: boolean
  current?: boolean
  onHover: (book: Novel, saga: LibrarySaga, el: HTMLElement) => void
  onLeave: () => void
}) {
  const cls = [
    'lib-book',
    `lib-book--${book.ru_status}`,
    book.epub_size != null ? 'has-epub' : '',
    dim ? 'is-dim' : '',
    current ? 'is-current' : '',
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <Link
      to={novelPath(world, book)}
      className={cls}
      style={spineLook(book, saga.hue)}
      aria-label={`${book.title_ru} — ${book.author}, ${book.year}`}
      aria-current={current ? 'page' : undefined}
      onMouseEnter={(e) => onHover(book, saga, e.currentTarget)}
      onFocus={(e) => onHover(book, saga, e.currentTarget)}
      onMouseLeave={onLeave}
      onBlur={onLeave}
    >
      {/* объёмная книга: корешок к нам, справа обложка, сверху обрез; при наведении поворачивается обложкой */}
      <span className="lib-b3">
        <span className="lib-spine">
          {book.epub_size != null && <span className="lib-ribbon" aria-hidden="true" />}
          <span className="lib-spine-band lib-spine-band--top" aria-hidden="true" />
          <span className="lib-spine-title">{book.title_ru}</span>
          <span className="lib-spine-band lib-spine-band--bottom" aria-hidden="true" />
          <span className="lib-spine-num" aria-hidden="true">
            {book.order}
          </span>
        </span>
        <span className="lib-b3-cover" aria-hidden="true">
          {book.cover ? <img src={book.cover} alt="" loading="lazy" draggable={false} /> : <span className="lib-b3-blank">{book.title_ru}</span>}
        </span>
        <span className="lib-b3-top" aria-hidden="true" />
      </span>
    </Link>
  )
}

/** Табличка-разделитель цикла на полке. */
function Bookend({ title }: { title: string }) {
  return (
    <span className="lib-bookend" title={title}>
      <span>{title}</span>
    </span>
  )
}

export function Shelf({
  world,
  saga,
  books,
  match,
  currentId,
  hover,
}: {
  world: string
  saga: LibrarySaga
  /** книги саги по порядку */
  books: Novel[]
  /** не подходят под поиск — приглушены */
  match?: (book: Novel) => boolean
  currentId?: string
  hover: ReturnType<typeof useSpineHover>
}) {
  const named = saga.cycles.length > 1
  const items: React.ReactNode[] = []
  let lastCycle = -1
  for (const book of books) {
    if (named && book.cycle !== lastCycle) {
      const title = saga.cycles[book.cycle]?.title_ru
      if (title) items.push(<Bookend key={`c${book.cycle}`} title={title} />)
      lastCycle = book.cycle
    }
    items.push(
      <Spine
        key={book.id}
        world={world}
        book={book}
        saga={saga}
        dim={match ? !match(book) : false}
        current={book.id === currentId}
        onHover={hover.show}
        onLeave={hover.hide}
      />,
    )
  }
  return (
    <div className="lib-case" style={{ '--spine-hue': saga.hue } as CSSProperties}>
      <div className="lib-row">{items}</div>
    </div>
  )
}
