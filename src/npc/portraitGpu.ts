/**
 * Портрет на видеокарте посетителя: один кадр в фоновом потоке, после кадра она сразу свободна. Движок лежит на сервере и
 * качается при первом портрете. Телефонам, слабым компьютерам и всем, у кого 3D не вышло или медлит, рисует сервер.
 */
import { API_BASE } from '../api/http'
import { readString, writeString } from '../lib/storage'
import type { Look } from './portrait'

/** до этого времени (мс) видеокарту не пробуем: прошлые разы не удались */
const OFF_KEY = 'vantage.portraits.gpuOff'
const DAY_MS = 86_400_000
/** дольше не рисуем: останавливаем поток, видеокарта освобождается */
const LIMIT_MS = 9000
/** столько раз подряд не успели — сутки рисует только сервер */
const SLOW_TIMES = 3
/** прогретый поток видеокарту не держит, только память с сетками */
const IDLE_MS = 60_000

type Answer = { blob?: Blob; skip?: boolean; error?: string }

let worker: Worker | null = null
let workerUrl = ''
let idle = 0
let slow = 0
let busy: (() => void) | null = null

const turnOff = () => writeString(OFF_KEY, String(Date.now() + DAY_MS))

function able(): boolean {
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || typeof DecompressionStream === 'undefined') return false
  if (matchMedia('(pointer: coarse)').matches || navigator.hardwareConcurrency < 6) return false
  // есть только в Chromium и не бывает больше 8 ГБ
  if (((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) < 8) return false
  return Date.now() > Number(readString(OFF_KEY) ?? 0)
}

function kill() {
  window.clearTimeout(idle)
  worker?.terminate()
  worker = null
}

export interface Drawing {
  /** null — не вышло, пусть рисует сервер */
  image: Promise<Blob | null>
  /** больше не нужно: недорисованный кадр бросаем. late — сервер успел раньше */
  stop: (late?: boolean) => void
}

/** null — это устройство портреты не рисует */
export function drawHere(engine: string, look: Look, seed: number, theme: string | null): Drawing | null {
  if (!able()) return null
  busy?.() // прошлый портрет уже не нужен
  const url = `${API_BASE}/portraits/engine/${engine}/engine/worker.mjs`
  let settle: (blob: Blob | null) => void = () => undefined
  const image = new Promise<Blob | null>((ok) => (settle = ok))
  let open = true
  const finish = (blob: Blob | null, how: 'drawn' | 'skip' | 'slow' | 'broken' | 'dropped') => {
    if (!open) return
    open = false
    busy = null
    window.clearTimeout(limit)
    if (how === 'drawn') slow = 0
    if (how === 'broken') turnOff()
    if (how === 'slow' && ++slow >= SLOW_TIMES) turnOff()
    if (how === 'drawn' || how === 'skip') idle = window.setTimeout(kill, IDLE_MS)
    else kill()
    settle(blob)
  }
  const limit = window.setTimeout(() => finish(null, 'slow'), LIMIT_MS)
  busy = () => finish(null, 'dropped')
  try {
    window.clearTimeout(idle)
    if (worker && workerUrl !== url) kill()
    worker ??= new Worker(url, { type: 'module' })
    workerUrl = url
    worker.onmessage = ({ data }: MessageEvent<Answer>) => finish(data.blob ?? null, data.blob ? 'drawn' : data.skip ? 'skip' : 'broken')
    // движок не загрузился: сервер обновился или нет связи — это не вина видеокарты
    worker.onerror = () => finish(null, 'dropped')
    worker.postMessage({ look, seed, theme })
  } catch {
    finish(null, 'dropped')
  }
  return { image, stop: (late) => finish(null, late ? 'slow' : 'dropped') }
}
