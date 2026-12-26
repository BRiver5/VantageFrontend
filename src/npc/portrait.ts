/** Портреты НИП: готовая картинка с сервера (/api/portraits). Новый портрет рисуется там несколько секунд, повторный и взятый из запаса отдаётся сразу.
 *  Большой портрет генератора, которого в запасе нет, пробует нарисовать видеокарта посетителя (portraitGpu.ts). */
import { useEffect, useState } from 'react'

import { API_BASE } from '../api/http'
import type { GeneratedSet } from '../api/namegen'
import { drawHere } from './portraitGpu'

export type Look = Record<string, string>
/** photo — живой портрет генератора, face — лицо книжной иллюстрацией, full — иллюстрация целиком */
export type Shot = 'photo' | 'face' | 'full'

/** дольше этого портрета не ждём */
const GIVE_UP_MS = 180_000
/** лиц на странице бывает много: столько запросов ждут сервер одновременно, остальным запросам нужны соединения */
const AT_ONCE = 3

export function portraitUrl(look: Look, face: number, theme: string | null, shot: Shot): string {
  // порядок тегов постоянный: одному лицу — один адрес в кэше браузера
  const tags = Object.fromEntries(Object.entries(look).sort(([a], [b]) => (a < b ? -1 : 1)))
  const q = new URLSearchParams({ look: JSON.stringify(tags), face: String(face) })
  if (theme) q.set('theme', theme)
  return `${API_BASE}/portraits/npc/${shot}?${q}`
}

let busy = 0
const line: (() => void)[] = []

async function turn(): Promise<() => void> {
  if (busy >= AT_ONCE) await new Promise<void>((go) => line.push(go))
  else busy++
  return () => {
    const next = line.shift()
    if (next) next()
    else busy--
  }
}

const pause = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((ok, fail) => {
    const stop = () => {
      window.clearTimeout(timer)
      fail(signal?.reason)
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', stop)
      ok()
    }, ms)
    signal?.addEventListener('abort', stop, { once: true })
  })

async function ask(url: string, signal?: AbortSignal): Promise<Blob | null> {
  const until = Date.now() + GIVE_UP_MS
  for (;;) {
    signal?.throwIfAborted()
    const res = await fetch(url, { signal })
    if (res.status === 204) return null
    if (res.ok) return res.blob()
    // 503 — ещё рисуется: сервер не держит соединение долго и просит зайти снова
    if (res.status !== 503 || Date.now() > until) throw new Error(`Портрет не получен: ${res.status}`)
    await pause((Number(res.headers.get('Retry-After')) || 2) * 1000, signal)
  }
}

/** Картинка webp; null — такой народ не рисуем */
export async function loadPortrait(look: Look, face: number, theme: string | null, shot: Shot, signal?: AbortSignal): Promise<Blob | null> {
  const url = portraitUrl(look, face, theme, shot)
  if (shot !== 'face') return ask(url, signal)
  const done = await turn()
  try {
    return await ask(url, signal)
  } finally {
    done()
  }
}

/** Столько ждём видеокарту, прежде чем позвать и сервер, если прошлый кадр вышел быстро. Иначе зовём сразу */
const HEAD_START_MS = 2000

/** Портрет генератора: из запаса — сразу; иначе рисует видеокарта, а если она не справилась или медлит — ещё и сервер. Берём того, кто первый. */
export async function bestPortrait(look: Look, face: number, theme: string | null, hint: GeneratedSet['portrait'], signal?: AbortSignal): Promise<Blob | null> {
  const here = hint && !hint.ready ? drawHere(hint.engine, look, face, theme) : null
  if (!here) return loadPortrait(look, face, theme, 'photo', signal)
  const server = new AbortController()
  const stop = () => {
    here.stop()
    server.abort(signal?.reason)
  }
  signal?.addEventListener('abort', stop, { once: true })
  try {
    const early = await Promise.race([here.image, pause(here.quick ? HEAD_START_MS : 0, signal)])
    if (early) return early
    const fromServer = loadPortrait(look, face, theme, 'photo', server.signal).then((blob) => ({ blob }))
    const mine = here.image.then((blob) => (blob ? { blob } : fromServer))
    // сервер не ответил — вся надежда на видеокарту, и наоборот
    const first = await Promise.race([mine, fromServer.catch(() => mine)])
    return first.blob
  } finally {
    signal?.removeEventListener('abort', stop)
    // проигравшего больше не ждём
    stop()
  }
}

/** Адрес картинки для <img>: undefined — рисуется, null — показать нечего */
export function usePortrait(
  look: Look | undefined,
  face: number | null | undefined,
  theme: string | null,
  shot: Shot,
  hint?: GeneratedSet['portrait'],
): string | null | undefined {
  const url = look?.people && face != null ? portraitUrl(look, face, theme, shot) : null
  const [found, setFound] = useState<{ url: string; src: string | null } | null>(null)
  useEffect(() => {
    if (!url || !look || face == null) return
    const stop = new AbortController()
    let src: string | null = null
    const wanted = shot === 'photo' ? bestPortrait(look, face, theme, hint, stop.signal) : loadPortrait(look, face, theme, shot, stop.signal)
    wanted.then(
      (blob) => {
        if (stop.signal.aborted) return
        src = blob && URL.createObjectURL(blob)
        setFound({ url, src })
      },
      () => !stop.signal.aborted && setFound({ url, src: null }),
    )
    return () => {
      stop.abort()
      if (src) URL.revokeObjectURL(src)
    }
    // look — новый объект при каждом ответе сервера, а картинку задаёт адрес
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url])
  if (!url) return null
  return found?.url === url ? found.src : undefined
}

/** Портрет целиком файлом webp — загрузить в медиатеку; null — такой народ не рисуем */
export async function portraitFile(look: Look, face: number, theme: string | null, name: string): Promise<File | null> {
  const blob = await loadPortrait(look, face, theme, 'full')
  return blob && new File([blob], `${name}.webp`, { type: 'image/webp' })
}
