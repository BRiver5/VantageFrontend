/**
 * Печатный лист героя: те же числа, что на экране (вид листа из sheetView.ts,
 * собранный по вычисленному листу сервера), разложенные в строки для бумаги.
 * Правила здесь не пересчитываются — только подписи, знаки и порядок.
 */
import type { Spell } from '../api'
import { ABILITY_KEYS, ABILITY_LABELS, DEFAULT_SKILLS } from '../types/character'
import type { AbilityName, InventoryItemInstance, SheetView, SpellKnown } from '../types/character'
import { componentsText, grantedNote } from './spellCards'

/** «+3» / «−1» — минус типографский, как на экране */
export const signed = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`)

/** «2d8 + 1d10» → «2к8 + 1к10» */
export const ruDice = (s: string) => s.replace(/(\d)\s*d\s*(\d)/gi, '$1к$2').replace(/(\d)\s*-\s*(\d)/g, '$1−$2')

/** Обрезка по слову с многоточием; короткий текст — как есть */
export function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const cut = t.slice(0, max - 1).replace(/[\s,.;:—–-]+\S*$/, '')
  return `${cut || t.slice(0, max - 1)}…`
}

/** «Волшебник 5 (Школа воплощения) / Воин 2» */
export function classesLine(info: SheetView['basic_info']): string {
  return info.classes
    .map((c) => `${c.name} ${c.level}${c.subclass_name ? ` (${c.subclass_name})` : ''}`)
    .join(' / ')
}

export interface PrintAbility {
  key: AbilityName
  label: string
  abbr: string
  score: number
  mod: string
  save: string
  saveProf: boolean
}

export function printAbilities(v: SheetView): PrintAbility[] {
  return ABILITY_KEYS.map((k) => {
    const a = v.ability_scores[k]
    const mod = a.modifier ?? Math.floor((a.score - 10) / 2)
    return {
      key: k,
      label: ABILITY_LABELS[k].label,
      abbr: ABILITY_LABELS[k].abbr,
      score: a.score,
      mod: signed(mod),
      save: signed(a.save ?? mod),
      saveProf: a.saving_throw_proficient,
    }
  })
}

export interface PrintSkill {
  key: string
  label: string
  abbr: string
  mod: string
  /** 0 — нет владения, 1 — владение, 2 — компетентность */
  prof: 0 | 1 | 2
}

export function printSkills(v: SheetView): PrintSkill[] {
  return DEFAULT_SKILLS.map((s) => {
    const e = v.skills[s.key]
    const ability = e?.ability ?? s.ability
    return {
      key: s.key,
      label: s.label,
      abbr: ABILITY_LABELS[ability].abbr,
      mod: signed(e?.modifier ?? v.ability_scores[ability].modifier ?? 0),
      prof: e?.expertise ? 2 : e?.proficient ? 1 : 0,
    }
  })
}

/** Название предмета инвентаря */
export const itemName = (it: InventoryItemInstance) => it.equipment?.equipment_name ?? it.magic_item?.item_name ?? 'Предмет'

/** Строки снаряжения: «Длинный меч», «Стрелы ×20», отметки «надето» и «настроен» */
export function printItems(v: SheetView): { name: string; qty: number; marks: string }[] {
  return v.inventory.items.map((it) => ({
    name: itemName(it),
    qty: it.quantity,
    marks: [it.equipped ? 'надето' : '', it.is_attuned ? 'настроен' : ''].filter(Boolean).join(', '),
  }))
}

export const COINS: { key: keyof SheetView['inventory']['currency']; label: string }[] = [
  { key: 'cp', label: 'ММ' },
  { key: 'sp', label: 'СМ' },
  { key: 'ep', label: 'ЭМ' },
  { key: 'gp', label: 'ЗМ' },
  { key: 'pp', label: 'ПМ' },
]

/* ---------- заклинания ---------- */

export interface PrintSpellRow {
  name: string
  prepared: boolean
  /** заговоры и дарованные всегда «готовы»: отметку подготовки не рисуем */
  fixed: boolean
  school: string
  time: string
  range: string
  components: string
  duration: string
  conc: boolean
  ritual: boolean
  note: string | null
}

export interface PrintSpellLevel {
  level: number
  /** ячеек этого круга (0 — нет) и ячейки договора */
  slots: number
  pact: boolean
  spells: PrintSpellRow[]
}

/**
 * Заклинания по кругам с ячейками. Круг дарованного, который сервер не прислал,
 * берётся из каталога (как в книге заклинаний на экране).
 */
export function printSpellLevels(v: SheetView, lookup: (sp: SpellKnown) => Spell | null): PrintSpellLevel[] {
  const sc = v.spellcasting
  const levels = new Map<number, PrintSpellRow[]>()
  for (const sp of sc.spells_known) {
    const data = lookup(sp)
    const level = sp.level >= 0 ? sp.level : (data?.spell_level ?? 0)
    const note = grantedNote(sp)
    const row: PrintSpellRow = {
      name: sp.name,
      prepared: sp.prepared,
      fixed: level === 0 || !!note,
      school: data?.school?.toLocaleLowerCase('ru') ?? '',
      time: data?.casting_time ?? '',
      range: data?.range ?? '',
      components: data ? componentsText(data.components) : '',
      duration: data?.duration ?? '',
      conc: !!data?.concentration,
      ritual: !!data?.ritual,
      note,
    }
    levels.set(level, [...(levels.get(level) ?? []), row])
  }
  for (const [lvl, s] of Object.entries(sc.spell_slots)) {
    if (s.max > 0 && !levels.has(Number(lvl))) levels.set(Number(lvl), [])
  }
  return [...levels.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([level, spells]) => ({
      level,
      slots: sc.spell_slots[String(level)]?.max ?? 0,
      pact: !!sc.spell_slots[String(level)]?.pact,
      spells: spells.sort((a, b) => Number(b.prepared) - Number(a.prepared) || a.name.localeCompare(b.name, 'ru')),
    }))
}
