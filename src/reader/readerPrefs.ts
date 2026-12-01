/** Где остановился читатель и как он любит читать. Хранится в localStorage этого браузера. */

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
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

export function loadPosition(bookId: string): ReadingPosition | null {
  const pos = read<ReadingPosition>(POS_KEY(bookId))
  if (pos && pos.page > 0) return pos
  const legacy = Number(read<number>(LEGACY_POS_KEY(bookId)))
  return legacy > 0 ? { page: legacy, pages: 0, at: 0 } : null
}

export function savePosition(bookId: string, page: number, pages: number): void {
  try {
    localStorage.setItem(POS_KEY(bookId), JSON.stringify({ page, pages, at: Date.now() } satisfies ReadingPosition))
  } catch {
    /* приватный режим: просто не запоминаем */
  }
}

export function loadMode(): ReaderMode {
  const mode = read<ReaderMode>(MODE_KEY)
  return mode === 'page' || mode === 'spread' || mode === 'scroll' ? mode : 'scroll'
}

export function saveMode(mode: ReaderMode): void {
  try {
    localStorage.setItem(MODE_KEY, JSON.stringify(mode))
  } catch {
    /* не страшно */
  }
}
