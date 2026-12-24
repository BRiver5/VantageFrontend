/** Генераторы: избранное и недавние, загрузка каталога, поиск на сервере, готовый набор с перебросом. */
import { useEffect, useMemo, useRef, useState } from 'react'

import { toggleFavorite, useFavorites as useFavoriteStore } from '../../favorites/store'
import { getNamegenCatalog, searchGenerators, type NamegenCatalog } from '../../api/namegen'
import { useLatest, pushHistory } from './kit'
import { removeKey, writeJson, readStringList } from '../../lib/storage'
import { presetsOf } from './catalogData'

/* ---------- избранное и недавние ---------- */

export const OLD_FAV_KEY = 'vantage.generators.favs'
export const FAV_KIND = 'generators'
export const RECENT_KEY = 'vantage.generators.recent'

export function readIds(key: string): string[] {
  return readStringList(key)
}
export function writeIds(key: string, ids: string[]) {
  writeJson(key, ids)
}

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
    const old = readIds(OLD_FAV_KEY)
    if (!old.length) return
    removeKey(OLD_FAV_KEY)
    const title = (id: string) => presetsOf(catalog).find((p) => p.id === id)?.title ?? catalog.generators.find((g) => g.id === id)?.title
    for (const id of [...old].reverse()) {
      const t = title(id)
      if (t && !fav.isFav(id)) fav.toggle(id, t)
    }
  }, [catalog, fav])
}

export const rememberRecent = (id: string) => writeIds(RECENT_KEY, [id, ...readIds(RECENT_KEY).filter((x) => x !== id)].slice(0, 8))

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

/**
 * Набор с сервера: первый бросок, «Ещё», переброс одного поля и история.
 * Пока идёт запрос, кнопки не дают отправить второй.
 */
export function usePreset<T, F>(make: () => Promise<T>, reroll: (cur: T, f: F) => Promise<T>) {
  const [cur, setCur] = useState<T | null>(null)
  const [busy, setBusy] = useState<F | 'all' | null>('all')
  const [failed, setFailed] = useState(false)
  const [history, setHistory] = useState<T[]>([])
  const latest = useLatest()
  const curRef = useRef<T | null>(null)
  curRef.current = cur

  const go = (p: Promise<T>, what: F | 'all', remember: boolean) => {
    const isLatest = latest()
    setBusy(what)
    setFailed(false)
    p.then(
      (next) => {
        if (!isLatest()) return
        const old = curRef.current
        if (remember && old) setHistory((h) => pushHistory(h, old))
        setCur(next)
        setBusy(null)
      },
      () => {
        if (!isLatest()) return
        setFailed(true)
        setBusy(null)
      },
    )
  }
  const roll = (fn = make) => go(fn(), 'all', true)
  const rerollField = (f: F, how: (cur: T) => Promise<T> = (x) => reroll(x, f)) => cur && go(how(cur), f, false)
  const pickHistory = (x: T) => {
    setHistory((h) =>
      cur
        ? pushHistory(
            h.filter((y) => y !== x),
            cur,
          )
        : h.filter((y) => y !== x),
    )
    setCur(x)
  }
  return { cur, busy, failed, history, roll, rerollField, pickHistory }
}
