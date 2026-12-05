/**
 * Библиотека мира (сервер: /api/library, данные — scripts/library): романы и антологии
 * сеттинга, разложенные по сагам, и их EPUB (читать — только после входа).
 */
import { request } from './http'

export type RuStatus = 'official' | 'fan' | 'none'

export interface LibraryWorld {
  world: string
  setting_en: string
  title_ru: string
  books: number
  sagas: number
}

export interface LibraryCycle {
  title_ru: string
  title_en: string
}

export interface LibrarySaga {
  id: string
  title_ru: string
  title_en: string
  /** оттенок корешков (HSL hue) */
  hue: number
  about: string
  cycles: LibraryCycle[]
}

export interface Novel {
  id: string
  /** номер в общем списке по выходу */
  n: number
  title_ru: string
  /** русского издания нет — название переведено дословно */
  title_ru_guess: boolean
  title_en: string
  author: string
  year: number
  saga: string
  /** индекс цикла в saga.cycles */
  cycle: number
  /** место на полке саги, с 1 */
  order: number
  ru_status: RuStatus
  ru_edition: string
  legal_access: string
  notes: string
  /** аннотация; пусто — ещё не написана */
  summary?: string
  /** обложка оригинала (Open Library); null — не нашлась */
  cover?: string | null
  /** размер EPUB в байтах; null — файла нет */
  epub_size: number | null
  /** id для оценок и комментариев (есть в ответе на одну книгу) */
  review_id?: string
}

export interface Library {
  world: string
  setting_en: string
  title_ru: string
  sources: { name: string; url: string }[]
  sagas: LibrarySaga[]
  books: Novel[]
  /** портреты авторов: фото и точка кадрирования */
  authors?: Record<string, { photo: string; pos?: string; zoom?: number; source?: string }>
}

export interface NovelFull {
  world: string
  setting_en: string
  book: Novel
  saga: LibrarySaga
  shelf: Novel[]
}

export interface EpubLinks {
  size: number
  filename: string
  version: string
  read_url: string
  download_url: string
  expires_in: number
}

export interface EpubUploadTarget {
  key: string
  upload_url: string
  method: string
  headers: Record<string, string>
  max_mb: number
}

let worldsCache: Promise<LibraryWorld[]> | null = null

export function getLibraryWorlds(): Promise<LibraryWorld[]> {
  return (worldsCache ??= request<LibraryWorld[]>('/library').catch((e) => {
    worldsCache = null
    throw e
  }))
}

export const getLibrary = (world: string) => request<Library>(`/library/${world}`)

export const getNovel = (world: string, id: string) => request<NovelFull>(`/library/${world}/books/${id}`)

export const getEpubLinks = (world: string, id: string) =>
  request<EpubLinks>(`/library/${world}/books/${id}/epub/links`, { auth: true })

/** Админ: загрузить EPUB книги — адрес, PUT файла, привязка. */
export async function uploadEpub(world: string, id: string, file: File, onProgress?: (share: number) => void): Promise<void> {
  const target = await request<EpubUploadTarget>(`/library/${world}/books/${id}/epub/upload-url`, { method: 'POST', auth: true })
  if (file.size > target.max_mb * 1024 * 1024) throw new Error(`Файл больше ${target.max_mb} МБ`)
  const { resolvePdfUrl } = await import('./bookPdfs')
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(target.method, resolvePdfUrl(target.upload_url))
    for (const [k, v] of Object.entries(target.headers)) xhr.setRequestHeader(k, v)
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total)
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`Загрузка не удалась: ${xhr.status}`)))
    xhr.onerror = () => reject(new Error('Загрузка оборвалась'))
    xhr.send(file)
  })
  await request(`/library/${world}/books/${id}/epub`, { method: 'PUT', auth: true, body: { key: target.key, filename: file.name } })
}

export const deleteEpub = (world: string, id: string) =>
  request<void>(`/library/${world}/books/${id}/epub`, { method: 'DELETE', auth: true })

export const RU_STATUS_LABEL: Record<RuStatus, string> = {
  official: 'Издана на русском',
  fan: 'Любительский перевод',
  none: 'Нет перевода',
}
