/** Комната: ширма мастера (заметки, квесты), чат и часы. */
import type { RoomItem } from './roomCombat'
import type { DocPermissions, PermissionLevel } from './rooms'

/* ---------- ширма (только мастер) ---------- */

export interface ScreenNote {
  id: string
  room_id: string
  title: string
  body: string
  folder: string | null
  pinned: boolean
  order: number
  /** открыта игрокам */
  shared?: boolean
  updated_at?: string
  /** растёт с каждой правкой; пришлите в PATCH — при чужой правке будет 409 */
  revision?: number
  permissions?: DocPermissions
  /** тип страницы: у квеста, НИП и лавки свои поля */
  page_type?: PageType
  quest?: QuestFields | null
  npc?: NpcFields | null
  shop?: ShopFields | null
  /** id тайных блоков «:::secret id=…», раскрытых партии */
  revealed_secrets?: string[]
}

export type PageType = 'page' | 'quest' | 'npc' | 'shop'
export type QuestStatus = 'active' | 'completed' | 'failed' | 'hidden'
export type NpcAttitude = 'friendly' | 'neutral' | 'hostile' | 'unknown'

export interface QuestObjective {
  id: string
  text: string
  done: boolean
  /** скрытую цель видит только мастер; игроку поле не приходит */
  visible?: boolean
}

export interface QuestFields {
  status: QuestStatus
  objectives: QuestObjective[]
  rewards: string
  /** кто дал квест: id страницы НИП */
  giver_page_id: string | null
}

export interface NpcFields {
  portrait: string | null
  attitude: NpcAttitude
  role: string
  location_page_id: string | null
  location: string
  /** статблок из каталога существ; игроку не приходит */
  creature_id?: string | null
}

export interface ShopFields {
  open: boolean
  buy_multiplier: number
  sell_multiplier: number
  merchant_page_id: string | null
}

/** Товар лавки: предмет комнаты с holder = shop и ценами в медных */
export interface ShopStockItem extends RoomItem {
  shop_id: string
  /** своя цена штуки; null — цена предмета × множитель */
  price_cp: number | null
  base_price_cp: number
  unit_price_cp: number
  sell_price_cp: number
}

export interface ShopView {
  page_id: string
  title: string
  shop: ShopFields
  stock: ShopStockItem[]
}

/**
 * Что игрок получает от общей заметки, по своему уровню доступа:
 * limited — только заголовок (без body и полей типа); observer и owner — текст без нераскрытых тайн,
 * без скрытых целей квеста и без статблока НИП. Скрытый квест не приходит вовсе.
 */
export type SharedNote = Pick<ScreenNote, 'id' | 'title' | 'folder' | 'pinned' | 'order' | 'page_type' | 'quest' | 'npc' | 'shop'> & {
  body?: string
  updated_at?: string
  revision?: number
  /** уровень игрока: owner может править (PATCH /rooms/{id}/notes/{note}) */
  level?: PermissionLevel
}

/* ---------- чат и часы ---------- */

export interface ChatMessage {
  id: string
  channel: 'ic' | 'ooc' | 'whisper' | 'emote'
  /** показывать как текст, не как HTML */
  text: string
  /** от чьего имени */
  character_id: string | null
  /** у шёпота */
  to_user_id: string | null
  /** заполняем на клиенте из события */
  seq?: number | null
  ts?: string
  from_user_id?: string | null
  from_label?: string | null
}

export interface RoomClock {
  id: string
  name: string
  /** rounds — сервер сам делает шаг с каждым новым раундом боя */
  kind: 'progress' | 'countdown' | 'rounds'
  segments: number
  filled: number
  /** у countdown: когда закончится */
  ends_at: string | null
  started_at?: string | null
  duration_sec?: number | null
  /** часы только этого боя: снимутся с его окончанием */
  combat_id?: string | null
  visible: boolean
  order: number
}

export interface MapGrid {
  cols: number
  rows: number
  cell_px: number
  offset_x: number
  offset_y: number
}

export interface MapToken {
  id: string
  combatant_id: string | null
  label: string
  image_url: string | null
  col: number
  row: number
  size: number
  hidden: boolean
}

export interface BattleMap {
  id: string
  room_id: string
  name: string
  image_url: string | null
  grid: MapGrid
  tokens: MapToken[]
  walls: Record<string, unknown>[]
  fog: Record<string, unknown>
  revealed: boolean
  quick_access: boolean
}

export type WidgetType = 'notes' | 'party' | 'initiative' | 'creatures' | 'quick_items' | 'quick_maps' | 'dice' | 'log' | 'soundboard'

export interface DashboardWidget {
  id: string
  type: WidgetType
  x: number
  y: number
  /** x + w не больше 12 */
  w: number
  h: number
  config: Record<string, unknown>
}
