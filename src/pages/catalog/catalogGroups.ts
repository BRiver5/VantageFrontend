/** Каталог: группы карточек — по книгам, «хвостовая» группа, подгруппы внутри книги. */
import type { Book, BookMap } from '../../api'
import { bookCmp } from './config'

/** Подгруппы внутри книги в порядке первого появления; null — делить не на что (одна подгруппа) */
export function subgroups<T>(items: readonly T[], by: (item: T) => string | null | undefined): { label: string; items: T[] }[] | null {
  const map = new Map<string, T[]>()
  for (const it of items) {
    const key = (by(it) ?? '').trim()
    const list = map.get(key)
    if (list) list.push(it)
    else map.set(key, [it])
  }
  if (map.size < 2) return null
  // без категории — в конец
  return [...map.entries()].sort(([a], [b]) => Number(!a) - Number(!b)).map(([label, list]) => ({ label, items: list }))
}

/** Группы по книгам: «Книга игрока» первой, остальные — как у сортировки «по книге», без книги — в конец; null — не группировать */
export function groupByBooks<T>(items: T[], groupByBook: ((item: T) => string | null | undefined) | undefined, bookMap: BookMap) {
  if (!groupByBook) return null
  const byBook = new Map<string, T[]>()
  for (const item of items) {
    const id = groupByBook(item) ?? ''
    const list = byBook.get(id)
    if (list) list.push(item)
    else byBook.set(id, [item])
  }
  // «Книга игрока» (2014 и 2024) — всегда первой группой, остальные по коду книги
  const phbRank = (book: Book | undefined) => (book?.book_code === 'PHB' || book?.book_code === 'PHB24' ? 0 : 1)
  return [...byBook.entries()]
    .map(([id, list]) => ({ id, book: id ? bookMap[id] : undefined, items: list }))
    .sort((a, b) => phbRank(a.book) - phbRank(b.book) || bookCmp(a.id || null, b.id || null, bookMap))
}

/** «Хвостовая» группа (прочие классы): основные записи — сеткой, остальные — под перегородкой; null — делить не на что */
export function splitTrailing<T>(items: T[], trailingGroup: { label: string; match: (item: T) => boolean } | undefined) {
  if (!trailingGroup) return null
  const main: T[] = []
  const rest: T[] = []
  for (const item of items) (trailingGroup.match(item) ? rest : main).push(item)
  return rest.length ? { main, rest } : null
}
