/**
 * Лист героя → то, что показывает экран комнаты: проверки, состояния, заряды, ячейки, сумка, действия панели.
 * Числа считает движок сервера, здесь они только раскладываются. Без React.
 */
import { realImage } from '../../../api'
import { wearKind } from '../../../characters/wear'
import { effectLabel } from '../../../rules/codes'
import type { Edition } from '../../../rules/conditionInfo'
import { conditionText } from '../../../rules/conditionInfo'
import { DEFAULT_SKILLS } from '../../../types/characterDefaults'
import type { InventoryItemInstance, Sheet, SheetAction, SheetSlot } from '../../../types/character'
import type { Tone } from '../../../spellIcon'
import type { Preset } from '../actionPresets'
import { showEffect, type EffectEntry } from '../effectDefs'
import type { BarItem, BarPool } from './ActionBar'
import type { BagItem, WearSlot } from './BagPanel'
import type { CheckAbility } from './CheckFan'
import { hasIcon, icon } from './icons'
import type { UnitState } from './States'

/* ---------- проверки ---------- */

export const ABILITY_LABELS: [key: string, label: string, short: string, full: string][] = [
  ['str', 'Сила', 'Сил', 'strength'],
  ['dex', 'Ловкость', 'Лов', 'dexterity'],
  ['con', 'Телосложение', 'Тел', 'constitution'],
  ['int', 'Интеллект', 'Инт', 'intelligence'],
  ['wis', 'Мудрость', 'Мдр', 'wisdom'],
  ['cha', 'Харизма', 'Хар', 'charisma'],
]

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const profOf = (v: unknown): 0 | 1 | 2 => (num(v) >= 2 ? 2 : num(v) > 0 ? 1 : 0)

/** Шесть характеристик: проверка, спасбросок и навыки с готовыми бонусами. Ключи — как в POST /checks */
export function checksOf(values: Record<string, unknown> | null | undefined): CheckAbility[] {
  const v = values ?? {}
  return ABILITY_LABELS.map(([key, label, short]) => {
    const mod = num(v[`char.abilities.${key}.mod`])
    return {
      key,
      label,
      short,
      mod,
      lines: [
        { key: `ability:${key}`, label: 'Проверка', bonus: mod },
        { key: `save:${key}`, label: 'Спасбросок', bonus: num(v[`char.abilities.${key}.save`] ?? mod), prof: profOf(v[`char.abilities.${key}.save_prof`]) },
        ...DEFAULT_SKILLS.filter((s) => (v[`char.skills.${s.key}.ability`] ?? ABILITY_LABELS.find((a) => a[3] === s.ability)![0]) === key).map((s) => ({
          key: `skill:${s.key}`,
          label: s.label,
          bonus: num(v[`char.skills.${s.key}.bonus`] ?? mod),
          prof: profOf(v[`char.skills.${s.key}.prof`]),
        })),
      ],
    }
  })
}

/** Название проверки в журнале и посреди экрана */
export const checkTitle = (a: CheckAbility, line: { key: string; label: string }): string =>
  line.key.startsWith('skill:') ? line.label : line.key.startsWith('save:') ? `Спасбросок: ${a.label}` : a.label

export const findCheck = (list: CheckAbility[], key: string) => {
  for (const a of list) {
    const line = a.lines.find((l) => l.key === key)
    if (line) return { ability: a, line }
  }
  return null
}

/* ---------- состояния ---------- */

const STATE_TONE: Record<string, Tone> = {
  poisoned: 'nature',
  blinded: 'shadow',
  charmed: 'heal',
  deafened: 'steel',
  frightened: 'shadow',
  grappled: 'steel',
  incapacitated: 'shadow',
  invisible: 'cold',
  paralyzed: 'cold',
  petrified: 'steel',
  prone: 'fire',
  restrained: 'steel',
  stunned: 'lightning',
  unconscious: 'shadow',
  exhaustion: 'shadow',
  concentration: 'arcane',
  disengage: 'nature',
  dodge: 'nature',
  burning: 'fire',
  blessed: 'radiant',
  hasted: 'lightning',
  surprised: 'radiant',
}

export function stateOf(e: EffectEntry, edition: Edition = '2024'): UnitState {
  const s = showEffect(e)
  const key = s.def.key
  const title = key === 'concentration' && s.title !== 'Концентрация' ? `Концентрация: ${s.title}` : s.title
  return {
    id: s.id,
    code: s.code ?? s.label,
    label: title,
    icon: icon(hasIcon(key) ? key : 'generic'),
    tone: STATE_TONE[key] ?? 'arcane',
    text: (s.code && conditionText(s.code, edition)) || s.def.hint || undefined,
    rounds: s.rounds != null && s.rounds > 0 ? s.rounds : undefined,
  }
}

/** Что мастер вешает с портрета: состояния правил */
export const STATE_CHOICES: UnitState[] = [
  'blinded', 'charmed', 'deafened', 'frightened', 'grappled', 'incapacitated', 'invisible', 'paralyzed',
  'petrified', 'poisoned', 'prone', 'restrained', 'stunned', 'unconscious', 'burning', 'blessed', 'hasted',
].map((code) => stateOf({ label: effectLabel(code), code }))

/* ---------- заряды и ячейки ---------- */

/** Чем похож значок умения: слова в названии → рисунок и цвет */
const FEATURE_ART: [RegExp, string, Tone][] = [
  [/второе дыхание/i, 'wind', 'heal'],
  [/всплеск/i, 'surge', 'fire'],
  [/ярост/i, 'rage', 'fire'],
  [/вдохновен/i, 'inspire', 'radiant'],
  [/упорн|несгиба/i, 'rally', 'steel'],
  [/превосходств|воодушев|тактик/i, 'rally', 'radiant'],
  [/ци\b|монах|фокус|дисциплин/i, 'fist', 'cold'],
  [/канал|изгнани|божествен|кара/i, 'blessed', 'radiant'],
  [/наложени|лечен|исцел/i, 'healed', 'heal'],
  [/облик|зверь|звер/i, 'claw', 'nature'],
  [/скрыт|подл|хитр/i, 'invisible', 'shadow'],
  [/магическ|чародей|метамаг|восстановлен/i, 'book', 'arcane'],
]
export function featureArt(name: string): { icon: string; tone: Tone } {
  const hit = FEATURE_ART.find(([re]) => re.test(name))
  return hit ? { icon: icon(hit[1]), tone: hit[2] } : { icon: icon('ability'), tone: 'radiant' }
}

/** Заряды умений; у безграничных и огромных (наложение рук) шариков не рисуем — число */
export const poolsOf = (sheet: Pick<Sheet, 'resources'> | null | undefined): BarPool[] =>
  (sheet?.resources ?? []).filter((r) => r.max > 0).map((r) => ({ id: r.key, title: r.label, ...featureArt(r.label), max: r.max, left: Math.max(0, r.current) }))

export function slotsOf(slots: SheetSlot[]): { level: number; max: number; left: number }[] {
  const by = new Map<number, { level: number; max: number; left: number }>()
  for (const s of slots) {
    if (s.max <= 0) continue
    const cur = by.get(s.level) ?? { level: s.level, max: 0, left: 0 }
    by.set(s.level, { ...cur, max: cur.max + s.max, left: cur.left + s.current })
  }
  return [...by.values()].sort((a, b) => a.level - b.level)
}

/* ---------- сумка ---------- */

export const invName = (it: InventoryItemInstance) => it.equipment?.equipment_name ?? it.magic_item?.item_name ?? 'Предмет'
export const invArt = (it: InventoryItemInstance) => realImage(it.equipment?.equipment_image_gallery) ?? realImage(it.magic_item?.item_image_gallery)

const SLOT_BY_NAME: [RegExp, WearSlot][] = [
  [/шлем|шапк|шляп|корон|обруч|капюшон|маск|очки|диадем/i, 'head'],
  [/плащ|накидк|мантия (?:защиты|сопротивл)/i, 'cloak'],
  [/сапог|ботин|туфл|обув|башмак/i, 'feet'],
  [/перчат|рукавиц|наруч|браслет/i, 'hands'],
  [/амулет|ожерел|медальон|кулон|брошь|талисман/i, 'neck'],
  [/кольцо|перстень/i, 'ring'],
  [/одежд|мантия|роба|костюм/i, 'body'],
]
const USABLE = /зель|свиток|эликсир|настой|масло|противояд|алхимич|кислота|святая вода|отвар|пилюл/i
const ITEM_ICON: [RegExp, string, Tone][] = [
  [/зель|эликсир|настой|отвар|масло|кислота|вода|противояд/i, 'potion', 'heal'],
  [/свиток/i, 'scroll', 'radiant'],
  [/книг|том\b/i, 'book', 'arcane'],
  [/факел|фонарь|лампа|свеч/i, 'torch', 'radiant'],
  [/камен|самоцвет|жемчуг|алмаз/i, 'gems', 'arcane'],
  [/лук\b|стрел/i, 'bow', 'steel'],
  [/арбалет|болт/i, 'crossbow', 'steel'],
  [/кинжал|нож/i, 'dagger', 'steel'],
  [/лютн|флейт|барабан|лира|рог\b|волынк/i, 'music', 'radiant'],
]
const SLOT_ICON: Record<WearSlot, string> = {
  head: 'helm', cloak: 'cloak', body: 'plate', hands: 'gloves', feet: 'boots',
  neck: 'necklace', ring: 'ring', main: 'broadsword', off: 'roundshield', ranged: 'crossbow',
}
export const BLANKS = Object.fromEntries(Object.entries(SLOT_ICON).map(([k, v]) => [k, icon(v)])) as Record<WearSlot, string>

export function wearSlot(it: InventoryItemInstance): WearSlot | undefined {
  const kind = wearKind(it)
  if (kind === 'armor') return 'body'
  if (kind === 'shield') return 'off'
  if (kind === 'weapon') {
    return /дальнобойн/i.test(it.equipment?.weapon?.attack_kind ?? '') ? 'ranged' : 'main'
  }
  const slot = SLOT_BY_NAME.find(([re]) => re.test(invName(it)))?.[1]
  return slot ?? undefined
}
export const usable = (it: InventoryItemInstance) => !it.equipment?.weapon && USABLE.test(invName(it))

export function itemIcon(name: string, slot?: WearSlot): { icon: string; tone: Tone } {
  const hit = ITEM_ICON.find(([re]) => re.test(name))
  return hit ? { icon: icon(hit[1]), tone: hit[2] } : { icon: icon(slot ? SLOT_ICON[slot] : 'backpack'), tone: 'steel' }
}

/** Предметы сумки; два оружия в руках: второе — в левой */
export function bagOf(items: InventoryItemInstance[]): BagItem[] {
  const taken = new Set<WearSlot>()
  return items.map((it) => {
    let slot = wearSlot(it)
    if (it.equipped && slot === 'main' && taken.has('main')) slot = 'off'
    if (it.equipped && slot) taken.add(slot)
    const eq = it.equipment
    const w = eq?.weapon
    const ac = eq?.defense?.armor_class_formula
    const note = w?.damage_dice ? `${w.damage_dice.replace('d', 'к')} ${(w.damage_type ?? '').toLowerCase()}`.trim() : ac ? `КД ${ac}` : it.magic_item?.rarity
    return {
      id: it.instance_id,
      name: invName(it),
      ...itemIcon(invName(it), slot),
      art: invArt(it),
      note: note || undefined,
      count: it.quantity,
      weight: num(eq?.weight ?? it.magic_item?.weight),
      slot,
      worn: it.equipped,
      usable: usable(it),
    }
  })
}

/* ---------- панель действий ---------- */

/** Приём, который можно сделать без листа: доступен всем в бою */
export type BasicKey = 'dash' | 'disengage' | 'dodge' | 'help' | 'push' | 'grab'
export const BASICS: { key: BasicKey; title: string }[] = [
  { key: 'dash', title: 'Рывок' },
  { key: 'disengage', title: 'Отход' },
  { key: 'dodge', title: 'Уклонение' },
  { key: 'push', title: 'Толчок' },
  { key: 'grab', title: 'Захват' },
  { key: 'help', title: 'Помощь' },
]

const LOOK_ICON: Record<Preset['look'], string> = { melee: 'broadsword', ranged: 'bow', beast: 'claw', spell: 'ability' }
export function weaponItem(p: Preset): BarItem {
  const near = p.look === 'beast' ? null : ITEM_ICON.find(([re]) => re.test(p.name))
  const fist = /безоруж|кулак/i.test(p.name)
  return { id: p.key, title: p.name, icon: icon(fist ? 'fist' : near ? near[1] : LOOK_ICON[p.look]), tone: 'steel', art: p.image, cost: p.bonusAction ? 'bonus' : undefined }
}

const ECONOMY: Record<string, BarItem['cost']> = { action: 'action', bonus_action: 'bonus', bonus: 'bonus', reaction: 'reaction' }
export const actionId = (a: Pick<SheetAction, 'grant_id' | 'key'>) => `do-${a.grant_id}-${a.key}`
export function actionItem(a: SheetAction): BarItem {
  return { id: actionId(a), title: a.enabled || !a.reason ? a.label : `${a.label} — ${a.reason}`, ...featureArt(`${a.ability_name} ${a.label}`), cost: ECONOMY[a.action_economy], disabled: !a.enabled }
}
