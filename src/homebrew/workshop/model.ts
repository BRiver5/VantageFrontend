/** Сообщество и Мастерская: разделы, области, состояние раздела в браузере, подписи ошибок. */
import { ApiError, type HomebrewKind } from '../../api'
import { readString } from '../../lib/storage'

export type Scope = 'community' | 'mine'
export type View = 'rows' | 'grid'
export type SectionId = 'feed' | HomebrewKind
export type Status = 'all' | 'draft' | 'pub'
export const KINDS: { id: HomebrewKind; label: string }[] = [
  { id: 'setting', label: 'Миры' },
  { id: 'book', label: 'Приключения' },
  { id: 'quest', label: 'Задания' },
  { id: 'subclass', label: 'Классы' },
  { id: 'race', label: 'Народы' },
  { id: 'creature', label: 'Бестиарий' },
  { id: 'spell', label: 'Заклинания' },
  { id: 'item', label: 'Предметы' },
  { id: 'feat', label: 'Черты' },
  { id: 'background', label: 'Предыстории' },
]
export const KIND_IDS = new Set<string>(KINDS.map((k) => k.id))
export const labelOf = (id: SectionId) => KINDS.find((k) => k.id === id)?.label ?? 'Лента'
export const kindsOf = (s: SectionId): HomebrewKind[] | undefined => (s === 'feed' ? undefined : [s])

export const NO_API = 'Сервер ещё не обновлён — раздел заработает после выкладки.'
export const errorText = (e: unknown) =>
  e instanceof ApiError && (e.status === 404 || e.status === 405) ? NO_API : e instanceof Error ? e.message : 'Не удалось загрузить'

export const FEED_PAGE = 24
export const UNDO_MS = 5000
export const LAST_SECTION = 'vantage.community.section'

export interface Toast {
  text: string
  undo?: () => void
}

export const mineScope = (s: Scope) => s === 'mine'

export function storedSection(): HomebrewKind {
  const v = readString(LAST_SECTION)
  return v && KIND_IDS.has(v) ? (v as HomebrewKind) : 'book'
}
