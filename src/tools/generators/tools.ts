/**
 * Генераторы: 844 генератора сервера → два десятка инструментов. Инструмент — строка списка слева («Имена»,
 * «Таверна», «Существо»); серверные генераторы внутри него — настройки: вид (Дракон) и вариант (Красный).
 * Готовый набор (таверна с хозяином и меню) и названия того же рода — один инструмент с двумя режимами.
 */
import type { GeneratorMeta, NamegenCatalog, SetMeta } from '../../api/namegen'

export const HUB = '/tools/generators'
export const genHref = (id: string) => `${HUB}/${encodeURIComponent(id)}`

/** Вариант вида: окрас дракона, ремесло лавки; group — подзаголовок в списке (край света) */
export interface Variant {
  id: string
  label: string
  group?: string
}

/** Вид: первая настройка инструмента; вариантов больше одного — появляется вторая */
export interface Kind {
  id: string
  label: string
  group: string
  /** подпись второй настройки: «Окрас», «Ветвь» */
  variantLabel: string
  variants: Variant[]
}

export interface Tool {
  id: string
  label: string
  section: string
  /** картина раздела: ключ в /namegen/art */
  art: string
  set?: SetMeta
  /** подпись первой настройки */
  kindLabel: string
  kinds: Kind[]
  /** подписи режимов, когда есть и набор, и названия */
  modes: [string, string]
}

export interface Place {
  tool: Tool
  /** набор целиком; иначе — названия генератора gen */
  set?: SetMeta
  gen?: GeneratorMeta
  kind?: Kind
}

interface ToolDef {
  id: string
  label: string
  section: string
  art?: string
  set?: string
  kindLabel?: string
  modes?: [string, string]
  /** «категория», «категория/подгруппа» или «#генератор»; точное побеждает общее */
  takes: string[]
  /** вид — подгруппа сервера, генератор — вариант: мифология → бог, герой, чудовище */
  byGroup?: string
}

const DEFS: ToolDef[] = [
  { id: 'npc', label: 'НИП', section: 'Люди', set: 'npc', takes: [] },
  { id: 'names', art: 'races', label: 'Имена', section: 'Люди', kindLabel: 'Народ', takes: ['races', 'real'] },
  { id: 'roles', art: 'characters', label: 'Имена по занятию', section: 'Люди', kindLabel: 'Занятие', takes: ['characters'] },
  { id: 'groups', label: 'Организация', section: 'Люди', set: 'gang', takes: ['groups'] },

  { id: 'settlement', label: 'Поселение', section: 'Места', set: 'settlement', takes: ['settlements'] },
  {
    id: 'tavern',
    label: 'Таверна',
    section: 'Места',
    set: 'tavern',
    takes: ['#buildings-tavern', '#buildings-inn', '#buildings-pub', '#buildings-ship-tavern'],
  },
  { id: 'shop', label: 'Лавка', section: 'Места', set: 'shop', takes: ['buildings/Лавки и хозяйство'] },
  { id: 'building', art: 'buildings', label: 'Здание', section: 'Места', takes: ['buildings', '#buildings-mill', '#buildings-farm', '#buildings-mine'] },
  { id: 'land', art: 'geography', label: 'Местность', section: 'Места', takes: ['geography'] },

  { id: 'hook', label: 'Зацепка', section: 'Приключение', set: 'hook', modes: ['Целиком', 'Слухи'], takes: ['#misc-rumor'] },
  { id: 'item', art: 'items', label: 'Предмет', section: 'Приключение', takes: ['items'] },
  { id: 'magic', label: 'Магия', section: 'Приключение', takes: ['magic'] },
  { id: 'ship', label: 'Корабль', section: 'Приключение', set: 'ship', takes: ['#items-ship', '#misc-ship'] },

  { id: 'creature', art: 'creatures', label: 'Существо', section: 'Мир', kindLabel: 'Кто', takes: ['creatures'] },
  { id: 'faith', art: 'religion', label: 'Боги и вера', section: 'Мир', takes: ['religion'] },
  { id: 'myth', art: 'folklore', label: 'Мифы', section: 'Мир', kindLabel: 'Чьи', byGroup: 'Кто или что', takes: ['folklore'] },
  { id: 'nature', label: 'Природа', section: 'Мир', takes: ['nature'] },
  { id: 'life', art: 'misc', label: 'Быт и культура', section: 'Мир', takes: ['misc'] },
  { id: 'scifi', label: 'Фантастика', section: 'Мир', takes: ['scifi'] },
]
/** Сюда попадает то, чего список выше ещё не знает (новая категория на сервере) */
const REST = 'life'

/** Реальные народы на сервере — своя категория; здесь это варианты «Людей», по краям света */
const HUMAN_SET = 'human'
const REAL_CAT = 'real'

function kindsOf(def: ToolDef, own: GeneratorMeta[], catalog: NamegenCatalog): Kind[] {
  const sets = def.byGroup ? [] : (catalog.variants ?? [])
  const setOf = new Map(sets.flatMap((v) => v.members.map((m) => [m.id, v] as const)))
  const hasHuman = sets.some((v) => v.id === HUMAN_SET)
  const real = own.filter((g) => g.category === REAL_CAT)
  const mine = new Set(own.map((g) => g.id))
  const kinds = new Map<string, Kind>()
  for (const g of own) {
    if (def.byGroup) {
      const kind = kinds.get(g.group) ?? { id: g.group, label: g.group, group: '', variantLabel: def.byGroup, variants: [] }
      kind.variants.push({ id: g.id, label: g.title })
      kinds.set(g.group, kind)
      continue
    }
    const set = setOf.get(g.id)
    if (g.category === REAL_CAT && hasHuman && !set) continue
    if (!set) {
      kinds.set(g.id, { id: g.id, label: g.title, group: g.group, variantLabel: '', variants: [{ id: g.id, label: g.title }] })
      continue
    }
    if (kinds.has(set.id)) continue
    const variants: Variant[] = set.members.filter((m) => mine.has(m.id))
    kinds.set(set.id, {
      id: set.id,
      label: set.title,
      group: g.group,
      variantLabel: set.label,
      variants:
        set.id === HUMAN_SET && real.length
          ? [...variants.map((m) => ({ ...m, group: 'Фэнтези' })), ...real.map((r) => ({ id: r.id, label: r.title, group: r.group }))]
          : variants,
    })
  }
  // подгруппы — подряд, в порядке первого появления: в списке у каждой один заголовок
  const list = [...kinds.values()]
  const order = [...new Set(list.map((k) => k.group))]
  return order.flatMap((group) => list.filter((k) => k.group === group))
}

const cache = new WeakMap<NamegenCatalog, Tool[]>()

export function toolsOf(catalog: NamegenCatalog): Tool[] {
  const hit = cache.get(catalog)
  if (hit) return hit
  const takenBy = new Map(DEFS.flatMap((d) => d.takes.map((t) => [t, d.id] as const)))
  const own = new Map<string, GeneratorMeta[]>(DEFS.map((d) => [d.id, []]))
  for (const g of catalog.generators) {
    const id = takenBy.get(`#${g.id}`) ?? takenBy.get(`${g.category}/${g.group}`) ?? takenBy.get(g.category) ?? REST
    own.get(id)?.push(g)
  }
  const tools = DEFS.map((d): Tool => ({
    id: d.id,
    label: d.label,
    section: d.section,
    art: d.art ?? d.set ?? d.id,
    set: catalog.sets.find((s) => s.id === d.set),
    kindLabel: d.kindLabel ?? 'Вид',
    kinds: kindsOf(d, own.get(d.id) ?? [], catalog),
    modes: d.modes ?? ['Целиком', 'Названия'],
  })).filter((t) => t.set || t.kinds.length)
  // набор, которого список не знает, — отдельной строкой
  const known = new Set(tools.map((t) => t.set?.id))
  for (const set of catalog.sets)
    if (!known.has(set.id))
      tools.push({ id: set.id, label: set.title, section: 'Приключение', art: set.id, set, kindLabel: 'Вид', kinds: [], modes: ['Целиком', 'Названия'] })
  cache.set(catalog, tools)
  return tools
}

export const firstName = (tool: Tool): string | undefined => tool.kinds[0]?.variants[0]?.id
/** С чего инструмент открывается в первый раз */
export const startOf = (tool: Tool): string => tool.set?.id ?? firstName(tool) ?? tool.id

/** Адрес (/tools/generators/:id) — id набора или генератора; какой это инструмент и какие у него настройки */
export function placeOf(catalog: NamegenCatalog, id: string): Place | null {
  for (const tool of toolsOf(catalog)) {
    if (tool.set?.id === id) return { tool, set: tool.set }
    const kind = tool.kinds.find((k) => k.variants.some((v) => v.id === id))
    if (kind) return { tool, kind, gen: catalog.generators.find((g) => g.id === id) }
  }
  return null
}

/** Адрес старого каталога (?cat=items&g=Артефакты) — первый генератор этого раздела */
export function fromOldCatalog(catalog: NamegenCatalog, cat: string, group: string | null): string | undefined {
  const own = catalog.generators.filter((g) => g.category === cat)
  return (own.find((g) => g.group === group) ?? own[0])?.id
}

/** Инструменты, чьё название начинается с запроса: сервер ищет только по генераторам */
export function toolsLike(tools: Tool[], query: string): Tool[] {
  const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е')
  const q = norm(query.trim())
  return q
    ? tools.filter((t) =>
        norm(t.label)
          .split(' ')
          .some((w) => w.startsWith(q)),
      )
    : []
}
