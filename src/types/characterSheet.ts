/** Персонаж: вычисленный лист, действия и поп-апы. */
import type { MadeDecision, PendingDecision } from './character'

/* ---------- вычисленный лист ---------- */

export type ActionEconomy = 'action' | 'bonus_action' | 'reaction' | 'free' | 'none'

export type SheetAction = {
  grant_id: string
  ability_slug: string
  ability_name: string
  key: string
  label: string
  description: string | null
  action_economy: string
  enabled: boolean
  /** почему недоступно — в подсказку */
  reason: string | null
  cost: { path: string; amount: string }[]
}

export type SheetResource = {
  key: string
  label: string
  current: number
  max: number
  declared_by: string
  recharge: string[]
  /** состояние той же способности (ярость: res.rage ↔ state.rage) и включено ли оно */
  state_key?: string | null
  active?: boolean
}

export type SheetSlot = { pool: 'spell' | 'pact'; level: number; current: number; max: number }

export type SheetAbility = {
  grant_id: string
  slug: string
  name: string
  implementation_status: string
  source_kind: string
  source_id: string | null
  /** название источника гранта и его редакции: «Следопыт» + ['2024'] */
  source_name?: string | null
  source_editions?: string[]
  active: boolean
  /** false — отключена игроком: механика не действует, но в листе остаётся */
  enabled?: boolean
  description: string
  choices: Record<string, unknown>
}

export type SheetEffect = { id: string; label: string; code?: string | null; expires: string; rounds_left: number | null }

export type Contribution = { source: string; op: string; value: unknown }

export type Sheet = {
  character_id: string
  revision: number
  /** все значения по пути: char.ac, char.abilities.str.score… */
  values: Record<string, unknown>
  breakdown: Record<string, Contribution[]>
  /** основа значения до вкладов: «10 + Ловкость», «Кольчуга» */
  bases?: Record<string, SheetBase>
  resources: SheetResource[]
  slots: SheetSlot[]
  actions: SheetAction[]
  abilities: SheetAbility[]
  active_effects: SheetEffect[]
  pending_decisions: PendingDecision[]
  /** сделанные выборы — только владельцу; старый сервер их не присылает */
  made_decisions?: MadeDecision[]
  warnings: string[]
  /**
   * Источники героя не из справочника: своя раса/подкласс/черта/предыстория («Своё») и
   * записи, которых больше нет (автор удалил) — с названием для листа. Ключ — id.
   */
  sources?: Record<string, SheetSourceRef>
}

export type SheetSourceRef = { kind: string; name: string; homebrew?: boolean; missing?: boolean; owner_name?: string | null }

/* ---------- действия и поп-апы ---------- */

export type SheetBase = { value: unknown; label: string; source?: string | null }

/** Вариант поп-апа; у существ — ещё картинка и статы (карусель дикого облика) */
export type PromptOption = {
  value: unknown
  label: string
  description?: string
  image?: string | null
  hp?: number
  ac?: number
  speed?: number
  fly_speed?: number
  swim_speed?: number
  cr?: number
}

export type PromptInput = {
  key: string
  label: string
  /** number | bool | text | choice | multi_choice | slot_level | creature | spell | skill | ability_score | damage_type | ability */
  type: string
  required: boolean
  description?: string | null
  min?: number | null
  max?: number | null
  step?: number | null
  count?: number | null
  default?: unknown
  options?: PromptOption[] | null
  /** ответ — массив, даже если type не multi_choice (spell, ability с count > 1) */
  multiple?: boolean
  /** варианты отобраны условием: пустой список — «нет подходящих», не ошибка */
  filtered?: boolean
  /** условие видимости по ответам этого поп-апа: `input.mode == 'plus11'` */
  visible_if?: string | null
}

export type Prompt = {
  key: string
  title: string
  description?: string | null
  confirm_label?: string | null
  inputs: PromptInput[]
}

export type LogEntry = {
  kind: string
  message: string
  data?: { rolls?: number[]; total?: number; dice?: string; [k: string]: unknown }
}

export type RunStatus = 'completed' | 'needs_input' | 'invalid' | 'rejected' | 'error'

/** Ответ действия, отдыха, события хода и отложенного решения */
export type RunResult = {
  status: RunStatus
  prompt?: Prompt | null
  message?: string | null
  errors?: Record<string, string> | null
  log?: LogEntry[]
  mutations?: unknown[]
  event_id?: string
  sheet?: Sheet
}

/** Ответы на поп-апы: inputs[prompt.key] = { <input.key>: значение } */
export type RunInputs = Record<string, Record<string, unknown>>

export type CharacterEvent = {
  id: string
  kind: string
  label: string
  log: LogEntry[]
  mutations: unknown[]
  created_at: string
  undone: boolean
}

export type LevelUpResult = { changes: string[]; sheet: Sheet }
