/**
 * Карты городов мира (сервер: /api/homebrew/{setting_id}/cities). Город хранится рецептом: зерно, размер,
 * стены, берег, культура и правки мастера — план строит генератор на клиенте (homebrew/world/city/cityGen.ts).
 */
import { request } from './http'
import type { HomebrewMapLabel } from './homebrewTypes'

export type CitySize = 'village' | 'town' | 'city' | 'capital'
export type CityCoast = 'auto' | 'none' | 'n' | 's' | 'e' | 'w'
export type CityPlaceKind = 'tavern' | 'shop' | 'temple' | 'guild' | 'gang' | 'npc' | 'hook' | 'home' | 'other'
/** Чем живёт город */
export type CityTrade = 'mining' | 'fishing' | 'harbor' | 'trade' | 'crafts' | 'farming' | 'timber' | 'hunting' | 'herding' | 'garrison' | 'court' | 'faith'
export type CityWealth = 'poor' | 'modest' | 'rich'

/** Правка мастера поверх генератора: квартал другого вида, снесённый дом, имя квартала */
export interface CityEdit {
  target: string
  op: 'ward' | 'remove' | 'name'
  value: string
}

/** Место в городе: набор генератора (seed + закреплённые поля) или статья мира */
export interface CityPlace {
  id: string
  building?: string | null
  x?: number | null
  y?: number | null
  kind: CityPlaceKind
  name: string
  seed?: number | null
  fixed?: Record<string, string>
  /** тема набора (горы, побережье…): с ней тот же сид даёт тот же набор */
  theme?: string | null
  page_id?: string | null
  note?: string
}

export interface CityData {
  name: string
  seed: number
  /** версия генератора: новая версия не перестраивает старые города */
  gen: number
  size: CitySize
  walls?: boolean | null
  citadel?: boolean | null
  coast: CityCoast
  river?: boolean | null
  culture?: string | null
  /** чем живёт и насколько богат; нет — по карте мира (не хранится, пока не поправили) */
  trades?: CityTrade[] | null
  wealth?: CityWealth | null
  edits: CityEdit[]
  places: CityPlace[]
  labels: HomebrewMapLabel[]
  notes?: string
}

export interface WorldCityBrief {
  id: string
  setting_id: string
  pin_id: string | null
  name: string
  size: CitySize
  updated_at: string
}

export interface WorldCity extends WorldCityBrief {
  data: CityData
}

const base = (settingId: string) => `/homebrew/${encodeURIComponent(settingId)}/cities`

export const listCities = (settingId: string) => request<{ items: WorldCityBrief[] }>(base(settingId), { auth: true }).then((r) => r.items)

export const getCity = (settingId: string, cityId: string) => request<WorldCity>(`${base(settingId)}/${encodeURIComponent(cityId)}`, { auth: true })

export const createCity = (settingId: string, pinId: string | null, data: Partial<CityData>) =>
  request<WorldCity>(base(settingId), { method: 'POST', body: { pin_id: pinId, data }, auth: true })

export const updateCity = (settingId: string, cityId: string, pinId: string | null, data: CityData) =>
  request<WorldCity>(`${base(settingId)}/${encodeURIComponent(cityId)}`, { method: 'PUT', body: { pin_id: pinId, data }, auth: true })

export const deleteCity = (settingId: string, cityId: string) =>
  request<void>(`${base(settingId)}/${encodeURIComponent(cityId)}`, { method: 'DELETE', auth: true })
