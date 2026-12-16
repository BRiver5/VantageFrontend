/**
 * Расписание случайного слоя фона (гром раз в 20–60 с). Сервер тиков не шлёт:
 * каждый клиент выводит одни и те же моменты из зерна комнаты, id слоя и
 * started_at, поэтому гром у всех гремит одновременно — и у того, кто зашёл позже.
 */
import { hashString, seededRandom } from '../../lib/random'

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
  const rnd = seededRandom(hashString(`${c.seed}:${c.layerId}:${c.startedAt}`))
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
