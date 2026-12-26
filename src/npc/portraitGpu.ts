/**
 * Портрет на видеокарте посетителя: один кадр в фоновом потоке, после кадра она сразу свободна. Движок лежит на сервере и
 * качается при первом портрете. Телефонам, слабым компьютерам и всем, у кого 3D не вышло или медлит, рисует сервер.
 */
import { API_BASE } from '../api/http'
import { readString, writeString } from '../lib/storage'
import type { Look } from './portrait'

/** до этого времени (мс) видеокарту не пробуем: прошлые разы не удались */
const OFF_KEY = 'vantage.portraits.gpuOffUntil'
const DAY_MS = 86_400_000
/** дольше не рисуем: останавливаем поток, видеокарта освобождается */
const LIMIT_MS = 9000
/** медленная связь: столько ждём кадр вместе с загрузкой движка. Скачанное остаётся в кэше браузера */
const LOAD_MS = 60_000
/** прошлый кадр вышел быстрее — следующий подождём, не дёргая сервер */
const QUICK_MS = 3000
/** столько раз подряд не успели — сутки рисует только сервер */
const SLOW_TIMES = 3
/** прогретый поток видеокарту не держит, только память с сетками */
const IDLE_MS = 60_000

type Answer = { blob?: Blob; skip?: boolean; error?: string; loading?: boolean }

let worker: Worker | null = null
let workerUrl = ''
let idle = 0
let slow = 0
let busy = false
/** поток ещё качает файлы движка */
let loading = false
let quick = false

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
  /** прошлый кадр вышел быстро: сервер можно пока не звать */
  quick: boolean
  /** Больше не ждём. Движок докачается и кадр дорисуется в фоне: файлы и шейдеры останутся в кэше браузера, и следующий выйдет быстрее */
  stop: () => void
}

/** null — это устройство портреты не рисует или ещё занято прошлым */
export function drawHere(engine: string, look: Look, seed: number, theme: string | null): Drawing | null {
  if (busy || !able()) return null
  const url = `${API_BASE}/portraits/engine/${engine}/engine/worker.mjs`
  let settle: (blob: Blob | null) => void = () => undefined
  const image = new Promise<Blob | null>((ok) => (settle = ok))
  let open = true
  let limit = 0
  const started = Date.now()
  const finish = (blob: Blob | null, how: 'drawn' | 'skip' | 'slow' | 'broken' | 'unloaded') => {
    if (!open) return
    open = false
    busy = false
    window.clearTimeout(limit)
    window.clearTimeout(tooLong)
    quick = how === 'drawn' && Date.now() - started < QUICK_MS
    if (how === 'drawn') slow = 0
    if (how === 'broken') turnOff()
    if (how === 'slow' && ++slow >= SLOW_TIMES) turnOff()
    if (how === 'drawn' || how === 'skip') idle = window.setTimeout(kill, IDLE_MS)
    else kill()
    settle(blob)
  }
  // время загрузки видеокарте не засчитываем
  const watch = () => {
    window.clearTimeout(limit)
    if (!loading) limit = window.setTimeout(() => finish(null, 'slow'), LIMIT_MS)
  }
  const tooLong = window.setTimeout(() => finish(null, 'unloaded'), LOAD_MS)
  const wasQuick = quick
  busy = true
  try {
    window.clearTimeout(idle)
    if (worker && workerUrl !== url) kill()
    if (!worker) {
      worker = new Worker(url, { type: 'module' })
      workerUrl = url
      loading = true
    }
    watch()
    worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      if (data.loading === undefined) return finish(data.blob ?? null, data.blob ? 'drawn' : data.skip ? 'skip' : 'broken')
      loading = data.loading
      watch()
    }
    // движок не загрузился: сервер обновился или нет связи — это не вина видеокарты
    worker.onerror = () => finish(null, 'unloaded')
    worker.postMessage({ look, seed, theme })
  } catch {
    finish(null, 'unloaded')
  }
  return { image, quick: wasQuick, stop: () => settle(null) }
}
