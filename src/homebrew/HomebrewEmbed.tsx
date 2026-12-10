/**
 * Своя запись внутри текста: @Embed[homebrew:<id>] в главе книги, на странице мира, в базе знаний
 * комнаты. Карточка ведёт на запись; монстра можно сразу поставить в трекер инициативы.
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FlaskConical, Swords } from 'lucide-react'
import { getHomebrew, imageVariant, type Homebrew } from '../api'
import { Img } from '../media'
import { addToTracker } from '../tools/trackerBridge'
import { KIND_ICON } from './kinds'
import { KIND_LABEL, subtitleOf, toCreature } from './model'

// одна запись встречается в книге много раз — грузим её один раз за сеанс
const cache = new Map<string, Promise<Homebrew>>()
const load = (id: string) => {
  let p = cache.get(id)
  if (!p) {
    p = getHomebrew(id)
    p.catch(() => cache.delete(id))
    cache.set(id, p)
  }
  return p
}

export function HomebrewEmbed({ id }: { id: string }) {
  const [h, setH] = useState<Homebrew | null>(null)
  const [failed, setFailed] = useState(false)
  const [added, setAdded] = useState(false)
  useEffect(() => {
    let alive = true
    load(id).then(
      (x) => alive && setH(x),
      () => alive && setFailed(true),
    )
    return () => {
      alive = false
    }
  }, [id])

  if (failed)
    return (
      <span className="kb-card is-missing">
        <FlaskConical aria-hidden="true" />
        <span>Своя запись не найдена или закрыта автором</span>
      </span>
    )
  if (!h)
    return (
      <span className="kb-card is-loading">
        <FlaskConical aria-hidden="true" />
        <span>Достаём из «Мастерской»…</span>
      </span>
    )

  const Icon = KIND_ICON[h.kind]
  const image = h.data.image ?? null
  const text = 'description' in h.data && typeof h.data.description === 'string' ? h.data.description.slice(0, 220) : null
  return (
    <span className={`kb-card is-homebrew is-${h.kind}`}>
      <span className="kb-card-art">{image ? <Img src={imageVariant(image, 'low')} alt="" loading="lazy" /> : <Icon aria-hidden="true" />}</span>
      <span className="kb-card-main">
        <span className="kb-card-kind">{KIND_LABEL[h.kind].one} · своё</span>
        <Link to={`/homebrew/${h.id}`} className="kb-card-title">
          {h.name}
        </Link>
        <span className="kb-card-facts">{subtitleOf(h)}</span>
        {text && <span className="kb-card-text">{text}</span>}
        {h.kind === 'creature' && (
          <button
            type="button"
            className="kb-card-act"
            onClick={() => {
              addToTracker([toCreature(h.id, h.data)])
              setAdded(true)
            }}
          >
            <Swords aria-hidden="true" /> {added ? 'В трекере' : 'В трекер'}
          </button>
        )}
      </span>
    </span>
  )
}
