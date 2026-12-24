/** Комната: карточки персонажей и броски. */

/* ---------- персонажи ---------- */

export interface CharacterCard {
  id: string
  user_id: string | null
  name: string
  avatar_url: string | null
  /** чей портрет показать, если своей картинки нет */
  look?: { race_id: string | null; subrace_id: string | null; class_id: string | null }
  level: number
  ac: number
  /** пассивная Внимательность; у старых карточек появится при первом изменении */
  passive_perception?: number | null
  /** пассивные Проницательность и Анализ — для ширмы мастера */
  passive_insight?: number | null
  passive_investigation?: number | null
  hp: { current: number; max: number; temp: number }
  effects: string[]
  /** коды тех же эффектов по порядку (src/rules/codes.ts); null — свой эффект. У старых карточек нет */
  effect_codes?: (string | null)[]
  /** те же эффекты с id: для DELETE …/effects/{id} */
  effects_detail?: EffectBrief[]
}

export interface EffectBrief {
  id: string
  label: string
  /** код состояния (src/rules/codes.ts); null/нет — свой эффект или старые данные */
  code?: string | null
  expires: string
  rounds_left: number | null
}

/* ---------- броски ---------- */

/** dm и self видят бросивший и мастер; blind — только мастер, даже бросивший получает noop */
export type RollVisibility = 'public' | 'dm' | 'self' | 'blind'

export interface RollRequest {
  /** «1d20+5», «2d6+1d4+3», можно русскую «к»; до 100 костей */
  expression: string
  label?: string
  mode?: 'adv' | 'dis' | null
  visibility?: RollVisibility
  character_id?: string | null
  /** что бросается: сервер прибавит кости эффектов (Благословение к атаке и спасброску) */
  kind?: 'attack' | 'save' | 'check'
  /** ответ на просьбу мастера (check.requested) */
  check_id?: string | null
}

export interface RolledDie {
  sides: number
  sign: 1 | -1
  /** итоговые грани всех костей, и отброшенных тоже */
  rolls: number[]
  /** kh/kl/dh/dl: индексы отброшенных костей */
  dropped?: number[]
  /** r/ro: что выпадало до переброса */
  rerolled?: number[][]
  /** прибавочная кость эффекта: «Благословение», «Порча»; знак — в sign */
  source?: string
}

export interface RolledDice {
  expression: string
  dice: RolledDie[]
  modifier: number
  total: number
  mode: 'adv' | 'dis' | null
  /** при adv и dis второй итог; в dice только оставленный бросок */
  discarded_total: number | null
}

export interface DiceStyle {
  body_color: string
  accent_color: string
  number_color: string
  design_id?: string
}

export interface DiceRollEvent extends RolledDice {
  label: string
  character_id?: string | null
  /** у инициативы */
  combatant_id?: string
  visibility: RollVisibility
  dice_style: DiceStyle
  /** номер события: приходит в ответе POST /rolls */
  seq?: number | null
  /** у события dice.revealed: номер раскрытого броска */
  rolled_seq?: number
  /** проверка по просьбе мастера; ok и dc нет, если Сл скрыта */
  check?: { id: string; dc?: number | null; ok?: boolean | null } | null
}

/** Бросок способности движка: выглядит иначе, отличается полем engine */
export interface EngineRollEvent {
  character_id: string
  label: string
  engine: { dice: string; rolls: number[]; total: number; mode?: 'adv' | 'dis' }
}

export type RollPayload = DiceRollEvent | EngineRollEvent
export const isEngineRoll = (p: RollPayload): p is EngineRollEvent => 'engine' in p
