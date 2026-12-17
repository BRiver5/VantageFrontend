/**
 * Объёмная книга на CSS для полок и постеров.
 */
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen } from 'lucide-react'
import { Img } from '../media'

/**
 * Объёмная книга на CSS: обложка, корешок и обрез страниц. При наведении обложка
 * приоткрывается и видна первая страница. Ширина задаётся через `size` (CSS-пиксели).
 */
export function Book3D({
  cover,
  title,
  to,
  size = 220,
  leaf,
  face,
  full = false,
}: {
  cover: string | null | undefined
  title: string
  /** без ссылки книга не открывается при наведении — просто объёмная обложка */
  to?: string
  /** ширина: число в CSS-пикселях или CSS-значение (clamp(…)) */
  size?: number | string
  /** что видно на первой странице под приоткрытой обложкой */
  leaf?: ReactNode
  /** лицо обложки, когда картинки нет (иначе — название на тёмной коже) */
  face?: ReactNode
  /** обложка в исходном качестве (страница книги), а не уменьшенной копией */
  full?: boolean
}) {
  const width = typeof size === 'number' ? `${size}px` : size
  const hint = typeof size === 'number' ? size : 260
  const body = (
    <>
      <span className="book3d-body">
        <span className="book3d-back" aria-hidden="true" />
        <span className="book3d-pages" aria-hidden="true" />
        <span className="book3d-spine" aria-hidden="true" />
        <span className="book3d-leaf" aria-hidden="true">
          {leaf ?? <BookOpen />}
        </span>
        <span className="book3d-cover">
          {cover ? <Img src={cover} alt="" sizeHint={hint} full={full} draggable={false} /> : (face ?? <span className="book3d-blank">{title}</span>)}
          <span className="book3d-sheen" aria-hidden="true" />
        </span>
      </span>
      <span className="book3d-shadow" aria-hidden="true" />
    </>
  )
  const style = { '--book-w': width } as React.CSSProperties
  return to ? (
    <Link to={to} className="book3d" style={style} aria-label={`Открыть «${title}»`}>
      {body}
    </Link>
  ) : (
    <span className="book3d book3d--static" style={style} role="img" aria-label={title}>
      {body}
    </span>
  )
}
