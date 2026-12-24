/**
 * Типы ответов каталога правил: книги, классы, подклассы, расы, заклинания, существа, черты, предметы,
 * термины, предыстории, страницы списков, поиск.
 */
import type { AbilityRef } from '../abilities/abilityData'
import type { Equipment, EquipmentGrant } from './equipmentTypes'
/** Типы каталога правил. Снаряжение, гранты и справочники селектов — в equipmentTypes, реэкспортируются отсюда. */
export * from './equipmentTypes'

/**
 * Редакции записи каталога правил (см. docs/EDITIONS_2024.md на сервере):
 * в каких редакциях она действует и общий ключ версий одного правила.
 * У старых ответов полей нет — такая запись считается записью 2014.
 */
export interface EditionFields {
  editions?: string[] | null
  variant_group?: string | null
}

/**
 * Своя запись («Своё» — раса, подкласс, черта, предыстория) в виде записи справочника:
 * сервер отдаёт её конструктору с этой пометкой (GET /homebrew/catalog/{kind}).
 */
export interface HomebrewMark {
  homebrew?: { id: string; owner_name: string } | null
}

/** Особенность своей расы или подкласса текстом */
export interface HomebrewFeatureEntry {
  name: string
  description: string
  level?: number
}

export interface Setting {
  id: string
  settings_title: string
  settings_description: string | null
  settings_picture_urls: string[]
}

export interface Book {
  id: string
  title: string
  book_code: string
  author: string
  book_cover_url: string | null
  banner_url?: string | null
  image_gallery?: string[] | null
  settings_id: string | null
  is_basic: boolean
  pages_count: number
  published_date: string | null
  supported_versions: string[] | null
  supported_languages?: string[] | null
  new_classes: string[] | null
  new_races: string[] | null
  new_subclasses: string[] | null
  new_subraces: string[] | null
  new_feats: string[] | null
  new_backgrounds: string[] | null
  new_items: string[] | null
  new_spells: string[] | null
}

export interface BookFull extends Book {
  new_classes_count: number
  new_races_count: number
  new_subclasses_count: number
  new_subraces_count: number
  new_feats_count: number
  new_backgrounds_count: number
  new_items_count: number
  new_spells_count: number
}

export interface GameClass extends EditionFields {
  id: string
  class_name: string
  description: string | null
  image_gallery: string[] | null
  hit_dice: number
  is_caster: boolean
  saving_throw_proficiencies: string[] | null
  armor_proficiencies: string[] | null
  weapon_proficiencies: string[] | null
  book_source_id: string | null
  /** опционально: у неразмеченных классов может не быть или прийти пустым */
  starting_equipment?: EquipmentGrant[] | null
  /** сырой текст из книги, включая альтернативу «взять золото вместо снаряжения» */
  starting_equipment_text?: string | null
  /** стабильный ключ класса в листе: char.class.<slug>.level */
  slug?: string | null
  /** уровень, на котором выбирается подкласс */
  subclass_level?: number | null
  /** навыки класса на выбор (ключи навыков); есть у классов 2024 и у классов из книг ttg.club */
  skill_choices?: { count: number; options: string[] } | null
  /** способности, которые источник выдаёт персонажу (slug и уровень) */
  abilities?: AbilityRef[] | null
}

export interface Subclass extends EditionFields, HomebrewMark {
  id: string
  subclass_name: string
  parent_class_id: string
  subclass_flavor: string | null
  description: string | null
  image_gallery: string[] | null
  level_available: number | null
  is_caster: boolean
  book_source_id: string | null
  /** способности, которые источник выдаёт персонажу (slug и уровень) */
  abilities?: AbilityRef[] | null
  /** свой подкласс: особенности по уровням и класс-родитель по имени */
  features_list?: HomebrewFeatureEntry[] | null
  parent_class_name?: string | null
}

export interface Subrace extends EditionFields {
  id: string
  subrace_name: string
  parent_race_id: string
  /** арт подрасы; пусто — показываем арт родительской расы */
  image_gallery?: string[] | null
  description: string | null
  traits: string | null
  increase_ability_scores: Record<string, number> | null
  extra_languages: string[] | null
  speed_bonus: number
  darkvision_override: number | null
  flight_speed: number
  swimming_speed: number
  climbing_speed: number
  book_source_id: string | null
  slug?: string | null
  /** базовая скорость и размер подрасы, если отличаются от расы */
  speed?: number | null
  size?: string | null
  /**
   * Самостоятельный вариант (дуэргар MPMM, альтернативный человек, марки
   * Эберрона): черты и характеристики базовой расы не применяются
   */
  replaces_race?: boolean
  /** способности, которые источник выдаёт персонажу (slug и уровень) */
  abilities?: AbilityRef[] | null
}

export interface Race extends EditionFields, HomebrewMark {
  id: string
  race_name: string
  slug?: string | null
  description: string | null
  image_gallery: string[] | null
  increase_ability_scores: Record<string, number> | null
  size: string | null
  speed: number
  darkvision: number
  flight_speed: number
  swimming_speed: number
  climbing_speed: number
  race_type: string | null
  languages: string[] | null
  age_of_adulthood: number | null
  max_age: number | null
  book_source_id: string | null
  /** способности, которые источник выдаёт персонажу (slug и уровень) */
  abilities?: AbilityRef[] | null
  /** своя раса: особенности текстом */
  traits_list?: HomebrewFeatureEntry[] | null
}

export interface Spell extends EditionFields {
  id: string
  spell_name: string
  spell_level: number
  school: string | null
  casting_time: string | null
  range: string | null
  duration: string | null
  concentration: boolean
  ritual: boolean
  components: { verbal?: boolean; somatic?: boolean; material?: boolean } | null
  material_components: string | null
  description: string | null
  higher_levels: string | null
  available_classes: string[] | null
  available_subclasses: string[] | null
  available_races: string[] | null
  spell_source: string | null
  /** метки из импорта — заполнены не у всех заклинаний (фильтры дополняют их разбором текста) */
  damage_types?: string[] | null
  saving_throws?: string[] | null
  conditions?: string[] | null
  area_types?: string[] | null
  effect_tags?: string[] | null
  /** рисунок заклинания: белый силуэт на чёрном; показывать через SpellIcon */
  icon_url?: string | null
  /** что заклинание делает: сервер творит его по этим данным */
  mechanics?: SpellMechanics | null
}

export interface SpellMechanics {
  /** как наводить на карте (сервер карт) */
  targeting?: import('../maps/types').SpellTargeting | null
  /** full — сервер считает всё; narrative — тратит ячейку и ставит метку, остальное по notes */
  status: 'full' | 'narrative' | 'partial'
  level: number
  casting: { unit: 'action' | 'bonus' | 'reaction' | 'minute' | 'hour'; amount: number; reaction_trigger?: string }
  ritual: boolean
  concentration: boolean
  /** цена (зм) и расход материального компонента — уже разобраны сервером */
  components?: { verbal?: boolean; somatic?: boolean; material?: boolean; material_text?: string; material_cost_gp?: number; consumed?: boolean } | null
  duration: { kind: string; amount?: number; up_to: boolean }
  range: { kind: 'self' | 'touch' | 'ranged' | 'sight' | 'unlimited' | 'special'; feet?: number }
  area?: { shape: string; size_ft: number; width_ft?: number; origin: 'self' | 'point' } | null
  targets?: { count: number | 'any' | null; kind: 'creature' | 'object' | 'point' | 'self' | 'area'; allies?: boolean } | null
  attack?: 'melee_spell' | 'ranged_spell' | null
  save?: { ability: string; on_success: 'half' | 'none' | 'negate_effect' } | null
  damage: { dice: string; type: string | null; choices?: string[]; add_mod: boolean; rider: boolean }[]
  heal?: { dice: string; add_mod: boolean } | null
  temp_hp?: { dice: string; add_mod: boolean } | null
  upcast?: { per_level: { dice?: string; heal_dice?: string; targets?: number; projectiles?: number; size_ft?: number }; from_level: number; every: number; max_dice?: string; note?: string } | null
  cantrip_scaling?: { dice: string; levels: number[]; projectiles: boolean } | null
  projectiles?: { count: number; per_level: number; damage: { dice: string; type: string }; attack: boolean; shared_roll: boolean } | null
  effect?: { label: string; condition?: string; save_each_turn?: 'start' | 'end'; on: 'target' | 'self'; expires: string; choices: string[] } | null
  summons?: { name: string; count: string; choose_count: boolean; from_catalog: boolean; notes?: string | null }[]
  /** вопросы перед сотворением: вид урона, форма призыва, ячейка */
  ui?: { title: string; inputs: { key: string; label: string; type: string; min?: string | number; options?: { value: string; label: string }[] }[] }[] | null
  notes?: string | null
}

/** Черта/действие существа: обычно { name, description }, но ключи бывают любыми.
 *  kind у записей 2014: bullet — пункт списка без имени, text — абзац без имени, heading — подзаголовок */
export type CreatureTrait = Record<string, string | null | undefined>

/** Разобранный статблок (schemas/creatures.py): машинно-читаемая копия текстовых записей */
export interface CreatureDamage {
  average?: number | null
  /** «2d6+6» */
  dice?: string | null
  damage_type?: string | null
  damage_type_label?: string | null
  /** доп. урон при условии или альтернатива через «или» */
  conditional?: boolean | null
}

export interface CreatureAttack {
  name: string
  section?: string
  /** slug записи (2024) */
  slug?: string | null
  /** вариант внутри записи: slug записи-родителя («eye-rays») */
  parent?: string | null
  kind?: 'melee' | 'ranged' | 'melee_or_ranged'
  attack_bonus?: number | null
  reach_ft?: number | null
  range_ft?: number | null
  long_range_ft?: number | null
  damage?: CreatureDamage[] | null
  hit_text?: string | null
  save_ability?: string | null
  save_dc?: number | null
}

export interface CreatureSaveEffect {
  name: string
  section?: string
  slug?: string | null
  /** вариант внутри записи: slug записи-родителя («eye-rays» у лучей бехолдера) */
  parent?: string | null
  /** коды состояний при провале */
  conditions?: string[] | null
  ability?: string | null
  dc?: number | null
  damage?: CreatureDamage[] | null
  half_on_success?: boolean | null
}

/** «(3/день)», «(Перезарядка 5–6)» */
export interface CreatureUse {
  name: string
  section?: string
  per_day?: number | null
  /** перезарядка на к6: 5 у «5–6» */
  recharge_min?: number | null
  recharge_rest?: string | null
}

export interface CreatureGear {
  name: string
  link?: string
  kind?: string
  rarity?: string
  count?: string
}

export interface CreatureSpellRef {
  name: string
  name_en?: string | null
  link?: string | null
  note?: string | null
  cast_level?: number | null
}

export interface CreatureSpellGroup {
  /** «1 уровень (4 ячейки)», «Неограниченно», «2/день каждое» */
  caption: string
  at_will?: boolean
  per_day?: number | null
  level?: number | null
  slots?: number | null
  spells: CreatureSpellRef[]
}

export interface CreatureSpellcasting {
  name: string
  section?: string
  ability?: string | null
  save_dc?: number | null
  attack_bonus?: number | null
  caster_level?: number | null
  groups: CreatureSpellGroup[]
}

export interface Creature extends EditionFields {
  id: string
  name: string
  description: string | null
  creature_description: string | null
  image_gallery: string[] | null
  image_url: string[] | null
  size: string | null
  creature_type: string | null
  alignment: string | null
  ac: number
  ac_source: string | null
  hp: number
  hp_formula: string | null
  speed: number | null
  flight_speed: number | null
  swim_speed: number | null
  burrow_speed: number | null
  climb_speed: number | null
  strenght: number | null
  dexterity: number | null
  constitution: number | null
  intelligence: number | null
  wisdom: number | null
  charisma: number | null
  saving_throws: Record<string, number> | null
  skills: Record<string, number> | null
  damage_imunities: string[] | null
  damage_resistances: string[] | null
  damage_vulnerabilities: string[] | null
  condition_imunities: string[] | null
  night_vision: number | null
  blind_vision: number | null
  true_vision: number | null
  languages: string[] | null
  challenge_rating: number | null
  proficiency_bonus: number | null
  area_of_living: string[] | null
  features: CreatureTrait[] | null
  actions: CreatureTrait[] | null
  actions_description: string | null
  bonus_actions?: CreatureTrait[] | null
  reactions?: CreatureTrait[] | null
  legendary_actions: CreatureTrait[] | null
  legendary_description: string | null
  mythical_actions: CreatureTrait[] | null
  mythical_description?: string | null
  /** «Логово», «Действия логова», «Местные эффекты» (2014) */
  lair_description?: string | null
  lair_actions?: CreatureTrait[] | null
  lair_actions_description?: string | null
  regional_effects?: CreatureTrait[] | null
  regional_effects_description?: string | null
  /** врезки страницы: «Фамильяры», «Опционально: …» */
  sidebars?: CreatureTrait[] | null
  attacks?: CreatureAttack[] | null
  save_effects?: CreatureSaveEffect[] | null
  spellcasting?: CreatureSpellcasting[] | null
  limited_uses?: CreatureUse[] | null
  /** Снаряжение: kind — weapon | armor | magic | gear | mention (упомянуто в описании); link — /items/:id или /equipment/:id */
  gear?: CreatureGear[] | null
  is_unique: boolean
  is_npc: boolean
  book_source_id: string | null
}

export interface Feat extends EditionFields, HomebrewMark {
  id: string
  feat_name: string
  description: string | null
  prerequisite: string | null
  increase_ability_scores: Record<string, number> | null
  image_gallery: string[] | null
  book_source_id: string | null
  /** способности, которые источник выдаёт персонажу (slug и уровень) */
  abilities?: AbilityRef[] | null
  /** категория черты: origin, general, epic_boon… и пути из книг («Черта пути лича») */
  category?: string | null
  category_label?: string | null
}

export interface Item extends EditionFields {
  id: string
  item_name: string
  item_type: string | null
  rarity: string | null
  attunement_required: boolean
  weight: number | null
  cost_copper: number | null
  description: string | null
  item_image_gallery: string[] | null
  item_source: string | null
}

export interface Termin extends EditionFields {
  id: string
  name: string
  description: string | null
  image_gallery: string[] | null
  book_source_id: string | null
}

export interface Background extends EditionFields, HomebrewMark {
  id: string
  background_name: string
  description: string | null
  skill_proficiencies: string[] | null
  tool_proficiencies: string[] | null
  languages: string[] | null
  /** текст снаряжения из книги; разобранная версия — в starting_equipment */
  equipment: string | null
  starting_equipment?: EquipmentGrant[] | null
  feature_name: string | null
  feature_description: string | null
  image_gallery: string[] | null
  book_source_id: string | null
  /** способности, которые источник выдаёт персонажу (slug и уровень) */
  abilities?: AbilityRef[] | null
  /** 2024: три характеристики предыстории ('str', 'dex', 'cha') и схемы повышения ([[2, 1], [1, 1, 1]]) */
  ability_score_options?: string[] | null
  ability_score_patterns?: number[][] | null
  /** 2024: черта происхождения (название, ссылка на next.dnd.su, уточнение «Волшебник») */
  origin_feats?: { name: string; feat_slug?: string | null; source_url?: string | null; note?: string | null }[] | null
}

export interface Paged<T> {
  items: T[]
  total: number
  skip: number
  limit: number
}

/** Карта книг по id — для отображения источника (аббревиатура + полное название) */
export type BookMap = Record<string, Book>

/**
 * Каталог снаряжения целиком, с индексом по slug. Гранты классов и предысторий
 * ссылаются на предметы ТОЛЬКО по slug, а деталь открывается по uuid
 * (`/equipment/{slug}` отдаёт 422) — поэтому нужен индекс slug → запись.
 * Каталог небольшой (≈400 записей, одна страница по 500), поэтому тянем разово
 * и держим промис синглтоном: параллельные вызывающие получат тот же запрос.
 */
export interface EquipmentIndex {
  list: Equipment[]
  bySlug: Map<string, Equipment>
  byId: Map<string, Equipment>
}

/** Всё содержимое книги: списки записей каталога, ссылающихся на неё */
export type BookContents = Record<string, Record<string, unknown>[]>

/** Суммарные нововведения по набору книг */
export interface ContentTotals {
  classes: number
  subclasses: number
  races: number
  subraces: number
  feats: number
  backgrounds: number
  spells: number
  items: number
}

/* ---------- Поиск по всему каталогу ---------- */

export interface SearchHit {
  entity: string
  entity_title: string
  id: string
  title: string
  alias: string | null
  snippet: string | null
  match: string
  score: number
  /** редакции записи; null — сущность вне редакций */
  editions?: string[] | null
  variant_group?: string | null
  /** запись только другой редакции (поиск с other_editions); null — есть в выбранной */
  other_edition?: '2014' | '2024' | null
}

export interface SearchResult {
  query: string
  total: number
  skip: number
  limit: number
  /** сколько нашлось в каждом разделе — для фильтров */
  counts: Record<string, number>
  items: SearchHit[]
}
