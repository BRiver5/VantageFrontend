/** Избранное и подборки избранного: маршруты /me/favorites, /me/collections и /collections сервера. */
import { request } from './http'

/* ---------- избранное ---------- */

export interface Favorite {
  /** раздел справочника, как в адресе API: spells, creatures, items, homebrew… */
  kind: string
  ref_id: string
  title: string
  subtitle: string
  image: string | null
  added_at: string
}

export type FavoriteMeta = Pick<Favorite, 'title' | 'subtitle' | 'image'>

export const listFavorites = () => request<{ items: Favorite[] }>('/me/favorites', { auth: true }).then((r) => r.items)

export const putFavorite = (kind: string, refId: string, meta: FavoriteMeta) =>
  request<Favorite>(`/me/favorites/${encodeURIComponent(kind)}/${encodeURIComponent(refId)}`, { method: 'PUT', body: meta, auth: true })

export const deleteFavorite = (kind: string, refId: string) =>
  request<void>(`/me/favorites/${encodeURIComponent(kind)}/${encodeURIComponent(refId)}`, { method: 'DELETE', auth: true })

export const importFavorites = (items: (FavoriteMeta & { kind: string; ref_id: string })[]) =>
  request<{ added: number; items: Favorite[] }>('/me/favorites/import', { method: 'POST', body: { items }, auth: true })

/* ---------- подборки избранного ---------- */

export interface FavoriteCollection {
  id: string
  name: string
  description: string
  /** открыта по ссылке /collections/:id */
  shared: boolean
  owner_name: string
  is_mine: boolean
  copied_from: string | null
  /** папка, в которой лежит (null — в корне); у старого сервера поля нет */
  parent_id?: string | null
  /** порядок среди соседей */
  position?: number
  items: Favorite[]
  created_at: string
  updated_at: string
}

export const listCollections = () => request<{ items: FavoriteCollection[] }>('/me/collections', { auth: true }).then((r) => r.items)

export const createCollection = (name: string, items: (FavoriteMeta & { kind: string; ref_id: string })[] = [], parentId: string | null = null) =>
  request<FavoriteCollection>('/me/collections', { method: 'POST', body: { name, items, ...(parentId ? { parent_id: parentId } : {}) }, auth: true })

export type CollectionPatch = { name?: string; description?: string; shared?: boolean; parent_id?: string | null; position?: number }

export const updateCollection = (id: string, patch: CollectionPatch) =>
  request<FavoriteCollection>(`/me/collections/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch, auth: true })

export const deleteCollection = (id: string) => request<void>(`/me/collections/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true })

const collectionItemPath = (id: string, kind: string, refId: string) =>
  `/me/collections/${encodeURIComponent(id)}/items/${encodeURIComponent(kind)}/${encodeURIComponent(refId)}`

export const putCollectionItem = (id: string, kind: string, refId: string, meta: FavoriteMeta) =>
  request<FavoriteCollection>(collectionItemPath(id, kind, refId), { method: 'PUT', body: meta, auth: true })

export const deleteCollectionItem = (id: string, kind: string, refId: string) =>
  request<FavoriteCollection>(collectionItemPath(id, kind, refId), { method: 'DELETE', auth: true })

/** Своя или открытая по ссылке */
export const getCollection = (id: string) => request<FavoriteCollection>(`/collections/${encodeURIComponent(id)}`, { auth: 'optional' })

export const copyCollection = (id: string) => request<FavoriteCollection>(`/collections/${encodeURIComponent(id)}/copy`, { method: 'POST', auth: true })
