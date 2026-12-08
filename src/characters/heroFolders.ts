/**
 * Папки «Моих персонажей»: у героя одна строка ``folder`` (сервер, POST /characters/folders/*).
 * Папка существует, пока в ней есть герои — как пути таблиц и базы знаний в комнатах.
 */
import type { Character } from '../types/character'

/** Фильтр «Без папки» (имя папки не может быть пустым) */
export const NO_FOLDER = ''
/** Фильтр «Все» */
export const ALL_FOLDERS = null
/** null — все герои, '' — без папки, иначе имя папки */
export type FolderFilter = string | null

export function sanitizeFolderFilter(v: unknown): FolderFilter {
  return typeof v === 'string' ? (v === NO_FOLDER ? v : normalizeFolder(v)) : ALL_FOLDERS
}

/** Как сервер (schemas/character.py → normalize_folder): пробелы схлопнуты, пусто — без папки */
export const FOLDER_MAX = 60
export function normalizeFolder(name: string | null | undefined): string | null {
  if (name == null) return null
  const v = name.split(/\s+/).filter(Boolean).join(' ').slice(0, FOLDER_MAX)
  return v || null
}

export const folderOf = (c: Pick<Character, 'folder'>): string | null => normalizeFolder(c.folder)

/** Папки героев по алфавиту, с числом героев */
export function heroFolders(items: Pick<Character, 'folder'>[]): { name: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const c of items) {
    const f = folderOf(c)
    if (f) counts.set(f, (counts.get(f) ?? 0) + 1)
  }
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name, 'ru'))
}

export function matchesFolder(c: Pick<Character, 'folder'>, filter: FolderFilter): boolean {
  if (filter === ALL_FOLDERS) return true
  return (folderOf(c) ?? NO_FOLDER) === filter
}

/** Фильтр, которого больше нет (папку переименовали или опустошили), — «Все» */
export function liveFilter(filter: FolderFilter, items: Pick<Character, 'folder'>[]): FolderFilter {
  if (filter === ALL_FOLDERS) return filter
  return items.some((c) => matchesFolder(c, filter)) ? filter : ALL_FOLDERS
}

/**
 * «Свой порядок» внутри видимой части (папки): ``id`` встаёт на место ``to`` среди ``subset``,
 * а остальные герои не двигаются — видимые просто меняются местами в общем порядке ``all``.
 */
export function reorderSubset(all: string[], subset: string[], id: string, to: number): string[] {
  const sub = subset.filter((x) => x !== id)
  if (sub.length === subset.length) return all
  sub.splice(Math.max(0, Math.min(sub.length, to)), 0, id)
  const inSub = new Set(sub)
  let k = 0
  return all.map((x) => (inSub.has(x) ? sub[k++] : x))
}

/** Копия встаёт в своём порядке сразу за исходным героем */
export function insertAfter(all: string[], after: string, id: string): string[] {
  const out = all.filter((x) => x !== id)
  const at = out.indexOf(after)
  out.splice(at < 0 ? out.length : at + 1, 0, id)
  return out
}
