/**
 * Избранное: звёздочка на карточках и страницах записей и FavoritesSync — связь списка с аккаунтом.
 */
import { useEffect } from 'react'
import type { MouseEvent } from 'react'
import { Star } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { splitTitle } from '../api/text'
import { syncFavorites, toggleFavorite, useIsFavorite, type FavoriteMeta } from './store'
import { CollectionPicker } from './CollectionPicker'
import { Button, IconButton } from '../ui/kit'

/** Что отметить: раздел, id и подпись для списка избранного */
export type FavoriteTarget = { kind: string; id: string; title: string; subtitle?: string; image?: string | null }

/** Только обычный адрес картинки: data:-ссылки в избранное не кладём */
const plainImage = (src: string | null | undefined) => (src && /^(https?:)?\//.test(src) ? src : null)

function favoriteMeta(t: FavoriteTarget): FavoriteMeta {
  return { title: splitTitle(t.title).ru.slice(0, 200), subtitle: (t.subtitle ?? '').slice(0, 200), image: plainImage(t.image) }
}

/**
 * Звёздочка «в избранное». compact — только значок (карточки, строки списков). Полная (страница
 * записи) — ещё и с меню «Добавить в подборку» для вошедших.
 */
export function FavoriteStar({ target, compact = false, className = '' }: { target: FavoriteTarget; compact?: boolean; className?: string }) {
  const star = <StarButton target={target} compact={compact} className={className} />
  if (compact) return star
  return (
    <span className="fav-star-group">
      {star}
      <CollectionPicker target={{ kind: target.kind, refId: target.id, meta: favoriteMeta(target) }} />
    </span>
  )
}

function StarButton({ target, compact, className }: { target: FavoriteTarget; compact: boolean; className: string }) {
  const on = useIsFavorite(target.kind, target.id)
  const label = on ? 'Убрать из избранного' : 'В избранное'
  const click = (e: MouseEvent) => {
    // звёздочка внутри ссылки-карточки не должна открывать запись
    e.preventDefault()
    e.stopPropagation()
    void toggleFavorite(target.kind, target.id, favoriteMeta(target))
  }
  if (compact)
    return (
      <IconButton on={on} className={`fav-star is-compact ${className}`.trim()} label={label} onClick={click}>
        <Star aria-hidden="true" />
      </IconButton>
    )
  return (
    <Button variant="quiet" on={on} className={`fav-star ${className}`.trim()} aria-label={label} title={label} onClick={click}>
      <Star aria-hidden="true" />
      <span>{on ? 'В избранном' : 'В избранное'}</span>
    </Button>
  )
}

/** Подключает список избранного к аккаунту: вход — перенос гостевых звёздочек, выход — обратно в браузер */
export function FavoritesSync() {
  const { user, ready } = useAuth()
  const userId = user?.id ?? null
  useEffect(() => {
    if (ready) void syncFavorites(userId)
  }, [ready, userId])
  return null
}
