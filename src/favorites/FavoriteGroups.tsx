/** Записи избранного (или подборки) по разделам справочника: общая сетка карточек */
import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Star } from 'lucide-react'
import { imageVariant } from '../api/media'
import { Img } from '../media'
import { FAVORITE_KINDS, favoriteKind } from './kinds'
import type { Favorite } from './store'

/** Отфильтровать по строке и разложить по разделам; незнакомый фронту раздел — в «Другое» */
function useFavoriteGroups(items: Favorite[], q: string) {
  return useMemo(() => {
    const needle = q.trim().toLowerCase()
    const shown = needle ? items.filter((f) => `${f.title} ${f.subtitle}`.toLowerCase().includes(needle)) : items
    const known = FAVORITE_KINDS.map((k) => ({ ...k, items: shown.filter((f) => f.kind === k.kind) }))
    const rest = shown.filter((f) => !favoriteKind(f.kind))
    return [...known, ...(rest.length ? [{ kind: '_other', label: 'Другое', icon: Star, href: (id: string) => `/${id}`, items: rest }] : [])].filter(
      (g) => g.items.length,
    )
  }, [items, q])
}

export function FavoriteGroups({ items, q, actions }: { items: Favorite[]; q: string; actions?: (f: Favorite) => ReactNode }) {
  const groups = useFavoriteGroups(items, q)
  if (q.trim() && !groups.length) return <p className="it-note fav-none">Ничего не нашлось.</p>
  return (
    <>
      {groups.map((g) => {
        const Icon = g.icon
        return (
          <section key={g.kind} className="fav-group">
            <h2 className="fav-group-title">
              <Icon aria-hidden="true" /> {g.label} <small>{g.items.length}</small>
            </h2>
            <ul className="fav-grid">
              {g.items.map((f) => (
                <li key={`${f.kind}:${f.ref_id}`}>
                  <Link to={g.href(f.ref_id)} className="fav-card">
                    <span className="it-avatar" aria-hidden="true">
                      {f.image ? <Img src={imageVariant(f.image, 'low')} alt="" loading="lazy" /> : <Icon />}
                    </span>
                    <span className="it-result-text">
                      <b>{f.title || 'Без названия'}</b>
                      {f.subtitle && <small>{f.subtitle}</small>}
                    </span>
                    {actions && <span className="fav-card-actions">{actions(f)}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </>
  )
}
