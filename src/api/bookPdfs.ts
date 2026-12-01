import { API_BASE, request } from './http'

/** У книги есть PDF (сам файл и ссылки — только после входа). */
export interface BookPdfInfo {
  book_id: string
  size: number
}

/** Временные ссылки на PDF книги: живут несколько часов. */
export interface BookPdfLinks extends BookPdfInfo {
  filename: string
  read_url: string
  download_url: string
  expires_in: number
}

interface UploadTarget {
  key: string
  upload_url: string
  method: string
  headers: Record<string, string>
  max_mb: number
}

let pdfsCache: Promise<BookPdfInfo[]> | null = null

/** Какие книги можно читать. Кэш на сессию: список меняется только при загрузке админом. */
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

/**
 * Загрузка PDF админом: файл уходит напрямую в хранилище (мимо API и его лимитов),
 * затем сервер проверяет его и привязывает к книге.
 */
export async function uploadBookPdf(bookId: string, file: File, onProgress?: (share: number) => void): Promise<BookPdfInfo> {
  const target = await request<UploadTarget>(`/book-pdfs/${bookId}/upload-url`, { method: 'POST', auth: true })
  if (file.size > target.max_mb * 1024 * 1024) throw new Error(`Файл больше ${target.max_mb} МБ`)
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(target.method, resolvePdfUrl(target.upload_url))
    for (const [k, v] of Object.entries(target.headers)) xhr.setRequestHeader(k, v)
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total)
    }
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Загрузка: ${xhr.status}`)))
    xhr.onerror = () => reject(new Error('Хранилище не приняло файл (проверьте CORS бакета)'))
    xhr.send(file)
  })
  const info = await request<BookPdfInfo>(`/book-pdfs/${bookId}`, { method: 'PUT', auth: true, body: { key: target.key } })
  pdfsCache = null
  return info
}

export async function deleteBookPdf(bookId: string): Promise<void> {
  await request<void>(`/book-pdfs/${bookId}`, { method: 'DELETE', auth: true })
  pdfsCache = null
}

export function formatMb(bytes: number): string {
  const mb = bytes / (1024 * 1024)
  return `${mb < 10 ? mb.toFixed(1).replace('.', ',') : Math.round(mb)} МБ`
}
