/**
 * Кто на поле. В бою — участники боя; вне боя — жетоны карты, а без карты — герои отряда.
 * Экран комнаты и наведение видят их одинаково: id участника вне боя — это id жетона (или героя).
 */
import { subjectOf } from '../../maps/partyOverlays'
import type { BattleMap, MapToken } from '../../maps/types'
import type { CombatantView } from '../../types/rooms'
import type { RoomData } from '../roomData'

export type FieldMode = 'combat' | 'map' | 'table'

export const fieldMode = (data: Pick<RoomData, 'combat' | 'activeMap'>): FieldMode =>
  data.combat && data.combat.status !== 'ended' ? 'combat' : data.activeMap ? 'map' : 'table'

/** id участника за жетоном: в бою — участник боя, вне боя — сам жетон */
export const unitOfToken = (t: MapToken, mode: FieldMode): string | null => (mode === 'combat' ? (t.combatant_id ?? null) : t.id)
/** жетон участника */
export const tokenOfUnit = (map: BattleMap | null | undefined, id: string | null | undefined): MapToken | undefined =>
  id ? map?.tokens.find((t) => t.combatant_id === id || t.id === id) : undefined

const blank = { slot: 0, initiative: null, initiative_bonus: 0, defeated: false, hidden: false }

export function fieldUnits(data: Pick<RoomData, 'combat' | 'activeMap' | 'characters' | 'creatures'>): CombatantView[] {
  const mode = fieldMode(data)
  if (mode === 'combat') return data.combat!.combatants
  if (mode === 'table') return data.characters.map((card) => ({ ...blank, id: card.id, kind: 'character', ref_id: card.id, side: 'party', card }))
  const src = { characters: data.characters, creatures: data.creatures, combat: null }
  return data.activeMap!.tokens.flatMap((t): CombatantView[] => {
    const { card, creature } = subjectOf(t, src)
    if (!card && !creature) return []
    const side = t.side === 'party' || (t.side == null && card) ? 'party' : 'enemies'
    return [{ ...blank, id: t.id, kind: card ? 'character' : 'creature', ref_id: (card ?? creature)!.id, side, hidden: t.hidden, card, creature }]
  })
}
