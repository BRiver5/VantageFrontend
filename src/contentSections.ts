/**
 * Разделы содержимого книги (заклинания, предметы, существа…): маршруты деталей, поля нововведений книги
 * и сбор записей раздела по книге.
 */
import { Shield } from 'lucide-react'
import {
  BackgroundsIcon,
  BestiaryIcon,
  ClassesIcon,
  FeatsIcon,
  ItemsIcon,
  RacesIcon,
  SpellsIcon,
  SubracesIcon,
} from './ui/SectionIcons'
import type { Book, BookContents, ContentTotals } from './api'

/** Разделы содержимого книги; base — маршрут детальной страницы */
export const CONTENT_SECTIONS = [
  { key: 'classes', totalsKey: 'classes' as const, label: 'Классы', chipLabel: 'классов', icon: ClassesIcon, base: '/classes' },
  { key: 'subclasses', totalsKey: 'subclasses' as const, label: 'Подклассы', chipLabel: 'подклассов', icon: Shield, base: '/subclasses' },
  { key: 'races', totalsKey: 'races' as const, label: 'Расы', chipLabel: 'рас', icon: RacesIcon, base: '/races' },
  { key: 'subraces', totalsKey: 'subraces' as const, label: 'Подрасы', chipLabel: 'подрас', icon: SubracesIcon, base: '/subraces' },
  { key: 'feats', totalsKey: 'feats' as const, label: 'Черты', chipLabel: 'черт', icon: FeatsIcon, base: '/feats' },
  { key: 'backgrounds', totalsKey: 'backgrounds' as const, label: 'Предыстории', chipLabel: 'предысторий', icon: BackgroundsIcon, base: '/backgrounds' },
  { key: 'spells', totalsKey: 'spells' as const, label: 'Заклинания', chipLabel: 'заклинаний', icon: SpellsIcon, base: '/spells' },
  { key: 'items', totalsKey: 'items' as const, label: 'Предметы', chipLabel: 'предметов', icon: ItemsIcon, base: '/items' },
  { key: 'creatures', totalsKey: 'creatures' as const, label: 'Существа', chipLabel: 'существ', icon: BestiaryIcon, base: '/bestiary' },
] as const

export type ContentSectionKey = (typeof CONTENT_SECTIONS)[number]['key']
export type LootTotalsKey = keyof ContentTotals | 'creatures'

export const LOOT_CHIP_ROWS = CONTENT_SECTIONS.filter(
  (s): s is typeof s & { totalsKey: keyof ContentTotals } => s.totalsKey !== 'creatures',
)

/** Все разделы для раскрывающейся соты книги (включая существ из contents) */
export const HEX_EXPAND_ROWS = CONTENT_SECTIONS

/** Поле книги с id нововведений раздела */
export const BOOK_NEW_FIELDS = {
  classes: 'new_classes',
  subclasses: 'new_subclasses',
  races: 'new_races',
  subraces: 'new_subraces',
  feats: 'new_feats',
  backgrounds: 'new_backgrounds',
  spells: 'new_spells',
  items: 'new_items',
} as const satisfies Record<Exclude<ContentSectionKey, 'creatures'>, keyof Book>

export type BookContentKey = keyof typeof BOOK_NEW_FIELDS

export function bookNewIds(book: Book, key: BookContentKey): string[] | null | undefined {
  return book[BOOK_NEW_FIELDS[key]] as string[] | null | undefined
}

/**
 * Записи раздела книги: списки нововведений книги (new_spells…) ВМЕСТЕ с тем, что нашёл /contents
 * по источнику записи. У импортированных книг (WOW с next.dnd.su) списки new_* пустые, хотя
 * заклинания, черты и предметы ссылаются на книгу, — иначе сота показывала бы только существ.
 */
export function bookSectionEntries(
  book: Book,
  key: ContentSectionKey,
  contents: BookContents | null,
): { ids: string[]; count: number } {
  const own = key === 'creatures' ? [] : (bookNewIds(book, key) ?? [])
  const found = (contents?.[key] ?? []).map((e) => String(e.id))
  const ids = [...new Set([...own.map(String), ...found])]
  return { ids, count: ids.length }
}

export function scrollToTomeSection(sectionKey: string) {
  const el = document.getElementById(`tome-${sectionKey}`)
  if (!el) return
  if (el instanceof HTMLDetailsElement) el.open = true
  el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

/** Одна запись — сразу на детальную; несколько — к разделу книги */
export function contentEntryLink(
  bookId: string,
  sectionKey: string,
  base: string,
  ids: string[] | null | undefined,
): string | null {
  if (!ids?.length) return null
  if (ids.length === 1) return `${base}/${ids[0]}`
  return `/books/${bookId}#tome-${sectionKey}`
}
