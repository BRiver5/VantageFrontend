/**
 * Существо бестиария (или свой монстр в том же виде) → участник трекера инициативы.
 * Через этот мост монстров добавляют расчёт сложности и страница своего монстра.
 */
import type { Creature } from '../api/types'
import type { Character, Sheet } from '../types/character'
import { valuesOf } from '../characters/sheetView'
import { parsePortrait } from '../characters/portrait'
import { realImage } from '../api/media'
import { splitTitle } from '../api/text'
import { abilityMod, addCombatants, loadEncounter, rollFormula, saveEncounter, type Combatant } from '../initiative/tracker'

export function creatureToCombatant(c: Creature, opts: { rollHp?: boolean } = {}): Omit<Combatant, 'id'> {
  const bonus = abilityMod(c.dexterity)
  const hp = (opts.rollHp ? rollFormula(c.hp_formula) : null) ?? c.hp ?? 1
  return {
    name: splitTitle(c.name).ru,
    side: 'monster',
    // бросок — на экране, общими костями, при начале боя (или кнопкой к20 у строки)
    init: null,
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

/** Герой из листа: хиты, КД, инициатива, пассивная Внимательность, СЛ заклинаний, скорость и ячейки */
export function heroToCombatant(ch: Character, sheet: Sheet): Omit<Combatant, 'id'> {
  const { num } = valuesOf(sheet)
  const maxHp = Math.max(1, num('char.hp.max', 1))
  const dcKey = Object.keys(sheet.values).find((k) => /^char\.class\.[^.]+\.spell_dc$/.test(k))
  const dc = dcKey ? num(dcKey, 0) || null : null
  const slots = sheet.slots
    .filter((s) => s.max > 0)
    .sort((a, b) => Number(a.pool === 'pact') - Number(b.pool === 'pact') || a.level - b.level)
    .map((s) => ({ level: s.level, pact: s.pool === 'pact', max: s.max, used: Math.max(0, s.max - s.current) }))
  return {
    name: ch.character_name || 'Герой',
    side: 'hero',
    init: null,
    bonus: num('char.init'),
    hp: Math.min(maxHp, num('char.hp.current', maxHp)),
    maxHp,
    temp: num('char.hp.temp'),
    ac: num('char.ac', 10),
    characterId: ch.id,
    image: parsePortrait(ch.avatar_url).src,
    hero: {
      passive: num('char.skills.perception.passive', 10),
      dc,
      speed: num('char.speed.walk', 30),
      slots,
    },
  }
}
