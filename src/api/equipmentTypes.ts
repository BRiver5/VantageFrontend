/** Каталог: снаряжение, цены, гранты стартового снаряжения и справочники для селектов. */
import type { EditionFields } from './types'

/* ---------- Снаряжение ---------- */

export type Currency = 'cp' | 'sp' | 'ep' | 'gp' | 'pp'

export interface Cost {
  amount: number
  currency: Currency
}

/** Ссылка на вложенный предмет — всегда по slug, не по id */
export interface ContentEntry {
  slug: string
  quantity: number
  /** картинка с бэка (монеты в кошеле и т.п.); иначе берём из каталога по slug */
  image_gallery?: string[] | null
}

/**
 * Профиль контейнера. Все три `accepts_*` пустые — принимает что угодно (рюкзак),
 * иначе достаточно совпадения хотя бы по одному списку. `sealed` — набор, из
 * которого содержимое вынимается, но обратно не складывается.
 */
export interface ContainerProfile {
  container_kind: string
  slots: number | null
  capacity_pounds: number | null
  capacity_cubic_feet: number | null
  accepts_slugs: string[]
  accepts_tags: string[]
  accepts_categories: string[]
  sealed: boolean
  default_contents: ContentEntry[]
}

export interface WeaponProfile {
  weapon_kind: string | null
  attack_kind: string | null
  damage_dice: string | null
  damage_type: string | null
  versatile_dice: string | null
  properties: string[]
  mastery: string | null
  ammunition_type: string | null
  range_normal: number | null
  range_long: number | null
}

export interface DefenseProfile {
  armor_class: number | null
  armor_class_formula: string | null
  armor_kind: string | null
  add_dex_modifier: boolean
  dex_modifier_cap: number | null
  strength_requirement: number | null
  stealth_disadvantage: boolean
  hit_points: number | null
  damage_threshold: number | null
}

export interface Equipment extends EditionFields {
  id: string
  /** стабильный ключ вида «longbow-phb»; ссылки в грантах идут только по нему */
  slug: string
  equipment_name: string
  equipment_name_en: string | null
  category: string
  subcategory: string | null
  tags: string[]
  weight: number | null
  cost: Cost | null
  cost_copper: number | null
  /** размер пачки в каталоге («Стрелы (20)»), не путать с stack_size */
  bundle_size: number | null
  stackable: boolean
  stack_size: number
  container: ContainerProfile | null
  description: string | null
  weapon: WeaponProfile | null
  defense: DefenseProfile | null
  book_source_id: string | null
  source_url: string | null
  equipment_image_gallery: string[] | null
}

/**
 * Один предмет варианта выдачи. Ровно один режим: либо конкретный `slug`
 * (тогда возможны `contents` — стартовое наполнение контейнера), либо выбор из
 * каталога по непустым `choose_from_*` (пересечение измерений).
 */
export interface GrantEntry {
  slug: string | null
  quantity: number
  contents: ContentEntry[]
  choose_count: number
  choose_from_slugs: string[]
  choose_from_tags: string[]
  choose_from_categories: string[]
  choose_from_weapon_kinds: string[]
  choose_from_attack_kinds: string[]
  label: string | null
  /** картинка с бэка в гранте; иначе берём из каталога по slug */
  image_gallery?: string[] | null
}

export interface GrantOption {
  /** «а» | «б» | «в»; null, если вариант единственный */
  marker: string | null
  note: string | null
  entries: GrantEntry[]
}

/** Один пункт стартового снаряжения: один option — фиксированная выдача, несколько — выбор */
export interface EquipmentGrant {
  label: string | null
  options: GrantOption[]
}

/** Справочники для селектов и фильтров — не хардкодим их на клиенте */
export interface MetaEnums {
  equipment_categories: string[]
  equipment_tags: string[]
  container_kinds: string[]
  weapon_kinds: string[]
  weapon_attack_kinds: string[]
  weapon_properties: string[]
  weapon_masteries: string[]
  damage_types: string[]
  armor_kinds: string[]
  currencies: Currency[]
  abilities: string[]
}
