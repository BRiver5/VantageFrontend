/**
 * Детали справочника: загрузка записи (сначала из кэша списка, потом с сервера), книга-источник,
 * адрес раздела, из которого пришли.
 */
import { useEffect, useState } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useNavOrigin } from '../../lib/navOrigin'
import { listSearch } from '../../lib/listSearch'
import {
  getCachedEntity,
  getOne,
} from '../../api'
import type {
  Book,
} from '../../api'
import { useAsync } from '../../hooks/useAsync'

/* ---------- Общие детали ---------- */

/** Книга-источник записи, чтобы показать аббревиатуру с полным названием при наведении */
export function useBookRef(sourceId: string | null | undefined) {
  const [book, setBook] = useState<Book | undefined>(undefined)
  useEffect(() => {
    setBook(undefined)
    if (!sourceId) return
    getOne<Book>('books', sourceId).then(setBook).catch(() => {})
  }, [sourceId])
  return book
}

export function useOne<T>(resource: string, id: string | undefined) {
  // старт из кэша (объект уже загружен каталогом) — деталь рисуется мгновенно,
  // и переход-морф из карточки прилетает на готовый арт/заголовок, а не в загрузку
  const [data, setData] = useState<T | null>(() => getCachedEntity<T>(resource, id))
  const [error, setError] = useState<string | null>(null)
  useAsync(
    [resource, id],
    () => {
      // без id показывать нечего: иначе на экране осталась бы прошлая запись
      // (снятый подкласс, подкласс прошлого класса и т.п.)
      if (!id) {
        setData(null)
        setError(null)
        return
      }
      setData(getCachedEntity<T>(resource, id))
      setError(null)
      // ответ по прежнему id (переключили редакцию, пока он грузился) не должен
      // перезаписать новую запись
      return getOne<T>(resource, id)
    },
    setData,
    (e: unknown) => setError(e instanceof Error ? e.message : String(e)),
  )
  return { data, error }
}

/** Адрес раздела с поиском, фильтрами и сортировкой, с которыми из него ушли */
export function useListHref(base: string): string {
  return `${base}${listSearch(useLocation().search)}`
}

/**
 * «Назад» туда, откуда пришли щелчком по ссылке на сайте (src/lib/navOrigin.ts): со страницы существа
 * на предмет — обратно к существу. null — пришли из самого каталога `base` или не по ссылке.
 * onClick возвращает по истории, чтобы страница-источник вернулась с прежней прокруткой.
 */
export function useOriginBack(base: string): { backTo: string; backLabel: string; onClick: (e: ReactMouseEvent<HTMLAnchorElement>) => void } | null {
  const origin = useNavOrigin()
  const navigate = useNavigate()
  if (!origin) return null
  const path = origin.from.split('?')[0]
  if (path === base.split('?')[0]) return null
  return {
    backTo: origin.from,
    backLabel: `к «${origin.label}»`,
    onClick: (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      navigate(-1)
    },
  }
}

/**
 * Кнопка «назад»: если на страницу пришли по ссылке из статьи (в location.state
 * лежит `from`/`fromLabel`) — ведём обратно именно туда, а не в общий каталог.
 */
export function useContextualBack(
  defaultTo: string,
  defaultLabel: string,
): { backTo: string; backLabel: string; onClick?: (e: ReactMouseEvent<HTMLAnchorElement>) => void } {
  const location = useLocation()
  const listHref = useListHref(defaultTo)
  const origin = useOriginBack(defaultTo)
  const st = location.state as { from?: string; fromLabel?: string } | null
  if (st?.from) {
    return { backTo: st.from, backLabel: st.fromLabel ? `к «${st.fromLabel}»` : 'назад' }
  }
  if (origin) return origin
  return { backTo: listHref, backLabel: defaultLabel }
}

/** Общая «обложка» детальной страницы */
/** Русская редкость → ключ для цвета свечения (используется у предметов). */
const RARITY_KEY: Record<string, string> = {
  'обычный': 'common',
  'необычный': 'uncommon',
  'редкий': 'rare',
  'очень редкий': 'very-rare',
  'легендарный': 'legendary',
  'артефакт': 'artifact',
}

export function rarityKeyOf(r: string | null | undefined): string {
  return (r && RARITY_KEY[r.toLowerCase()]) || 'common'
}
