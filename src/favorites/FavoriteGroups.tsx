/** Записи избранного (или подборки) по разделам справочника: строками, как таблица */
import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Star } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { imageVariant } from '../api/media'
import { Img } from '../media'
import { dragSource } from './dnd'
import { FAVORITE_KINDS, favoriteKind } from './kinds'
import type { Favorite } from './store'

export interface FavoriteGroup {
  kind: string
  label: string
  icon: LucideIcon
  href: (id: string) => string
  items: Favorite[]
}

/** Разложить по разделам в порядке справочника; незнакомый фронту раздел — в «Другое» */
export function groupFavorites(items: Favorite[]): FavoriteGroup[] {
  const known = FAVORITE_KINDS.map((k) => ({ ...k, items: items.filter((f) => f.kind === k.kind) }))
  const rest = items.filter((f) => !favoriteKind(f.kind))
  return [...known, ...(rest.length ? [{ kind: '_other', label: 'Другое', icon: Star, href: (id: string) => `/${id}`, items: rest }] : [])].filter(
    (g) => g.items.length,
  )
}

/** dragFrom — записи можно тащить в папки; значение — папка, откуда тащат (null — «Всё избранное») */
export function FavoriteGroups({
  items,
  q,
  actions,
  dragFrom,
}: {
  items: Favorite[]
  q: string
  actions?: (f: Favorite) => ReactNode
  dragFrom?: string | null
}) {
  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return groupFavorites(needle ? items.filter((f) => `${f.title} ${f.subtitle}`.toLowerCase().includes(needle)) : items)
  }, [items, q])
  if (q.trim() && !groups.length) return <p className="fav-empty">Ничего не нашлось.</p>
  return (
    <>
      {groups.map((g) => {
        const Icon = g.icon
        return (
          <section key={g.kind} className="fav-group">
            <h2 className="fav-group-title">
              {g.label} <small>{g.items.length}</small>
            </h2>
            <ul className="fav-rows">
              {g.items.map((f) => (
                <li key={`${f.kind}:${f.ref_id}`} {...(dragFrom !== undefined ? dragSource({ type: 'item', fav: f, from: dragFrom }, f.title) : {})}>
                  <Link to={g.href(f.ref_id)} className="fav-row" draggable={false}>
                    <span className="fav-row-pic" aria-hidden="true">
                      {f.image ? <Img src={imageVariant(f.image, 'low')} alt="" loading="lazy" /> : <Icon />}
                    </span>
                    <b>{f.title || 'Без названия'}</b>
                    <small>{f.subtitle}</small>
                  </Link>
                  {actions && <span className="fav-row-actions">{actions(f)}</span>}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </>
  )
}
