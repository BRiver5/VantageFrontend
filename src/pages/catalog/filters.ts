/**
 * Каталог: фильтры разделов — предметы, заклинания, черты, предыстории, существа, снаряжение.
 */
import {
  sizeRu,
} from '../../api'
import type {
  BookMap,
  Creature,
  Equipment,
  Feat,
  Background,
  Item,
  MetaEnums,
  Spell,
} from '../../api'
import { ABILITY_KEYS, ABILITY_LABELS } from '../../types/character'
import type { AbilityName } from '../../types/character'
import { abilitiesFromSkills } from '../../skills'
import { containerKindRu } from '../../equipment'
import { type FilterGroup, type FilterOption, cap } from './config'
import { PRICE_BANDS, RARITY_COLOR, RARITY_FILTERS, rarityKeyOf } from './rarity'
import { CREATURE_TYPES, DANGER_TIERS, MOVE_MODES, SIZE_KEYS, creatureBaseType, dangerTier } from './creatures'
import { DAMAGE_TYPES, EFFECTS } from '../../rules/codes'
import { DURATION_BUCKETS, hasMaterialCost, materialConsumed, schoolBase, spellFacets } from './spellFacets'

export const itemFilters: FilterGroup<Item>[] = [
  {
    key: 'rarity',
    label: 'Редкость',
    options: () => RARITY_FILTERS.map((f) => ({ ...f, color: RARITY_COLOR[f.key] })),
    match: (it, sel) => sel.includes(rarityKeyOf(it.rarity)),
  },
  {
    key: 'attunement',
    label: 'Настройка',
    options: () => [
      { key: 'yes', label: 'Требует настройки' },
      { key: 'no', label: 'Без настройки' },
    ],
    match: (it, sel) => sel.includes(it.attunement_required ? 'yes' : 'no'),
  },
  {
    key: 'book',
    label: 'Книга',
    options: (bookMap) =>
      Object.values(bookMap)
        .map((b) => ({ key: b.id, label: b.book_code || b.title, hint: b.title }))
        .sort((a, b) => a.label.localeCompare(b.label, 'ru')),
    match: (it, sel) => !!it.item_source && sel.includes(it.item_source),
  },
  {
    key: 'price',
    label: 'Цена',
    options: () => PRICE_BANDS.map(({ key, label }) => ({ key, label })),
    match: (it, sel) => {
      const gp = it.cost_copper ? it.cost_copper / 100 : 0
      return sel.some((k) => {
        const band = PRICE_BANDS.find((x) => x.key === k)
        return !!band && gp >= band.min && gp < band.max
      })
    },
  },
]

/* ---------- Фильтры заклинаний ---------- */

const CLASS_NAMES = [
  'бард', 'варвар', 'воин', 'волшебник', 'друид', 'жрец', 'изобретатель',
  'колдун', 'монах', 'паладин', 'плут', 'следопыт', 'чародей',
]

export const spellFilters: FilterGroup<Spell>[] = [
  {
    // Значения группы складываются по ИЛИ. Обычное значение — класс (точное
    // совпадение с available_classes). Значение вида `sub:<имя>` — подкласс
    // (вхождение в available_subclasses). Поэтому кнопка со страницы подкласса
    // передаёт И класс, И `sub:подкласс` — получается «спеллы класса ∪ подкласса».
    key: 'class',
    label: 'Класс',
    options: () => CLASS_NAMES.map((n) => ({ key: n, label: cap(n) })),
    match: (sp, sel) =>
      sel.some((s) =>
        s.startsWith('sub:')
          ? !!sp.available_subclasses?.some((x) => x.toLowerCase().includes(s.slice(4).toLowerCase()))
          : !!sp.available_classes?.some((c) => c.toLowerCase().trim() === s.toLowerCase()),
      ),
  },
  {
    key: 'level',
    label: 'Круг',
    options: () =>
      Array.from({ length: 10 }, (_, i) => ({ key: String(i), label: i === 0 ? 'Заговор' : `${i} круг` })),
    match: (sp, sel) => sel.includes(String(sp.spell_level)),
  },
  {
    key: 'school',
    label: 'Школа',
    options: (_bookMap, items) =>
      [...new Set(items.map((sp) => schoolBase(sp.school)).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, 'ru'))
        .map((s) => ({ key: s, label: cap(s) })),
    match: (sp, sel) => sel.includes(schoolBase(sp.school)),
  },
  {
    // что делает: значения по ИЛИ, «Без урона» — всё, что урон не наносит
    key: 'effect',
    label: 'Действие',
    options: () => [
      { key: 'damage', label: 'Наносит урон' },
      { key: 'nodamage', label: 'Без урона' },
      { key: 'heal', label: 'Лечит / даёт хиты', hint: 'Восстанавливает хиты или даёт временные хиты' },
      { key: 'control', label: 'Накладывает состояние', hint: 'Испуг, очарование, опутывание, сбивание с ног…' },
      { key: 'summon', label: 'Призыв' },
    ],
    match: (sp, sel) => {
      const f = spellFacets(sp)
      return sel.some((k) =>
        k === 'damage' ? f.damage
        : k === 'nodamage' ? !f.damage
        : k === 'heal' ? f.heal
        : k === 'control' ? f.conditions.size > 0
        : k === 'summon' ? f.summon
        : false,
      )
    },
  },
  {
    key: 'dmg',
    label: 'Вид урона',
    options: () => DAMAGE_TYPES.map((d) => ({ key: d.code, label: d.ru })),
    match: (sp, sel) => {
      const t = spellFacets(sp).damageTypes
      return sel.some((k) => t.has(k))
    },
  },
  {
    key: 'save',
    label: 'Спасбросок / атака',
    options: () => [
      { key: 'attack', label: 'Атака заклинанием' },
      ...ABILITY_KEYS.map((a) => ({ key: ABILITY_LABELS[a].short, label: ABILITY_LABELS[a].label, hint: `Спасбросок: ${ABILITY_LABELS[a].label}` })),
      { key: 'none', label: 'Без спасброска и атаки' },
    ],
    match: (sp, sel) => {
      const f = spellFacets(sp)
      return sel.some((k) => (k === 'attack' ? f.attack : k === 'none' ? !f.attack && f.saves.size === 0 : f.saves.has(k)))
    },
  },
  {
    key: 'cond',
    label: 'Состояние',
    options: () => EFFECTS.filter((e) => e.kind === 'condition').map((e) => ({ key: e.code, label: e.ru })),
    match: (sp, sel) => {
      const c = spellFacets(sp).conditions
      return sel.some((k) => c.has(k))
    },
  },
  {
    key: 'dur',
    label: 'Длительность',
    options: () => DURATION_BUCKETS.map(({ key, label }) => ({ key, label })),
    match: (sp, sel) => {
      const d = spellFacets(sp).duration
      return sel.some((k) => d.has(k))
    },
  },
  {
    key: 'conc',
    label: 'Концентрация',
    options: () => [
      { key: 'yes', label: 'Требует концентрации' },
      { key: 'no', label: 'Без концентрации' },
    ],
    match: (sp, sel) => sel.includes(sp.concentration ? 'yes' : 'no'),
  },
  {
    key: 'ritual',
    label: 'Ритуал',
    options: () => [
      { key: 'yes', label: 'Можно ритуалом' },
      { key: 'no', label: 'Не ритуал' },
    ],
    match: (sp, sel) => sel.includes(sp.ritual ? 'yes' : 'no'),
  },
  {
    key: 'cast',
    label: 'Время накладывания',
    options: () => [
      { key: 'action', label: 'Действие' },
      { key: 'bonus', label: 'Бонусное действие' },
      { key: 'reaction', label: 'Реакция' },
      { key: 'long', label: 'Минута и дольше' },
    ],
    match: (sp, sel) => {
      const c = spellFacets(sp).casting
      return sel.some((k) => c.has(k))
    },
  },
  {
    key: 'range',
    label: 'Дистанция',
    options: () => [
      { key: 'self', label: 'На себя' },
      { key: 'touch', label: 'Касание' },
      { key: 'r30', label: 'До 30 фт' },
      { key: 'r60', label: '35–60 фт' },
      { key: 'r120', label: '65–120 фт' },
      { key: 'far', label: 'Дальше 120 фт' },
      { key: 'sight', label: 'В пределах видимости' },
      { key: 'special', label: 'Особая' },
    ],
    match: (sp, sel) => sel.includes(spellFacets(sp).range),
  },
  {
    key: 'area',
    label: 'Область',
    options: () => [
      { key: 'single', label: 'Без области', hint: 'Цели выбираются поштучно' },
      { key: 'sphere', label: 'Сфера / радиус' },
      { key: 'cube', label: 'Куб' },
      { key: 'cone', label: 'Конус' },
      { key: 'line', label: 'Линия' },
      { key: 'cylinder', label: 'Цилиндр' },
      { key: 'emanation', label: 'Эманация' },
    ],
    match: (sp, sel) => {
      const a = spellFacets(sp).areas
      return sel.some((k) => (k === 'single' ? a.size === 0 : a.has(k)))
    },
  },
  {
    // все выбранные условия должны выполняться: «без вербального» И «без материального» — это И
    key: 'comp',
    label: 'Компоненты',
    options: () => [
      { key: 'nov', label: 'Без вербального', hint: 'Можно сотворить с заткнутым ртом и в Тишине' },
      { key: 'nos', label: 'Без соматического', hint: 'Руки могут быть заняты' },
      { key: 'nom', label: 'Без материального' },
      { key: 'cost', label: 'Материал с ценой' },
      { key: 'consumed', label: 'Материал расходуется' },
    ],
    match: (sp, sel) => {
      const c = sp.components ?? {}
      return sel.every((k) =>
        k === 'nov' ? !c.verbal
        : k === 'nos' ? !c.somatic
        : k === 'nom' ? !c.material
        : k === 'cost' ? !!c.material && hasMaterialCost(sp)
        : k === 'consumed' ? !!c.material && materialConsumed(sp)
        : true,
      )
    },
  },
]

/** Книги, из которых реально есть записи — иначе меню забито пустыми кодами. */
function usedBookOptions(bookMap: BookMap, bookIds: (string | null | undefined)[]): FilterOption[] {
  const seen = new Set(bookIds.filter((id): id is string => !!id && !!bookMap[id]))
  return [...seen]
    .map((id) => ({
      key: id,
      label: bookMap[id].book_code || bookMap[id].title,
      hint: bookMap[id].title,
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'ru'))
}

/* ---------- Фильтры черт ---------- */

export const featFilters: FilterGroup<Feat>[] = [
  {
    key: 'book',
    label: 'Книга',
    options: (bookMap, items) => usedBookOptions(bookMap, items.map((f) => f.book_source_id)),
    match: (f, sel) => !!f.book_source_id && sel.includes(f.book_source_id),
  },
  {
    key: 'category',
    label: 'Категория',
    // категории, которые есть в списке: «Черта происхождения», «Черта пути лича»…
    options: (_bookMap, items) =>
      [...new Set(items.map((f) => f.category_label).filter((x): x is string => !!x))]
        .sort((a, b) => a.localeCompare(b, 'ru'))
        .map((label) => ({ key: label, label })),
    match: (f, sel) => !!f.category_label && sel.includes(f.category_label),
  },
  {
    key: 'ability',
    label: 'Характеристики',
    options: () =>
      ABILITY_KEYS.map((a) => ({ key: a, label: ABILITY_LABELS[a].label, hint: ABILITY_LABELS[a].abbr })),
    match: (f, sel) => sel.some((a) => a in (f.increase_ability_scores ?? {})),
  },
  {
    key: 'prereq',
    label: 'Требования',
    options: () => [
      { key: 'yes', label: 'Есть требование' },
      { key: 'no', label: 'Без требований' },
    ],
    match: (f, sel) => sel.includes(f.prerequisite ? 'yes' : 'no'),
  },
]

export const backgroundFilters: FilterGroup<Background>[] = [
  {
    key: 'book',
    label: 'Книга',
    options: (bookMap, items) => usedBookOptions(bookMap, items.map((bg) => bg.book_source_id)),
    match: (bg, sel) => !!bg.book_source_id && sel.includes(bg.book_source_id),
  },
  {
    key: 'ability',
    label: 'Характеристики',
    options: () =>
      ABILITY_KEYS.map((a) => ({ key: a, label: ABILITY_LABELS[a].label, hint: ABILITY_LABELS[a].abbr })),
    match: (bg, sel) => {
      const abilities = abilitiesFromSkills(bg.skill_proficiencies)
      return sel.some((a) => abilities.includes(a as AbilityName))
    },
  },
]

export const creatureFilters: FilterGroup<Creature>[] = [
  {
    key: 'cr',
    label: 'Опасность',
    options: () => DANGER_TIERS.map(({ key, label, color }) => ({ key, label, color })),
    match: (c, sel) => {
      const t = dangerTier(c.challenge_rating)
      return !!t && sel.includes(t.key)
    },
  },
  {
    key: 'type',
    label: 'Тип',
    options: () => CREATURE_TYPES.map((t) => ({ key: t, label: t })),
    match: (c, sel) => {
      const t = creatureBaseType(c)
      return !!t && sel.includes(t)
    },
  },
  {
    key: 'size',
    label: 'Размер',
    options: () => SIZE_KEYS.map((s) => ({ key: s, label: sizeRu(s) ?? s })),
    match: (c, sel) => !!c.size && sel.includes(c.size.trim().toLowerCase()),
  },
  {
    key: 'move',
    label: 'Передвижение',
    options: () => MOVE_MODES.map(({ key, label }) => ({ key, label })),
    match: (c, sel) => sel.some((k) => !!MOVE_MODES.find((m) => m.key === k)?.get(c)),
  },
  {
    key: 'trait',
    label: 'Особое',
    options: () => [{ key: 'legendary', label: 'Легендарные действия' }],
    match: (c, sel) => sel.includes('legendary') && !!c.legendary_actions?.length,
  },
  {
    // именные НПС помечены в API как уникальные (is_unique совпадает с is_npc)
    key: 'npc',
    label: 'Именные НПС',
    options: () => [
      { key: 'hide', label: 'Скрыть' },
      { key: 'only', label: 'Только они' },
    ],
    match: (c, sel) => sel.includes(c.is_unique ? 'only' : 'hide'),
  },
  {
    key: 'book',
    label: 'Книга',
    options: (bookMap) =>
      Object.values(bookMap)
        .map((b) => ({ key: b.id, label: b.book_code || b.title, hint: b.title }))
        .sort((a, b) => a.label.localeCompare(b.label, 'ru')),
    match: (c, sel) => !!c.book_source_id && sel.includes(c.book_source_id),
  },
]

/**
 * Варианты фильтров снаряжения берём из `/api/meta/enums`, а не из хардкода;
 * пока справочники не загрузились (или бэкенд без роутера meta) — остаётся
 * только фильтр по книгам. Ключи групп совпадают с `entryCatalogQuery`, чтобы
 * ссылка «выбрать» со страницы класса открывала каталог уже отфильтрованным.
 */
export function equipmentFilters(enums: MetaEnums | null): FilterGroup<Equipment>[] {
  const plain = (values: string[]) => () => values.map((v) => ({ key: v, label: v }))
  const groups: FilterGroup<Equipment>[] = []

  if (enums) {
    groups.push(
      {
        key: 'category',
        label: 'Категория',
        options: plain(enums.equipment_categories),
        match: (eq, sel) => sel.includes(eq.category),
      },
      {
        key: 'weapon_kind',
        label: 'Вид оружия',
        options: plain(enums.weapon_kinds),
        match: (eq, sel) => !!eq.weapon?.weapon_kind && sel.includes(eq.weapon.weapon_kind),
      },
      {
        key: 'attack_kind',
        label: 'Тип атаки',
        options: plain(enums.weapon_attack_kinds),
        match: (eq, sel) => !!eq.weapon?.attack_kind && sel.includes(eq.weapon.attack_kind),
      },
      {
        key: 'armor_kind',
        label: 'Вид доспеха',
        options: plain(enums.armor_kinds),
        match: (eq, sel) => !!eq.defense?.armor_kind && sel.includes(eq.defense.armor_kind),
      },
      {
        key: 'container_kind',
        label: 'Контейнер',
        options: () => enums.container_kinds.map((k) => ({ key: k, label: cap(containerKindRu(k)) })),
        match: (eq, sel) => !!eq.container && sel.includes(eq.container.container_kind),
      },
      {
        key: 'tag',
        label: 'Метки',
        options: plain(enums.equipment_tags),
        match: (eq, sel) => eq.tags.some((t) => sel.includes(t)),
      },
    )
  }

  groups.push({
    key: 'book',
    label: 'Книга',
    options: (bookMap) =>
      Object.values(bookMap)
        .map((b) => ({ key: b.id, label: b.book_code || b.title, hint: b.title }))
        .sort((a, b) => a.label.localeCompare(b.label, 'ru')),
    match: (eq, sel) => !!eq.book_source_id && sel.includes(eq.book_source_id),
  })

  return groups
}
