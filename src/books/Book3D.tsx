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
}: {
  cover: string | null | undefined
  title: string
  to: string
  size?: number
  /** что видно на первой странице под приоткрытой обложкой */
  leaf?: ReactNode
}) {
  return (
    <Link to={to} className="book3d" style={{ '--book-w': `${size}px` } as React.CSSProperties} aria-label={`Открыть «${title}»`}>
      <span className="book3d-body">
        <span className="book3d-back" aria-hidden="true" />
        <span className="book3d-pages" aria-hidden="true" />
        <span className="book3d-spine" aria-hidden="true" />
        <span className="book3d-leaf" aria-hidden="true">
          {leaf ?? <BookOpen />}
        </span>
        <span className="book3d-cover">
          {cover ? <Img src={cover} alt="" sizeHint={size} draggable={false} /> : <span className="book3d-blank">{title}</span>}
          <span className="book3d-sheen" aria-hidden="true" />
        </span>
      </span>
      <span className="book3d-shadow" aria-hidden="true" />
    </Link>
  )
}
