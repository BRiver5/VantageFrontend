/** Генераторы: адреса каталога, разделы меню и дерево «раздел → категория → подгруппа». */
import { useMemo } from 'react'
import {
  Castle,
  Church,
  Flag,
  Globe,
  Landmark,
  Leaf,
  Mountain,
  PawPrint,
  Rocket,
  ScrollText,
  Shapes,
  Swords,
  UserRound,
  Users,
  WandSparkles,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import type { NamegenCatalog, NamegenCategory } from '../../api/namegen'
import { variantsOf } from './catalogData'

/* ---------- каталог ---------- */

export const HUB = '/tools/generators'

/** Подгруппа из одной карточки — сразу её генератор, иначе — каталог на этой подгруппе */
export const groupUrl = (cat: string, g: TreeGroup) => (g.only ? `${HUB}/${g.only}` : hubUrl(cat, g.title))

/** Адрес каталога: категория (или «favs») и подгруппа живут в адресе, «Назад» возвращает туда же */
export function hubUrl(cat?: string, group?: string): string {
  const p = new URLSearchParams()
  if (cat && cat !== 'all') p.set('cat', cat)
  if (group) p.set('g', group)
  const s = p.toString()
  return s ? `${HUB}?${s}` : HUB
}

export const CAT_ICONS: Record<string, LucideIcon> = {
  races: Users,
  creatures: PawPrint,
  folklore: ScrollText,
  real: Globe,
  characters: UserRound,
  settlements: Castle,
  geography: Mountain,
  buildings: Landmark,
  groups: Flag,
  items: Swords,
  magic: WandSparkles,
  religion: Church,
  nature: Leaf,
  scifi: Rocket,
  misc: Shapes,
}

/** Общие разделы верхнего меню: 15 категорий сервера → 8 пунктов */
export const SECTIONS: { id: string; label: string; icon: LucideIcon; cats: string[] }[] = [
  { id: 'peoples', label: 'Народы', icon: Users, cats: ['races', 'real'] },
  { id: 'creatures', label: 'Существа', icon: PawPrint, cats: ['creatures'] },
  { id: 'myths', label: 'Мифы и вера', icon: ScrollText, cats: ['folklore', 'religion'] },
  { id: 'people', label: 'Люди и общества', icon: UserRound, cats: ['characters', 'groups'] },
  { id: 'places', label: 'Места', icon: Castle, cats: ['settlements', 'geography', 'buildings'] },
  { id: 'things', label: 'Предметы и магия', icon: WandSparkles, cats: ['items', 'magic'] },
  { id: 'world', label: 'Природа и быт', icon: Leaf, cats: ['nature', 'misc'] },
  { id: 'scifi', label: 'Фантастика', icon: Rocket, cats: ['scifi'] },
]

export interface TreeGroup {
  title: string
  count: number
  /** единственная карточка подгруппы — ссылка сразу на генератор */
  only?: string
}
export interface TreeCat extends NamegenCategory {
  groups: TreeGroup[]
}
export interface TreeSection {
  id: string
  label: string
  icon: LucideIcon
  cats: TreeCat[]
  count: number
}

/** Разделы → категории → подгруппы в порядке каталога; неизвестная категория попадает в последний раздел */
export function useTree(catalog: NamegenCatalog): TreeSection[] {
  return useMemo(() => {
    // считаются карточки: варианты одного генератора (окрасы драконов) — одна
    const { visible } = variantsOf(catalog)
    const cats = catalog.categories
      .map((c): TreeCat => {
        const groups = new Map<string, TreeGroup>()
        for (const g of visible) {
          if (g.category !== c.id) continue
          const t = groups.get(g.group)
          if (t) {
            t.count += 1
            t.only = undefined
          } else groups.set(g.group, { title: g.group, count: 1, only: g.id })
        }
        const list = [...groups.values()]
        return { ...c, count: list.reduce((n, x) => n + x.count, 0), groups: list }
      })
      .filter((c) => c.count)
    const known = new Set(SECTIONS.flatMap((s) => s.cats))
    const rest = cats.filter((c) => !known.has(c.id))
    return SECTIONS.map((s, i) => {
      const own = [...s.cats.flatMap((id) => cats.filter((c) => c.id === id)), ...(i === SECTIONS.length - 1 ? rest : [])]
      return { id: s.id, label: s.label, icon: s.icon, cats: own, count: own.reduce((n, c) => n + c.count, 0) }
    }).filter((s) => s.cats.length)
  }, [catalog])
}
