/** Комната: предметы на столе, существа и бой. */
import type { AimInfo, AimRequest } from '../maps/types'
import type { Creature, Equipment, Item as MagicItem } from '../api'
import type { CharacterCard, EffectBrief, RolledDice } from './roomRolls'
import type { DocPermissions, HpVisibility, PermissionLevel } from './rooms'

/* ---------- предметы ---------- */

export type ItemKind = 'equipment' | 'magic_item'
export type ItemTarget = 'table' | 'screen' | string

export interface RoomItem {
  id: string
  room_id: string
  holder: 'table' | 'screen' | 'map' | 'shop'
  kind: ItemKind
  /** у уровня limited нет: только name и image_url */
  equipment: Equipment | null
  magic_item: MagicItem | null
  /** только мастеру */
  catalog_ref?: string | null
  quantity: number
  notes: string
  /** уровень игрока; у мастера нет */
  level?: PermissionLevel
  /** уровень limited: имя и картинка вместо снимка */
  name?: string
  image_url?: string | null
  /** только мастеру */
  permissions?: DocPermissions
}

export interface ScreenItemTemplate {
  id: string
  room_id: string
  name: string
  description: string
  image_url: string | null
  base_kind: ItemKind
  base_ref: string | null
  overrides: Record<string, unknown>
  tags: string[]
}

/* ---------- существа ---------- */

export interface CreatureVisibility {
  name: boolean
  image: boolean
  hp: HpVisibility
  ac: boolean
  stats: boolean
  actions: boolean
  description: boolean
}

export interface Modifier {
  /** путь или шаблон: char.ac, char.skills.*.prof */
  target: string
  op: string
  /** выражение движка */
  value: string
  when?: string | null
  priority?: number
  stack_group?: string | null
  note?: string | null
}

export type EffectExpiry = 'never' | 'short_rest' | 'long_rest' | 'turn_start' | 'turn_end' | 'rounds' | 'save_ends'

export interface ActiveEffect {
  id: string
  grant_id: string | null
  label: string
  /** код состояния (src/rules/codes.ts); у своих эффектов null */
  code?: string | null
  modifiers: Modifier[]
  expires: EffectExpiry
  rounds_left: number | null
  /** «до успешного спасброска» */
  save_ability?: StatKey | null
  save_dc?: number | null
}

/** Только мастеру */
export interface RoomCreature {
  id: string
  room_id: string
  catalog_ref: string | null
  snapshot: Creature
  display_name: string
  /** «Существо» */
  public_name: string
  image_url: string | null
  hp_current: number
  hp_max: number
  hp_temp: number
  conditions: ActiveEffect[]
  visibility: CreatureVisibility
  /** true: игроки не знают о существе */
  on_screen_only: boolean
  quick_access: boolean
  revision: number
  legendary_actions?: number
  legendary_actions_left?: number
  legendary_resistances?: number
  legendary_resistances_left?: number
  /** призванное: кто призвал, каким заклинанием, кто им управляет */
  summoned_by?: string | null
  summon_spell?: string | null
  controller_id?: string | null
  permissions?: DocPermissions
}

/** Счётчики легендарных действий у игрока: только если открыт visibility.actions */
export interface LegendaryView {
  actions: number
  actions_left: number
  resistances: number
  resistances_left: number
}

export type HpBand = 'healthy' | 'bloodied' | 'critical' | 'down'
export type StatKey = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha'

/** Игроку; необязательные поля приходят, только если мастер их открыл */
export interface CreaturePlayerView {
  id: string
  /** public_name, пока имя скрыто */
  name: string
  image_url: string | null
  effects: string[]
  /** коды тех же эффектов по порядку; null — свой эффект */
  effect_codes?: (string | null)[]
  hp?: { current: number; max: number; temp: number }
  hp_band?: HpBand
  ac?: number
  stats?: Record<StatKey, number | null>
  speed?: number | null
  size?: string | null
  creature_type?: string | null
  features?: Record<string, string>[] | null
  actions?: Record<string, string>[] | null
  description?: string | null
  legendary?: LegendaryView | null
  effects_detail?: EffectBrief[]
  controller_id?: string | null
  /** уровень игрока: limited — публичная карточка, observer — статблок, owner — ещё и токен */
  level?: PermissionLevel
  /** owner: игрок управляет токеном существа */
  can_control?: boolean
}

export type AnyCreature = RoomCreature | CreaturePlayerView
/** У полного вида есть snapshot — так отличаем мастерский от игрового */
export const isFullCreature = (c: AnyCreature): c is RoomCreature => 'snapshot' in c

/* ---------- бой ---------- */

export interface Combatant {
  id: string
  kind: 'character' | 'creature'
  ref_id: string
  /** party снизу, enemies сверху */
  side: 'party' | 'enemies'
  /** место в своём ряду слева направо */
  slot: number
  initiative: number | null
  initiative_bonus: number
  defeated: boolean
  hidden: boolean
  action_used?: boolean
  bonus_used?: boolean
  reaction_used?: boolean
  /** в футах */
  movement_used?: number
  /** прибавка к скорости на этот ход: рывок */
  movement_bonus?: number
  surprised?: boolean
  /** призванное существо: им управляет игрок заклинателя */
  controller_id?: string | null
  summoned_by?: string | null
}

export interface CombatantPatch {
  action_used?: boolean
  bonus_used?: boolean
  reaction_used?: boolean
  movement_used?: number
  /** только мастер */
  surprised?: boolean
  hidden?: boolean
  side?: 'party' | 'enemies'
  slot?: number
  defeated?: boolean
}

export type CombatantView = Combatant & {
  card?: CharacterCard
  creature?: AnyCreature
}

export interface CombatView {
  id: string
  status: 'setup' | 'active' | 'ended'
  round: number
  revision: number
  map_id: string | null
  /** null, если ходит скрытый участник */
  current_combatant_id: string | null
  /** уже в порядке хода */
  combatants: CombatantView[]
}

export interface DamageRoll {
  dice: string
  /** fire, cold, slashing… */
  type?: string | null
}

export type AbilityShort = StatKey

export interface SaveSpec {
  ability: AbilityShort
  dc: number
  half_on_success: boolean
}

export interface SlotSpec {
  level: number
  pool: 'spell' | 'pact'
}

export interface EffectSpec {
  label: string
  modifiers: Modifier[]
  expires: EffectExpiry
  rounds_left: number | null
  concentration: boolean
  save_ability?: StatKey | null
  save_dc?: number | null
}

export interface CombatActionRequest {
  actor_combatant_id: string
  kind?: 'attack' | 'spell' | 'item' | 'ability' | 'other'
  label?: string
  /** до 30; id участников боя, а не персонажей */
  target_ids?: string[]
  attack_bonus?: number | null
  advantage?: 'adv' | 'dis' | null
  /** до 6 */
  damage?: DamageRoll[]
  heal_dice?: string | null
  save?: SaveSpec | null
  slot?: SlotSpec | null
  effect?: EffectSpec | null
  as_reaction?: boolean
  /** что тратит действие; уже потрачено — у игрока 409 */
  uses?: 'action' | 'bonus' | 'reaction'
  /** отметить потраченным, ничего не запрещая: вторая атака тем же действием пройдёт */
  marks?: 'action' | 'bonus' | 'reaction'
  /** рывок: движение на этот ход удваивается */
  dash?: boolean
  /** ручной режим: что выпало на живых кубиках, модификаторы прибавит сервер */
  fixed?: FixedRolls | null
  /** только мастер */
  secret?: boolean
}

export interface FixedRolls {
  /** {combatant_id: натуральный к20} */
  attack?: Record<string, number>
  save?: Record<string, number>
  /** грани костей урона и лечения по порядку */
  damage?: number[]
}

/** POST /combat/{c}/cast и /cast/preview */
export interface CastRequest {
  actor_combatant_id: string
  spell_name: string
  slot_level?: number | null
  pool?: 'spell' | 'pact'
  class_slug?: string | null
  target_ids?: string[]
  ritual?: boolean
  repeat?: boolean
  damage_type?: string | null
  advantage?: 'adv' | 'dis' | null
  projectiles?: Record<string, number>
  mode?: 'auto' | 'manual'
  fixed?: FixedRolls | null
  dc?: number | null
  attack_bonus?: number | null
  secret?: boolean
  summon_ref?: string | null
  summon_count?: number | null
  /** наведение на карте: точка или направление; цели тогда выбирает сервер */
  aim?: AimRequest | null
}

/** Что сервер собирается сделать: ответ spell у cast и cast/preview */
export interface CastPlan {
  status?: 'full' | 'narrative' | 'partial'
  slot_level?: number | null
  pool?: string | null
  class_slug?: string | null
  dc?: number | null
  attack_bonus?: number | null
  spell_mod?: number
  steps?: number
  damage?: { dice: string; type: string | null }[]
  rider_damage?: { dice: string; type: string | null }[]
  heal_dice?: string | null
  temp_hp_dice?: string | null
  projectiles?: { count: number; dice: string; type: string; attack: boolean; shared_roll: boolean } | null
  attack?: string | null
  save?: { ability: StatKey; dc: number; half_on_success: boolean; effect_only?: boolean } | null
  effect?: { label: string } | null
  self_effect?: { label: string } | null
  concentration_label?: string | null
  summons?: Record<string, unknown>[]
  max_targets?: number | null
  notes?: string | null
}

export interface CastPreview {
  spell: CastPlan
  /** фигура на карте и кто под ней */
  aim?: AimInfo | null
  /** high_ground — преимущество за высоту по правилу карты, шанс уже с ним */
  targets: { combatant_id: string; kind: 'attack' | 'save' | 'auto'; chance: number; ac?: number; high_ground?: boolean }[]
}

export interface ConcentrationCheck {
  combatant_id: string
  character_id: string
  dc: number
  damage: number
}

export interface ConcentrationSave {
  combatant_id: string
  dc: number
  roll: RolledDice
  success: boolean
  /** названия снятых эффектов */
  lost: string[]
}

export interface SaveEndsResult {
  combatant_id: string
  effect: string
  roll: RolledDice
  dc: number
  success: boolean
}

export interface CombatTargetResult {
  combatant_id: string
  hit: boolean
  crit: boolean
  saved: boolean
  /** high_ground — преимущество за высоту по правилу карты */
  attack: (RolledDice & { high_ground?: boolean }) | null
  save: RolledDice | null
  damage: { roll: RolledDice; type: string | null; amount?: number; taken?: number | null; source?: string }[]
  healed: number | null
  effect: string | null
  card?: CharacterCard
  creature?: AnyCreature
}

export interface CombatActionResult {
  action_id: string
  actor_combatant_id: string
  kind: string
  label: string
  secret: boolean
  /** дальняя атака (с дальностью или прицелом) или не оружие; нет у старых событий */
  ranged?: boolean
  /** виды урона из запроса — есть и при промахе */
  damage_types?: string[]
  /** явный VFX-пресет анимации */
  vfx?: string
  targets: CombatTargetResult[]
}
