/**
 * Книги в Cache Storage браузера: второй раз книга открывается мгновенно и без сети.
 *
 * Подписанная ссылка R2 каждый раз новая, поэтому обычный HTTP-кеш браузера тут не помогает.
 * Ключ кеша — id книги и версия файла от сервера: замена PDF в админке даёт новую версию,
 * и старая копия удаляется.
 */

const CACHE_NAME = 'vantage-books-v1'
const keyFor = (bookId: string, version: string) => `/book-cache/${bookId}/${version}`

function cacheAvailable(): boolean {
  return typeof caches !== 'undefined' && window.isSecureContext
}

export async function readCachedPdf(bookId: string, version: string): Promise<ArrayBuffer | null> {
  if (!cacheAvailable()) return null
  try {
    const cache = await caches.open(CACHE_NAME)
    const hit = await cache.match(keyFor(bookId, version))
    return hit ? await hit.arrayBuffer() : null
  } catch {
    return null
  }
}

/**
 * Качает файл целиком и кладёт в кеш. Возвращает false, если кеш недоступен или скачать не вышло
 * (читалке это не мешает: книга уже открыта по Range-запросам).
 */
export async function savePdfToCache(
  bookId: string,
  version: string,
  url: string,
  onProgress: (share: number) => void,
  signal: AbortSignal,
): Promise<boolean> {
  if (!cacheAvailable()) return false
  try {
    const res = await fetch(url, { signal })
    if (!res.ok || !res.body) return false
    const total = Number(res.headers.get('Content-Length')) || 0
    const reader = res.body.getReader()
    const chunks: BlobPart[] = []
    let got = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value as BlobPart)
      got += value.byteLength
      if (total) onProgress(Math.min(1, got / total))
    }
    const cache = await caches.open(CACHE_NAME)
    const key = keyFor(bookId, version)
    await cache.put(key, new Response(new Blob(chunks, { type: 'application/pdf' }), {
      headers: { 'Content-Type': 'application/pdf', 'Content-Length': String(got) },
    }))
    // прежние версии этой книги больше не нужны
    for (const req of await cache.keys()) {
      const path = new URL(req.url).pathname
      if (path.startsWith(`/book-cache/${bookId}/`) && path !== key) await cache.delete(req)
    }
    void navigator.storage?.persist?.().catch(() => false)
    return true
  } catch {
    return false
  }
}
