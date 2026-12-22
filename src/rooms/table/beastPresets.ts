/**
 * Приёмы существа в бою (карточка действия): действия, бонусные и легендарные действия статблока.
 * Механику берём из разобранного сервером (attacks, save_effects), варианты внутри записи — лучи
 * из глаз, виды дыхания — отдельными приёмами (src/creature/entryOptions.ts). Без разбора —
 * из текста записи, как раньше (у призванного игроком существа есть только actions).
 */
import type { Creature, CreatureAttack, CreatureDamage, CreatureSaveEffect, CreatureTrait, EngineDictionaries } from '../../api'
import { splitOptions, withServerMechanics, type EntryOption } from '../../creature/entryOptions'
import type { StatKey } from '../../types/rooms'
import { damageTypeOf, normDice, presetFromText, type Preset } from './actionPresets'

type BeastSource = Pick<Creature, 'actions'> & Partial<Pick<Creature, 'bonus_actions' | 'legendary_actions' | 'attacks' | 'save_effects'>>

const STAT: Record<string, StatKey> = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' }

const SECTIONS: { key: 'actions' | 'bonus_actions' | 'legendary_actions'; prefix: string }[] = [
  { key: 'actions', prefix: '' },
  { key: 'bonus_actions', prefix: '' },
  { key: 'legendary_actions', prefix: 'Легенд.: ' },
]

const low = (s: string) => s.trim().toLocaleLowerCase('ru')
const nameOf = (t: CreatureTrait) => String(t.name ?? t.title ?? '').trim()

/** первый урон без условия: поле «Урон» карточки — одна формула */
function mainDamage(list: CreatureDamage[] | null | undefined, dict: EngineDictionaries | null) {
  const d = (list ?? []).find((x) => x.dice && !x.conditional)
  if (!d?.dice) return { dice: '', type: '' }
  return { dice: normDice(d.dice), type: damageTypeOf(d.damage_type, dict) || damageTypeOf(d.damage_type_label, dict) }
}

function fromAttack(key: string, name: string, a: CreatureAttack, dict: EngineDictionaries | null): Preset {
  return { key, name, bonus: a.attack_bonus ?? null, ...mainDamage(a.damage, dict), look: 'beast', ...saveOf(a.save_ability, a.save_dc, false) }
}

function fromSave(key: string, name: string, s: CreatureSaveEffect, dict: EngineDictionaries | null): Preset {
  return { key, name, bonus: null, ...mainDamage(s.damage, dict), look: 'beast', ...saveOf(s.ability, s.dc, !!s.half_on_success) }
}

function fromOption(key: string, name: string, o: EntryOption, dict: EngineDictionaries | null): Preset {
  return { key, name, bonus: o.attackBonus, ...mainDamage(o.damage, dict), look: 'beast', ...saveOf(o.ability, o.dc, o.half) }
}

function saveOf(ability: string | null | undefined, dc: number | null | undefined, half: boolean): Pick<Preset, 'save' | 'dc'> {
  const stat = ability ? STAT[ability] : undefined
  return stat && dc != null ? { save: { ability: stat, half }, dc } : {}
}

export function beastPresets(c: BeastSource, dict: EngineDictionaries | null): Preset[] {
  const index = <T extends { name: string; section?: string; parent?: string | null }>(list: T[] | null | undefined) =>
    new Map((list ?? []).filter((x) => !x.parent).map((x) => [`${x.section ?? 'actions'}|${low(x.name)}`, x] as const))
  const attacks = index(c.attacks)
  const saves = index(c.save_effects)
  const out: Preset[] = []
  for (const { key: section, prefix } of SECTIONS) {
    for (const t of c[section] ?? []) {
      const name = nameOf(t)
      if (!name || /мультиатак/i.test(name)) continue
      const label = `${prefix}${name.replace(/\s*\((?:перезарядка|recharge)[^)]*\)\s*$/i, '')}`
      const key = `act-${section}-${name}`
      const lines = String(t.description ?? t.desc ?? t.text ?? '')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
      const split = splitOptions(lines)
      const opts = split && withServerMechanics(split, t.slug, c.save_effects, c.attacks)
      const atk = attacks.get(`${section}|${low(name)}`)
      const sv = saves.get(`${section}|${low(name)}`)
      const bonusAction = section === 'bonus_actions' || undefined
      if (opts && opts.options.some((o) => o.dc != null || o.damage.length || o.attackBonus != null)) {
        // у атаки с вариантами (Цеп Йеногу) сама атака — тоже приём
        if (atk) out.push({ ...fromAttack(key, label, atk, dict), bonusAction })
        for (const o of opts.options) {
          const sub = o.name || (o.range ? `${o.range.from}–${o.range.to}` : String(o.n))
          out.push({ ...fromOption(`${key}-${o.n}`, `${label}: ${sub}`, o, dict), bonusAction })
        }
        continue
      }
      const p = atk ? fromAttack(key, label, atk, dict) : sv ? fromSave(key, label, sv, dict) : presetFromText(label, lines.join(' '), dict)
      if (p) out.push({ ...p, key, bonusAction })
    }
  }
  return out
}
