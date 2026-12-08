/**
 * Правила мультиклассирования (PHB 2014, гл. 6; PHB 2024, гл. 2): требования к
 * характеристикам, владения от второго и следующих классов, вклад класса в
 * уровень заклинателя и общая таблица ячеек мультиклассового заклинателя.
 *
 * Чистая логика без React — проверяется тестами (rules.test.ts).
 */
import type { Edition } from '../editions/edition'

export function classKey(name: string | null | undefined): string {
  return (name ?? '').trim().toLocaleLowerCase('ru')
}

/* ---------- Требования ---------- */

/** Минимальные значения характеристик, чтобы взять класс мультиклассом (одинаковы в 2014 и 2024). */
const PREREQS: Record<string, string> = {
  бард: 'Хар 13',
  варвар: 'Сил 13',
  воин: 'Сил 13 или Лов 13',
  волшебник: 'Инт 13',
  друид: 'Мдр 13',
  жрец: 'Мдр 13',
  изобретатель: 'Инт 13',
  артефактор: 'Инт 13',
  колдун: 'Хар 13',
  монах: 'Лов 13 и Мдр 13',
  паладин: 'Сил 13 и Хар 13',
  плут: 'Лов 13',
  следопыт: 'Лов 13 и Мдр 13',
  чародей: 'Хар 13',
}

export function multiclassPrereq(className: string): string | null {
  return PREREQS[classKey(className)] ?? null
}

/** Требования по характеристикам: any — хватит одной (воин) */
const REQ: Record<string, { req: Partial<Record<AbilityKey, number>>; any?: boolean }> = {
  бард: { req: { cha: 13 } },
  варвар: { req: { str: 13 } },
  воин: { req: { str: 13, dex: 13 }, any: true },
  волшебник: { req: { int: 13 } },
  друид: { req: { wis: 13 } },
  жрец: { req: { wis: 13 } },
  изобретатель: { req: { int: 13 } },
  артефактор: { req: { int: 13 } },
  колдун: { req: { cha: 13 } },
  монах: { req: { dex: 13, wis: 13 } },
  паладин: { req: { str: 13, cha: 13 } },
  плут: { req: { dex: 13 } },
  следопыт: { req: { dex: 13, wis: 13 } },
  чародей: { req: { cha: 13 } },
}

export type AbilityKey = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha'
const ABILITY_RU: Record<AbilityKey, string> = {
  str: 'Сила',
  dex: 'Ловкость',
  con: 'Телосложение',
  int: 'Интеллект',
  wis: 'Мудрость',
  cha: 'Харизма',
}

/** «Барда», «Паладина» — для «в барда», «для паладина» */
const GENITIVE: Record<string, string> = {
  бард: 'барда',
  варвар: 'варвара',
  воин: 'воина',
  волшебник: 'волшебника',
  друид: 'друида',
  жрец: 'жреца',
  изобретатель: 'изобретателя',
  артефактор: 'артефактора',
  колдун: 'колдуна',
  монах: 'монаха',
  паладин: 'паладина',
  плут: 'плута',
  следопыт: 'следопыта',
  чародей: 'чародея',
}

/**
 * Почему нельзя взять новый класс (PHB 2014 и 2024 одинаково): характеристики должны
 * подходить и новому классу, и уже имеющимся. Пустой список — можно.
 */
export function multiclassProblems(newClass: string, ownClasses: string[], scores: Partial<Record<AbilityKey, number>>): string[] {
  const out: string[] = []
  const check = (name: string, isNew: boolean) => {
    const rule = REQ[classKey(name)]
    if (!rule) return
    const entries = Object.entries(rule.req) as [AbilityKey, number][]
    const ok = entries.map(([k, v]) => (scores[k] ?? 0) >= v)
    if (rule.any ? ok.some(Boolean) : ok.every(Boolean)) return
    const need = entries.map(([k, v]) => `${ABILITY_RU[k]} ${v}`).join(rule.any ? ' или ' : ' и ')
    const have = entries
      .filter(([k, v]) => (scores[k] ?? 0) < v)
      .map(([k]) => `${ABILITY_RU[k]} ${scores[k] ?? 0}`)
      .join(', ')
    const gen = GENITIVE[classKey(name)] ?? name
    out.push(
      isNew
        ? `Требования для мультикласса в ${gen}: ${need} (у героя ${have}).`
        : `Требования уже имеющегося класса тоже нужны — для ${gen}: ${need} (у героя ${have}).`,
    )
  }
  check(newClass, true)
  for (const c of new Set(ownClasses.map(classKey))) if (c !== classKey(newClass)) check(c, false)
  return out
}

/* ---------- Владения второго и следующих классов ---------- */

export interface MulticlassProficiencies {
  armor?: string
  weapons?: string
  tools?: string
  skills?: string
}

const PROF_2014: Record<string, MulticlassProficiencies> = {
  бард: { armor: 'Лёгкие доспехи', skills: 'Один любой навык', tools: 'Один музыкальный инструмент' },
  варвар: { armor: 'Щиты', weapons: 'Простое и воинское оружие' },
  воин: { armor: 'Лёгкие и средние доспехи, щиты', weapons: 'Простое и воинское оружие' },
  волшебник: {},
  друид: { armor: 'Лёгкие и средние доспехи, щиты (не из металла)' },
  жрец: { armor: 'Лёгкие и средние доспехи, щиты' },
  изобретатель: { armor: 'Лёгкие и средние доспехи, щиты', tools: 'Воровские инструменты, инструменты ремонтника' },
  колдун: { armor: 'Лёгкие доспехи', weapons: 'Простое оружие' },
  монах: { weapons: 'Простое оружие, короткие мечи' },
  паладин: { armor: 'Лёгкие и средние доспехи, щиты', weapons: 'Простое и воинское оружие' },
  плут: { armor: 'Лёгкие доспехи', skills: 'Один навык из списка плута', tools: 'Воровские инструменты' },
  следопыт: {
    armor: 'Лёгкие и средние доспехи, щиты',
    weapons: 'Простое и воинское оружие',
    skills: 'Один навык из списка следопыта',
  },
  чародей: {},
}

const PROF_2024: Record<string, MulticlassProficiencies> = {
  артефактор: { armor: 'Лёгкие и средние доспехи, щиты', tools: 'Воровские инструменты, инструменты ремонтника' },
  бард: { armor: 'Лёгкие доспехи', skills: 'Один любой навык', tools: 'Один музыкальный инструмент' },
  варвар: { armor: 'Щиты', weapons: 'Воинское оружие' },
  воин: { armor: 'Лёгкие и средние доспехи, щиты', weapons: 'Воинское оружие' },
  волшебник: {},
  друид: { armor: 'Лёгкие доспехи, щиты' },
  жрец: { armor: 'Лёгкие и средние доспехи, щиты' },
  колдун: { armor: 'Лёгкие доспехи' },
  монах: {},
  паладин: { armor: 'Лёгкие и средние доспехи, щиты', weapons: 'Воинское оружие' },
  плут: { armor: 'Лёгкие доспехи', skills: 'Один навык из списка плута', tools: 'Воровские инструменты' },
  следопыт: {
    armor: 'Лёгкие и средние доспехи, щиты',
    weapons: 'Воинское оружие',
    skills: 'Один навык из списка следопыта',
  },
  чародей: {},
}

/**
 * Что даёт класс, взятый НЕ первым. null — класс вне таблиц PHB
 * (классы сеттингов/хоумбрю): точных правил нет.
 */
export function multiclassProficiencies(className: string, edition: Edition): MulticlassProficiencies | null {
  const k = classKey(className)
  const table = edition === '2024' ? PROF_2024 : PROF_2014
  return table[k] ?? PROF_2014[k] ?? PROF_2024[k] ?? null
}

/* ---------- Заклинатель ---------- */

/**
 * Вклад класса в уровень мультиклассового заклинателя:
 * full — все уровни; half — половина вниз (паладин/следопыт 2014);
 * halfUp — половина вверх (изобретатель/артефактор, паладин/следопыт 2024);
 * third — треть вниз (Мистический рыцарь/ловкач); pact — Магия договора колдуна,
 * считается отдельно; none — не заклинатель.
 */
export type CasterKind = 'full' | 'half' | 'halfUp' | 'third' | 'pact' | 'none'

const FULL_CASTERS = new Set(['бард', 'жрец', 'друид', 'чародей', 'волшебник'])
const HALF_CASTERS = new Set(['паладин', 'следопыт'])
const HALF_UP_CASTERS = new Set(['изобретатель', 'артефактор'])

export function casterKind(
  className: string,
  edition: Edition,
  classIsCaster: boolean,
  subclassIsCaster = false,
): CasterKind {
  const k = classKey(className)
  if (FULL_CASTERS.has(k)) return 'full'
  if (HALF_CASTERS.has(k)) return edition === '2024' ? 'halfUp' : 'half'
  if (HALF_UP_CASTERS.has(k)) return 'halfUp'
  if (k === 'колдун') return 'pact'
  // воин/плут становятся заклинателями «на треть» только с магическим подклассом
  if (!classIsCaster && subclassIsCaster) return 'third'
  return 'none'
}

export function casterLevelOf(kind: CasterKind, classLevel: number): number {
  switch (kind) {
    case 'full':
      return classLevel
    case 'half':
      return Math.floor(classLevel / 2)
    case 'halfUp':
      return Math.ceil(classLevel / 2)
    case 'third':
      return Math.floor(classLevel / 3)
    default:
      return 0
  }
}

/** Таблица «Мультиклассовый заклинатель»: ячейки 1–9 кругов по уровню заклинателя. */
const MULTICLASS_SLOTS: number[][] = [
  [],
  [2],
  [3],
  [4, 2],
  [4, 3],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
]

/** Ячейки по кругам (индекс 0 — 1-й круг) для уровня мультиклассового заклинателя. */
export function multiclassSlots(casterLevel: number): number[] {
  const lvl = Math.max(0, Math.min(20, Math.floor(casterLevel)))
  return MULTICLASS_SLOTS[lvl] ?? []
}

/* ---------- Общее ---------- */

export const MAX_CHARACTER_LEVEL = 20

/** Бонус мастерства зависит от ОБЩЕГО уровня персонажа, а не от уровня в классе. */
export function proficiencyBonus(characterLevel: number): number {
  return 2 + Math.floor((Math.max(1, characterLevel) - 1) / 4)
}

/** Среднее значение кости хитов, округлённое вверх (к10 → 6). */
export function hitDieAverage(die: number): number {
  return Math.floor(die / 2) + 1
}
