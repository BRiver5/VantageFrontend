/** Готовые приёмы панели действий: атаки героя из листа или действия существа, заклинания героя. */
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
  weapons,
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
  weapons: HeroKit['weapons']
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
      const own = doc?.attacks ?? []
      const same = (a: { name: string; inventory_instance_id?: string | null }, b: { name: string; inventory_instance_id?: string | null }) =>
        a.inventory_instance_id && b.inventory_instance_id ? a.inventory_instance_id === b.inventory_instance_id : a.name === b.name
      // числа оружия — движка; вписанное вручную и свои приёмы остаются из документа; то, что в руках, — первым
      const armed = weapons.filter((w) => !own.some((a) => same(a, w) && (a.manual || a.hidden))).sort((a, b) => Number(!!b.equipped) - Number(!!a.equipped))
      const rest = [...own, ...natural].filter((a) => !a.hidden && !armed.some((w) => same(a, w)))
      const atk = [...armed, ...rest]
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
