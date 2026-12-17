/**
 * Верстак кубиков: цикл отрисовки витрины, который рисует только пока холст виден, а в покое — 30 кадров
 * в секунду.
 */
import type { Engine } from './babylon'
import { createFrameCap } from '../../lib/frame'

/** Частота витрины в покое: кубик вращается медленно, 30 кадров хватает с запасом */
const IDLE_FPS = 30
/** Сколько после касания рисовать на полной частоте экрана: крутят рукой, полка выдвигает кубик */
const AWAKE_MS = 1500

export interface VisibleLoop {
  /** на время — полная частота (выбрали кубик, сцена анимирует переход) */
  wake: (ms?: number) => void
  stop: () => void
}

/**
 * Цикл отрисовки витрины: рисуем, только пока холст на экране (прокрутили ниже, другая вкладка
 * профиля — видеокарта отдыхает), и в покое — 30 кадров в секунду, а не 60–120, как у экрана.
 * Пропущенный кадр холст не стирает: на нём остаётся прежняя картинка.
 */
export function loopWhileVisible(engine: Engine, canvas: HTMLCanvasElement, frame: () => void): VisibleLoop {
  let awakeUntil = 0
  const cap = createFrameCap()
  const tick = () => {
    const now = performance.now()
    if (cap(now, now < awakeUntil ? 0 : IDLE_FPS)) frame()
  }
  const wake = (ms = AWAKE_MS) => {
    awakeUntil = Math.max(awakeUntil, performance.now() + ms)
  }
  const touch = () => wake()
  let on = false
  const set = (v: boolean) => {
    if (v === on) return
    on = v
    if (v) engine.runRenderLoop(tick)
    else engine.stopRenderLoop(tick)
  }
  const io = new IntersectionObserver(([e]) => set(e.isIntersecting))
  io.observe(canvas)
  canvas.addEventListener('pointerdown', touch)
  canvas.addEventListener('pointermove', touch)
  set(true)
  wake()
  return {
    wake,
    stop: () => {
      io.disconnect()
      canvas.removeEventListener('pointerdown', touch)
      canvas.removeEventListener('pointermove', touch)
      set(false)
    },
  }
}
