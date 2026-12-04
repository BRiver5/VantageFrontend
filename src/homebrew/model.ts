/**
 * Свой контент: заготовки форм, подписи и перевод своего монстра в вид существа бестиария —
 * чтобы трекер инициативы и комнаты брали его тем же путём, что и запись справочника.
 */
import type { Creature, CreatureTrait } from '../api/types'
import type {
  Homebrew,
  HomebrewCreatureData,
  HomebrewDataByKind,
  HomebrewItemData,
  HomebrewKind,
  HomebrewSpellData,
  HomebrewTrait,
} from '../api/userContent'

export const KIND_LABEL: Record<HomebrewKind, { one: string; many: string; new: string }> = {
  creature: { one: 'Монстр', many: 'Монстры', new: 'Новый монстр' },
  spell: { one: 'Заклинание', many: 'Заклинания', new: 'Новое заклинание' },
  item: { one: 'Магический предмет', many: 'Предметы', new: 'Новый предмет' },
}

export const HOMEBREW_KINDS = Object.keys(KIND_LABEL) as HomebrewKind[]

export const isHomebrewKind = (v: string | undefined | null): v is HomebrewKind => !!v && v in KIND_LABEL

export const ABILITIES = [
  ['strenght', 'СИЛ'],
  ['dexterity', 'ЛОВ'],
  ['constitution', 'ТЕЛ'],
  ['intelligence', 'ИНТ'],
  ['wisdom', 'МДР'],
  ['charisma', 'ХАР'],
] as const

export type AbilityKey = (typeof ABILITIES)[number][0]

export const SIZES = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan'] as const
export const SIZE_LABEL: Record<(typeof SIZES)[number], string> = {
  Tiny: 'Крошечный',
  Small: 'Маленький',
  Medium: 'Средний',
  Large: 'Большой',
  Huge: 'Огромный',
  Gargantuan: 'Громадный',
}

export const RARITIES = ['обычный', 'необычный', 'редкий', 'очень редкий', 'легендарный', 'артефакт'] as const

export const SCHOOLS = ['Ограждение', 'Вызов', 'Прорицание', 'Очарование', 'Воплощение', 'Иллюзия', 'Некромантия', 'Преобразование'] as const

export const CLASSES = ['Бард', 'Волшебник', 'Друид', 'Жрец', 'Изобретатель', 'Колдун', 'Паладин', 'Следопыт', 'Чародей'] as const

/** Показатели опасности, как в бестиарии */
export const CR_OPTIONS = [0, 0.125, 0.25, 0.5, ...Array.from({ length: 30 }, (_, i) => i + 1)]

export const crLabel = (cr: number | null | undefined) =>
  cr == null ? '—' : cr === 0.125 ? '1/8' : cr === 0.25 ? '1/4' : cr === 0.5 ? '1/2' : String(cr)

/** Бонус мастерства по ПО (как в Руководстве мастера) */
export const proficiencyForCr = (cr: number | null | undefined) => (cr == null ? 2 : Math.max(2, Math.floor((Math.max(cr, 1) - 1) / 4) + 2))

export const abilityMod = (score: number) => Math.floor((score - 10) / 2)
export const signed = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`)

/** Средние хиты по формуле «6к10 + 12» / «6d10+12» */
export function averageHp(formula: string | null | undefined): number | null {
  const m = formula?.match(/(\d+)\s*[кkdд]\s*(\d+)(?:\s*([+\-−])\s*(\d+))?/i)
  if (!m) return null
  const n = Number(m[1])
  const sides = Number(m[2])
  if (!n || !sides) return null
  const bonus = m[3] ? (m[3] === '+' ? 1 : -1) * Number(m[4]) : 0
  return Math.max(1, Math.floor((n * (sides + 1)) / 2) + bonus)
}

/** Кость хитов по размеру — для подсказки формулы */
export const HIT_DIE: Record<(typeof SIZES)[number], number> = { Tiny: 4, Small: 6, Medium: 8, Large: 10, Huge: 12, Gargantuan: 20 }

export function emptyData<K extends HomebrewKind>(kind: K): HomebrewDataByKind[K] {
  const byKind: HomebrewDataByKind = {
    creature: {
      name: '',
      size: 'Medium',
      creature_type: '',
      alignment: '',
      ac: 12,
      ac_source: '',
      hp: 11,
      hp_formula: '2к8 + 2',
      speed: 30,
      strenght: 10,
      dexterity: 10,
      constitution: 10,
      intelligence: 10,
      wisdom: 10,
      charisma: 10,
      challenge_rating: 0.5,
      languages: [],
      features: [],
      actions: [{ name: '', description: '' }],
      bonus_actions: [],
      reactions: [],
      legendary_actions: [],
      description: '',
      image: null,
    },
    spell: {
      name: '',
      spell_level: 1,
      school: 'Воплощение',
      casting_time: '1 действие',
      range: '60 футов',
      duration: 'Мгновенная',
      concentration: false,
      ritual: false,
      components: { verbal: true, somatic: true, material: false },
      material_components: '',
      description: '',
      higher_levels: '',
      available_classes: [],
      damage_types: [],
      image: null,
    },
    item: {
      name: '',
      item_type: 'Чудесный предмет',
      rarity: 'необычный',
      attunement_required: false,
      attunement_by: '',
      description: '',
      weight: null,
      cost_copper: null,
      image: null,
    },
  }
  return byKind[kind]
}

/** Пустые строки форм — в null/пусто, пустые приёмы статблока выбрасываем */
export function tidy<K extends HomebrewKind>(kind: K, data: HomebrewDataByKind[K]): HomebrewDataByKind[K] {
  const blank = (s: string | null | undefined) => (s && s.trim() ? s.trim() : null)
  const traits = (list: HomebrewTrait[] | undefined) =>
    (list ?? []).map((t) => ({ name: t.name.trim(), description: t.description.trim() })).filter((t) => t.name || t.description).map((t) => ({ ...t, name: t.name || 'Без названия' }))
  if (kind === 'creature') {
    const c = data as HomebrewCreatureData
    return {
      ...c,
      name: c.name.trim(),
      creature_type: blank(c.creature_type),
      alignment: blank(c.alignment),
      ac_source: blank(c.ac_source),
      hp_formula: blank(c.hp_formula),
      description: blank(c.description),
      languages: (c.languages ?? []).map((l) => l.trim()).filter(Boolean),
      features: traits(c.features),
      actions: traits(c.actions),
      bonus_actions: traits(c.bonus_actions),
      reactions: traits(c.reactions),
      legendary_actions: traits(c.legendary_actions),
    } as HomebrewDataByKind[K]
  }
  if (kind === 'spell') {
    const s = data as HomebrewSpellData
    return {
      ...s,
      name: s.name.trim(),
      material_components: s.components.material ? blank(s.material_components) : null,
      higher_levels: blank(s.higher_levels),
      description: s.description.trim(),
    } as HomebrewDataByKind[K]
  }
  const it = data as HomebrewItemData
  return { ...it, name: it.name.trim(), attunement_by: it.attunement_required ? blank(it.attunement_by) : null, description: it.description.trim() } as HomebrewDataByKind[K]
}

/** Подпись под названием: «Средний гуманоид · ПО 1/2», «3 круг · Воплощение», «редкий · Кольцо» */
export function subtitleOf(h: Homebrew): string {
  if (h.kind === 'creature') {
    const d = h.data
    return [SIZE_LABEL[d.size] ?? d.size, d.creature_type, `ПО ${crLabel(d.challenge_rating)}`].filter(Boolean).join(' · ')
  }
  if (h.kind === 'spell') {
    const d = h.data
    return [d.spell_level === 0 ? 'Заговор' : `${d.spell_level} круг`, d.school].filter(Boolean).join(' · ')
  }
  const d = h.data
  return [d.item_type, d.rarity, d.attunement_required ? 'настройка' : null].filter(Boolean).join(' · ')
}

const traitList = (list: HomebrewTrait[] | undefined): CreatureTrait[] | null =>
  list?.length ? list.map((t) => ({ name: t.name, description: t.description })) : null

/**
 * Свой монстр в виде существа бестиария. id — «hb:<id>», чтобы не путаться с записями справочника;
 * поля, которых у своего нет, — пустые.
 */
export function toCreature(id: string, d: HomebrewCreatureData): Creature {
  return {
    id: `hb:${id}`,
    name: d.name,
    description: d.description ?? null,
    creature_description: null,
    image_gallery: d.image ? [d.image] : null,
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
    languages: d.languages?.length ? d.languages : null,
    challenge_rating: d.challenge_rating ?? null,
    proficiency_bonus: d.proficiency_bonus ?? proficiencyForCr(d.challenge_rating),
    area_of_living: null,
    features: traitList(d.features),
    actions: traitList(d.actions),
    actions_description: null,
    legendary_actions: traitList(d.legendary_actions),
    legendary_description: null,
    mythical_actions: null,
    is_unique: false,
    is_npc: false,
    book_source_id: null,
  } as Creature
}
