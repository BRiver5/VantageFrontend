/** Генераторы: избранное, последний выбор, загрузка каталога, поиск на сервере. */
import { useEffect, useMemo, useState } from 'react'

import { toggleFavorite, useFavorites as useFavoriteStore } from '../../favorites/store'
import { getNamegenCatalog, searchGenerators, type NamegenCatalog } from '../../api/namegen'
import { readJson, readStringList, removeKey, writeJson } from '../../lib/storage'
import { placeOf, startOf, type Place, type Tool } from './tools'

/* ---------- избранное ---------- */

export const OLD_FAV_KEY = 'vantage.generators.favs'
export const FAV_KIND = 'generators'

/** Звёздочки генераторов — в общем избранном сайта (у вошедшего — в аккаунте) */
export function useFavorites() {
  const store = useFavoriteStore()
  const favs = useMemo(() => store.items.filter((f) => f.kind === FAV_KIND).map((f) => f.ref_id), [store.items])
  const toggle = (id: string, title: string) => void toggleFavorite(FAV_KIND, id, { title, subtitle: 'Генератор', image: null })
  return { favs, toggle, isFav: (id: string) => favs.includes(id), loading: store.loading }
}

/** Звёздочки старой версии страницы (только в браузере) один раз переносятся в общее избранное */
export function useMigrateOldFavs(fav: Fav, catalog: NamegenCatalog | null) {
  useEffect(() => {
    if (!catalog || fav.loading) return
    const old = readStringList(OLD_FAV_KEY)
    if (!old.length) return
    removeKey(OLD_FAV_KEY)
    const title = (id: string) => titleOf(placeOf(catalog, id))
    for (const id of [...old].reverse()) {
      const t = title(id)
      if (t && !fav.isFav(id)) fav.toggle(id, t)
    }
  }, [catalog, fav])
}

/** Как подписать генератор вне его страницы: «Красный дракон», «Таверна» */
export const titleOf = (place: Place | null): string | undefined => place?.gen?.title ?? place?.tool.label

/* ---------- последний выбор ---------- */

const LAST_KEY = 'vantage.generators.last'
/** Инструмент открывается там, где его оставили: at — последний адрес, tools — адрес у каждого инструмента, names — его названия */
interface Last {
  at?: string
  tools: Record<string, string>
  names: Record<string, string>
}

export function readLast(): Last {
  const v = readJson(LAST_KEY) as Partial<Last> | null
  return { at: typeof v?.at === 'string' ? v.at : undefined, tools: v?.tools ?? {}, names: v?.names ?? {} }
}

export function rememberPlace(place: Place, id: string) {
  const last = readLast()
  writeJson(LAST_KEY, {
    at: id,
    tools: { ...last.tools, [place.tool.id]: id },
    names: place.gen ? { ...last.names, [place.tool.id]: id } : last.names,
  })
}

/** Куда ведёт строка списка: последнее место в этом инструменте, если оно ещё есть */
export function lastIn(catalog: NamegenCatalog, tool: Tool, from: 'tools' | 'names' = 'tools'): string | undefined {
  const id = readLast()[from][tool.id]
  return id && placeOf(catalog, id)?.tool.id === tool.id ? id : from === 'tools' ? startOf(tool) : undefined
}

/* ---------- загрузка ---------- */

export type Load<T> = { state: 'loading' } | { state: 'error'; retry: () => void } | { state: 'ok'; data: T }

export function useCatalog(): Load<NamegenCatalog> {
  const [tick, setTick] = useState(0)
  const [load, setLoad] = useState<Load<NamegenCatalog>>({ state: 'loading' })
  useEffect(() => {
    let alive = true
    getNamegenCatalog().then(
      (data) => alive && setLoad({ state: 'ok', data }),
      () => alive && setLoad({ state: 'error', retry: () => (setLoad({ state: 'loading' }), setTick((t) => t + 1)) }),
    )
    return () => {
      alive = false
    }
  }, [tick])
  return load
}

export type Fav = ReturnType<typeof useFavorites>

/** Поиск на сервере (тот же движок, что у поиска по сайту: опечатки, раскладка, транслит) с задержкой ввода; id — лучшие первыми */
export function useSearch(query: string): { ids: string[] | null; busy: boolean } {
  const [ids, setIds] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const q = query.trim()
    if (!q) {
      setIds(null)
      setBusy(false)
      return
    }
    setBusy(true)
    const ctl = new AbortController()
    const t = window.setTimeout(() => {
      searchGenerators(q, ctl.signal).then(
        (found) => {
          setIds(found)
          setBusy(false)
        },
        () => !ctl.signal.aborted && setBusy(false),
      )
    }, 220)
    return () => {
      window.clearTimeout(t)
      ctl.abort()
    }
  }, [query])
  return { ids, busy }
}
