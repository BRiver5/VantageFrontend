/**
 * В разработке файлы сервера (…/media/…) берём через прокси Vite с того же адреса: сервер разрешает
 * CORS только своим доменам, а без CORS их не примут ни WebGL (картинки), ни Web Audio (музыка).
 * В сборке звук — как есть, а у картинок своя метка в адресе. Обычный <img> кладёт файл в кэш браузера без
 * разрешения CORS, и WebGL, взяв его оттуда по тому же адресу, получает отказ: на карте нет предметов.
 */
export function textureUrl(url: string, dev = import.meta.env.DEV, origin = typeof location === 'undefined' ? '' : location.origin): string {
  try {
    const u = new URL(url, origin || 'http://localhost')
    if (!dev) {
      if (u.origin === origin || !u.pathname.startsWith('/media/') || !/^https?:/.test(u.protocol)) return url
      u.searchParams.set('cors', '1')
      return u.href
    }
    return u.origin !== origin && u.pathname.startsWith('/media/') ? `${u.pathname}${u.search}` : url
  } catch {
    return url
  }
}

/** то же для звука: в сборке адрес не меняется, скачанная музыка остаётся в кэше */
export const mediaFetchUrl = (url: string): string => (import.meta.env.DEV ? textureUrl(url) : url)
