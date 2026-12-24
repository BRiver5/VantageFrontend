/** Портреты НИП: один фоновый поток на всю страницу, рисует по очереди для того, кто попросил последним. */

export type Look = Record<string, string>
/** image — кадр; none — такой народ не рисуем или браузер не умеет */
type Answer = { id: number; image?: ImageBitmap; none?: boolean; error?: string; lost?: boolean }
type Listener = (image: ImageBitmap | null) => void

const IDLE_MS = 60_000

let worker: Worker | null = null
let listeners = new Map<number, Listener>()
let lastId = 0
let idle = 0

function stop() {
  worker?.terminate()
  worker = null
  const waiting = listeners
  listeners = new Map()
  waiting.forEach((tell) => tell(null))
}

function start(): Worker | null {
  if (worker) return worker
  if (typeof OffscreenCanvas === 'undefined' || typeof DecompressionStream === 'undefined') return null
  worker = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }: MessageEvent<Answer>) => {
    if (data.lost) return stop() // видеокарта сбросила контекст: следующий портрет поднимет поток заново
    if (data.error) console.warn('Портрет не нарисован:', data.error)
    const tell = listeners.get(data.id)
    if (tell) tell(data.image ?? null)
    else data.image?.close()
  }
  worker.onerror = stop
  return worker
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
    listeners.set(id, onImage)
    w.postMessage({ id, look, seed, theme })
  } else onImage(null)
  return {
    turn: (by) => listeners.has(id) && worker?.postMessage({ id, turn: by }),
    close: () => {
      listeners.delete(id)
      window.clearTimeout(idle)
      // сетки и текстуры занимают память: без портретов на экране поток закрывается
      idle = window.setTimeout(() => !listeners.size && stop(), IDLE_MS)
    },
  }
}
