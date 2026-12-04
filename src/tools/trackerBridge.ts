/**
 * Существо бестиария (или свой монстр в том же виде) → участник трекера инициативы.
 * Через этот мост монстров добавляют расчёт сложности и страница своего монстра.
 */
import type { Creature } from '../api/types'
import { realImage } from '../api/media'
import { splitTitle } from '../api/text'
import { abilityMod, addCombatants, d20, loadEncounter, rollFormula, saveEncounter, type Combatant } from '../initiative/tracker'

export function creatureToCombatant(c: Creature, opts: { rollHp?: boolean } = {}): Omit<Combatant, 'id'> {
  const bonus = abilityMod(c.dexterity)
  const hp = (opts.rollHp ? rollFormula(c.hp_formula) : null) ?? c.hp ?? 1
  return {
    name: splitTitle(c.name).ru,
    side: 'monster',
    // монстрам бросаем сразу — мастер обычно не вводит их вручную
    init: d20() + bonus,
    bonus,
    hp,
    maxHp: hp,
    temp: 0,
    ac: c.ac ?? null,
    creatureId: c.id,
    image: realImage(c.image_gallery) ?? realImage(c.image_url),
    cr: c.challenge_rating,
  }
}

/** Адрес статблока участника: бестиарий или своя запись («hb:<id>») */
export const statblockHref = (creatureId: string) => (creatureId.startsWith('hb:') ? `/homebrew/${creatureId.slice(3)}` : `/bestiary/${creatureId}`)

/** Дописать монстров в сохранённый бой трекера (страница трекера прочитает его при открытии) */
export function addToTracker(creatures: Creature[], opts: { rollHp?: boolean } = {}): void {
  saveEncounter(addCombatants(loadEncounter(), creatures.map((c) => creatureToCombatant(c, opts))))
}
