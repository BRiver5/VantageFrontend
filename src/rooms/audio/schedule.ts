/**
 * Расписание случайного слоя фона (гром раз в 20–60 с). Сервер тиков не шлёт:
 * каждый клиент выводит одни и те же моменты из зерна комнаты, id слоя и
 * started_at, поэтому гром у всех гремит одновременно — и у того, кто зашёл позже.
 */

/** 32-битный хеш строки (FNV-1a) */
export function hash32(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** mulberry32: маленький быстрый ГПСЧ, одинаковый во всех браузерах */
export function prng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Hit = {
  /** момент удара, мс по серверным часам */
  at: number
  /** лёгкий разброс высоты, чтобы один и тот же файл не звучал под копирку */
  rate: number
}

export type RandomLayerClock = {
  seed: number
  layerId: string
  /** started_at слоя, мс */
  startedAt: number
  everyMin: number
  everyMax: number
}

const MAX_STEPS = 200_000

/**
 * Удары в окне [from, to). Последовательность всегда считается от started_at,
 * поэтому окно можно двигать как угодно — моменты не меняются. Первый удар —
 * через половину обычного промежутка: после включения не приходится ждать минуту.
 */
export function hitsBetween(c: RandomLayerClock, from: number, to: number): Hit[] {
  const lo = Math.max(1, Math.min(c.everyMin, c.everyMax)) * 1000
  const hi = Math.max(1, Math.max(c.everyMin, c.everyMax)) * 1000
  const rnd = prng(hash32(`${c.seed}:${c.layerId}:${c.startedAt}`))
  const out: Hit[] = []
  let t = c.startedAt + (lo + rnd() * (hi - lo)) * 0.5
  for (let i = 0; i < MAX_STEPS && t < to; i++) {
    const rate = 0.94 + rnd() * 0.12
    if (t >= from) out.push({ at: t, rate })
    t += lo + rnd() * (hi - lo)
  }
  return out
}

/** позиция петли, с: все слушают одно и то же место дорожки */
export function loopOffset(startedAt: number, now: number, duration: number): number {
  if (!(duration > 0)) return 0
  const p = (now - startedAt) / 1000
  return ((p % duration) + duration) % duration
}

/**
 * Бесшовная петля из записи, которая петлёй не задумывалась: хвост (fade сэмплов)
 * накладывается на начало с равномощным кроссфейдом, длина становится L − fade.
 * Конец новой дорожки переходит в её начало без щелчка.
 */
export function crossfadeLoop(input: Float32Array, fade: number): Float32Array {
  const len = input.length
  const x = Math.max(0, Math.min(Math.floor(fade), Math.floor(len / 4)))
  if (x < 2) return input.slice()
  const n = len - x
  const out = input.slice(0, n)
  for (let i = 0; i < x; i++) {
    const k = i / x
    const fadeIn = Math.sin((k * Math.PI) / 2)
    const fadeOut = Math.cos((k * Math.PI) / 2)
    out[i] = input[i] * fadeIn + input[n + i] * fadeOut
  }
  return out
}
