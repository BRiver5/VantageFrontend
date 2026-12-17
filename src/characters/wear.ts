/**
 * Ношение предметов в инвентаре: что как носится и надеть или снять так, чтобы доспех и щит были по одному.
 */
import type { InventoryItemInstance } from '../types/character'

/** Как предмет носится: доспех и щит — по одному, оружие — в руках, магический предмет — надет */
export type WearKind = 'armor' | 'shield' | 'weapon' | 'magic'

/** Названия видов доспеха, как их понимает движок (core.ARMOR_CATEGORIES на сервере) */
const BODY_ARMOR = new Set(['лёгкий доспех', 'легкий доспех', 'средний доспех', 'тяжёлый доспех', 'тяжелый доспех', 'light', 'medium', 'heavy', 'лёгкий', 'легкий', 'средний', 'тяжёлый', 'тяжелый'])

export function wearKind(it: InventoryItemInstance): WearKind | null {
  const eq = it.equipment
  const armor = eq?.defense?.armor_kind?.trim().toLowerCase()
  if (armor === 'щит' || armor === 'shield') return 'shield'
  if (armor && BODY_ARMOR.has(armor)) return 'armor'
  if (eq?.weapon) return 'weapon'
  if (it.magic_item) return 'magic'
  return null
}

/**
 * Надеть или снять предмет. Доспех на теле и щит в руке — только по одному:
 * новый снимает прежний, иначе движок сложил бы два доспеха в КД.
 */
export function toggleWorn(items: InventoryItemInstance[], id: string): InventoryItemInstance[] {
  const target = items.find((i) => i.instance_id === id)
  if (!target) return items
  const kind = wearKind(target)
  const on = !target.equipped
  return items.map((i) => {
    if (i.instance_id === id) return { ...i, equipped: on }
    if (on && (kind === 'armor' || kind === 'shield') && i.equipped && wearKind(i) === kind) return { ...i, equipped: false }
    return i
  })
}
