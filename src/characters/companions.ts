/**
 * Спутники героя: фамильяр, зверь, ездовое, призванные. Снимок статблока из бестиария
 * (или своего монстра) хранится в персонаже — хиты спутника ведёт игрок.
 */
import type { Creature, CreatureTrait } from '../api/types'
import { realImage } from '../api/media'
import { splitTitle } from '../api/text'
import type { Companion, CompanionKind } from '../types/character'

export const MAX_COMPANIONS = 12

export const COMPANION_KINDS: { key: CompanionKind; label: string }[] = [
  { key: 'familiar', label: 'Фамильяр' },
  { key: 'beast', label: 'Зверь' },
  { key: 'mount', label: 'Ездовое' },
  { key: 'summon', label: 'Призванный' },
  { key: 'other', label: 'Другое' },
]
export const kindLabel = (k: CompanionKind) => COMPANION_KINDS.find((x) => x.key === k)?.label ?? 'Другое'

export const SCORE_KEYS = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const
export const SCORE_LABEL: Record<(typeof SCORE_KEYS)[number], string> = { str: 'СИЛ', dex: 'ЛОВ', con: 'ТЕЛ', int: 'ИНТ', wis: 'МДР', cha: 'ХАР' }

const SIZE_RU: Record<string, string> = { Tiny: 'Крошечный', Small: 'Маленький', Medium: 'Средний', Large: 'Большой', Huge: 'Огромный', Gargantuan: 'Громадный' }

export const newCompanionId = (): string => (globalThis.crypto?.randomUUID?.() ?? `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`)

/** Скорости существа одной строкой: «30 фт., лазая 30 фт., летая 60 фт.» */
export function speedText(c: Pick<Creature, 'speed' | 'climb_speed' | 'swim_speed' | 'flight_speed' | 'burrow_speed'>): string {
  const parts = [c.speed != null ? `${c.speed} фт.` : null]
  const extra: [number | null, string][] = [
    [c.climb_speed, 'лазая'],
    [c.swim_speed, 'плавая'],
    [c.flight_speed, 'летая'],
    [c.burrow_speed, 'копая'],
  ]
  for (const [v, label] of extra) if (v) parts.push(`${label} ${v} фт.`)
  return parts.filter(Boolean).join(', ')
}

export function sensesText(c: Pick<Creature, 'night_vision' | 'blind_vision' | 'true_vision'>): string {
  const parts: string[] = []
  if (c.blind_vision) parts.push(`слепое зрение ${c.blind_vision} фт.`)
  if (c.night_vision) parts.push(`тёмное зрение ${c.night_vision} фт.`)
  if (c.true_vision) parts.push(`истинное зрение ${c.true_vision} фт.`)
  return parts.join(', ')
}

const entries = (list: CreatureTrait[] | null | undefined) =>
  (list ?? []).slice(0, 40).map((t) => ({ name: (t.name ?? '').slice(0, 120), description: (t.description ?? '').slice(0, 4000) }))

/** Снимок существа бестиария (или своего монстра — id «hb:…») */
export function companionFromCreature(c: Creature, kind: CompanionKind, id = newCompanionId()): Companion {
  const hp = Math.max(1, c.hp || 1)
  const image = realImage(c.image_gallery) ?? realImage(c.image_url)
  const scores: Companion['scores'] = {}
  const raw = { str: c.strenght, dex: c.dexterity, con: c.constitution, int: c.intelligence, wis: c.wisdom, cha: c.charisma }
  for (const k of SCORE_KEYS) if (raw[k] != null) scores[k] = raw[k] as number
  return {
    id,
    kind,
    name: splitTitle(c.name).ru.slice(0, 120) || 'Спутник',
    source_ref: c.id,
    image: image && /^(https?:)?\//.test(image) ? image : null,
    size: c.size ? (SIZE_RU[c.size] ?? c.size) : '',
    creature_type: c.creature_type ?? '',
    ac: c.ac ?? 10,
    hp_max: hp,
    hp,
    temp_hp: 0,
    speed: speedText(c),
    senses: sensesText(c),
    scores,
    features: entries(c.features),
    actions: entries(c.actions),
    notes: '',
  }
}

/** Пустой спутник — заполнить вручную */
export function blankCompanion(kind: CompanionKind, id = newCompanionId()): Companion {
  return {
    id,
    kind,
    name: kindLabel(kind),
    source_ref: null,
    image: null,
    size: '',
    creature_type: '',
    ac: 10,
    hp_max: 1,
    hp: 1,
    temp_hp: 0,
    speed: '30 фт.',
    senses: '',
    scores: {},
    features: [],
    actions: [],
    notes: '',
  }
}

/** Урон (минус) сначала снимает временные хиты; лечение (плюс) — не выше максимума */
export function companionHp(c: Companion, amount: number): Companion {
  if (!Number.isFinite(amount) || amount === 0) return c
  if (amount > 0) return { ...c, hp: Math.min(c.hp_max, c.hp + Math.floor(amount)) }
  const dmg = Math.floor(-amount)
  const fromTemp = Math.min(c.temp_hp, dmg)
  return { ...c, temp_hp: c.temp_hp - fromTemp, hp: Math.max(0, c.hp - (dmg - fromTemp)) }
}

/** Временные хиты не складываются: остаётся большее */
export const companionTemp = (c: Companion, temp: number): Companion => ({ ...c, temp_hp: Math.max(c.temp_hp, Math.max(0, Math.floor(temp))) })

/** Правка полей с теми же рамками, что у сервера */
export function editCompanion(c: Companion, patch: Partial<Companion>): Companion {
  const n = { ...c, ...patch }
  n.hp_max = clamp(n.hp_max, 1, 5000)
  n.ac = clamp(n.ac, 0, 60)
  n.hp = clamp(Math.min(n.hp, n.hp_max), 0, 5000)
  n.temp_hp = clamp(n.temp_hp, 0, 5000)
  n.name = n.name.slice(0, 120)
  return n
}

const clamp = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : lo)

/** Перед сохранением: пустое имя сервер не примет — подставляем вид спутника */
export const readyToSave = (list: Companion[]): Companion[] =>
  list.slice(0, MAX_COMPANIONS).map((c) => (c.name.trim() ? c : { ...c, name: kindLabel(c.kind) }))
