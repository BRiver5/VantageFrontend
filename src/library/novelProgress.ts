/** Где читатель остановился в романе библиотеки. Хранится в localStorage этого браузера. */
import { readString, writeJson, readJson } from '../lib/storage'

export interface NovelPosition {
  /** EPUB CFI начала страницы */
  cfi: string
  /** доля прочитанного 0…1; null — разметка книги ещё не посчитана */
  share: number | null
  /** глава, на которой остановились */
  chapter?: string
  at: number
}

const key = (world: string, id: string) => `vantage.novel.pos.${world}.${id}`

export function loadNovelPosition(world: string, id: string): NovelPosition | null {
  const pos = readJson(key(world, id)) as NovelPosition | null
  return pos?.cfi ? pos : null
}

export function saveNovelPosition(world: string, id: string, pos: Omit<NovelPosition, 'at'>): void {
  writeJson(key(world, id), { ...pos, at: Date.now() })
}

/** Разметка страниц книги (epub.js locations): считается секунды, поэтому храним. */
const locKey = (world: string, id: string, version: string) => `vantage.novel.loc.${world}.${id}.${version}`

export function loadLocations(world: string, id: string, version: string): string | null {
  return readString(locKey(world, id, version))
}

export function saveLocations(world: string, id: string, version: string, json: string): void {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i)
      if (k?.startsWith(`vantage.novel.loc.${world}.${id}.`)) localStorage.removeItem(k)
    }
    localStorage.setItem(locKey(world, id, version), json)
  } catch {
    /* переполнено — посчитаем в следующий раз */
  }
}

export type ReaderTheme = 'parchment' | 'night' | 'sepia'

export interface NovelReaderPrefs {
  theme: ReaderTheme
  /** размер шрифта, % */
  font: number
}

const PREFS_KEY = 'vantage.novel.prefs'

export function loadReaderPrefs(): NovelReaderPrefs {
  const p = readJson(PREFS_KEY) as Partial<NovelReaderPrefs> | null
  return {
    theme: p?.theme === 'night' || p?.theme === 'sepia' ? p.theme : 'parchment',
    font: typeof p?.font === 'number' && p.font >= 70 && p.font <= 200 ? p.font : 110,
  }
}

export function saveReaderPrefs(prefs: NovelReaderPrefs): void {
  writeJson(PREFS_KEY, prefs)
}
