/**
 * Избранное: один список на всё приложение. Гость хранит звёздочки в браузере; вошедший — в
 * аккаунте (сервер), а гостевые при входе один раз переносятся туда. Кнопка меняет список сразу,
 * ошибка сервера откатывает изменение.
 *
 * Подборки («Заклинания для Мерлина») — только в аккаунте и лежат поверх звёздочек: запись,
 * положенная в подборку, сама попадает в избранное, а снятая звёздочка убирает её из всех подборок.
 * Убрать из подборки — звёздочка остаётся.
 */
import { useSyncExternalStore } from 'react'
import {
  copyCollection,
  createCollection as apiCreateCollection,
  deleteCollection,
  deleteCollectionItem,
  deleteFavorite,
  importFavorites,
  listCollections,
  listFavorites,
  putCollectionItem,
  putFavorite,
  updateCollection,
  type CollectionPatch,
  type Favorite,
  type FavoriteCollection,
  type FavoriteMeta,
} from '../api/userContent'
import { planMove, type Place } from './folders'

export type { Favorite, FavoriteCollection, FavoriteMeta }

type State = {
  items: Favorite[]
  account: boolean
  loading: boolean
  error: string | null
  collections: FavoriteCollection[]
  /** подборки загружены (вошли, сервер их знает) */
  collectionsReady: boolean
}

const LOCAL_KEY = 'vantage.favorites.v1'
const MAX_LOCAL = 500

let state: State = { items: readLocal(), account: false, loading: false, error: null, collections: [], collectionsReady: false }
const listeners = new Set<() => void>()
/** чей список сейчас загружен: вход и выход — FavoritesSync */
let syncedFor: string | null | undefined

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

const newFavorite = (kind: string, refId: string, meta: FavoriteMeta, now = new Date()): Favorite => ({
  kind,
  ref_id: refId,
  title: meta.title,
  subtitle: meta.subtitle,
  image: meta.image,
  added_at: now.toISOString(),
})

/** Положить запись наверх подборки; уже лежащая остаётся на месте (как на сервере) */
export function withCollectionItem(cols: FavoriteCollection[], id: string, fav: Favorite): FavoriteCollection[] {
  const key = favKey(fav.kind, fav.ref_id)
  return cols.map((c) => {
    if (c.id !== id) return c
    if (c.items.some((f) => favKey(f.kind, f.ref_id) === key)) return c
    return { ...c, items: [fav, ...c.items] }
  })
}

/** Убрать запись из одной подборки (id) или из всех */
export function withoutCollectionItem(cols: FavoriteCollection[], kind: string, refId: string, id?: string): FavoriteCollection[] {
  const key = favKey(kind, refId)
  return cols.map((c) => ((id && c.id !== id) || !c.items.some((f) => favKey(f.kind, f.ref_id) === key) ? c : { ...c, items: c.items.filter((f) => favKey(f.kind, f.ref_id) !== key) }))
}

/** id подборок, где лежит запись */
export function collectionsWith(cols: FavoriteCollection[], kind: string, refId: string): Set<string> {
  const key = favKey(kind, refId)
  return new Set(cols.filter((c) => c.items.some((f) => favKey(f.kind, f.ref_id) === key)).map((c) => c.id))
}

const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback)

export function isFavorite(kind: string, refId: string | undefined | null): boolean {
  if (!refId) return false
  const key = favKey(kind, refId)
  return state.items.some((f) => favKey(f.kind, f.ref_id) === key)
}

export async function toggleFavorite(kind: string, refId: string, meta: FavoriteMeta): Promise<void> {
  const before = state.items
  const beforeCols = state.collections
  const adding = !isFavorite(kind, refId)
  const items = toggled(before, kind, refId, meta)
  // снятая звёздочка уходит и из подборок — сервер делает то же
  emit({ items, error: null, collections: adding ? beforeCols : withoutCollectionItem(beforeCols, kind, refId) })
  if (!state.account) {
    writeLocal(items)
    return
  }
  try {
    if (adding) await putFavorite(kind, refId, meta)
    else await deleteFavorite(kind, refId)
  } catch (e) {
    emit({ items: before, collections: beforeCols, error: errText(e, 'Не удалось сохранить избранное') })
  }
}

/* ---------- подборки ---------- */

function replaceCollection(col: FavoriteCollection) {
  emit({ collections: state.collections.map((c) => (c.id === col.id ? col : c)) })
}

/** Звёздочка, поставленная сервером вместе с подборкой, — сразу и в списке */
function starLocally(favs: Favorite[]) {
  const have = new Set(state.items.map((f) => favKey(f.kind, f.ref_id)))
  const fresh = favs.filter((f) => !have.has(favKey(f.kind, f.ref_id)))
  if (fresh.length) emit({ items: [...fresh, ...state.items] })
}

/** Новая подборка (папка); first — сразу положить запись (из меню звёздочки), parentId — в какую папку */
export async function createCollection(
  name: string,
  first?: { kind: string; refId: string; meta: FavoriteMeta },
  parentId: string | null = null,
): Promise<FavoriteCollection | null> {
  try {
    const col = await apiCreateCollection(name, first ? [{ kind: first.kind, ref_id: first.refId, ...first.meta }] : [], parentId)
    emit({ collections: [...state.collections, col], error: null })
    starLocally(col.items)
    return col
  } catch (e) {
    emit({ error: errText(e, 'Не удалось создать подборку') })
    return null
  }
}

export async function patchCollection(id: string, patch: CollectionPatch): Promise<boolean> {
  const before = state.collections
  emit({ collections: before.map((c) => (c.id === id ? { ...c, ...patch } : c)), error: null })
  try {
    replaceCollection(await updateCollection(id, patch))
    return true
  } catch (e) {
    emit({ collections: before, error: errText(e, 'Не удалось изменить подборку') })
    return false
  }
}

export async function removeCollection(id: string): Promise<void> {
  const before = state.collections
  const gone = before.find((c) => c.id === id)
  // вложенные папки поднимаются на место удалённой — сервер делает то же
  emit({
    collections: before.filter((c) => c.id !== id).map((c) => (c.parent_id === id ? { ...c, parent_id: gone?.parent_id ?? null } : c)),
    error: null,
  })
  try {
    await deleteCollection(id)
  } catch (e) {
    emit({ collections: before, error: errText(e, 'Не удалось удалить подборку') })
  }
}

/** Положить в подборку (и в избранное) или убрать из неё (звёздочка остаётся) */
export async function toggleInCollection(id: string, kind: string, refId: string, meta: FavoriteMeta): Promise<void> {
  const beforeCols = state.collections
  const beforeItems = state.items
  const adding = !collectionsWith(beforeCols, kind, refId).has(id)
  const fav = newFavorite(kind, refId, meta)
  emit({
    collections: adding ? withCollectionItem(beforeCols, id, fav) : withoutCollectionItem(beforeCols, kind, refId, id),
    items: adding && !isFavorite(kind, refId) ? [fav, ...beforeItems] : beforeItems,
    error: null,
  })
  try {
    if (adding) await putCollectionItem(id, kind, refId, meta)
    else await deleteCollectionItem(id, kind, refId)
  } catch (e) {
    emit({ collections: beforeCols, items: beforeItems, error: errText(e, 'Не удалось изменить подборку') })
  }
}

/**
 * Перетащить папку id на target (null — в корень) в место place: внутрь или рядом.
 * false — так нельзя (в саму себя) или сервер отказал.
 */
export async function moveCollection(id: string, target: string | null, place: Place): Promise<boolean> {
  const move = planMove(state.collections, id, target, place)
  if (!move) return false
  const before = state.collections
  const fix = new Map(move.renumber.map((r) => [r.id, r.position]))
  emit({
    collections: before.map((c) =>
      c.id === id ? { ...c, parent_id: move.parent, position: move.position } : fix.has(c.id) ? { ...c, position: fix.get(c.id) } : c,
    ),
    error: null,
  })
  try {
    await Promise.all(move.renumber.map((r) => updateCollection(r.id, { position: r.position })))
    replaceCollection(await updateCollection(id, { parent_id: move.parent, position: move.position }))
    return true
  } catch (e) {
    emit({ collections: before, error: errText(e, 'Не удалось переложить папку') })
    return false
  }
}

/**
 * Перетащить запись в папку to. from — папка, откуда тащили: из неё запись уходит (перенос),
 * если не copy. to = null — «вынуть» из from в общее избранное (звёздочка остаётся).
 */
export async function moveFavorite(fav: Favorite, from: string | null, to: string | null, copy = false): Promise<void> {
  if (from === to) return
  const beforeCols = state.collections
  const beforeItems = state.items
  let cols = to ? withCollectionItem(beforeCols, to, { ...fav, added_at: new Date().toISOString() }) : beforeCols
  const leave = from && !copy
  if (leave) cols = withoutCollectionItem(cols, fav.kind, fav.ref_id, from)
  emit({ collections: cols, items: isFavorite(fav.kind, fav.ref_id) ? beforeItems : [fav, ...beforeItems], error: null })
  const meta = { title: fav.title, subtitle: fav.subtitle, image: fav.image }
  try {
    if (to) await putCollectionItem(to, fav.kind, fav.ref_id, meta)
    if (leave) await deleteCollectionItem(from, fav.kind, fav.ref_id)
  } catch (e) {
    emit({ collections: beforeCols, items: beforeItems, error: errText(e, 'Не удалось переложить запись') })
  }
}

/** Копия чужой (открытой по ссылке) подборки к себе; её записи встают в избранное */
export async function saveCollectionCopy(id: string): Promise<FavoriteCollection> {
  const col = await copyCollection(id)
  emit({ collections: [...state.collections, col] })
  starLocally(col.items)
  return col
}

async function loadCollections(userId: string) {
  try {
    const collections = await listCollections()
    if (syncedFor === userId) emit({ collections, collectionsReady: true })
  } catch {
    // сервер без подборок (не обновлён) или сеть: просто без них
    if (syncedFor === userId) emit({ collections: [], collectionsReady: false })
  }
}

/** Вход и выход: вызывает FavoritesSync при смене пользователя */
export async function syncFavorites(userId: string | null): Promise<void> {
  if (syncedFor === userId) return
  syncedFor = userId
  if (!userId) {
    emit({ items: readLocal(), account: false, loading: false, error: null, collections: [], collectionsReady: false })
    return
  }
  emit({ account: true, loading: true, error: null })
  void loadCollections(userId)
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
