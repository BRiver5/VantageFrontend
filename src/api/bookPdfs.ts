/**
 * API PDF книг: какие книги можно читать и временные ссылки на файл.
 */
import { API_BASE, request } from './http'

/** У книги есть PDF (сам файл и ссылки — только после входа). */
export interface BookPdfInfo {
  book_id: string
  size: number
}

/** Временные ссылки на PDF книги: живут несколько часов. */
export interface BookPdfLinks extends BookPdfInfo {
  filename: string
  /** меняется при замене файла; у старого сервера его нет */
  version?: string
  read_url: string
  download_url: string
  expires_in: number
}

let pdfsCache: Promise<BookPdfInfo[]> | null = null

/** Какие книги можно читать. Кэш на сессию: список меняется только при загрузке в админке. */
export function getBookPdfs(fresh = false): Promise<BookPdfInfo[]> {
  if (fresh || !pdfsCache) {
    pdfsCache = request<BookPdfInfo[]>('/book-pdfs').catch((e) => {
      pdfsCache = null
      throw e
    })
  }
  return pdfsCache
}

export function getBookPdfLinks(bookId: string): Promise<BookPdfLinks> {
  return request<BookPdfLinks>(`/book-pdfs/${bookId}/links`, { auth: true })
}

/** Адрес от сервера: подписанный адрес R2 (абсолютный) или /api/… для локального хранилища. */
export function resolvePdfUrl(url: string): string {
  if (/^https?:\/\//.test(url)) return url
  return url.startsWith('/api/') ? `${API_BASE}${url.slice(4)}` : url
}

export function formatMb(bytes: number): string {
  const mb = bytes / (1024 * 1024)
  return `${mb < 10 ? mb.toFixed(1).replace('.', ',') : Math.round(mb)} МБ`
}
