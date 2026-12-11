/**
 * Своя запись в форме записи справочника: страница записи сообщества рисуется теми же страницами,
 * что бестиарий, сокровищница и гримуар. Расы, подклассы, черты и предыстории переводит сервер
 * (GET /homebrew/{id}/source) — так же, как для конструктора героя.
 */
import type { Creature, CreatureTrait, HomebrewOf, HomebrewTrait, Item, Spell } from '../api'

const traits = (list?: HomebrewTrait[] | null): CreatureTrait[] | null =>
  list?.length ? list.map((t) => ({ name: t.name, description: t.description })) : null
const gallery = (image?: string | null) => (image ? [image] : null)

export function creatureOf(h: HomebrewOf<'creature'>): Creature {
  const d = h.data
  return {
    id: h.id,
    name: d.name,
    description: d.description ?? null,
    creature_description: null,
    image_gallery: gallery(d.image),
    image_url: null,
    size: d.size,
    creature_type: d.creature_type ?? null,
    alignment: d.alignment ?? null,
    ac: d.ac,
    ac_source: d.ac_source ?? null,
    hp: d.hp,
    hp_formula: d.hp_formula ?? null,
    speed: d.speed ?? null,
    flight_speed: d.flight_speed ?? null,
    swim_speed: d.swim_speed ?? null,
    burrow_speed: d.burrow_speed ?? null,
    climb_speed: d.climb_speed ?? null,
    strenght: d.strenght,
    dexterity: d.dexterity,
    constitution: d.constitution,
    intelligence: d.intelligence,
    wisdom: d.wisdom,
    charisma: d.charisma,
    saving_throws: d.saving_throws ?? null,
    skills: d.skills ?? null,
    damage_imunities: d.damage_imunities ?? null,
    damage_resistances: d.damage_resistances ?? null,
    damage_vulnerabilities: d.damage_vulnerabilities ?? null,
    condition_imunities: d.condition_imunities ?? null,
    night_vision: d.night_vision ?? null,
    blind_vision: d.blind_vision ?? null,
    true_vision: d.true_vision ?? null,
    languages: d.languages ?? null,
    challenge_rating: d.challenge_rating ?? null,
    proficiency_bonus: d.proficiency_bonus ?? null,
    area_of_living: null,
    features: traits(d.features),
    actions: traits(d.actions),
    actions_description: null,
    legendary_actions: traits(d.legendary_actions),
    legendary_description: null,
    mythical_actions: null,
    is_unique: false,
    is_npc: false,
    book_source_id: null,
  }
}

export function itemOf(h: HomebrewOf<'item'>): Item {
  const d = h.data
  return {
    id: h.id,
    item_name: d.name,
    item_type: d.item_type ?? null,
    rarity: d.rarity,
    attunement_required: d.attunement_required,
    weight: d.weight ?? null,
    cost_copper: d.cost_copper ?? null,
    description: d.attunement_by ? `${d.description}\n\nТребует настройки: ${d.attunement_by}.` : d.description,
    item_image_gallery: gallery(d.image),
    item_source: null,
  }
}

export function spellOf(h: HomebrewOf<'spell'>): Spell {
  const d = h.data
  return {
    id: h.id,
    spell_name: d.name,
    spell_level: d.spell_level,
    school: d.school ?? null,
    casting_time: d.casting_time ?? null,
    range: d.range ?? null,
    duration: d.duration ?? null,
    concentration: d.concentration,
    ritual: d.ritual,
    components: d.components,
    material_components: d.material_components ?? null,
    description: d.description,
    higher_levels: d.higher_levels ?? null,
    available_classes: d.available_classes?.length ? d.available_classes : null,
    available_subclasses: null,
    available_races: null,
    spell_source: null,
    mechanics: null,
  }
}
