/** Генераторы: каталог от сервера — иконки наборов, варианты одного генератора, подписи карточек. */
import { Beer, Compass, House, Ship, Skull, Sparkles, Store, UserRound } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import type { GeneratorMeta, NamegenCatalog, SetMeta, VariantSet } from '../../api/namegen'

export type Preset = SetMeta & { icon: LucideIcon }

export const SET_ICONS: Record<string, LucideIcon> = { npc: UserRound, tavern: Beer, shop: Store, settlement: House, gang: Skull, hook: Compass, ship: Ship }

/** Готовые наборы со своей страницей — сервер присылает их в каталоге */
export const presetsOf = (catalog: NamegenCatalog | null): Preset[] => (catalog?.sets ?? []).map((s) => ({ ...s, icon: SET_ICONS[s.id] ?? Sparkles }))

/* ---------- варианты одного генератора ---------- */

/** Вариант набора; group — подзаголовок в списке вариантов (у людей — край света) */
export interface VMember {
  id: string
  label: string
  group?: string
}
export type VSet = Omit<VariantSet, 'members'> & { members: VMember[] }

export interface Variants {
  setOf: (g: GeneratorMeta) => VSet | undefined
  /** не главный в своём наборе: в каталоге отдельной карточкой не показывается */
  hidden: (g: GeneratorMeta) => boolean
  /** главный генератор набора — по нему крошки и «похожие» */
  headOf: (g: GeneratorMeta) => GeneratorMeta
  /** генераторы, которые видны карточками */
  visible: GeneratorMeta[]
}

export const variantsCache = new WeakMap<NamegenCatalog, Variants>()

/** Реальные народы на сервере — своя категория; здесь это края генератора «Люди», как северяне и южане */
export const HUMAN_SET = 'human'
export const REAL_CAT = 'real'

export function withRealPeoples(catalog: NamegenCatalog, sets: VSet[]): VSet[] {
  const real = catalog.generators.filter((g) => g.category === REAL_CAT)
  if (!real.length || !sets.some((v) => v.id === HUMAN_SET)) return sets
  return sets.map((v) =>
    v.id === HUMAN_SET
      ? { ...v, members: [...v.members.map((m) => ({ ...m, group: 'Фэнтези' })), ...real.map((g) => ({ id: g.id, label: g.title, group: g.group }))] }
      : v,
  )
}

/** Подгруппа и есть генератор: «Славянские мифы» — один, бог, леший и богатырь — его варианты.
 *  Кроме народов: там генератор — сам народ (люди, эльфы), а края и ветви — его варианты */
export const OWN_SETS_ONLY = new Set(['races', REAL_CAT])
export const GROUP_SET = 'group:'
export const isGroupSet = (v: VSet | undefined) => !!v?.id.startsWith(GROUP_SET)

export function groupSets(catalog: NamegenCatalog, own: VSet[]): VSet[] {
  // генератор из набора сервера (красный дракон) — под заголовком своего набора («Дракон»)
  const inSet = new Map<string, { set: VSet; label: string }>()
  for (const v of own) for (const m of v.members) inSet.set(m.id, { set: v, label: m.label })
  const groups = new Map<string, { category: string; title: string; list: GeneratorMeta[] }>()
  for (const g of catalog.generators) {
    if (OWN_SETS_ONLY.has(g.category) || !g.group) continue
    const key = `${g.category}/${g.group}`
    const entry = groups.get(key) ?? { category: g.category, title: g.group, list: [] }
    entry.list.push(g)
    groups.set(key, entry)
  }
  return [...groups.values()]
    .filter((x) => x.list.length > 1)
    .map((x) => ({
      id: `${GROUP_SET}${x.category}/${x.title}`,
      title: x.title,
      label: 'Вид',
      description: '',
      members: x.list.map((g) => {
        const own = inSet.get(g.id)
        return own ? { id: g.id, label: own.label, group: own.set.title } : { id: g.id, label: g.title }
      }),
    }))
}

/** Окрасы драконов, ветви эльфов, народы мира, виды славянских мифов: в каталоге — одна карточка, на странице генератора — список вариантов */
export function variantsOf(catalog: NamegenCatalog): Variants {
  const hit = variantsCache.get(catalog)
  if (hit) return hit
  const own = withRealPeoples(catalog, catalog.variants ?? [])
  // наборы подгрупп идут последними — у генератора побеждает набор подгруппы
  const sets = [...own, ...groupSets(catalog, own)]
  const memberOf = new Map<string, VSet>()
  for (const v of sets) for (const m of v.members) memberOf.set(m.id, v)
  const byId = new Map(catalog.generators.map((g) => [g.id, g]))
  const setOf = (g: GeneratorMeta) => memberOf.get(g.id)
  const hidden = (g: GeneratorMeta) => {
    const v = setOf(g)
    return !!v && v.members[0]?.id !== g.id
  }
  const headOf = (g: GeneratorMeta) => {
    const head = setOf(g)?.members[0]?.id
    return (head && byId.get(head)) || g
  }
  const out = { setOf, hidden, headOf, visible: catalog.generators.filter((g) => !hidden(g)) }
  variantsCache.set(catalog, out)
  return out
}

/** Как показать генератор карточкой: главный в наборе — под именем набора и с числом вариантов */
export function cardOf(catalog: NamegenCatalog, g: GeneratorMeta): { title: string; description: string; variants?: number } {
  const v = variantsOf(catalog).setOf(g)
  if (!v || v.members[0]?.id !== g.id) return { title: g.title, description: g.description }
  return { title: v.title, description: v.description || g.description, variants: v.members.length }
}
