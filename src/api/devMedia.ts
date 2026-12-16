/**
 * В разработке файлы сервера (…/media/…) берём через прокси Vite с того же адреса: сервер разрешает
 * CORS только своим доменам, а без CORS их не примут ни WebGL (картинки), ни Web Audio (музыка).
 * В сборке — как есть.
 */
export function textureUrl(url: string, dev = import.meta.env.DEV, origin = typeof location === 'undefined' ? '' : location.origin): string {
  if (!dev) return url
  try {
    const u = new URL(url, origin || 'http://localhost')
    return u.origin !== origin && u.pathname.startsWith('/media/') ? `${u.pathname}${u.search}` : url
  } catch {
    return url
  }
}

/** то же для звука */
export const mediaFetchUrl = textureUrl
