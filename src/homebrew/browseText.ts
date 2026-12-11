/** Тексты карточек Мастерской: начало описания, состав мира, «2 ч назад» */
import type { Homebrew, HomebrewOf, WorldCategory } from '../api'
import { plural, type PluralForms } from '../lib/plural'
import { serverDate, serverMs } from '../lib/time'

/** Начало описания: лента отдаёт его обрезанным (excerpt), полная запись — целиком */
export function excerptOf(h: Homebrew): string | null {
  const d = h.data as { excerpt?: string | null; description?: string | null }
  return d.excerpt ?? d.description ?? null
}

const CATEGORY_FORMS: Record<WorldCategory, PluralForms> = {
  place: ['место', 'места', 'мест'],
  people: ['народ', 'народа', 'народов'],
  faction: ['фракция', 'фракции', 'фракций'],
  character: ['персонаж', 'персонажа', 'персонажей'],
  deity: ['божество', 'божества', 'божеств'],
  lore: ['статья лора', 'статьи лора', 'статей лора'],
  other: ['статья', 'статьи', 'статей'],
}
const CATEGORY_ORDER: WorldCategory[] = ['place', 'people', 'faction', 'character', 'deity', 'lore', 'other']
export const count = (n: number, forms: PluralForms) => `${n} ${plural(n, forms)}`

/** «12 мест · 4 фракции · карта · 30 событий · 2 книги» — что есть в мире */
export function worldStats(h: HomebrewOf<'setting'>): string[] {
  const d = h.data
  const out: string[] = []
  const byCat: Partial<Record<WorldCategory, number>> = d.page_counts ?? {}
  if (!d.page_counts && d.pages) for (const p of d.pages) byCat[p.category ?? 'other'] = (byCat[p.category ?? 'other'] ?? 0) + 1
  for (const c of CATEGORY_ORDER) if (byCat[c]) out.push(count(byCat[c]!, CATEGORY_FORMS[c]))
  // старые карточки: только общее число статей
  if (!out.length && d.page_count) out.push(count(d.page_count, ['статья', 'статьи', 'статей']))
  const events = d.event_count ?? d.timeline?.length ?? 0
  if (events) out.push(count(events, ['событие', 'события', 'событий']))
  if (d.book_count) out.push(count(d.book_count, ['книга', 'книги', 'книг']))
  return out
}

export function ago(iso: string | null | undefined): string {
  if (!iso) return ''
  const s = (Date.now() - serverMs(iso)) / 1000
  if (s < 60) return 'только что'
  if (s < 3600) return `${Math.floor(s / 60)} мин назад`
  if (s < 86400) return `${Math.floor(s / 3600)} ч назад`
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} дн назад`
  return serverDate(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
}
