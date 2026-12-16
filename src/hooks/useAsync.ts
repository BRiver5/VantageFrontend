import { useEffect, type DependencyList } from 'react'

type Load<T> = () => Promise<T> | null | undefined | void

/**
 * Загрузка в эффекте с флагом «ответ ещё нужен»: `done` и `fail` вызываются, только если deps
 * с тех пор не сменились и компонент на месте. Опоздавший ответ прошлого запроса молча пропадает.
 *
 *   useAsync([id], () => getOne('creatures', id), setCreature, () => {})
 *   useAsync([world, section], () => { setSection(null); return getLore(world, section) }, setSection, (e) => setError(message(e)))
 *
 * `load` вызывается синхронно внутри эффекта: всё, что в нём до `return` (сбросить прошлый ответ,
 * поднять «грузим»), выполняется сразу. Вернул не обещание (`undefined`, `null`) — грузить нечего.
 * Без `fail` ошибка не перехватывается, как у цепочки без `.catch`.
 *
 * Порядок аргументов (deps, load, done, fail) — как у useDelayedEffect: тело идёт после deps.
 * Состояние (данные, ошибка) остаётся у компонента: хук не решает, сбрасывать ли старые данные.
 */
export function useAsync<T>(deps: DependencyList, load: Load<T>, done: (value: T) => void, fail?: (error: unknown) => void): void {
  // eslint-disable-next-line react-hooks/exhaustive-deps -- deps задаёт вызывающий
  useEffect(() => startLoad(load, done, fail), deps)
}

/** Сердце useAsync без React: запускает load и возвращает отмену (после неё done/fail не зовутся). */
export function startLoad<T>(load: Load<T>, done: (value: T) => void, fail?: (error: unknown) => void): () => void {
  let alive = true
  const p = load()
  if (p) {
    const chain = p.then((value) => {
      if (alive) done(value)
    })
    if (fail)
      chain.catch((e: unknown) => {
        if (alive) fail(e)
      })
  }
  return () => {
    alive = false
  }
}
