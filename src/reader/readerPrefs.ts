/** Где остановился читатель и как он любит читать. Хранится в localStorage этого браузера. */
import { writeJson, readJson } from '../lib/storage'

export type ReaderMode = 'scroll' | 'page' | 'spread'

export const READER_MODES: { id: ReaderMode; label: string }[] = [
  { id: 'scroll', label: 'Лента' },
  { id: 'page', label: 'Страница' },
  { id: 'spread', label: 'Разворот' },
]

export interface ReadingPosition {
  page: number
  pages: number
  at: number
}

const POS_KEY = (bookId: string) => `vantage.reader.pos.${bookId}`
const LEGACY_POS_KEY = (bookId: string) => `vantage.reader.page.${bookId}`
const MODE_KEY = 'vantage.reader.mode'

function read<T>(key: string): T | null {
  return readJson(key) as T | null
}

export function loadPosition(bookId: string): ReadingPosition | null {
  const pos = read<ReadingPosition>(POS_KEY(bookId))
  if (pos && pos.page > 0) return pos
  const legacy = Number(read<number>(LEGACY_POS_KEY(bookId)))
  return legacy > 0 ? { page: legacy, pages: 0, at: 0 } : null
}

export function savePosition(bookId: string, page: number, pages: number): void {
  writeJson(POS_KEY(bookId), { page, pages, at: Date.now() } satisfies ReadingPosition)
}

export function loadMode(): ReaderMode {
  const mode = read<ReaderMode>(MODE_KEY)
  return mode === 'page' || mode === 'spread' || mode === 'scroll' ? mode : 'scroll'
}

export function saveMode(mode: ReaderMode): void {
  writeJson(MODE_KEY, mode)
}
