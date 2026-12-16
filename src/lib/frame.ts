/**
 * Кадры: предел частоты, плавный переход за время, цикл на каждый кадр.
 *
 * Предел: requestAnimationFrame идёт с частотой экрана; лишние кадры пропускаем.
 * Небольшой допуск — чтобы при пределе 30 на экране 60 Гц рисовался ровно каждый
 * второй кадр, несмотря на дрожание.
 */
const SLACK_MS = 1.5

export const frameInterval = (maxFps: number): number => (maxFps > 0 ? 1000 / maxFps : 0)

/** Счётчик: true — этот кадр рисуем. maxFps ≤ 0 — без предела */
export function createFrameCap(): (now: number, maxFps: number) => boolean {
  let last = -Infinity
  return (now, maxFps) => {
    const iv = frameInterval(maxFps)
    if (iv <= 0) {
      last = now
      return true
    }
    const passed = now - last
    if (passed < iv - SLACK_MS) return false
    // сохраняем ритм: остаток переносим, но не копим долг после долгой паузы
    last = passed < iv * 2 ? last + iv : now
    return true
  }
}

/**
 * Плавный переход за ms: step получает долю 0..1 на каждом кадре, последний раз — ровно 1.
 * ms ≤ 0 — сразу 1. step вернул false — переход обрывается без done.
 * Ответ — отмена (step больше не вызовется, done тоже).
 */
export function tween(ms: number, step: (p: number) => void | false, done?: () => void): () => void {
  const t0 = performance.now()
  let raf = 0
  const frame = () => {
    const p = ms <= 0 ? 1 : Math.min(1, Math.max(0, (performance.now() - t0) / ms))
    if (step(p) === false) return
    if (p < 1) raf = requestAnimationFrame(frame)
    else done?.()
  }
  raf = requestAnimationFrame(frame)
  return () => cancelAnimationFrame(raf)
}

/** fn на каждом кадре экрана, первый раз — сразу. Ответ — остановка */
export function everyFrame(fn: () => void): () => void {
  let raf = 0
  const frame = () => {
    raf = requestAnimationFrame(frame)
    fn()
  }
  frame()
  return () => cancelAnimationFrame(raf)
}
