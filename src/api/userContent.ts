/**
 * Свой контент (homebrew): маршруты /homebrew сервера — своя библиотека, справочник своих рас и черт,
 * лента, лайки, жалобы, копии. Избранное — api/favorites.ts, типы — api/homebrewTypes.ts, посты — api/posts.ts.
 */
import { getAccessToken } from '../auth/token'
import { request } from './http'
import type { SetItem } from './namegen'
import type { Homebrew, HomebrewCharacterKind, HomebrewDataByKind, HomebrewFeedSort, HomebrewKind, HomebrewOf, HomebrewVisibility } from './homebrewTypes'

// прежние имена: избранное, типы своего контента и посты живут в отдельных модулях
export * from './favorites'
export * from './homebrewTypes'
export * from './posts'

/**
 * Своя библиотека. card — только поля карточки (без статблоков и глав): так грузит «Мастерская».
 * Без card — записи целиком (трекер, комнаты).
 */
export const listHomebrew = (opts: { kind?: HomebrewKind; q?: string; card?: boolean } = {}) => {
  const params = new URLSearchParams()
  if (opts.kind) params.set('kind', opts.kind)
  if (opts.q) params.set('q', opts.q)
  if (opts.card) params.set('card', '1')
  const qs = params.toString()
  return request<{ items: Homebrew[] }>(`/homebrew${qs ? `?${qs}` : ''}`, { auth: true }).then((r) => r.items)
}

/** Записи, которые автор вынес в свой профиль (visibility=public) */
export const listUserHomebrew = (nickname: string) =>
  request<{ items: Homebrew[] }>(`/users/${encodeURIComponent(nickname.trim().toLowerCase())}/homebrew`, { auth: 'optional' }).then((r) => r.items)

export const getHomebrew = (id: string) => request<Homebrew>(`/homebrew/${encodeURIComponent(id)}`, { auth: 'optional' })

/** Раса, подкласс, черта, предыстория — в форме записи справочника: для страницы записи */
export const getHomebrewSource = <T>(id: string) => request<T>(`/homebrew/${encodeURIComponent(id)}/source`, { auth: 'optional' })

/* свои расы, подклассы, черты, предыстории в виде записей справочника — для конструктора и листа */
const catalogCache = new Map<HomebrewCharacterKind, Promise<unknown[]>>()
let cacheToken: string | null = null

/** Любая правка «Своего» — списки конструктора перечитываются */
const fresh = <T>(p: Promise<T>) => p.then((r) => (catalogCache.clear(), r))

/**
 * Свои записи вида как записи справочника (с пометкой `homebrew`). Аноним и ошибка — пустой
 * список: конструктор работает и без «Своего». Ответ кэшируется до правки «Своего».
 */
export function homebrewCatalog<T>(kind: HomebrewCharacterKind): Promise<T[]> {
  // другой вход (выход, смена аккаунта) — чужие списки не показываем
  const token = getAccessToken()
  if (token !== cacheToken) {
    catalogCache.clear()
    cacheToken = token
  }
  let p = catalogCache.get(kind)
  if (!p) {
    p = request<unknown[]>(`/homebrew/catalog/${kind}`, { auth: 'optional' }).catch(() => {
      catalogCache.delete(kind)
      return []
    })
    catalogCache.set(kind, p)
  }
  return p as Promise<T[]>
}

export const createHomebrew = <K extends HomebrewKind>(kind: K, data: HomebrewDataByKind[K], visibility: HomebrewVisibility = 'private') =>
  fresh(request<HomebrewOf<K>>('/homebrew', { method: 'POST', body: { kind, data, visibility }, auth: true }))

export interface HomebrewPatch {
  data?: unknown
  visibility?: HomebrewVisibility
  summary?: string
  tags?: string[]
}

export const updateHomebrew = (id: string, patch: HomebrewPatch) =>
  fresh(request<Homebrew>(`/homebrew/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch, auth: true }))

export interface HomebrewFeedQuery {
  /** один вид или несколько («Для героев»: расы, подклассы, черты, предыстории) */
  kind?: HomebrewKind | readonly HomebrewKind[]
  q?: string
  tag?: string
  sort?: HomebrewFeedSort
  /** только опубликованное за последние N дней */
  days?: number
  skip?: number
  limit?: number
}

/** Лента «Сообщество»: опубликованное всеми мастерами. Данные — только поля карточки. */
export const homebrewFeed = (opts: HomebrewFeedQuery = {}) => {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(opts)) {
    if (v === undefined || v === '' || v === null) continue
    if (Array.isArray(v)) for (const x of v) params.append(k, String(x))
    else params.set(k, String(v))
  }
  const qs = params.toString()
  return request<{ items: Homebrew[]; has_more: boolean }>(`/homebrew/feed${qs ? `?${qs}` : ''}`, { auth: 'optional' })
}

export const likeHomebrew = (id: string, on: boolean) =>
  request<{ likes: number; liked_by_me: boolean }>(`/homebrew/${encodeURIComponent(id)}/like`, { method: on ? 'POST' : 'DELETE', auth: true })

export const reportHomebrew = (id: string, reason: string) =>
  request<void>(`/homebrew/${encodeURIComponent(id)}/report`, { method: 'POST', body: { reason }, auth: true })

export const deleteHomebrew = (id: string) => fresh(request<void>(`/homebrew/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true }))

export const copyHomebrew = (id: string) => fresh(request<Homebrew>(`/homebrew/${encodeURIComponent(id)}/copy`, { method: 'POST', auth: true }))

/** Товар из генератора (лавка, таверна) → предмет в «Своём»; тот же товар второй раз не дублируется */
export const saveGeneratedItem = (item: SetItem, source?: string) =>
  request<HomebrewOf<'item'>>('/homebrew/from-generator', {
    method: 'POST',
    body: { name: item.name, cost_copper: item.cost_copper, ref: item.ref, look: item.look, qty: item.qty, description: item.description, rarity: item.rarity, attunement: item.attunement, type: item.type, source },
    auth: true,
  })
