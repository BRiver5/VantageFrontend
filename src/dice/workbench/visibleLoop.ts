import type { Engine } from './babylon'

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
  let last = 0
  const tick = () => {
    const now = performance.now()
    // запас в 4 мс: кадры экрана приходят неровно, иначе вместо 30 выходило бы 20
    if (now < awakeUntil || now - last >= 1000 / IDLE_FPS - 4) {
      last = now
      frame()
    }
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
