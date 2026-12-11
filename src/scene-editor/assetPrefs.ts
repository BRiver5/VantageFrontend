/**
 * Недавние и избранные ассеты редактора карт — в localStorage браузера, общие для ленты в доке и каталога.
 * Подписка как у внешнего хранилища (useSyncExternalStore): док и каталог видят одно и то же.
 */
import { useSyncExternalStore } from 'react'
import { pickId, type Pick } from './pick'

const RECENT_KEY = 'vantage.se.recentAssets'
const FAV_KEY = 'vantage.se.favAssets'
const RECENT_MAX = 30
const FAV_MAX = 200

function read(key: string): Pick[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? '[]') as Pick[]
    return Array.isArray(v) ? v.filter((p) => p && (p.from === 'biome' || p.from === 'library') && p.asset) : []
  } catch {
    return []
  }
}

let recent: Pick[] | null = null
let favs: Pick[] | null = null
const subs = new Set<() => void>()

function write(key: string, list: Pick[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list))
  } catch {
    /* хранилище недоступно — живут до перезагрузки */
  }
  for (const f of subs) f()
}

const subscribe = (f: () => void) => (subs.add(f), () => void subs.delete(f))
const getRecent = () => (recent ??= read(RECENT_KEY))
const getFavs = () => (favs ??= read(FAV_KEY))

export function rememberAsset(p: Pick) {
  recent = [p, ...getRecent().filter((x) => pickId(x) !== pickId(p))].slice(0, RECENT_MAX)
  write(RECENT_KEY, recent)
}

export function clearRecent() {
  recent = []
  write(RECENT_KEY, recent)
}

export function toggleFav(p: Pick) {
  const id = pickId(p)
  const cur = getFavs()
  favs = cur.some((x) => pickId(x) === id) ? cur.filter((x) => pickId(x) !== id) : [p, ...cur].slice(0, FAV_MAX)
  write(FAV_KEY, favs)
}

export function useRecent(): Pick[] {
  return useSyncExternalStore(subscribe, getRecent)
}

export function useFavs(): Pick[] {
  return useSyncExternalStore(subscribe, getFavs)
}
