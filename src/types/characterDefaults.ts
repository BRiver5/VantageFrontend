/** Персонаж: справочники характеристик и навыков, пустой лист. */
import type { CharacterVisibility } from './auth'
import type { AbilityName, AbilityScoreBlock, SheetView, SkillEntry } from './character'

export const ABILITY_KEYS: AbilityName[] = [
  'strength',
  'dexterity',
  'constitution',
  'intelligence',
  'wisdom',
  'charisma',
]

export const ABILITY_LABELS: Record<AbilityName, { label: string; abbr: string; short: string }> = {
  strength: { label: 'Сила', abbr: 'СИЛ', short: 'str' },
  dexterity: { label: 'Ловкость', abbr: 'ЛОВ', short: 'dex' },
  constitution: { label: 'Телосложение', abbr: 'ТЕЛ', short: 'con' },
  intelligence: { label: 'Интеллект', abbr: 'ИНТ', short: 'int' },
  wisdom: { label: 'Мудрость', abbr: 'МДР', short: 'wis' },
  charisma: { label: 'Харизма', abbr: 'ХАР', short: 'cha' },
}

export const DEFAULT_SKILLS: { key: string; label: string; ability: AbilityName }[] = [
  { key: 'acrobatics', label: 'Акробатика', ability: 'dexterity' },
  { key: 'animal_handling', label: 'Уход за животными', ability: 'wisdom' },
  { key: 'arcana', label: 'Магия', ability: 'intelligence' },
  { key: 'athletics', label: 'Атлетика', ability: 'strength' },
  { key: 'deception', label: 'Обман', ability: 'charisma' },
  { key: 'history', label: 'История', ability: 'intelligence' },
  { key: 'insight', label: 'Проницательность', ability: 'wisdom' },
  { key: 'intimidation', label: 'Запугивание', ability: 'charisma' },
  { key: 'investigation', label: 'Анализ', ability: 'intelligence' },
  { key: 'medicine', label: 'Медицина', ability: 'wisdom' },
  { key: 'nature', label: 'Природа', ability: 'intelligence' },
  { key: 'perception', label: 'Внимательность', ability: 'wisdom' },
  { key: 'performance', label: 'Выступление', ability: 'charisma' },
  { key: 'persuasion', label: 'Убеждение', ability: 'charisma' },
  { key: 'religion', label: 'Религия', ability: 'intelligence' },
  { key: 'sleight_of_hand', label: 'Ловкость рук', ability: 'dexterity' },
  { key: 'stealth', label: 'Скрытность', ability: 'dexterity' },
  { key: 'survival', label: 'Выживание', ability: 'wisdom' },
]

function defaultSkills(): Record<string, SkillEntry> {
  const skills: Record<string, SkillEntry> = {}
  for (const s of DEFAULT_SKILLS) {
    skills[s.key] = {
      ability: s.ability,
      proficient: false,
      expertise: false,
      modifier: null,
      passive_score: null,
    }
  }
  return skills
}

function defaultAbilityScores(): Record<AbilityName, AbilityScoreBlock> {
  return Object.fromEntries(
    ABILITY_KEYS.map((k) => [k, { score: 10, saving_throw_proficient: false }]),
  ) as Record<AbilityName, AbilityScoreBlock>
}

export function emptySheetView(
  defaults?: Partial<{
    name: string
    raceName: string
    className: string
    level: number
    visibility: CharacterVisibility
    hitDie: number
  }>,
): SheetView {
  const level = defaults?.level ?? 1
  const className = defaults?.className ?? 'Воин'
  const hitDie = defaults?.hitDie ?? 10
  return {
    visibility: defaults?.visibility ?? 'private',
    basic_info: {
      name: defaults?.name ?? 'Новый герой',
      race: { name: defaults?.raceName ?? 'Человек' },
      subrace: null,
      classes: [
        {
          name: className,
          level,
          hit_die: hitDie,
          is_caster: false,
          subclass_name: null,
          subclass_source: null,
          source: null,
          spellcasting_ability: null,
        },
      ],
      total_level: level,
      background: null,
      alignment: '',
      experience_points: 0,
      avatar_url: null,
      player_display_name: null,
    },
    ability_scores: defaultAbilityScores(),
    proficiency_bonus: 2,
    skills: defaultSkills(),
    combat: {
      armor_class: 10,
      initiative: 0,
      speed: 30,
      hit_points: { max: 10, current: 10, temp: 0 },
      hit_dice: { total: `${level}d${hitDie}`, remaining: level },
      death_saves: { successes: 0, failures: 0 },
      passive_perception: 10,
      conditions: [],
      inspiration: false,
      shield: false,
    },
    attacks: [],
    proficiencies: { armor: [], weapons: [], tools: [], languages: [] },
    features: [],
    feats: [],
    spellcasting: {
      is_spellcaster: false,
      spellcasting_ability: null,
      spell_save_dc: null,
      spell_attack_bonus: null,
      spell_slots: {},
      spells_known: [],
      cantrips_amount: 0,
      prepared_spells_max: null,
    },
    inventory: {
      grid_width: 7,
      currency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
      items: [],
      carrying_capacity_max: null,
    },
    personality: { traits: '', ideals: '', bonds: '', flaws: '' },
    backstory: '',
    notes: '',
  }
}
