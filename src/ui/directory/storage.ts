/**
 * Что помнит директория между заходами: свёрнутые папки и порядок списка.
 * localStorage может не быть (приватный режим, запрет) — тогда просто не помним.
 */
import type { SortMode } from './model'
import { readString, readStringList, writeJson, writeString } from '../../lib/storage'

const key = (listId: string, what: string) => `vantage.dir.${listId}.${what}`

export function loadCollapsed(listId: string): Set<string> {
  return new Set(readStringList(key(listId, 'collapsed')))
}

export function saveCollapsed(listId: string, ids: ReadonlySet<string>): void {
  writeJson(key(listId, 'collapsed'), [...ids])
}

export function loadSort(listId: string, fallback: SortMode): SortMode {
  const v = readString(key(listId, 'sort'))
  return v === 'alpha' || v === 'manual' ? v : fallback
}

export function saveSort(listId: string, mode: SortMode): void {
  writeString(key(listId, 'sort'), mode)
}
