/**
 * API медиа: загрузка картинок и видео, уменьшенные копии, рамка кадрирования арта в адресе,
 * галерея картинок записи и свои загрузки.
 */
import type { UploadResponse } from '../types/rooms'
import { ApiError, request } from './http'

/** Размер картинок в ответе: сервер подменяет ссылки на уменьшенные копии */
export type ImageQuality = 'high' | 'medium' | 'low'

/* ---------- Картинки ---------- */

/**
 * Загрузить картинку в хранилище (PNG, JPEG, GIF, WebP, SVG). В сущности
 * сохраняют `url` из ответа; уменьшенные копии сервер делает сам.
 */
export function uploadMedia(file: File): Promise<UploadResponse> {
  const form = new FormData()
  form.append('file', file)
  return request<UploadResponse>('/media/upload', { method: 'POST', body: form, auth: true }).catch((e: unknown) => {
    throw uploadError(e)
  })
}

/** Загрузить видео (MP4, WebM, MOV до 100 МБ) — для постов ленты */
export function uploadVideo(file: File): Promise<{ url: string; filename: string; kind: 'video' }> {
  const form = new FormData()
  form.append('file', file)
  return request<{ url: string; filename: string; kind: 'video' }>('/media/upload-video', { method: 'POST', body: form, auth: true }).catch((e: unknown) => {
    if (!(e instanceof ApiError)) throw e
    if (e.status === 413) throw new ApiError('Видео больше 100 МБ', 413, e.body)
    if (e.status === 400) throw new ApiError('Это не видео: подойдут MP4, WebM или MOV', 400, e.body)
    throw e
  })
}

/** Понятный текст ошибки загрузки: сервер проверяет содержимое и размер файла */
export function uploadError(e: unknown): unknown {
  if (!(e instanceof ApiError)) return e
  if (e.status === 413) return new ApiError('Файл больше 20 МБ', 413, e.body)
  if (e.status === 400) return new ApiError('Это не картинка: подойдут PNG, JPEG, GIF, WebP или SVG без скриптов', 400, e.body)
  return e
}

/**
 * Адрес нужного размера для картинки нашего хранилища. Нужен там, где `quality`
 * не работает, — в событиях WebSocket адреса всегда исходные. Чужие сайты, SVG и
 * уже уменьшенные копии не трогаем.
 */
export function imageVariant(url: string, quality: ImageQuality): string {
  const [base, hash] = cutHash(url)
  const own = /\/media\/[^?#]+\.(png|jpe?g|gif|webp)$/i.test(base)
  const already = /\.(medium|low)\.webp$/i.test(base)
  return quality === 'high' || !own || already ? url : `${base}.${quality}.webp${hash}`
}

/* ---------- кадр картинки ---------- */

/**
 * Как показать картинку в рамке: куда смотрит обрезка (x, y — проценты, как в
 * `object-position`) или целиком, без обрезки. Хранится в самой ссылке после «#»
 * (`…/a.webp#x=40&y=20`, `#fit=whole`): браузер эту часть не скачивает, серверу
 * она не нужна, а все места, где ссылка уже лежит строкой, получают кадр даром.
 */
export type ArtFrame = { x: number; y: number; whole: boolean }

const cutHash = (url: string): [string, string] => {
  const at = url.indexOf('#')
  return at < 0 ? [url, ''] : [url.slice(0, at), url.slice(at)]
}

export function splitFrame(url: string | null | undefined): { src: string | undefined; frame: ArtFrame | null } {
  if (!url) return { src: url ?? undefined, frame: null }
  const [base, hash] = cutHash(url)
  if (!hash) return { src: url, frame: null }
  const p = new URLSearchParams(hash.slice(1))
  if (!p.has('x') && !p.has('y') && !p.has('fit')) return { src: url, frame: null }
  const pct = (k: string) => {
    const v = p.get(k)
    const n = v === null ? NaN : Number(v)
    return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 50
  }
  return { src: base, frame: { x: pct('x'), y: pct('y'), whole: p.get('fit') === 'whole' } }
}

/** Ссылка с кадром; `null` — убрать кадр */
export function withFrame(url: string, frame: ArtFrame | null): string {
  const src = splitFrame(url).src ?? url
  if (!frame) return src
  return `${src}#x=${Math.round(frame.x)}&y=${Math.round(frame.y)}${frame.whole ? '&fit=whole' : ''}`
}

/** Ссылка без кадра — для сравнения и скачивания */
export const stripFrame = (url: string): string => splitFrame(url).src ?? url

/** Плейсхолдер dnd.su вместо настоящей картинки */
export function realImage(urls: string[] | null | undefined): string | null {
  const u = urls?.find((x) => x && !x.includes('thumbnail'))
  return u ?? null
}

/** Арт происхождения: своя картинка подрасы, иначе картинка расы */
export function originImage(
  race: { image_gallery?: string[] | null } | null | undefined,
  subrace?: { image_gallery?: string[] | null } | null,
): string | null {
  return realImage(subrace?.image_gallery) ?? realImage(race?.image_gallery)
}

/**
 * Наши вырезанные фигуры лежат в `/media/`. Всё остальное (галерея dnd.su) —
 * картинка с фоном: её нельзя ставить «в полный рост», только в рамку.
 */
export function isFramedArt(src: string | null | undefined): boolean {
  return !!src && !src.includes('/media/')
}

/* ---------- Галерея Vantage ---------- */

/** Разделы галереи: как entity у сервера */
export type GalleryEntity =
  | 'creatures'
  | 'items'
  | 'equipment'
  | 'races'
  | 'subraces'
  | 'classes'
  | 'subclasses'
  | 'feats'
  | 'backgrounds'
  | 'termins'
  | 'locations'
  | 'religions'
  | 'communities'
  | 'settings'
  | 'homebrew'

export interface GalleryImage {
  url: string
  /** запись, у которой эта картинка */
  name: string
  entity: GalleryEntity
  id: string
}

/** Картинки каталога (и опубликованного своего — entity=homebrew) с поиском по названию записи */
export function galleryImages(opts: { q?: string; entity?: GalleryEntity | null; skip?: number; limit?: number } = {}) {
  const params = new URLSearchParams()
  if (opts.q?.trim()) params.set('q', opts.q.trim())
  if (opts.entity) params.set('entity', opts.entity)
  if (opts.skip) params.set('skip', String(opts.skip))
  if (opts.limit) params.set('limit', String(opts.limit))
  const qs = params.toString()
  return request<{ items: GalleryImage[]; has_more: boolean }>(`/media/gallery${qs ? `?${qs}` : ''}`, { auth: 'optional' })
}

/** Мои загрузки — то, что я загружал через /media/upload */
export function myUploads(skip = 0, limit = 60) {
  return request<{ items: { url: string; created_at: string }[]; has_more: boolean }>(`/media/mine?skip=${skip}&limit=${limit}`, { auth: true })
}
