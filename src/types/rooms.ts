/**
 * Типы комнат: комната, участники, роли и права документов, настройки, звук, состояние и события.
 * Броски, бой и ширма — в roomRolls, roomCombat и roomScreen, реэкспорт отсюда.
 */
import type { Creature } from '../api'
import type { CharacterCard, DiceRollEvent } from './roomRolls'
import type { AnyCreature, CombatView, CreatureVisibility, ItemKind, ItemTarget, RoomItem } from './roomCombat'
/**
 * Типы комнат — по контракту бэкенда (ROOMS_FRONTEND.md).
 * Даты и UUID приходят строками. Схемы Equipment, MagicItem, Creature,
 * Character и Sheet — те же, что у остального API.
 * Части по темам лежат рядом (roomRolls, roomCombat, roomScreen) и реэкспортируются отсюда.
 */
export * from './roomRolls'
export * from './roomCombat'
export * from './roomScreen'

/* ---------- комната ---------- */

export type RoomStatus = 'lobby' | 'active' | 'paused' | 'closed'
/** dm — хозяин комнаты; assistant — помощник мастера (ведёт игру, но не управляет комнатой);
 * trusted — доверенный игрок (рисует, ставит метки, загружает картинки); player — игрок */
export type RoomRole = 'dm' | 'assistant' | 'trusted' | 'player'

/* ---------- права (ROOMS_FRONTEND.md → «Роли и права») ---------- */

/** none — не видно; limited — имя и картинка (страница — заголовок); observer — читать; owner — менять */
export type PermissionLevel = 'none' | 'limited' | 'observer' | 'owner'
export type PermissionKind = 'notes' | 'creatures' | 'items'

export interface DocPermissions {
  /** уровень для всех игроков; null — по старым флагам (shared, on_screen_only, holder) */
  default: PermissionLevel | null
  /** личные уровни: user_id → уровень; личный важнее общего */
  users: Record<string, PermissionLevel>
}

/** GET/PUT /rooms/{id}/permissions/{kind}/{doc} */
export interface PermissionsView extends DocPermissions {
  kind: string
  id: string
  /** уровень по старым флагам: действует, пока default = null */
  computed_default: PermissionLevel
  /** личные уровни из старых полей (призвавший управляет призванным) */
  computed_users: Record<string, PermissionLevel>
}

/** me.permissions в снимке: что можно этому участнику */
export interface RoomCapabilities {
  is_owner: boolean
  is_gm: boolean
  manage_room: boolean
  manage_members: boolean
  draw: boolean
  upload_media: boolean
  map_pins: boolean
  templates: boolean
}
export type MemberStatus = 'pending' | 'approved' | 'rejected' | 'kicked' | 'left'
export type HpVisibility = 'exact' | 'band' | 'hidden'

export interface RoomSettings {
  max_players: number
  allow_player_rolls_hidden: boolean
  /** пока ни на что не влияет: видимость хитов задаётся у каждого существа */
  show_enemy_hp: HpVisibility
  /** p2/layers: «Игроки могут рисовать» на карте */
  players_can_draw?: boolean
}

export interface SoundboardPad {
  id: string
  label: string
  url: string
  icon: string | null
}
/** Слой фона: петля или случайный одиночный звук раз в every_min…every_max секунд */
export interface AmbientLayer {
  id: string
  name: string
  url: string
  asset_id?: string | null
  mode: 'loop' | 'random'
  volume: number
  every_min: number
  every_max: number
  muted: boolean
  started_at: string | null
}
export interface RoomAudioState {
  /** музыка: сырое состояние комнаты; для проигрывания — GET /music и music.state (rooms/audio/musicStore) */
  music?: unknown
  pads: SoundboardPad[]
  /** у старых комнат полей ниже может не быть */
  layers?: AmbientLayer[]
  ambience_volume?: number
  mix_id?: string | null
  seed?: number
}

export interface Room {
  id: string
  name: string
  description: string
  cover_url: string | null
  dm_id: string
  status: RoomStatus
  /** только мастеру и не в room.updated */
  invite_code?: string
  settings: RoomSettings
  seq: number
  active_combat_id: string | null
  /** карта на столе */
  active_map_id?: string | null
  audio: RoomAudioState
  created_at?: string
  updated_at?: string
}

/** Строка списка GET /rooms */
export type RoomListItem = Room & { my_status: MemberStatus; my_role: RoomRole; pending_requests?: number }

export interface RoomMemberView {
  user_id: string
  role: RoomRole
  status: MemberStatus
  room_character_id: string | null
  nickname: string | null
  display_name: string | null
  avatar_url: string | null
  online: boolean
  /** только мастеру */
  source_character_id?: string | null
  /** имя героя в заявке: приходит в событии member.requested */
  character_name?: string | null
}

export interface OnlineUser {
  user_id: string
  label: string
  is_dm: boolean
}

/* ---------- снимок и события ---------- */

export interface RoomState {
  seq: number
  room: Room
  /** permissions — у старого сервера нет: см. capabilitiesOf */
  me: { user_id: string; role: RoomRole; room_character_id: string | null; permissions?: RoomCapabilities }
  members: RoomMemberView[]
  characters: CharacterCard[]
  /** у мастера здесь и предметы ширмы: смотрите holder */
  table: RoomItem[]
  creatures: AnyCreature[]
  combat: CombatView | null
  online: OnlineUser[]
}

export interface RoomEventMessage<P = unknown> {
  v: 1
  /** null — сообщение не хранится и не влияет на нумерацию */
  seq: number | null
  type: string
  ts?: string
  actor?: { user_id: string | null; label: string | null }
  payload: P
}

/** Запись общего журнала комнаты: то, что игрокам стоит видеть списком */
export interface RoomLogEntry {
  key: string
  seq: number | null
  ts: string
  type: string
  kind: 'roll' | 'item' | 'combat' | 'member' | 'room'
  text: string
  /** кто сделал: для подписи */
  who?: string | null
  roll?: DiceRollEvent
}

/* ---------- запросы ---------- */

export interface RoomCreateBody {
  name: string
  description?: string
  cover_url?: string | null
  settings?: Partial<RoomSettings>
}
export type RoomPatchBody = Partial<RoomCreateBody>

export interface RoomJoinBody {
  code: string
  character_id: string
}

export interface ItemIssueBody {
  kind: ItemKind
  catalog_ref: string
  quantity?: number
  target?: ItemTarget
  notes?: string
}

export interface CreatureAddBody {
  catalog_ref?: string
  snapshot?: Creature
  count?: number
  display_name?: string
  public_name?: string
  image_url?: string | null
  visibility?: Partial<CreatureVisibility>
  on_screen_only?: boolean
  quick_access?: boolean
}

export interface CreaturePatchBody {
  display_name?: string
  public_name?: string
  image_url?: string | null
  visibility?: Partial<CreatureVisibility>
  quick_access?: boolean
  snapshot?: Creature
}

export interface CombatStartBody {
  character_ids?: string[]
  creature_ids?: string[]
  /** один флаг на всех существ запроса; смешанный состав — через POST /combatants */
  hidden_creatures?: boolean
  map_id?: string | null
}

export interface ContentPreloadBody {
  urls: string[]
  title?: string
  kind?: string
  auto_reveal?: boolean
  timeout_sec?: number
}

/** Ответ POST /media/upload */
export interface UploadResponse {
  url: string
  variants: { original: string; medium: string; low: string }
  path: string
  filename: string
  storage: 'r2' | 'local'
}
