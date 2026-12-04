/**
 * Избранное: один список на всё приложение. Гость хранит звёздочки в браузере; вошедший — в
 * аккаунте (сервер), а гостевые при входе один раз переносятся туда. Кнопка меняет список сразу,
 * ошибка сервера откатывает изменение.
 */
import { useSyncExternalStore } from 'react'
import { deleteFavorite, importFavorites, listFavorites, putFavorite, type Favorite, type FavoriteMeta } from '../api/userContent'

export type { Favorite, FavoriteMeta }

type State = { items: Favorite[]; account: boolean; loading: boolean; error: string | null }

const LOCAL_KEY = 'vantage.favorites.v1'
const MAX_LOCAL = 500

let state: State = { items: readLocal(), account: false, loading: false, error: null }
const listeners = new Set<() => void>()

function emit(next: Partial<State>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

function readLocal(): Favorite[] {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(LOCAL_KEY)
    const list = raw ? (JSON.parse(raw) as Favorite[]) : []
    return Array.isArray(list) ? list.filter((f) => f && typeof f.kind === 'string' && typeof f.ref_id === 'string') : []
  } catch {
    return []
  }
}

function writeLocal(items: Favorite[]) {
  try {
    if (items.length) localStorage.setItem(LOCAL_KEY, JSON.stringify(items.slice(0, MAX_LOCAL)))
    else localStorage.removeItem(LOCAL_KEY)
  } catch {
    /* переполнено / приватный режим */
  }
}

export const favKey = (kind: string, refId: string) => `${kind}:${refId}`

/** Добавить (наверх) или убрать — чистая функция для списка */
export function toggled(items: Favorite[], kind: string, refId: string, meta: FavoriteMeta, now = new Date()): Favorite[] {
  const key = favKey(kind, refId)
  if (items.some((f) => favKey(f.kind, f.ref_id) === key)) return items.filter((f) => favKey(f.kind, f.ref_id) !== key)
  return [{ kind, ref_id: refId, title: meta.title, subtitle: meta.subtitle, image: meta.image, added_at: now.toISOString() }, ...items]
}

export function isFavorite(kind: string, refId: string | undefined | null): boolean {
  if (!refId) return false
  const key = favKey(kind, refId)
  return state.items.some((f) => favKey(f.kind, f.ref_id) === key)
}

export async function toggleFavorite(kind: string, refId: string, meta: FavoriteMeta): Promise<void> {
  const before = state.items
  const adding = !isFavorite(kind, refId)
  const items = toggled(before, kind, refId, meta)
  emit({ items, error: null })
  if (!state.account) {
    writeLocal(items)
    return
  }
  try {
    if (adding) await putFavorite(kind, refId, meta)
    else await deleteFavorite(kind, refId)
  } catch (e) {
    emit({ items: before, error: e instanceof Error ? e.message : 'Не удалось сохранить избранное' })
  }
}

/** Вход и выход: вызывает FavoritesSync при смене пользователя */
let syncedFor: string | null | undefined
export async function syncFavorites(userId: string | null): Promise<void> {
  if (syncedFor === userId) return
  syncedFor = userId
  if (!userId) {
    emit({ items: readLocal(), account: false, loading: false, error: null })
    return
  }
  emit({ account: true, loading: true, error: null })
  try {
    const local = readLocal()
    const items = local.length
      ? (await importFavorites(local.map(({ kind, ref_id, title, subtitle, image }) => ({ kind, ref_id, title, subtitle, image })))).items
      : await listFavorites()
    if (syncedFor !== userId) return
    if (local.length) writeLocal([])
    emit({ items, loading: false })
  } catch (e) {
    if (syncedFor !== userId) return
    // сервер без избранного (не обновлён) или сеть: остаёмся на списке браузера, ничего не теряем
    emit({ items: readLocal(), account: false, loading: false, error: e instanceof Error ? e.message : null })
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const snapshot = () => state

export function useFavorites(): State {
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}

/** Отмечена ли запись — перерисовывается только при смене списка */
export function useIsFavorite(kind: string, refId: string | undefined | null): boolean {
  useSyncExternalStore(subscribe, snapshot, snapshot)
  return isFavorite(kind, refId)
}
