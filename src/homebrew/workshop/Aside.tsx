/** Лента: справа — последние опубликованные записи. */
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { homebrewFeed, type Homebrew } from '../../api'
import { useAsync } from '../../hooks/useAsync'
import { imageVariant } from '../../api/media'
import { Img } from '../../media'
import { KIND_ICON, KIND_SHORT } from '../kinds'

const SHOW = 6

export function Aside() {
  const [items, setItems] = useState<Homebrew[]>([])
  useAsync(
    [],
    () => homebrewFeed({ sort: 'new', limit: SHOW }),
    (r) => setItems(r.items),
    () => setItems([]),
  )
  if (!items.length) return null
  return (
    <aside className="cmty-side">
      <header className="sec-head">
        <h2>Новое</h2>
      </header>
      <ol className="cmty-new">
        {items.map((h) => {
          const Icon = KIND_ICON[h.kind]
          return (
            <li key={h.id}>
              <Link to={`/homebrew/${h.id}`}>
                <span className="wb-thumb" aria-hidden="true">
                  {h.data.image ? <Img src={imageVariant(h.data.image, 'low')} alt="" loading="lazy" /> : <Icon />}
                </span>
                <span>
                  <b>{h.name}</b>
                  <small>
                    {KIND_SHORT[h.kind]} · {h.owner_name}
                  </small>
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
    </aside>
  )
}
