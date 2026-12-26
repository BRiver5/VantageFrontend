/**
 * Портреты НИП: один фоновый поток на всю страницу. Большой портрет (openPortrait) рисуется для того, кто попросил
 * последним; книжные иллюстрации (faceShot) — по очереди между портретами и запоминаются в браузере.
 */
import workerUrl from './worker.mjs?worker&url'

export type Look = Record<string, string>
/** image — кадр; blob — снимок; none — такой народ не рисуем или браузер не умеет */
type Answer = { id: number; image?: ImageBitmap; blob?: Blob; none?: boolean; error?: string; lost?: boolean }
type Listener = (image: ImageBitmap | null) => void

const IDLE_MS = 60_000

let worker: Worker | null = null
let listeners = new Map<number, Listener>()
/** портреты, которых ещё ждут: снимки пропускают их вперёд */
const waiting = new Set<number>()
let lastId = 0
let idle = 0

function stop() {
  worker?.terminate()
  worker = null
  const left = listeners
  listeners = new Map()
  waiting.clear()
  left.forEach((tell) => tell(null))
  const shot = now
  now = null
  shot?.done(null)
}

function start(): Worker | null {
  if (worker) return worker
  if (typeof OffscreenCanvas === 'undefined' || typeof DecompressionStream === 'undefined') return null
  worker = new Worker(workerUrl, { type: 'module' })
  worker.onmessage = ({ data }: MessageEvent<Answer>) => {
    if (data.lost) return stop() // видеокарта сбросила контекст: следующий портрет поднимет поток заново
    if (data.error) console.warn('Портрет не нарисован:', data.error)
    waiting.delete(data.id)
    if (now?.id === data.id) {
      const shot = now
      now = null
      shot.done(data.blob ?? null, !data.error)
    } else {
      const tell = listeners.get(data.id)
      if (tell) tell(data.image ?? null)
      else data.image?.close()
    }
    pump()
  }
  worker.onerror = stop
  return worker
}

/** Сетки и текстуры занимают память: без портретов на экране и снимков в очереди поток закрывается */
function rest() {
  window.clearTimeout(idle)
  idle = window.setTimeout(() => !listeners.size && !now && !queue.length && stop(), IDLE_MS)
}

export interface Portrait {
  /** повернуть голову на столько радиан от исходного ракурса */
  turn: (by: number) => void
  close: () => void
}

/** Нарисовать портрет по тегам внешности. Один и тот же seed даёт одно и то же лицо. */
export function openPortrait(look: Look, seed: number, theme: string | null, onImage: Listener): Portrait {
  window.clearTimeout(idle)
  const id = ++lastId
  const w = start()
  if (w) {
    // поток рисует только последний из попросивших
    waiting.clear()
    waiting.add(id)
    listeners.set(id, onImage)
    w.postMessage({ id, look, seed, theme })
  } else onImage(null)
  return {
    turn: (by) => listeners.has(id) && worker?.postMessage({ id, turn: by }),
    close: () => {
      listeners.delete(id)
      waiting.delete(id)
      rest()
      pump()
    },
  }
}

/* ---------- иллюстрации ---------- */

interface Shot {
  id: number
  key: string
  look: Look
  seed: number
  theme: string | null
  shot: 'face' | 'full'
  /** сколько мест на странице его ждут: ушли все — рисовать незачем */
  want: number
  /** sure — ответ окончательный, его можно запомнить */
  done: (blob: Blob | null, sure?: boolean) => void
}

/** в имени файла потока — отпечаток сборки: новая версия рисования заводит новое хранилище */
const STORE = 'vantage-faces-'
const STORE_NAME = STORE + workerUrl.replace(/^.*\//, '').replace(/\W+/g, '-')
const STORE_MAX = 600

let now: Shot | null = null
const queue: Shot[] = []
const shots = new Map<string, { shot: Shot; url: Promise<string | null> }>()

function pump() {
  if (now || waiting.size) return
  while (queue.length && !queue[0].want) {
    const [gone] = queue.splice(0, 1)
    shots.delete(gone.key)
  }
  const next = queue.shift()
  if (!next) return
  const w = start()
  if (!w) return next.done(null, true)
  now = next
  next.id = ++lastId
  w.postMessage({ id: next.id, look: next.look, seed: next.seed, theme: next.theme, shot: next.shot })
  rest()
}

/** Хранилище снимков; в разработке рисование меняется без смены имени файла — там не храним */
async function openStore(): Promise<Cache | null> {
  if (import.meta.env.DEV || typeof caches === 'undefined') return null
  try {
    for (const name of await caches.keys()) if (name.startsWith(STORE) && name !== STORE_NAME) await caches.delete(name)
    return await caches.open(STORE_NAME)
  } catch {
    return null
  }
}
let storeOpen: Promise<Cache | null> | null = null
const store = () => (storeOpen ??= openStore())

async function keep(path: string, blob: Blob) {
  try {
    const s = await store()
    if (!s) return
    await s.put(path, new Response(blob))
    const all = await s.keys()
    if (all.length > STORE_MAX) for (const old of all.slice(0, all.length - STORE_MAX + 50)) await s.delete(old)
  } catch {
    // места нет — нарисуем в следующий раз
  }
}

/** 53-битный отпечаток строки (cyrb53): имя снимка в хранилище */
function hash(s: string): string {
  let a = 0xdeadbeef
  let b = 0x41c6ce57
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}

/** Иллюстрация (webp): 'face' — голова, 'full' — портрет целиком. Адрес картинки или null, если такой народ не рисуем. release — больше не нужна. */
export function faceShot(look: Look, seed: number, theme: string | null, size: Shot['shot'] = 'face'): { url: Promise<string | null>; release: () => void } {
  const key = JSON.stringify([seed, theme, Object.entries(look).sort(([a], [b]) => (a < b ? -1 : 1)), ...(size === 'full' ? [size] : [])])
  let entry = shots.get(key)
  if (!entry) {
    const path = `/faces/${hash(key)}`
    const shot: Shot = { id: 0, key, look, seed, theme, shot: size, want: 0, done: () => undefined }
    const url = store()
      .then((s) => s?.match(path))
      .then((hit) => hit?.blob())
      .catch(() => undefined)
      .then(
        (hit) =>
          hit ??
          new Promise<Blob | null>((ok) => {
            shot.done = (blob, sure) => {
              if (blob) void keep(path, blob)
              else if (!sure) shots.delete(key)
              ok(blob)
            }
            // большой портрет открыли нарочно: он идёт впереди мелких лиц
            if (size === 'full') queue.unshift(shot)
            else queue.push(shot)
            pump()
          }),
      )
      .then((blob) => blob && URL.createObjectURL(blob))
    entry = { shot, url }
    shots.set(key, entry)
  }
  const { shot, url } = entry
  shot.want++
  return { url, release: () => void shot.want-- }
}

/** Портрет целиком файлом webp — загрузить в медиатеку; null — такой народ не рисуем */
export async function portraitFile(look: Look, seed: number, theme: string | null, name: string): Promise<File | null> {
  const { url, release } = faceShot(look, seed, theme, 'full')
  const found = await url
  release()
  if (!found) return null
  const blob = await (await fetch(found)).blob()
  return new File([blob], `${name}.webp`, { type: blob.type })
}
