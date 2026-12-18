/**
 * Мастер создания мира: шаги основы, жанры и назначения, порядок путей на развилке «С чего начнём?»
 * и прогресс мастера в localStorage (по id мира: мир сохраняется сам с первого шага, черновик не нужен).
 */
import { Anchor, BookOpen, Castle, Cog, Compass, Feather, Flame, Mountain, Snowflake, Sparkles, Sun, Swords } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { HomebrewSettingData, WorldCategory, WorldPurpose } from '../../../api/homebrewTypes'

export type WizardStepId = 'name' | 'genre' | 'purpose' | 'about' | 'era' | 'hub' | 'summary'

export const WIZARD_STEPS: readonly { id: WizardStepId; label: string }[] = [
  { id: 'name', label: 'Название' },
  { id: 'genre', label: 'Жанр' },
  { id: 'purpose', label: 'Для чего' },
  { id: 'about', label: 'О мире' },
  { id: 'era', label: 'Летоисчисление' },
  { id: 'hub', label: 'Наполнение' },
  { id: 'summary', label: 'Итог' },
]

export const stepIndex = (id: WizardStepId) => WIZARD_STEPS.findIndex((s) => s.id === id)

export interface Genre {
  id: string
  label: string
  hint: string
  icon: LucideIcon
}

export const GENRES: readonly Genre[] = [
  { id: 'classic', label: 'Классическое фэнтези', hint: 'Королевства, драконы, древняя магия и подземелья', icon: Castle },
  { id: 'dark', label: 'Тёмное фэнтези', hint: 'Проклятия, чума, жестокие боги, цена силы', icon: Flame },
  { id: 'sea', label: 'Морской мир', hint: 'Архипелаги, пираты, торговые республики, бури', icon: Anchor },
  { id: 'desert', label: 'Пески и древние империи', hint: 'Пустыни, оазисы, гробницы, джинны', icon: Sun },
  { id: 'north', label: 'Северные земли', hint: 'Льды, кланы, долгие зимы, саги', icon: Snowflake },
  { id: 'magitech', label: 'Магитех', hint: 'Паровые машины, артефакты, города-фабрики', icon: Cog },
  { id: 'highmagic', label: 'Высокая магия', hint: 'Летающие города, планы бытия, архимаги', icon: Sparkles },
  { id: 'war', label: 'Мир на войне', hint: 'Империи и фронты, наёмники, осады', icon: Swords },
]
export const GENRE = Object.fromEntries(GENRES.map((g) => [g.id, g])) as Record<string, Genre | undefined>

/** Подпись жанра: известный — по списку, свой — как ввели */
export const genreLabel = (genre: string | null | undefined) => (genre ? (GENRE[genre]?.label ?? genre) : null)

export const PURPOSES: readonly { id: WorldPurpose; label: string; hint: string; icon: LucideIcon }[] = [
  { id: 'campaign', label: 'Кампания', hint: 'Долгая игра в комнате с друзьями', icon: Compass },
  { id: 'oneshot', label: 'Ваншот', hint: 'Одно приключение на вечер', icon: Mountain },
  { id: 'book', label: 'Книга', hint: 'Пишу историю или модуль', icon: Feather },
  { id: 'lore', label: 'Просто лор', hint: 'Придумываю мир для себя', icon: BookOpen },
]

/** Пути развилки: карта, хронология и разделы статей */
export type HubPath = 'map' | 'timeline' | WorldCategory

/** Порядок путей по назначению: кампании — сначала карта и места, книге — персонажи и история */
const HUB_ORDER: Record<WorldPurpose | 'default', HubPath[]> = {
  campaign: ['map', 'place', 'faction', 'character', 'timeline', 'people', 'deity', 'lore'],
  oneshot: ['place', 'map', 'character', 'faction', 'timeline', 'people', 'deity', 'lore'],
  book: ['character', 'timeline', 'place', 'people', 'faction', 'map', 'deity', 'lore'],
  lore: ['timeline', 'people', 'deity', 'lore', 'place', 'faction', 'map', 'character'],
  default: ['map', 'timeline', 'place', 'people', 'faction', 'character', 'deity', 'lore'],
}

export const hubOrder = (purpose: readonly WorldPurpose[] | undefined): HubPath[] => HUB_ORDER[purpose?.[0] ?? 'default']

/** Шаг основы пропущен: пользователь ушёл дальше, ничего не заполнив */
export function isSkipped(id: WizardStepId, d: HomebrewSettingData): boolean {
  switch (id) {
    case 'genre':
      return !d.genre
    case 'purpose':
      return !d.purpose?.length
    case 'about':
      return !d.description?.trim() && !d.image
    case 'era':
      return !d.era?.trim() && d.current_year == null
    default:
      return false
  }
}

/** Заготовки для подсказок в шаге «О мире» */
export const ABOUT_PROMPTS = ['Чем этот мир отличается от других?', 'Где начинаются приключения?', 'Какая главная угроза нависла над миром?'] as const

/* ---------- прогресс мастера ---------- */

export interface WizardProgress {
  step: WizardStepId
  /** самый дальний посещённый шаг */
  max: number
  /** мастер не закончен: в редакторе предложим вернуться */
  open: boolean
}

const KEY = 'vantage.world.wizard.v1'
/** мастер увёл на страницу карты: по возвращении — снова развилка */
const RETURN_KEY = 'vantage.world.wizard.return'

function readAll(): Record<string, WizardProgress> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as unknown
    return v && typeof v === 'object' ? (v as Record<string, WizardProgress>) : {}
  } catch {
    return {}
  }
}

export function loadProgress(worldId: string): WizardProgress | null {
  const p = readAll()[worldId]
  if (!p || typeof p !== 'object' || stepIndex(p.step) < 0) return null
  return { step: p.step, max: Math.max(stepIndex(p.step), Math.min(WIZARD_STEPS.length - 1, Number(p.max) || 0)), open: !!p.open }
}

export function saveProgress(worldId: string, p: WizardProgress) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [worldId]: p }))
  } catch {
    /* хранилище недоступно — мастер просто начнётся заново */
  }
}

export function markReturn(worldId: string) {
  try {
    sessionStorage.setItem(RETURN_KEY, worldId)
  } catch {
    /* без возврата — откроется редактор */
  }
}

/** Мир открыт после похода мастера на карту — вернуть на развилку (флаг одноразовый) */
export function takeReturn(worldId: string): boolean {
  try {
    if (sessionStorage.getItem(RETURN_KEY) !== worldId) return false
    sessionStorage.removeItem(RETURN_KEY)
    return true
  } catch {
    return false
  }
}

/* ---------- мини-мастера развилки ---------- */

/** Внутренние шаги мини-мастеров: хронология — три шага, разделы статей — один */
export const SUB_STEPS = {
  timeline: [
    { id: 'eras', label: 'Эпохи' },
    { id: 'events', label: 'События' },
    { id: 'check', label: 'Шкала' },
  ],
  pages: [{ id: 'list', label: 'Статьи' }],
} as const

/** Вопросы-подсказки к новой статье по разделу: ответы становятся началом её текста */
export const PAGE_PROMPTS: Record<WorldCategory, readonly string[]> = {
  place: ['Кто здесь правит?', 'Чем это место известно?', 'Что здесь опасно?'],
  people: ['Где живут?', 'С кем враждуют, с кем дружат?', 'Чем отличаются от других?'],
  faction: ['Чего хотят?', 'Кто во главе?', 'Кто их враги?'],
  character: ['Кто это и чем известен?', 'Чего хочет?', 'Где его найти?'],
  deity: ['Чем ведает?', 'Какой у него символ?', 'Кто ему поклоняется?'],
  lore: ['О чём это?', 'Кто об этом знает?'],
  other: ['О чём эта статья?'],
}

/** Текст статьи из ответов: «**Вопрос** ответ» абзацами, пустые ответы пропускаются */
export function promptBody(prompts: readonly string[], answers: readonly string[]): string {
  return prompts
    .map((q, i) => [q, (answers[i] ?? '').trim()] as const)
    .filter(([, a]) => a)
    .map(([q, a]) => `**${q}** ${a}`)
    .join('\n\n')
}
