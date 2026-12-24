/**
 * Чего хотят от задания: метки, сила врагов и вид награды. Живёт в адресе доски и задания:
 * g — метки, f — враги, r — награда; чего нет в адресе, то обычное.
 */
import type { Quest, QuestFoes, QuestLoot, QuestNotice } from '../../api/quests'

export interface Wish {
  tags: string[]
  foes: QuestFoes
  loot: QuestLoot
}

export const FOES: { value: QuestFoes; label: string }[] = [
  { value: 'normal', label: 'Обычные' },
  { value: 'weak', label: 'Слабее' },
  { value: 'strong', label: 'Сильнее' },
]

export const LOOT: { value: QuestLoot; label: string }[] = [
  { value: 'any', label: 'Любая' },
  { value: 'coins', label: 'Монеты' },
  { value: 'item', label: 'Магический предмет' },
  { value: 'potion', label: 'Зелья' },
  { value: 'scroll', label: 'Свитки' },
  { value: 'favor', label: 'Услуга' },
  { value: 'rich', label: 'Щедрая' },
]

const one = <T extends string>(raw: string | null, from: { value: T }[]): T => from.find((x) => x.value === raw)?.value ?? from[0].value

export function wishOf(params: URLSearchParams): Wish {
  const tags = (params.get('g') ?? '').split(',').filter((x) => /^[a-z_]{1,20}$/.test(x))
  return { tags: [...new Set(tags)].slice(0, 20), foes: one(params.get('f'), FOES), loot: one(params.get('r'), LOOT) }
}

/** В адрес — только то, что отличается от обычного */
export const wishQuery = (w: Partial<Wish>): Record<string, string> => ({
  ...(w.tags?.length ? { g: w.tags.join(',') } : {}),
  ...(w.foes && w.foes !== 'normal' ? { f: w.foes } : {}),
  ...(w.loot && w.loot !== 'any' ? { r: w.loot } : {}),
})

/** Сколько пожеланий выбрано */
export const wishCount = (w: Wish) => w.tags.length + Number(w.foes !== 'normal') + Number(w.loot !== 'any')

/** Подписи врагов и награды для задания; обычное не подписываем */
export const wishLabels = (w: { foes?: QuestFoes; loot?: QuestLoot }): string[] => [
  ...(w.foes === 'strong' ? ['Сильные враги'] : w.foes === 'weak' ? ['Слабые враги'] : []),
  ...(w.loot === 'rich' ? ['Щедрая награда'] : []),
]

/** Объявление из собранного задания */
export const noticeOf = (q: Quest): QuestNotice => ({ ...q, ...q.notice, paper: q.paper })
