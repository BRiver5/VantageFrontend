/**
 * Типы героя: блоки листа (характеристики, навыки, атаки, умения, заклинания, инвентарь), SheetView от
 * движка, решения и способности. Части — в characterSheet и characterDefaults, реэкспорт отсюда.
 */
import type { Equipment, Item } from '../api'
import type { CharacterVisibility, PublicAuthor } from './auth'
import type { Contribution, SheetBase, SheetSlot } from './characterSheet'
/** Персонаж: входные данные, хранимые на сервере. Вычисленный лист — в characterSheet, справочники и пустой лист — в characterDefaults; оба реэкспортируются отсюда. */
export * from './characterSheet'
export * from './characterDefaults'

export type AbilityName =
  | 'strength'
  | 'dexterity'
  | 'constitution'
  | 'intelligence'
  | 'wisdom'
  | 'charisma'

export type AbilityScoreBlock = {
  score: number
  saving_throw_proficient: boolean
  /** готовые числа с сервера; без них (черновик визарда) считаются из score */
  modifier?: number
  save?: number
}

export type SkillEntry = {
  ability: AbilityName
  proficient: boolean
  expertise: boolean
  modifier?: number | null
  passive_score?: number | null
}

export type CharacterClassEntry = {
  name: string
  level: number
  source?: string | null
  subclass_name?: string | null
  subclass_source?: string | null
  hit_die?: number
  is_caster?: boolean
  spellcasting_ability?: string | null
}

export type NamedSource = {
  name: string
  source?: string | null
}

/** Снимок подрасы в листе (SubraceSnapshot на сервере) */
export type SubraceInfo = NamedSource & {
  increase_ability_scores?: Record<string, number>
}

export type RaceInfo = NamedSource & {
  size?: string | null
  speed?: number | null
  [key: string]: unknown
}

export type AttackEntry = {
  name: string
  type: 'melee' | 'ranged' | 'spell' | 'other'
  attack_bonus: number
  damage: string
  damage_type: string
  range: string
  properties: string[]
  inventory_instance_id?: string | null
  /** у атаки оружием: числа вписаны вручную — движок их не пересчитывает */
  manual?: boolean
  /** скрыта из листа (оружие в сумке и в бою не нужно) */
  hidden?: boolean
  /** только в листе (движок): чем бьёт оружие — Сила или Ловкость */
  ability?: 'str' | 'dex' | null
  /** только в листе (движок): правила, изменившие атаку («Боевые искусства») */
  rules?: string[]
  /** только в листе (движок): оружие надето; false — лежит в сумке */
  equipped?: boolean
  /** только в листе (движок): урон двуручным хватом универсального оружия */
  versatile?: string | null
}

/** Атака оружием, посчитанная движком (`char.attacks.weapons`, app/engine/weapons.py) */
export type EngineWeaponAttack = {
  instance_id: string
  name: string
  type: 'melee' | 'ranged'
  attack_bonus: number
  damage: string
  versatile: string | null
  damage_type: string
  range: string
  properties: string[]
  ability: 'str' | 'dex'
  proficient: boolean
  equipped: boolean
  rules: string[]
}

export type FeatureEntry = {
  name: string
  /** choice — выдана другим выбором (боевой стиль, воззвание); item — надетым предметом */
  source: 'class' | 'subclass' | 'race' | 'subrace' | 'background' | 'feat' | 'choice' | 'item' | 'other'
  level?: number | null
  description: string
  feature_source?: string | null
  /** название источника по id гранта (класс мультикласса, раса, черта, предмет) и его редакции */
  source_name?: string | null
  source_editions?: string[]
  /** умение движка: grant_id, slug, статус автоматизации и активно ли сейчас */
  grant_id?: string
  slug?: string
  /** отключено игроком: сервер не выдаёт его в листе, но в списке оно остаётся */
  disabled?: boolean
  implementation_status?: string
  active?: boolean
}

export type SpellKnown = {
  name: string
  level: number
  prepared: boolean
  spell_source?: string | null
  snapshot?: object | null
}

export type SpellSlot = {
  max: number
  used: number
  /** ячейки договора колдуна (slots.pact на сервере) */
  pact?: boolean
}

export type Spellcasting = {
  is_spellcaster: boolean
  spellcasting_ability?: AbilityName | null
  spell_save_dc?: number | null
  spell_attack_bonus?: number | null
  spell_slots: Record<string, SpellSlot>
  spells_known: SpellKnown[]
  cantrips_amount: number
  prepared_spells_max?: number | null
}

export type InventoryItemInstance = {
  instance_id: string
  kind: 'equipment' | 'magic_item'
  equipment: Equipment | null
  magic_item: Item | null
  catalog_ref?: string | null
  quantity: number
  notes: string
  position: { col: number; row: number }
  equipped: boolean
  equip_slot?: string | null
  is_attuned: boolean
  /** свои бонусы предмета: действуют, пока надет (и настроен, если требует настройки) */
  bonuses?: CustomModifier[]
}

export type CharacterInventory = {
  grid_width: 7
  currency: { cp: number; sp: number; ep: number; gp: number; pp: number }
  items: InventoryItemInstance[]
  carrying_capacity_max?: number | null
}

/**
 * Вид листа — то, что рисуют CharacterSheet, HeroStage и SpellBook. Это не
 * документ сервера: у сохранённого героя его собирает sheetView.ts из
 * персонажа v2 и вычисленного листа (`/sheet`), у черновика визарда — buildCharacter.
 */
export type SheetView = {
  visibility: CharacterVisibility
  basic_info: {
    name: string
    race: RaceInfo
    subrace: SubraceInfo | null
    classes: CharacterClassEntry[]
    total_level: number
    background?: NamedSource | null
    alignment?: string
    experience_points?: number
    gender?: string
    age?: number | null
    height?: string
    weight?: string
    eyes?: string
    skin?: string
    hair?: string
    avatar_url?: string | null
    player_display_name?: string | null
  }
  ability_scores: Record<AbilityName, AbilityScoreBlock>
  proficiency_bonus: number
  skills: Record<string, SkillEntry>
  combat: {
    armor_class: number
    initiative: number
    speed: number
    hit_points: { max: number; current: number; temp: number }
    hit_dice: { total: string; remaining: number }
    death_saves: { successes: number; failures: number }
    passive_perception: number
    conditions: string[]
    inspiration: boolean
    shield: boolean
  }
  attacks: AttackEntry[]
  /** оружие инвентаря с числами движка без настроек игрока — для «Правки листа» */
  liveWeapons?: AttackEntry[]
  /** ячейки по пулам как с сервера (обычные и договора отдельно) — для «Правки листа» */
  slotPools?: SheetSlot[]
  proficiencies: {
    armor: string[]
    weapons: string[]
    tools: string[]
    languages: string[]
  }
  features: FeatureEntry[]
  feats: string[]
  spellcasting: Spellcasting
  inventory: CharacterInventory
  personality: Personality
  backstory: string
  notes: string
  /** «откуда число»: вклады по пути значения (только у листа с сервера) */
  breakdown?: Record<string, Contribution[]>
  /** основа значения до вкладов */
  bases?: Record<string, SheetBase>
  /** slug способности → её название: подписи вкладов в расшифровке */
  sourceNames?: Record<string, string>
  /** значения, которые выдают способности движка (у предпросмотра визарда нет) */
  extras?: EngineExtras
}

/** Природное оружие и особые атаки способностей: когти, укус, клинки души */
export type NaturalAttack = { name: string; dice: string; type?: string; ability?: string; note?: string }

/** Заклинание от расы, подкласса или черты: «всегда подготовлено», «1/продолжительный отдых» */
export type GrantedSpell = { name: string; level?: number; ability?: string; uses?: string; note?: string }

export type EngineExtras = {
  /** атак за действие «Атака» */
  perAction: number
  /** крит от этого значения к20 */
  critMin: number
  /** кость безоружного удара; 1 — без кости */
  unarmedDie: number
  maneuvers: string[]
  /** особые правила-напоминания: char.flags.* */
  flags: { key: string; label: string }[]
  /** вычисляемые величины способностей: var.* */
  vars: { key: string; label: string; value: string }[]
  /** все правила и величины, включая скрытые игроком, — для «Правки листа» */
  allRules?: { key: string; label: string; value?: string; kind: 'flag' | 'var' }[]
  /** теги преимущества и помехи: ['str'] в ярости, ['melee_str'] у Безрассудной атаки */
  adv: { check: string[]; save: string[]; attack: string[] }
  disadv: { check: string[]; save: string[]; attack: string[] }
  /** бонусы к атаке и урону по тегам: char.attack_bonus.ranged, char.dmg_bonus.melee_str (Ярость) */
  attackBonus: Record<string, number>
  dmgBonus: Record<string, number>
}

export type Personality = { traits: string; ideals: string; bonds: string; flaws: string }

/* ---------- персонаж v2: только входные данные ---------- */

/** Короткие ключи характеристик — так их хранит сервер */
export type AbilityKey = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha'

export const ABILITY_SHORT: Record<AbilityName, AbilityKey> = {
  strength: 'str',
  dexterity: 'dex',
  constitution: 'con',
  intelligence: 'int',
  wisdom: 'wis',
  charisma: 'cha',
}

export type ClassLevel = {
  class_id: string
  level: number
  subclass_id: string | null
  /** броски хитов за уровни после первого; null — среднее */
  hp_rolls: (number | null)[]
}

export type AcquiredAbility = {
  /** ключ для действий и вкл/выкл */
  grant_id: string
  slug: string
  source_kind: string
  source_id: string | null
  choices: Record<string, unknown>
  enabled: boolean
  /** выдана источником — удалить нельзя, только отключить */
  auto: boolean
}

export type PendingDecision = {
  id: string
  /** origin — выбор происхождения расы (grant_id = 'origin:race' | 'origin:subrace') */
  kind: 'choice' | 'listener' | 'origin'
  grant_id: string
  label: string
  /** ключ выбора способности; поп-ап ответа приходит с ключом `choice:<choice_key>` */
  choice_key?: string | null
}

/** Сделанный (или отклонённый) выбор: в правке листа его можно изменить или сбросить */
export type MadeDecision = {
  kind: 'choice' | 'origin'
  grant_id: string
  choice_key: string
  label: string
  /** ответ человеческим текстом; пусто — решение отклонено */
  summary: string
  dismissed: boolean
}

/** Свой бонус из «Правки листа»: вклад в значение движка */
export type CustomModifier = {
  label: string
  /** путь движка: char.ac, char.abilities.str.score, char.skills.stealth.bonus… */
  target: string
  op: 'add' | 'max' | 'union' | 'set'
  value: number | string | string[]
  enabled: boolean
}

/** Своя предыстория вместо каталожной */
export type CompanionKind = 'familiar' | 'beast' | 'mount' | 'summon' | 'other'

/** Строка статблока спутника */
export type CompanionEntry = { name: string; description: string }

/** Спутник героя: мини-статблок с хитами (снимок из бестиария или свой) */
export type Companion = {
  id: string
  kind: CompanionKind
  name: string
  /** id существа бестиария или «hb:<id>» своего монстра */
  source_ref: string | null
  image: string | null
  size: string
  creature_type: string
  ac: number
  hp_max: number
  hp: number
  temp_hp: number
  speed: string
  senses: string
  /** str, dex, con, int, wis, cha */
  scores: Partial<Record<'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha', number>>
  features: CompanionEntry[]
  actions: CompanionEntry[]
  notes: string
}

export type CustomBackground = {
  name: string
  description: string
  /** ключи навыков: stealth, athletics… */
  skills: string[]
  tools: string[]
  languages: string[]
  feature_name: string
  feature_text: string
}

/** Редакция правил, по которой собран персонаж */
export type CharacterEdition = '2014' | '2024'

export type Character = {
  id: string
  schema_version: 2
  /** нет у старых документов — значит 2014 */
  edition?: CharacterEdition
  /** растёт на каждое действие движка */
  revision: number
  visibility: CharacterVisibility
  character_name: string
  player_id: string | null
  player_display_name: string | null
  /** автор листа (только чтение, GET /characters/:id): ссылка на его профиль */
  owner?: PublicAuthor | null
  campaign_id: string | null
  /** папка в «Моих персонажах» (раскладывает список героев); нет у старых — без папки */
  folder?: string | null

  race_id: string | null
  subrace_id: string | null
  background_id: string | null
  feat_ids: string[]
  classes: ClassLevel[]
  /** без расовых бонусов — их добавляет сервер */
  base_scores: Record<AbilityKey, number>
  experience_points: number
  alignment: string | null

  // состояние движка — только читать
  abilities: AcquiredAbility[]
  store: Record<string, unknown>
  active_effects: unknown[]
  pending_decisions: PendingDecision[]
  manual_overrides: Record<string, unknown>
  /** отклонённые решения «grant_id|choice_key» — сервер их больше не предлагает */
  dismissed_decisions?: string[]
  /** ответы на выборы происхождения: { race: { abilities: { int: 2, dex: 1 }, languages: [...] } } */
  origin_choices?: Record<string, Record<string, unknown>>

  /** настройка листа игроком */
  custom_modifiers?: CustomModifier[]
  custom_background?: CustomBackground | null
  /** свои строки «Помнить за столом» */
  custom_rules?: string[]
  /** скрытые особые правила и величины: ключи char.flags.* / var.* без префикса */
  hidden_rules?: string[]
  /** свои формулировки особых правил и величин: ключ без префикса → текст */
  rule_labels?: Record<string, string>

  /** фамильяр, зверь, ездовое, призванные */
  companions?: Companion[]
  inventory: CharacterInventory
  attacks: AttackEntry[]
  spells: SpellKnown[]
  personality: Personality
  gender: string
  age: number | null
  height: string
  weight: string
  eyes: string
  skin: string
  hair: string
  appearance: string
  avatar_url: string | null
  backstory: string
  notes: string
  created_at?: string
  updated_at?: string
}

/** Поля, которые меняет только движок или сервер: PATCH с ними отвечает 422 */
const ENGINE_FIELDS = [
  'id',
  'schema_version',
  'revision',
  'player_id',
  'owner',
  'abilities',
  'store',
  'active_effects',
  'pending_decisions',
  'manual_overrides',
  'created_at',
  'updated_at',
] as const

/** Тело POST/PATCH: всё, что выбирает и пишет игрок */
export type CharacterInput = Partial<Omit<Character, (typeof ENGINE_FIELDS)[number]>>

/**
 * Тело создания копии героя («Скопировать себе», файл-копия): вместе с выбором игрока
 * идут способности — в них ответы на выборы (abilities[].choices). Без них копия снова
 * спросила бы всё, что уже решено.
 */
export type CharacterCopyInput = CharacterInput & { abilities?: AcquiredAbility[] }

/** Поля гранта, которые нужны копии: ответы, ручные умения, отключённые */
const GRANT_FIELDS = ['grant_id', 'ability_id', 'slug', 'source_kind', 'source_id', 'source_level', 'choices', 'params', 'enabled', 'auto'] as const

/** Способности для копии: только поля гранта, без вычисленного */
export function grantsForCopy(list: unknown): AcquiredAbility[] | undefined {
  if (!Array.isArray(list)) return undefined
  return list
    .filter((a): a is Record<string, unknown> => !!a && typeof a === 'object' && typeof (a as { slug?: unknown }).slug === 'string')
    .map((a) => Object.fromEntries(GRANT_FIELDS.filter((k) => k in a).map((k) => [k, a[k]])) as AcquiredAbility)
}

/**
 * Убирает поля движка и сервера из тела запроса. keepGrants — для создания копии:
 * способности с ответами на выборы остаются (сервер сверит их с источниками).
 */
export function characterPayload(c: CharacterInput | Partial<Character>, opts: { keepGrants?: boolean } = {}): Record<string, unknown> {
  const out: Record<string, unknown> = { ...c }
  const grants = opts.keepGrants ? grantsForCopy(out.abilities) : undefined
  for (const k of ENGINE_FIELDS) delete out[k]
  delete out.legacy_v1
  delete out.meta
  if (grants?.length) out.abilities = grants
  return out
}
