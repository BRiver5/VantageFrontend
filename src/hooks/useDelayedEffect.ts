import { useEffect, type DependencyList } from 'react'

/**
 * Эффект с задержкой: `useDelayedEffect(250, [q], () => { … })` запускает effect через ms
 * после последнего изменения deps. Новое изменение deps до срока отменяет ожидание и начинает
 * отсчёт заново (поиск при вводе, автосохранение); заодно вызывается уборка, которую вернул
 * прошлый запуск (флаг «ответ ещё нужен», AbortController). Так же — «спрятать уведомление
 * через N мс»: `useDelayedEffect(1600, [added], () => { if (added) setAdded(null) })`.
 *
 * effect и ms берутся из того рендера, где изменились deps, как в обычном useEffect;
 * смена одного ms отсчёт не перезапускает. Синхронную часть (сбросить список сразу,
 * поднять флаг «грузим») держи в обычном useEffect.
 *
 * Порядок аргументов (ms, deps, effect) — чтобы тело эффекта шло последним и не раздувалось при форматировании.
 */
export function useDelayedEffect(ms: number, deps: DependencyList, effect: () => void | (() => void)): void {
  useEffect(() => {
    let cleanup: void | (() => void)
    const t = setTimeout(() => {
      cleanup = effect()
    }, ms)
    return () => {
      clearTimeout(t)
      if (cleanup) cleanup()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deps задаёт вызывающий
  }, deps)
}
