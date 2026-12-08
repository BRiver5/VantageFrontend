/**
 * Избранное и свой контент (homebrew): маршруты /me/favorites и /homebrew сервера.
 */
import { request } from './http'
import type { SetItem } from './namegen'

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
  items: Favorite[]
  created_at: string
  updated_at: string
}

export const listCollections = () => request<{ items: FavoriteCollection[] }>('/me/collections', { auth: true }).then((r) => r.items)

export const createCollection = (name: string, items: (FavoriteMeta & { kind: string; ref_id: string })[] = []) =>
  request<FavoriteCollection>('/me/collections', { method: 'POST', body: { name, items }, auth: true })

export const updateCollection = (id: string, patch: { name?: string; description?: string; shared?: boolean }) =>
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

/* ---------- свой контент ---------- */

export type HomebrewKind = 'creature' | 'spell' | 'item'
/** private — только автор; link — по ссылке; public — по ссылке и в профиле автора */
export type HomebrewVisibility = 'private' | 'link' | 'public'

export interface HomebrewTrait {
  name: string
  description: string
}

export interface HomebrewCreatureData {
  name: string
  description?: string | null
  image?: string | null
  size: 'Tiny' | 'Small' | 'Medium' | 'Large' | 'Huge' | 'Gargantuan'
  creature_type?: string | null
  alignment?: string | null
  ac: number
  ac_source?: string | null
  hp: number
  hp_formula?: string | null
  speed?: number | null
  flight_speed?: number | null
  swim_speed?: number | null
  climb_speed?: number | null
  burrow_speed?: number | null
  strenght: number
  dexterity: number
  constitution: number
  intelligence: number
  wisdom: number
  charisma: number
  saving_throws?: Record<string, number> | null
  skills?: Record<string, number> | null
  damage_imunities?: string[] | null
  damage_resistances?: string[] | null
  damage_vulnerabilities?: string[] | null
  condition_imunities?: string[] | null
  night_vision?: number | null
  blind_vision?: number | null
  true_vision?: number | null
  languages?: string[] | null
  challenge_rating?: number | null
  proficiency_bonus?: number | null
  features: HomebrewTrait[]
  actions: HomebrewTrait[]
  bonus_actions: HomebrewTrait[]
  reactions: HomebrewTrait[]
  legendary_actions: HomebrewTrait[]
}

export interface HomebrewSpellData {
  name: string
  name_en?: string | null
  spell_level: number
  school?: string | null
  casting_time?: string | null
  range?: string | null
  duration?: string | null
  concentration: boolean
  ritual: boolean
  components: { verbal: boolean; somatic: boolean; material: boolean }
  material_components?: string | null
  description: string
  higher_levels?: string | null
  available_classes: string[]
  damage_types: string[]
  image?: string | null
}

export interface HomebrewItemData {
  name: string
  name_en?: string | null
  item_type?: string | null
  rarity: 'обычный' | 'необычный' | 'редкий' | 'очень редкий' | 'легендарный' | 'артефакт'
  attunement_required: boolean
  attunement_by?: string | null
  weight?: number | null
  cost_copper?: number | null
  description: string
  image?: string | null
  /** основа из каталога: при выдаче игрок получает настоящий предмет под этим именем */
  base_kind?: 'equipment' | 'magic_item' | null
  base_ref?: string | null
  base_name?: string | null
  /** штук основы в одном предмете */
  base_qty?: number
}

export interface HomebrewDataByKind {
  creature: HomebrewCreatureData
  spell: HomebrewSpellData
  item: HomebrewItemData
}

interface HomebrewBase {
  id: string
  name: string
  visibility: HomebrewVisibility
  owner_id: string
  owner_name: string
  /** ник автора — ссылка на его профиль (нет у старого сервера и удалённых авторов) */
  owner_nickname?: string | null
  is_mine: boolean
  created_at: string
  updated_at: string
}

export type Homebrew = { [K in HomebrewKind]: HomebrewBase & { kind: K; data: HomebrewDataByKind[K] } }[HomebrewKind]
export type HomebrewOf<K extends HomebrewKind> = Extract<Homebrew, { kind: K }>

export const listHomebrew = (opts: { kind?: HomebrewKind; q?: string } = {}) => {
  const params = new URLSearchParams()
  if (opts.kind) params.set('kind', opts.kind)
  if (opts.q) params.set('q', opts.q)
  const qs = params.toString()
  return request<{ items: Homebrew[] }>(`/homebrew${qs ? `?${qs}` : ''}`, { auth: true }).then((r) => r.items)
}

/** Записи, которые автор вынес в свой профиль (visibility=public) */
export const listUserHomebrew = (nickname: string) =>
  request<{ items: Homebrew[] }>(`/users/${encodeURIComponent(nickname.trim().toLowerCase())}/homebrew`, { auth: 'optional' }).then((r) => r.items)

export const getHomebrew = (id: string) => request<Homebrew>(`/homebrew/${encodeURIComponent(id)}`, { auth: 'optional' })

export const createHomebrew = <K extends HomebrewKind>(kind: K, data: HomebrewDataByKind[K], visibility: HomebrewVisibility = 'private') =>
  request<HomebrewOf<K>>('/homebrew', { method: 'POST', body: { kind, data, visibility }, auth: true })

export const updateHomebrew = (id: string, patch: { data?: unknown; visibility?: HomebrewVisibility }) =>
  request<Homebrew>(`/homebrew/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch, auth: true })

export const deleteHomebrew = (id: string) => request<void>(`/homebrew/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true })

export const copyHomebrew = (id: string) => request<Homebrew>(`/homebrew/${encodeURIComponent(id)}/copy`, { method: 'POST', auth: true })

/** Товар из генератора (лавка, таверна) → предмет в «Своём»; тот же товар второй раз не дублируется */
export const saveGeneratedItem = (item: SetItem, source?: string) =>
  request<HomebrewOf<'item'>>('/homebrew/from-generator', {
    method: 'POST',
    body: { name: item.name, cost_copper: item.cost_copper, ref: item.ref, look: item.look, qty: item.qty, description: item.description, rarity: item.rarity, attunement: item.attunement, type: item.type, source },
    auth: true,
  })
