/** Мир Мастерской: разделы статей, дерево статей, пустая карта — общее для редактора и страницы мира */
import { BookMarked, Crown, FileText, Flag, MapPin, Sun, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { HomebrewSettingData, HomebrewWikiPage, HomebrewWorldMap, WorldCategory } from '../../api'

export const CATEGORIES: { id: WorldCategory; many: string; one: string; icon: LucideIcon; hint: string }[] = [
  { id: 'place', many: 'Места', one: 'Место', icon: MapPin, hint: 'Регион, город, подземелье' },
  { id: 'people', many: 'Народы', one: 'Народ', icon: Users, hint: 'Расы, племена, культуры' },
  { id: 'faction', many: 'Фракции', one: 'Фракция', icon: Flag, hint: 'Гильдии, ордены, государства' },
  { id: 'character', many: 'Персонажи', one: 'Персонаж', icon: Crown, hint: 'Правители, злодеи, герои' },
  { id: 'deity', many: 'Божества', one: 'Божество', icon: Sun, hint: 'Боги, покровители, культы' },
  { id: 'lore', many: 'История и лор', one: 'Статья лора', icon: BookMarked, hint: 'Легенды, магия, обычаи' },
  { id: 'other', many: 'Прочее', one: 'Статья', icon: FileText, hint: '' },
]

/** Генератор названий статьи по разделу (серверный /namegen): пример в поле и 🎲 */
export const CATEGORY_NAMEGEN: Partial<Record<WorldCategory, string>> = {
  place: 'settlements-city',
  people: 'groups-tribe',
  faction: 'groups-knightly-order',
  character: 'characters-fantasy-name',
  deity: 'religion-god-full',
  lore: 'misc-ballad',
}

/** Генераторы названия мира и эпох */
export const WORLD_NAMEGEN = 'geography-world'
export const ERA_NAMEGEN = 'misc-era'
export const CATEGORY = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<WorldCategory, (typeof CATEGORIES)[number]>

export const categoryOf = (p: HomebrewWikiPage): WorldCategory => p.category ?? 'other'

export function emptyMap(): HomebrewWorldMap {
  return { width: 2048, height: 1440, layers: [], image: null, style: 'painted', seed: Math.floor(Math.random() * 1e6) + 1, roughness: 0.5, pins: [], labels: [], lines: [] }
}

/** Карта мира с учётом старого поля map_image (загруженная картинка до появления редактора карт) */
export function worldMap(d: HomebrewSettingData): HomebrewWorldMap | null {
  if (d.map) return { ...emptyMap(), ...d.map }
  if (d.map_image) return { ...emptyMap(), image: d.map_image }
  return null
}

export interface TreeNode {
  page: HomebrewWikiPage
  depth: number
}

/** Статьи раздела деревом: сначала корни, под каждой — вложенные (город под регионом) */
export function categoryTree(pages: HomebrewWikiPage[], cat: WorldCategory): TreeNode[] {
  const inCat = pages.filter((p) => categoryOf(p) === cat)
  const ids = new Set(pages.map((p) => p.id))
  const children = new Map<string, HomebrewWikiPage[]>()
  const roots: HomebrewWikiPage[] = []
  for (const p of inCat) {
    // родитель из другого раздела или удалённый — статья остаётся корнем своего раздела
    const parent = p.parent_id && ids.has(p.parent_id) && p.parent_id !== p.id ? pages.find((x) => x.id === p.parent_id) : null
    if (parent && categoryOf(parent) === cat) children.set(parent.id, [...(children.get(parent.id) ?? []), p])
    else roots.push(p)
  }
  const out: TreeNode[] = []
  const seen = new Set<string>()
  const walk = (p: HomebrewWikiPage, depth: number) => {
    if (seen.has(p.id)) return
    seen.add(p.id)
    out.push({ page: p, depth })
    for (const c of children.get(p.id) ?? []) walk(c, depth + 1)
  }
  for (const r of roots) walk(r, 0)
  // циклы (А в Б, Б в А) — всё, что не обошли, показываем корнями
  for (const p of inCat) if (!seen.has(p.id)) walk(p, 0)
  return out
}

/** Цепочка родителей статьи: «Аэрум › Нижний порт» */
export function breadcrumbs(pages: HomebrewWikiPage[], page: HomebrewWikiPage): HomebrewWikiPage[] {
  const out: HomebrewWikiPage[] = []
  let cur = page.parent_id ? pages.find((p) => p.id === page.parent_id) : undefined
  while (cur && !out.includes(cur) && cur.id !== page.id) {
    out.unshift(cur)
    cur = cur.parent_id ? pages.find((p) => p.id === cur!.parent_id) : undefined
  }
  return out
}

/** Год с летоисчислением: «312 ЛП», «−40 ЛП» */
export const yearLabel = (year: number, era: string | null | undefined) => `${year < 0 ? `−${-year}` : year}${era ? ` ${era}` : ''}`
