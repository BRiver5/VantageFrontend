/** Карта города: данные с отменой и повтором. Город мал, поэтому шаг отмены — прежние данные целиком. */
import { useCallback, useRef, useState } from 'react'

import type { CityData } from '../../../api/worldCities'

const STEPS = 60
/** частые правки одного поля (набор текста, ползунок) — один шаг */
const GLUE_MS = 1500

export function useCityHistory(initial: CityData) {
  const [data, setData] = useState(initial)
  const live = useRef(initial)
  /** что лежит на сервере (или показано само): отличие от него — «не сохранено» */
  const [clean, setClean] = useState(initial)
  const undo = useRef<CityData[]>([])
  const redo = useRef<CityData[]>([])
  const last = useRef<{ key: string; at: number } | null>(null)
  const [counts, setCounts] = useState([0, 0])

  const put = useCallback((d: CityData) => {
    live.current = d
    setData(d)
    setCounts([undo.current.length, redo.current.length])
  }, [])

  const change = useCallback(
    (fn: (d: CityData) => CityData, key?: string) => {
      const next = fn(live.current)
      if (next === live.current) return
      const now = Date.now()
      if (!(key && last.current?.key === key && now - last.current.at < GLUE_MS)) {
        undo.current.push(live.current)
        if (undo.current.length > STEPS) undo.current.shift()
      }
      last.current = key ? { key, at: now } : null
      redo.current = []
      put(next)
    },
    [put],
  )
  /** Без отмены и без «не сохранено»: жители нового города, имя места, пришедшее с сервера */
  const quiet = useCallback(
    (fn: (d: CityData) => CityData) => {
      const before = live.current
      const next = fn(before)
      put(next)
      setClean((c) => (c === before ? next : c))
    },
    [put],
  )
  const step = useCallback(
    (from: { current: CityData[] }, to: { current: CityData[] }) => {
      const d = from.current.pop()
      if (!d) return
      to.current.push(live.current)
      last.current = null
      put(d)
    },
    [put],
  )

  return {
    data,
    live,
    dirty: data !== clean,
    canUndo: counts[0] > 0,
    canRedo: counts[1] > 0,
    change,
    quiet,
    markSaved: setClean,
    undo: useCallback(() => step(undo, redo), [step]),
    redo: useCallback(() => step(redo, undo), [step]),
  }
}
