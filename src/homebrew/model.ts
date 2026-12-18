/**
 * Свой контент: заготовки форм, подписи и перевод своего монстра в вид существа бестиария —
 * чтобы трекер инициативы и комнаты брали его тем же путём, что и запись справочника.
 */
import type { Creature, CreatureTrait } from '../api/types'
import type { Quest } from '../api/quests'
import { DEFAULT_SKILLS } from '../types/character'
import { plural } from '../lib/plural'
import { worldStats } from './browseText'
import type {
  AbilityShort,
  Homebrew,
  HomebrewBackgroundData,
  HomebrewBookData,
  HomebrewCreatureData,
  HomebrewFeatData,
  HomebrewRaceData,
  HomebrewSubclassData,
  HomebrewDataByKind,
  HomebrewItemData,
  HomebrewKind,
  HomebrewSettingData,
  HomebrewSpellData,
  HomebrewTrait,
} from '../api/userContent'

export const KIND_LABEL: Record<HomebrewKind, { one: string; many: string; new: string }> = {
  creature: { one: 'Монстр', many: 'Монстры', new: 'Новый монстр' },
  spell: { one: 'Заклинание', many: 'Заклинания', new: 'Новое заклинание' },
  item: { one: 'Магический предмет', many: 'Предметы', new: 'Новый предмет' },
  race: { one: 'Раса', many: 'Расы', new: 'Новая раса' },
  subclass: { one: 'Подкласс', many: 'Подклассы', new: 'Новый подкласс' },
  feat: { one: 'Черта', many: 'Черты', new: 'Новая черта' },
  background: { one: 'Предыстория', many: 'Предыстории', new: 'Новая предыстория' },
  book: { one: 'Книга', many: 'Книги', new: 'Новая книга' },
  setting: { one: 'Мир', many: 'Миры', new: 'Новый мир' },
  quest: { one: 'Задание', many: 'Задания', new: 'Новое задание' },
}

/** Меню «Создать»: записи для стола, для героев и большие формы */
export const KIND_GROUPS: { title: string; kinds: HomebrewKind[] }[] = [
  { title: 'Для стола', kinds: ['creature', 'item', 'spell'] },
  { title: 'Для героев', kinds: ['race', 'subclass', 'feat', 'background'] },
  { title: 'Большие формы', kinds: ['book', 'setting'] },
]

/** Адрес создания записи; name — сразу подставить название */
export const newPath = (kind: HomebrewKind, name?: string) => `/homebrew/new/${kind}${name?.trim() ? `?name=${encodeURIComponent(name.trim())}` : ''}`

/** Ссылка на запись, которой можно поделиться */
export const homebrewLink = (id: string) => `${window.location.origin}/homebrew/${id}`

/** Короткий id главы или страницы: «k3f9a2» */
export const newPartId = () => Math.random().toString(36).slice(2, 8).padEnd(6, '0')

/** Виды, которые можно выбрать в конструкторе героя */
export const CHARACTER_KINDS = ['race', 'subclass', 'feat', 'background'] as const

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

/** Характеристики героя ключами движка */
export const HERO_ABILITIES: { key: AbilityShort; label: string; short: string }[] = [
  { key: 'str', label: 'Сила', short: 'СИЛ' },
  { key: 'dex', label: 'Ловкость', short: 'ЛОВ' },
  { key: 'con', label: 'Телосложение', short: 'ТЕЛ' },
  { key: 'int', label: 'Интеллект', short: 'ИНТ' },
  { key: 'wis', label: 'Мудрость', short: 'МДР' },
  { key: 'cha', label: 'Харизма', short: 'ХАР' },
]
export const heroAbilityLabel = (k: string) => HERO_ABILITIES.find((a) => a.key === k)?.label ?? k

/** Навыки ключами движка — для владений расы и предыстории */
export const SKILLS = DEFAULT_SKILLS.map((s) => ({ key: s.key, label: s.label }))
export const skillLabel = (k: string) => SKILLS.find((s) => s.key === k)?.label ?? k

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
    race: {
      name: '',
      description: '',
      image: null,
      size: 'Medium',
      speed: 30,
      darkvision: 0,
      ability_bonuses: {},
      flexible_asi: false,
      languages: ['Общий'],
      language_choices: 0,
      skill_proficiencies: [],
      skill_choices: 0,
      tool_proficiencies: [],
      traits: [{ name: '', description: '' }],
    },
    subclass: {
      name: '',
      description: '',
      image: null,
      parent_class_id: '',
      parent_class_name: '',
      level_available: 3,
      features: [{ level: 3, name: '', description: '' }],
      spells: [],
    },
    feat: {
      name: '',
      description: '',
      image: null,
      prerequisite: '',
      level_required: null,
      category: 'general',
      repeatable: false,
      ability_options: [],
    },
    background: {
      name: '',
      description: '',
      image: null,
      skill_proficiencies: [],
      tool_proficiencies: [],
      languages: [],
      equipment: '',
      feature_name: '',
      feature_description: '',
      ability_options: [],
      origin_feat_id: null,
      origin_feat_name: null,
    },
    book: {
      name: '',
      description: '',
      image: null,
      level_range: '',
      setting_id: null,
      setting_name: null,
      chapters: [{ id: newPartId(), title: 'Глава 1', body: '' }],
    },
    setting: {
      name: '',
      description: '',
      image: null,
      map_image: null,
      pages: [],
    },
    // задание создаётся только с доски (/tools/quests): пустое — лишь заглушка для типов
    quest: { name: '', description: '', image: null, seed: 0, trope: '', level: 1, size: 4, edition: '2014', quest: null as unknown as Quest },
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
  const list = (l: string[] | undefined) => (l ?? []).map((x) => x.trim()).filter(Boolean)
  if (kind === 'race') {
    const r = data as HomebrewRaceData
    const bonuses = Object.fromEntries(Object.entries(r.ability_bonuses ?? {}).filter(([, v]) => v)) as HomebrewRaceData['ability_bonuses']
    return { ...r, name: r.name.trim(), description: blank(r.description), languages: list(r.languages), tool_proficiencies: list(r.tool_proficiencies), ability_bonuses: bonuses, traits: traits(r.traits) } as HomebrewDataByKind[K]
  }
  if (kind === 'subclass') {
    const sc = data as HomebrewSubclassData
    return {
      ...sc,
      name: sc.name.trim(),
      description: blank(sc.description),
      features: sc.features
        .map((f) => ({ level: f.level, name: f.name.trim(), description: f.description.trim() }))
        .filter((f) => f.name || f.description)
        .map((f) => ({ ...f, name: f.name || 'Без названия' }))
        .sort((a, b) => a.level - b.level),
      spells: sc.spells.map((x) => ({ level: x.level, name: x.name.trim() })).filter((x) => x.name),
    } as HomebrewDataByKind[K]
  }
  if (kind === 'feat') {
    const f = data as HomebrewFeatData
    return { ...f, name: f.name.trim(), description: f.description.trim(), prerequisite: blank(f.prerequisite) } as HomebrewDataByKind[K]
  }
  if (kind === 'background') {
    const b = data as HomebrewBackgroundData
    return {
      ...b,
      name: b.name.trim(),
      description: blank(b.description),
      equipment: blank(b.equipment),
      feature_name: blank(b.feature_name),
      feature_description: blank(b.feature_description),
      languages: list(b.languages),
      tool_proficiencies: list(b.tool_proficiencies),
      // повышение 2024 — ровно три характеристики, иначе без него
      ability_options: b.ability_options.length === 3 ? b.ability_options : [],
      origin_feat_name: b.origin_feat_id ? b.origin_feat_name : null,
    } as HomebrewDataByKind[K]
  }
  if (kind === 'book') {
    const b = data as HomebrewBookData
    return {
      ...b,
      name: b.name.trim(),
      description: blank(b.description),
      level_range: blank(b.level_range),
      setting_name: b.setting_id ? b.setting_name ?? null : null,
      chapters: b.chapters.map((c, i) => ({ ...c, title: c.title.trim() || `Глава ${i + 1}` })),
      chapter_count: undefined,
    } as HomebrewDataByKind[K]
  }
  if (kind === 'setting') {
    const w = data as HomebrewSettingData
    return {
      ...w,
      name: w.name.trim(),
      description: blank(w.description),
      era: blank(w.era),
      pages: w.pages.map((p) => ({ ...p, title: p.title.trim() || 'Без названия', tags: list(p.tags) })),
      timeline: (w.timeline ?? []).map((e) => ({ ...e, title: e.title.trim() })),
      // год конца вводят по цифре — пока он меньше начала, сохраняем эпоху перевёрнутой (сервер такую не примет)
      eras: (w.eras ?? []).map((e) => (e.end != null && e.end < e.start ? { ...e, name: e.name.trim(), start: e.end, end: e.start } : { ...e, name: e.name.trim() })),
      // только для карточек ленты
      page_count: undefined,
      page_counts: undefined,
      event_count: undefined,
      pin_count: undefined,
      book_count: undefined,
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
  if (h.kind === 'race') {
    const d = h.data
    return [SIZE_LABEL[d.size] ?? d.size, `скорость ${d.speed} фт.`, d.darkvision ? `тёмное зрение ${d.darkvision} фт.` : null].filter(Boolean).join(' · ')
  }
  if (h.kind === 'subclass') {
    const d = h.data
    return [d.parent_class_name || 'Подкласс', `с ${d.level_available} уровня`].join(' · ')
  }
  if (h.kind === 'feat') {
    const d = h.data
    return [d.category === 'origin' ? 'Черта происхождения' : 'Черта', d.prerequisite].filter(Boolean).join(' · ')
  }
  if (h.kind === 'background') {
    const d = h.data
    return ['Предыстория', d.skill_proficiencies.map(skillLabel).join(', ')].filter(Boolean).join(' · ')
  }
  if (h.kind === 'book') {
    const d = h.data
    const n = d.chapter_count ?? d.chapters?.length ?? 0
    return [d.level_range ? `уровни ${d.level_range}` : null, d.setting_name, n ? `${n} ${plural(n, ['глава', 'главы', 'глав'])}` : null]
      .filter(Boolean)
      .join(' · ')
  }
  if (h.kind === 'setting') return worldStats(h).slice(0, 4).join(' · ') || 'Мир'
  if (h.kind === 'quest') return ['Задание', h.data.trope_label, `уровень ${h.data.level}`, `героев: ${h.data.size}`].filter(Boolean).join(' · ')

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
