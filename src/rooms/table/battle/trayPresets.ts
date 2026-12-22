/** Готовые приёмы карточки действия (ActionTray): атаки героя из листа или действия существа, заклинания героя. */
import type { EngineDictionaries, Spell } from '../../../api'
import type { CombatantView } from '../../../types/rooms'
import { isFullCreature } from '../../../types/rooms'
import { attackPresets, castable, spellLookup, spellPreset, type Preset } from '../actionPresets'
import { beastPresets } from '../beastPresets'
import { CUSTOM_TAG, type Cmd, type HeroKit } from './heroKit'

export function trayPresets({
  cmd,
  hero,
  doc,
  natural,
  granted,
  creature: c,
  beastOwn,
  dict,
  catalog,
  hints,
}: {
  cmd: Cmd
  hero: boolean
  doc: HeroKit['doc']
  natural: HeroKit['natural']
  granted: HeroKit['granted']
  creature: CombatantView['creature']
  /** свои приёмы существа, запомненные в браузере */
  beastOwn: Preset[]
  dict: EngineDictionaries | null
  catalog: Spell[]
  hints: HeroKit['hints']
}): Preset[] {
  if (cmd === 'attack') {
    if (hero) {
      const atk = [...(doc?.attacks ?? []), ...natural.filter((n) => !(doc?.attacks ?? []).some((a) => a.name === n.name))]
      return attackPresets(atk, doc?.inventory, dict, new Set(atk.filter((a) => a.properties?.includes(CUSTOM_TAG)).map((a) => a.name)))
    }
    // у призванного игроку статблок открыт: действия есть и в его виде
    // мастеру — весь статблок (бонусные и легендарные действия, разобранные атаки и спасброски)
    const own = c ? beastPresets(isFullCreature(c) ? c.snapshot : { actions: c.actions ?? null }, dict) : []
    return [...own, ...beastOwn]
  }
  if (cmd === 'spell' && hero && doc) {
    const find = spellLookup(catalog)
    return castable([...(doc.spells ?? []), ...granted]).map((sp) => {
      const known = sp.level >= 0 ? sp : { ...sp, level: find(sp)?.spell_level ?? 0 }
      return spellPreset(known, find(known), hints, dict)
    })
  }
  return []
}
