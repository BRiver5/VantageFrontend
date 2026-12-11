/**
 * Данные для выбора ассетов (лента в доке «Объекты» и большой каталог): объекты биома и их группы,
 * разделы библиотеки, постраничный поиск по библиотеке и подборки «по атмосфере» — наборы запросов
 * (таверна: столы, стулья, бочки…), из которых собирается сцена.
 */
import { Beer, BookOpen, Church, Flame, Gem, Ghost, Hammer, Skull, Store, Tent, Trees, Waves } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { searchAssets, type Asset, type AssetCategory } from '../maps/assets'
import type { BiomeAsset, BiomeSet } from '../scene/biome'
import { matches, parseQuery, serverTerms, type Term } from './assetSearch'
import type { Pick } from './pick'

/** группа по имени файла: «objects/rock_stone_03» → «rock stone» */
export const groupOf = (key: string) =>
  (key.split('/').pop() ?? key)
    .replace(/[_-]?\d+[a-z]?$/i, '')
    .replace(/_/g, ' ')
    .trim() || 'прочее'

export const GROUP_RU: Record<string, string> = {
  bush: 'Кусты',
  trees: 'Деревья',
  tree: 'Деревья',
  'dead tree': 'Сухие деревья',
  'tree shadow': 'Тени деревьев',
  fern: 'Папоротники',
  grass: 'Трава',
  plant: 'Растения',
  'rock stone': 'Камни',
  rock: 'Камни',
  'crop carrots': 'Грядки',
  flower: 'Цветы',
  flowers: 'Цветы',
  mushroom: 'Грибы',
  log: 'Брёвна',
  stump: 'Пни',
}

export const groupLabel = (g: string) => GROUP_RU[g] ?? g

/** Раздел библиотеки: первая часть категории («Мебель / Столы» → «Мебель»), подразделы — вторая */
export type LibSection = { id: string; count: number; subs: { id: string; count: number }[] }

/** разделы, которые на карте нужнее, — первыми; «Разное» (свалка наборов биомов) — в конце */
const FIRST = ['Мебель', 'Освещение', 'Камни', 'Обломки', 'Постройки', 'Сокровища', 'Кухня и еда', 'Растения', 'Вода', 'Лагерь', 'Статуи', 'Двери и окна']

export function librarySections(cats: readonly AssetCategory[]): LibSection[] {
  const by = new Map<string, Map<string, number>>()
  for (const c of cats) {
    const [top, sub = ''] = c.category.split(' / ')
    if (!top) continue
    const m = by.get(top) ?? new Map<string, number>()
    m.set(sub, (m.get(sub) ?? 0) + c.count)
    by.set(top, m)
  }
  const rank = (id: string) => (id === 'Разное' ? 1e6 : FIRST.includes(id) ? FIRST.indexOf(id) : 100)
  return [...by.entries()]
    .map(([id, m]) => ({
      id,
      count: [...m.values()].reduce((a, b) => a + b, 0),
      subs: [...m.entries()]
        .filter(([k]) => k)
        .map(([k, n]) => ({ id: k, count: n }))
        .sort((a, b) => b.count - a.count),
    }))
    .sort((a, b) => rank(a.id) - rank(b.id) || b.count - a.count)
}

export type BiomeObj = [key: string, asset: BiomeAsset]

/** объекты набора биома (декор из objects/), по имени */
export function biomeObjects(biome: BiomeSet | null): BiomeObj[] {
  return Object.entries(biome?.assets ?? {})
    .filter(([k, a]) => a.kind === 'decor' && k.startsWith('objects/'))
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
}

export const biomeText = ([k, a]: BiomeObj) => `${k} ${groupLabel(groupOf(k))} ${a.title.ru ?? ''} ${a.title.en ?? ''} ${a.category ?? ''}`
export const libText = (a: Asset) => `${a.title.ru ?? ''} ${a.title.en ?? ''} ${a.tags.join(' ')} ${a.category}`
export const biomePick = ([key, asset]: BiomeObj): Pick => ({ from: 'biome', key, asset })
export const libPick = (asset: Asset): Pick => ({ from: 'library', asset })

const PAGE = 120
/** сколько находок набрать, прежде чем ждать прокрутки (запрос из нескольких слов фильтруется здесь) */
const ENOUGH = 40

type Cursor = { term: string; offset: number; more: boolean }

/**
 * Библиотека постранично: по запросу (сервер ищет одну подстроку — главное слово и его переводы
 * отдельными запросами, остальные слова фильтруются здесь) и/или префиксу категории.
 */
export function useLibrary(q: string, category: string | undefined, enabled: boolean) {
  const [items, setItems] = useState<Asset[]>([])
  const [busy, setBusy] = useState(false)
  const [more, setMore] = useState(false)
  const req = useRef(0)
  const cursors = useRef<Cursor[]>([])
  const have = useRef<Asset[]>([])
  const terms = useMemo(() => parseQuery(q), [q])

  const load = useCallback(
    async (reset: boolean) => {
      const n = ++req.current
      const searching = terms.length > 0
      if (reset) cursors.current = (searching ? serverTerms(terms) : ['']).map((term) => ({ term, offset: 0, more: true }))
      let got = reset ? [] : have.current
      const before = got.length
      const seen = new Set(got.map((a) => a.id))
      setBusy(true)
      try {
        for (let round = 0; round < 5; round++) {
          const live = cursors.current.filter((c) => c.more)
          if (!live.length) break
          const pages = await Promise.all(live.map((c) => searchAssets({ kind: 'decor', q: c.term || undefined, category, limit: PAGE, offset: c.offset })))
          if (n !== req.current) return
          const fresh: Asset[] = []
          pages.forEach((r, i) => {
            const c = live[i]
            c.offset += r.items.length
            c.more = r.items.length > 0 && c.offset < r.total
            for (const a of r.items) {
              if (seen.has(a.id) || (searching && !matches(libText(a), terms))) continue
              seen.add(a.id)
              fresh.push(a)
            }
          })
          got = [...got, ...fresh]
          if (!searching || got.length - before >= ENOUGH) break
        }
        have.current = got
        setItems(got)
        setMore(cursors.current.some((c) => c.more))
      } catch {
        /* сеть — оставляем, что было */
      } finally {
        if (n === req.current) setBusy(false)
      }
    },
    [terms, category],
  )

  useEffect(() => {
    if (!enabled) return
    const t = setTimeout(() => void load(true), terms.length ? 250 : 0)
    return () => clearTimeout(t)
  }, [enabled, load, terms.length])

  const loadMore = useCallback(() => {
    if (!busy && more) void load(false)
  }, [busy, more, load])

  return { items, busy, more, loadMore, terms }
}

/** находки биома по словам запроса */
export const biomeHits = (objs: readonly BiomeObj[], terms: readonly Term[]) => objs.filter((o) => matches(biomeText(o), terms))

/** Подборка «по атмосфере»: что обычно стоит в таком месте — группы-запросы */
export type Vibe = { id: string; label: string; icon: typeof Trees; groups: { label: string; q: string }[] }

export const VIBES: Vibe[] = [
  {
    id: 'forest',
    label: 'Лес',
    icon: Trees,
    groups: [
      { label: 'Деревья', q: 'дерево' },
      { label: 'Кусты', q: 'куст' },
      { label: 'Пни и брёвна', q: 'пень' },
      { label: 'Брёвна', q: 'бревно' },
      { label: 'Камни', q: 'камень' },
      { label: 'Грибы', q: 'гриб' },
      { label: 'Цветы и травы', q: 'цветок' },
      { label: 'Папоротники', q: 'папоротник' },
    ],
  },
  {
    id: 'tavern',
    label: 'Таверна',
    icon: Beer,
    groups: [
      { label: 'Столы', q: 'стол' },
      { label: 'Стулья', q: 'стул' },
      { label: 'Скамьи', q: 'скамья' },
      { label: 'Бочки', q: 'бочка' },
      { label: 'Посуда', q: 'кружка' },
      { label: 'Очаг', q: 'камин' },
      { label: 'Свечи и лампы', q: 'свеча' },
      { label: 'Кровати', q: 'кровать' },
    ],
  },
  {
    id: 'dungeon',
    label: 'Подземелье',
    icon: Skull,
    groups: [
      { label: 'Кости', q: 'кости' },
      { label: 'Черепа', q: 'череп' },
      { label: 'Клетки и цепи', q: 'клетка' },
      { label: 'Цепи', q: 'цепь' },
      { label: 'Факелы', q: 'факел' },
      { label: 'Сундуки', q: 'сундук' },
      { label: 'Обломки', q: 'обломки' },
      { label: 'Паутина', q: 'паутина' },
    ],
  },
  {
    id: 'camp',
    label: 'Лагерь',
    icon: Tent,
    groups: [
      { label: 'Палатки', q: 'палатка' },
      { label: 'Костры', q: 'костёр' },
      { label: 'Мешки', q: 'мешок' },
      { label: 'Ящики', q: 'ящик' },
      { label: 'Брёвна', q: 'бревно' },
      { label: 'Телеги', q: 'телега' },
      { label: 'Оружие', q: 'оружие' },
    ],
  },
  {
    id: 'temple',
    label: 'Храм',
    icon: Church,
    groups: [
      { label: 'Алтари', q: 'алтарь' },
      { label: 'Статуи', q: 'статуя' },
      { label: 'Колонны', q: 'колонна' },
      { label: 'Свечи', q: 'свеча' },
      { label: 'Ковры', q: 'ковёр' },
      { label: 'Знамёна', q: 'флаг' },
      { label: 'Книги', q: 'книга' },
    ],
  },
  {
    id: 'graveyard',
    label: 'Кладбище',
    icon: Ghost,
    groups: [
      { label: 'Могилы', q: 'могила' },
      { label: 'Гробы', q: 'гроб' },
      { label: 'Черепа и кости', q: 'череп' },
      { label: 'Сухие деревья', q: 'сухое дерево' },
      { label: 'Фонари', q: 'фонарь' },
      { label: 'Ограды', q: 'забор' },
    ],
  },
  {
    id: 'village',
    label: 'Деревня',
    icon: Store,
    groups: [
      { label: 'Колодцы', q: 'колодец' },
      { label: 'Заборы', q: 'забор' },
      { label: 'Телеги', q: 'телега' },
      { label: 'Прилавки', q: 'прилавок' },
      { label: 'Бочки', q: 'бочка' },
      { label: 'Ящики', q: 'ящик' },
      { label: 'Сено', q: 'сено' },
    ],
  },
  {
    id: 'treasure',
    label: 'Сокровищница',
    icon: Gem,
    groups: [
      { label: 'Золото', q: 'золото' },
      { label: 'Сундуки', q: 'сундук' },
      { label: 'Кристаллы', q: 'кристалл' },
      { label: 'Оружие', q: 'меч' },
      { label: 'Щиты', q: 'щит' },
      { label: 'Зелья', q: 'зелье' },
    ],
  },
  {
    id: 'workshop',
    label: 'Мастерская',
    icon: Hammer,
    groups: [
      { label: 'Наковальни', q: 'наковальня' },
      { label: 'Верстаки', q: 'верстак' },
      { label: 'Инструменты', q: 'инструмент' },
      { label: 'Котлы', q: 'котёл' },
      { label: 'Ящики', q: 'ящик' },
    ],
  },
  {
    id: 'library',
    label: 'Кабинет мага',
    icon: BookOpen,
    groups: [
      { label: 'Книги', q: 'книга' },
      { label: 'Полки', q: 'полка' },
      { label: 'Свитки', q: 'свиток' },
      { label: 'Зелья', q: 'зелье' },
      { label: 'Свечи', q: 'свеча' },
      { label: 'Кристаллы', q: 'кристалл' },
    ],
  },
  {
    id: 'shore',
    label: 'Берег',
    icon: Waves,
    groups: [
      { label: 'Лодки', q: 'лодка' },
      { label: 'Причалы', q: 'причал' },
      { label: 'Тростник', q: 'тростник' },
      { label: 'Камни', q: 'камень' },
      { label: 'Бочки', q: 'бочка' },
    ],
  },
  {
    id: 'fire',
    label: 'Свет и огонь',
    icon: Flame,
    groups: [
      { label: 'Факелы', q: 'факел' },
      { label: 'Фонари', q: 'фонарь' },
      { label: 'Свечи', q: 'свеча' },
      { label: 'Костры', q: 'костёр' },
      { label: 'Жаровни', q: 'жаровня' },
    ],
  },
]

export type VibeGroup = { label: string; picks: Pick[] }

const VIBE_LIMIT = 36
const vibeCache = new Map<string, Promise<VibeGroup[]>>()

/** Подборка: по каждой группе — объекты биома и библиотеки, пустые группы опущены; кэш на сеанс */
export function loadVibe(v: Vibe, objs: readonly BiomeObj[], biomeId: string | undefined): Promise<VibeGroup[]> {
  const key = `${v.id}:${biomeId ?? ''}`
  let p = vibeCache.get(key)
  if (!p) {
    p = Promise.all(
      v.groups.map(async (g) => {
        const terms = parseQuery(g.q)
        const fromBiome = biomeHits(objs, terms).map(biomePick)
        const pages = await Promise.all(
          serverTerms(terms).map((t) => searchAssets({ kind: 'decor', q: t, limit: VIBE_LIMIT }).catch(() => ({ total: 0, items: [] as Asset[] }))),
        )
        const ids = new Set(objs.map(([, a]) => a.id))
        const lib: Pick[] = []
        for (const r of pages)
          for (const a of r.items) {
            if (ids.has(a.id) || !matches(libText(a), terms)) continue
            ids.add(a.id)
            lib.push(libPick(a))
          }
        return { label: g.label, picks: [...fromBiome, ...lib] }
      }),
    ).then((gs) => gs.filter((g) => g.picks.length))
    p.catch(() => vibeCache.delete(key))
    vibeCache.set(key, p)
  }
  return p
}
