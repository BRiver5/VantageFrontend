/**
 * «Горячее»: постеры популярных записей за последние дни, под каждым — сердце и главное число вида. Клик ведёт
 * в ленту, где этот пост первым, а под ним — остальные рекомендации.
 * Сначала популярное за 3 дня; мало — за две недели; мало и там — добиваем новым.
 */
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Heart } from 'lucide-react'
import { homebrewFeed, type Homebrew, type HomebrewKind } from '../api'
import { imageVariant } from '../api/media'
import { Img } from '../media'
import { useClassIndex } from './classIndex'
import { KIND_ICON, KIND_SHORT } from './kinds'
import { crLabel } from './model'
import { count } from './browseText'
import { IconButton } from '../ui/kit'

const SHOW = 12
const ENOUGH = 5
const MIN_SHOWN = 3

export function useHotPosts(kinds?: readonly HomebrewKind[]): Homebrew[] | null {
  const [items, setItems] = useState<Homebrew[] | null>(null)
  const key = kinds?.join(',') ?? ''
  useEffect(() => {
    let alive = true
    setItems(null)
    const kind = key ? (key.split(',') as HomebrewKind[]) : undefined
    const merge = (a: Homebrew[], b: Homebrew[]) => {
      const seen = new Set(a.map((h) => h.id))
      return [...a, ...b.filter((h) => !seen.has(h.id))].slice(0, SHOW)
    }
    ;(async () => {
      let list = (await homebrewFeed({ kind, sort: 'top', days: 3, limit: SHOW })).items
      if (list.length < ENOUGH) list = merge(list, (await homebrewFeed({ kind, sort: 'top', days: 14, limit: SHOW })).items)
      if (list.length < ENOUGH) list = merge(list, (await homebrewFeed({ kind, sort: 'new', limit: SHOW })).items)
      return list
    })()
      .then((list) => alive && setItems(list))
      .catch(() => alive && setItems([]))
    return () => {
      alive = false
    }
  }, [key])
  return items
}

/** Куда ведёт постер: страница записи */
export const feedFrom = (h: Homebrew) => `/homebrew/${encodeURIComponent(h.id)}`

export function HotCarousel({ title, kinds, className }: { title?: string; kinds?: readonly HomebrewKind[]; className?: string }) {
  const items = useHotPosts(kinds)
  const row = useRef<HTMLOListElement>(null)
  const [edge, setEdge] = useState({ start: true, end: false })
  const measure = () => {
    const el = row.current
    if (el) setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 })
  }
  useEffect(measure, [items])

  // один-два постера выглядят сиротливо — карусель появляется, когда есть что листать
  if (!items || items.length < MIN_SHOWN) return null
  const scroll = (dir: 1 | -1) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.75, behavior: 'smooth' })

  return (
    <section className={`hot${className ? ` ${className}` : ''}`} aria-label={title ?? 'Горячее'}>
      {title && (
        <header className="sec-head">
          <h2>{title}</h2>
          <Link to="/feed">Вся лента</Link>
        </header>
      )}
      <div className={`hot-viewport${edge.start ? ' at-start' : ''}${edge.end ? ' at-end' : ''}`}>
        <IconButton className="hot-arrow is-prev" onClick={() => scroll(-1)} label="Назад" tabIndex={-1}>
          <ChevronLeft aria-hidden="true" />
        </IconButton>
        <ol className="hot-row" ref={row} onScroll={measure}>
          {items.map((h) => (
            <li key={h.id}>
              <Poster h={h} />
            </li>
          ))}
        </ol>
        <IconButton className="hot-arrow is-next" onClick={() => scroll(1)} label="Дальше" tabIndex={-1}>
          <ChevronRight aria-hidden="true" />
        </IconButton>
      </div>
    </section>
  )
}

/** Второе число под постером — то, что важно у этого вида */
function statOf(h: Homebrew): string | null {
  switch (h.kind) {
    case 'setting': {
      const n = h.data.page_count ?? h.data.pages?.length ?? 0
      return n ? count(n, ['статья', 'статьи', 'статей']) : null
    }
    case 'book': {
      const n = h.data.chapter_count ?? h.data.chapters?.length ?? 0
      return n ? count(n, ['глава', 'главы', 'глав']) : null
    }
    case 'subclass':
      return `с ${h.data.level_available} уровня`
    case 'creature':
      return `ПО ${crLabel(h.data.challenge_rating)}`
    case 'spell':
      return h.data.spell_level ? `${h.data.spell_level} круг` : 'заговор'
    default:
      return null
  }
}

function Poster({ h }: { h: Homebrew }) {
  const Icon = KIND_ICON[h.kind]
  const classes = useClassIndex(h.kind === 'subclass')
  const art = h.data.image || (h.kind === 'subclass' ? classes.of(h.data)?.image : null) || null
  const stat = statOf(h)
  return (
    <Link to={feedFrom(h)} className={`poster is-${h.kind}`}>
      <span className="poster-art">{art ? <Img src={imageVariant(art, 'medium')} alt="" loading="lazy" /> : <Icon aria-hidden="true" />}</span>
      <small className="poster-kind">
        {KIND_SHORT[h.kind]} · {h.owner_name}
      </small>
      <b className="poster-name">{h.name}</b>
      <span className="poster-stats">
        <span title="Нравится">
          <Heart aria-hidden="true" /> {h.likes ?? 0}
        </span>
        {stat && <span>{stat}</span>}
      </span>
    </Link>
  )
}
