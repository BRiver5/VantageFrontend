/**
 * «Мои персонажи» (лобби героев): ключи настроек на устройстве, порядок,
 * меню и мелкие помощники, общие для страницы и её частей.
 */
import type { Character } from '../../api'
import type { MenuEntry } from '../../ui/directory/ContextMenu'
import { writeJson } from '../../lib/storage'

export type SortKey = 'custom' | 'name' | 'level-desc' | 'level-asc' | 'new' | 'updated'
export const SORT_KEY = 'vantage-heroes-sort'
export const ORDER_KEY = 'vantage-heroes-order'
export const FOLDER_KEY = 'vantage-heroes-folder'
export const HEROES: readonly [string, string, string] = ['герой', 'героя', 'героев']

/** Меню по «⋯» или правой кнопке: то же, что у списков мастера (src/ui/directory) */
export interface MenuState {
  x: number
  y: number
  label: string
  entries: MenuEntry[]
}
export function readPref<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
export function savePref(key: string, value: unknown) {
  writeJson(key, value)
}

/** Сколько мест в «лобби» минимум: герои в центре, свободные слоты по бокам */
export const MIN_SLOTS = 5

/** Суммарный уровень героя (без классов — 1) */
export const levelOf = (c: Character) => (c.classes ?? []).reduce((s, cl) => s + cl.level, 0) || 1
