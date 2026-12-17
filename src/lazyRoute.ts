/**
 * Ленивые маршруты: страница грузится своим чанком при первом заходе, а после
 * первого кадра приложения все такие страницы тихо подгружаются в фоне
 * (`prefetchLazyRoutes`). Так первый заход легче, а переходы внутри сайта —
 * как раньше, без ожидания: к первому клику чанк обычно уже в кэше.
 *
 * Каталог, детальные страницы и главная остаются в основном чанке: у переходов
 * каталог ⇄ деталь своя view-transition, ей нужна страница сразу.
 */
import { lazy, type ComponentType } from 'react'

type Loader = () => Promise<unknown>

const loaders: Loader[] = []
let prefetched = false

/** `React.lazy` для страницы маршрута; загрузчик запоминается для фоновой подгрузки */
export function lazyRoute(load: () => Promise<{ default: ComponentType }>) {
  loaders.push(load)
  return lazy(load)
}

/** Подгрузить все ленивые маршруты в фоне, когда браузер свободен (один раз) */
export function prefetchLazyRoutes(delayMs = 1500): () => void {
  if (prefetched) return () => {}
  let cancelled = false
  const run = () => {
    if (cancelled || prefetched) return
    prefetched = true
    for (const load of loaders) load().catch(() => {})
  }
  const timer = window.setTimeout(() => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 4000 })
    else run()
  }, delayMs)
  return () => {
    cancelled = true
    window.clearTimeout(timer)
  }
}
