/**
 * Генераторы имён и названий (сервер: /api/namegen). Движок, каталог и наборы НИП/таверна
 * считаются на сервере; здесь только запросы и типы.
 */
import { request } from './http'

export type Sex = 'm' | 'f'
export type GenderChoice = Sex | 'any'

export interface NamegenCategory {
  id: string
  label: string
  hint: string
  count: number
}

/** Карточка генератора — без рецепта */
export interface GeneratorMeta {
  id: string
  title: string
  category: string
  group: string
  description: string
  gendered: boolean
  /** подпись галочки «фамилия / прозвище»; null — у генератора её нет */
  family_label: string | null
}

export interface PeopleOption {
  key: string
  label: string
}

export interface NamegenCatalog {
  categories: NamegenCategory[]
  generators: GeneratorMeta[]
  peoples: PeopleOption[]
}

export interface Generated {
  text: string
  sex?: Sex
}

export interface Npc {
  people: string
  people_label: string
  sex: Sex
  name: string
  occupation: string
  appearance: string
  trait: string
  mannerism: string
  want: string
  secret: string
  voice: string
}
export type NpcField = 'name' | 'people' | 'occupation' | 'appearance' | 'trait' | 'mannerism' | 'want' | 'secret' | 'voice'

export interface TavernOwner {
  name: string
  people: string
  people_label: string
  sex: Sex
}
export interface MenuItem {
  name: string
  price: string
}
export interface Tavern {
  name: string
  owner: TavernOwner
  feature: string
  menu: MenuItem[]
  rumor: string
}
export type TavernField = keyof Tavern

let catalogCache: Promise<NamegenCatalog> | null = null

/** Каталог грузится один раз за сессию; при ошибке следующий вызов попробует снова */
export function getNamegenCatalog(): Promise<NamegenCatalog> {
  return (catalogCache ??= request<NamegenCatalog>('/namegen/catalog').catch((e) => {
    catalogCache = null
    throw e
  }))
}

export const searchGenerators = (q: string, signal?: AbortSignal) =>
  request<{ ids: string[] }>(`/namegen/search?q=${encodeURIComponent(q)}`, { signal }).then((r) => r.ids)

export const generateNames = (id: string, opts: { count: number; gender: GenderChoice; family: boolean }) =>
  request<{ items: Generated[] }>('/namegen/generate', { method: 'POST', body: { id, ...opts } }).then((r) => r.items)

export const generateNpc = (people: string, gender: GenderChoice) => request<Npc>('/namegen/npc', { method: 'POST', body: { people, gender } })

export const rerollNpc = (npc: Npc, field: NpcField) => request<Npc>('/namegen/npc/reroll', { method: 'POST', body: { npc, field } })

export const generateTavern = () => request<Tavern>('/namegen/tavern', { method: 'POST', body: {} })

export const rerollTavern = (tavern: Tavern, field: TavernField) => request<Tavern>('/namegen/tavern/reroll', { method: 'POST', body: { tavern, field } })
