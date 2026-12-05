/**
 * Каталог генераторов: все определения из catalog/*.ts и запуск с полом, количеством и фамилией.
 */
import { CATEGORIES, isBlocked, isGendered, runRecipe, type CategoryId, type Ctx, type GeneratorDef, type Generated, type Rng, type Sex } from './engine'
import races from './catalog/races'
import creatures from './catalog/creatures'
import folklore from './catalog/folklore'
import real from './catalog/real'
import characters from './catalog/characters'
import settlements from './catalog/settlements'
import geography from './catalog/geography'
import buildings from './catalog/buildings'
import groups from './catalog/groups'
import items from './catalog/items'
import magic from './catalog/magic'
import religion from './catalog/religion'
import nature from './catalog/nature'
import scifi from './catalog/scifi'
import misc from './catalog/misc'

export * from './engine'

export const ALL_GENERATORS: GeneratorDef[] = [
  ...races,
  ...creatures,
  ...folklore,
  ...real,
  ...characters,
  ...settlements,
  ...geography,
  ...buildings,
  ...groups,
  ...items,
  ...magic,
  ...religion,
  ...nature,
  ...scifi,
  ...misc,
]

export const GENERATOR_BY_ID = new Map(ALL_GENERATORS.map((g) => [g.id, g]))

export function generatorsIn(category: CategoryId): GeneratorDef[] {
  return ALL_GENERATORS.filter((g) => g.category === category)
}

export const categoryLabel = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)?.label ?? id

export type GenderChoice = Sex | 'any'

export interface GenerateOptions {
  count?: number
  gender?: GenderChoice
  /** добавить фамилию / клан / прозвище, если у генератора они есть */
  family?: boolean
  rng?: Rng
}

const MAX_DEPTH = 4

/** Один результат генератора (для ссылок {@id} и для списка) */
function one(def: GeneratorDef, sex: Sex, family: boolean, rng: Rng, depth: number): string {
  const call = (id: string, s: Sex): string => {
    const other = GENERATOR_BY_ID.get(id)
    if (!other || depth >= MAX_DEPTH) return ''
    return one(other, isGendered(other) ? s : s, false, rng, depth + 1)
  }
  const base: Ctx = { rng, sex, call }
  const name = runRecipe(def.recipe, base)
  if (!family || !def.family) return name
  return runRecipe(def.family.recipe, { ...base, name: () => name })
}

/** Поиск по названию, описанию, группе и тегам (без регистра, ё = е) */
export function searchGenerators(query: string): GeneratorDef[] {
  const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е')
  const words = norm(query).split(/\s+/).filter(Boolean)
  if (!words.length) return ALL_GENERATORS
  return ALL_GENERATORS.filter((g) => {
    const hay = norm([g.title, g.description, g.group ?? '', ...(g.tags ?? [])].join(' '))
    return words.every((w) => hay.includes(w))
  })
}

/** count разных результатов; повторы и неудачные сочетания отбрасываются */
export function generate(def: GeneratorDef, opts: GenerateOptions = {}): Generated[] {
  const rng = opts.rng ?? Math.random
  const count = opts.count ?? 10
  const gendered = isGendered(def)
  const out: Generated[] = []
  const seen = new Set<string>()
  for (let i = 0; i < count * 12 && out.length < count; i++) {
    const sex: Sex = !gendered ? 'm' : opts.gender === 'm' || opts.gender === 'f' ? opts.gender : rng() < 0.5 ? 'm' : 'f'
    const text = one(def, sex, !!opts.family, rng, 0).trim()
    if (!text || seen.has(text) || isBlocked(text)) continue
    seen.add(text)
    out.push(gendered ? { text, sex } : { text })
  }
  return out
}
