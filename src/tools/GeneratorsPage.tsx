/**
 * Генераторы для мастера: каталог из сотен генераторов имён и названий, плюс готовые наборы
 * «НИП» и «Таверна». Всё генерирует сервер (/api/namegen) — здесь только показ.
 * Избранное — общее для сайта (в аккаунте), недавние и «Мой список имён» — в браузере.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import { Link, useLocation, useNavigate, useNavigationType, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Beer,
  Bookmark,
  Castle,
  Check,
  ChevronDown,
  ChevronRight,
  Church,
  Compass,
  Copy,
  Dices,
  Flag,
  Globe,
  History,
  House,
  Landmark,
  LayoutGrid,
  Leaf,
  Link2,
  Loader2,
  Mountain,
  PawPrint,
  Rocket,
  RotateCcw,
  ScrollText,
  Search,
  Shapes,
  Ship,
  Skull,
  Sparkles,
  Star,
  Store,
  Swords,
  Trash2,
  UserRound,
  Users,
  WandSparkles,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Corners } from '../ornaments'
import { toggleFavorite, useFavorites as useFavoriteStore } from '../favorites/store'
import {
  generateNames,
  generateSet,
  getNamegenCatalog,
  rerollSet,
  searchGenerators,
  type GeneratedSet,
  type GeneratorMeta,
  type SetPerson,
  type NamegenCatalog,
  type NamegenCategory,
  type SetMeta,
  type ThemeMeta,
  type VariantSet,
} from '../api/namegen'
import {
  BATCH_SIZE,
  CopiedNote,
  DEFAULT_OPTS,
  GENDERS,
  HistoryList,
  LatinCheck,
  NameFilters,
  NameRows,
  Seg,
  ShortNote,
  clearSaved,
  removeSaved,
  useCopy,
  useLatest,
  useNameRoll,
  useRollHotkeys,
  useSavedNames,
  pushHistory,
  type RollOpts,
} from './generators/kit'
import { GoodsList } from './generators/GoodsList'
import type { LengthChoice } from '../api/namegen'

type Preset = SetMeta & { icon: LucideIcon }

const SET_ICONS: Record<string, LucideIcon> = { npc: UserRound, tavern: Beer, shop: Store, settlement: House, gang: Skull, hook: Compass, ship: Ship }

/** Готовые наборы со своей страницей — сервер присылает их в каталоге */
const presetsOf = (catalog: NamegenCatalog | null): Preset[] => (catalog?.sets ?? []).map((s) => ({ ...s, icon: SET_ICONS[s.id] ?? Sparkles }))

/* ---------- варианты одного генератора ---------- */

/** Вариант набора; group — подзаголовок в списке вариантов (у людей — край света) */
interface VMember {
  id: string
  label: string
  group?: string
}
type VSet = Omit<VariantSet, 'members'> & { members: VMember[] }

interface Variants {
  setOf: (g: GeneratorMeta) => VSet | undefined
  /** не главный в своём наборе: в каталоге отдельной карточкой не показывается */
  hidden: (g: GeneratorMeta) => boolean
  /** главный генератор набора — по нему крошки и «похожие» */
  headOf: (g: GeneratorMeta) => GeneratorMeta
  /** генераторы, которые видны карточками */
  visible: GeneratorMeta[]
}

const variantsCache = new WeakMap<NamegenCatalog, Variants>()

/** Реальные народы на сервере — своя категория; здесь это края генератора «Люди», как северяне и южане */
const HUMAN_SET = 'human'
const REAL_CAT = 'real'

function withRealPeoples(catalog: NamegenCatalog, sets: VSet[]): VSet[] {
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
const OWN_SETS_ONLY = new Set(['races', REAL_CAT])
const GROUP_SET = 'group:'
const isGroupSet = (v: VSet | undefined) => !!v?.id.startsWith(GROUP_SET)

function groupSets(catalog: NamegenCatalog, own: VSet[]): VSet[] {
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
function variantsOf(catalog: NamegenCatalog): Variants {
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
function cardOf(catalog: NamegenCatalog, g: GeneratorMeta): { title: string; description: string; variants?: number } {
  const v = variantsOf(catalog).setOf(g)
  if (!v || v.members[0]?.id !== g.id) return { title: g.title, description: g.description }
  return { title: v.title, description: v.description || g.description, variants: v.members.length }
}

/* ---------- избранное и недавние ---------- */

const OLD_FAV_KEY = 'vantage.generators.favs'
const FAV_KIND = 'generators'
const RECENT_KEY = 'vantage.generators.recent'

function readIds(key: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? '[]') as unknown
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}
function writeIds(key: string, ids: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(ids))
  } catch {
    // без хранилища — просто не запомним
  }
}

/** Звёздочки генераторов — в общем избранном сайта (у вошедшего — в аккаунте) */
function useFavorites() {
  const store = useFavoriteStore()
  const favs = useMemo(() => store.items.filter((f) => f.kind === FAV_KIND).map((f) => f.ref_id), [store.items])
  const toggle = (id: string, title: string) => void toggleFavorite(FAV_KIND, id, { title, subtitle: 'Генератор', image: null })
  return { favs, toggle, isFav: (id: string) => favs.includes(id), loading: store.loading }
}

/** Звёздочки старой версии страницы (только в браузере) один раз переносятся в общее избранное */
function useMigrateOldFavs(fav: Fav, catalog: NamegenCatalog | null) {
  useEffect(() => {
    if (!catalog || fav.loading) return
    const old = readIds(OLD_FAV_KEY)
    if (!old.length) return
    try {
      localStorage.removeItem(OLD_FAV_KEY)
    } catch {
      // не вышло — перенесём в другой раз, повторы безвредны
    }
    const title = (id: string) => presetsOf(catalog).find((p) => p.id === id)?.title ?? catalog.generators.find((g) => g.id === id)?.title
    for (const id of [...old].reverse()) {
      const t = title(id)
      if (t && !fav.isFav(id)) fav.toggle(id, t)
    }
  }, [catalog, fav])
}

const rememberRecent = (id: string) => writeIds(RECENT_KEY, [id, ...readIds(RECENT_KEY).filter((x) => x !== id)].slice(0, 8))

/* ---------- загрузка ---------- */

type Load<T> = { state: 'loading' } | { state: 'error'; retry: () => void } | { state: 'ok'; data: T }

function useCatalog(): Load<NamegenCatalog> {
  const [tick, setTick] = useState(0)
  const [load, setLoad] = useState<Load<NamegenCatalog>>({ state: 'loading' })
  useEffect(() => {
    let alive = true
    getNamegenCatalog().then(
      (data) => alive && setLoad({ state: 'ok', data }),
      () => alive && setLoad({ state: 'error', retry: () => (setLoad({ state: 'loading' }), setTick((t) => t + 1)) }),
    )
    return () => {
      alive = false
    }
  }, [tick])
  return load
}

function Pending({ text = 'Загружаем…' }: { text?: string }) {
  return (
    <div className="it-empty vt-panel gen-pending" role="status">
      <Corners size={16} gold />
      <Loader2 className="gen-spin" aria-hidden="true" />
      <p>{text}</p>
    </div>
  )
}

function Failed({ retry, text = 'Не удалось связаться с сервером.' }: { retry: () => void; text?: string }) {
  return (
    <div className="it-empty vt-panel" role="alert">
      <Corners size={16} gold />
      <p>{text}</p>
      <button type="button" className="it-btn" onClick={retry}>
        <RotateCcw aria-hidden="true" /> Повторить
      </button>
    </div>
  )
}

/* ---------- страница ---------- */

export default function GeneratorsPage() {
  const { genId } = useParams()
  const fav = useFavorites()
  const catalog = useCatalog()
  useMigrateOldFavs(fav, catalog.state === 'ok' ? catalog.data : null)
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const navType = useNavigationType()

  useEffect(() => {
    if (genId) rememberRecent(genId)
    // переключение варианта (окрас дракона) остаётся на месте — это та же страница
    if (!(location.state as { keepScroll?: boolean } | null)?.keepScroll) window.scrollTo({ top: 0 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [genId])

  // поиск — в верхней панели, общей для каталога и страницы генератора
  const [query, setQuery] = useState(() => params.get('q') ?? '')
  // «Назад»/«Вперёд» меняют запрос в адресе — подтянуть его в поле (свой ввод не трогаем: адрес отстаёт от поля)
  useEffect(() => {
    if (navType === 'POP') setQuery(params.get('q') ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key])
  const onQuery = (q: string) => {
    setQuery(q)
    if (genId) {
      if (q.trim()) navigate(`${HUB}?q=${encodeURIComponent(q)}`)
      return
    }
    const p = new URLSearchParams(params)
    if (q.trim()) p.set('q', q)
    else p.delete('q')
    setParams(p, { replace: true })
  }

  const presets = presetsOf(catalog.state === 'ok' ? catalog.data : null)
  const preset = presets.find((p) => p.id === genId)
  const def = catalog.state === 'ok' && genId ? catalog.data.generators.find((g) => g.id === genId) : undefined
  const cat = genId ? (def?.category ?? null) : params.get('cat')

  return (
    <section className="it-page gen-page">
      {catalog.state === 'ok' && <GenNav catalog={catalog.data} cat={cat} favs={fav.favs} query={query} onQuery={onQuery} />}
      {preset ? (
        <div className="gen-view">
          <ViewHead title={preset.title} id={preset.id} fav={fav} />
          <SetGen key={preset.id} meta={preset} themes={catalog.state === 'ok' ? catalog.data.themes : []} />
        </div>
      ) : catalog.state === 'loading' ? (
        <Pending text="Загружаем генераторы…" />
      ) : catalog.state === 'error' ? (
        <Failed retry={catalog.retry} text="Не удалось загрузить генераторы." />
      ) : !genId ? (
        <Hub fav={fav} catalog={catalog.data} query={query} onQuery={onQuery} />
      ) : def ? (
        <div className="gen-view is-wide">
          <GeneratorView def={def} fav={fav} catalog={catalog.data} />
        </div>
      ) : (
        <div className="it-empty vt-panel">
          <Corners size={16} gold />
          <p>Такого генератора нет.</p>
          <Link to={HUB} className="it-btn">
            <ArrowLeft aria-hidden="true" /> Все генераторы
          </Link>
        </div>
      )}
    </section>
  )
}

type Fav = ReturnType<typeof useFavorites>

interface Crumb {
  label: string
  to: string
}

function ViewHead({ title, id, fav, crumbs = [] }: { title: string; id: string; fav: Fav; crumbs?: Crumb[] }) {
  const on = fav.isFav(id)
  return (
    <header className="gen-view-head">
      <nav className="gen-crumbs" aria-label="Путь">
        <Link to={HUB} className="gen-back">
          <ArrowLeft aria-hidden="true" /> Генераторы
        </Link>
        {crumbs.map((c) => (
          <span key={c.to} className="gen-crumb">
            <ChevronRight aria-hidden="true" />
            <Link to={c.to}>{c.label}</Link>
          </span>
        ))}
      </nav>
      <div className="gen-view-title">
        <h1>{title}</h1>
        <button
          type="button"
          className={`it-icon-btn gen-fav${on ? ' is-on' : ''}`}
          aria-pressed={on}
          onClick={() => fav.toggle(id, title)}
          title={on ? 'Убрать из избранного' : 'В избранное'}
          aria-label={on ? 'Убрать из избранного' : 'В избранное'}
        >
          <Star aria-hidden="true" />
        </button>
      </div>
    </header>
  )
}

/* ---------- каталог ---------- */

const HUB = '/tools/generators'

/** Подгруппа из одной карточки — сразу её генератор, иначе — каталог на этой подгруппе */
const groupUrl = (cat: string, g: TreeGroup) => (g.only ? `${HUB}/${g.only}` : hubUrl(cat, g.title))

/** Адрес каталога: категория (или «favs») и подгруппа живут в адресе, «Назад» возвращает туда же */
function hubUrl(cat?: string, group?: string): string {
  const p = new URLSearchParams()
  if (cat && cat !== 'all') p.set('cat', cat)
  if (group) p.set('g', group)
  const s = p.toString()
  return s ? `${HUB}?${s}` : HUB
}

const CAT_ICONS: Record<string, LucideIcon> = {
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

function CatIcon({ id }: { id: string }) {
  const Icon = CAT_ICONS[id] ?? Sparkles
  return <Icon aria-hidden="true" />
}

/** Общие разделы верхнего меню: 15 категорий сервера → 8 пунктов */
const SECTIONS: { id: string; label: string; icon: LucideIcon; cats: string[] }[] = [
  { id: 'peoples', label: 'Народы', icon: Users, cats: ['races', 'real'] },
  { id: 'creatures', label: 'Существа', icon: PawPrint, cats: ['creatures'] },
  { id: 'myths', label: 'Мифы и вера', icon: ScrollText, cats: ['folklore', 'religion'] },
  { id: 'people', label: 'Люди и общества', icon: UserRound, cats: ['characters', 'groups'] },
  { id: 'places', label: 'Места', icon: Castle, cats: ['settlements', 'geography', 'buildings'] },
  { id: 'things', label: 'Предметы и магия', icon: WandSparkles, cats: ['items', 'magic'] },
  { id: 'world', label: 'Природа и быт', icon: Leaf, cats: ['nature', 'misc'] },
  { id: 'scifi', label: 'Фантастика', icon: Rocket, cats: ['scifi'] },
]

interface TreeGroup {
  title: string
  count: number
  /** единственная карточка подгруппы — ссылка сразу на генератор */
  only?: string
}
interface TreeCat extends NamegenCategory {
  groups: TreeGroup[]
}
interface TreeSection {
  id: string
  label: string
  icon: LucideIcon
  cats: TreeCat[]
  count: number
}

/** Разделы → категории → подгруппы в порядке каталога; неизвестная категория попадает в последний раздел */
function useTree(catalog: NamegenCatalog): TreeSection[] {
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

/* ---------- верхнее меню ---------- */

/** Полоса разделов с выпадающими списками «категория → подгруппы» и поиском */
/** Кнопка шапки («Избранное», «Мой список»): щелчок — на страницу, наведение мышью — первые пункты и «все» */
function NavPeek({
  to,
  on,
  icon,
  label,
  count,
  items,
  empty,
}: {
  to: string
  on: boolean
  icon: ReactNode
  label: string
  count: number
  items: { key: string; label: string; to: string }[]
  empty: string
}) {
  const [open, setOpen] = useState(false)
  const t = useRef(0)
  const location = useLocation()
  useEffect(() => setOpen(false), [location.key])
  useEffect(() => () => window.clearTimeout(t.current), [])
  const show = (e: ReactPointerEvent) => {
    if (e.pointerType !== 'mouse') return
    window.clearTimeout(t.current)
    t.current = window.setTimeout(() => setOpen(true), 180)
  }
  const hide = (e: ReactPointerEvent) => {
    if (e.pointerType !== 'mouse') return
    window.clearTimeout(t.current)
    t.current = window.setTimeout(() => setOpen(false), 200)
  }
  const shown = items.slice(0, 7)
  return (
    <div className="gen-peek" onPointerEnter={show} onPointerLeave={hide}>
      <Link to={to} className={`gen-nav-btn gen-nav-fav${on ? ' is-on' : ''}`}>
        {icon}
        <span>{label}</span>
        {count > 0 && <small>{count}</small>}
      </Link>
      {open && (
        <div className="gen-peek-panel" role="region" aria-label={label}>
          {shown.length ? (
            <ul>
              {shown.map((d) => (
                <li key={d.key}>
                  <Link to={d.to}>{d.label}</Link>
                </li>
              ))}
            </ul>
          ) : (
            <p>{empty}</p>
          )}
          {count > 0 && (
            <Link to={to} className="gen-peek-all">
              {count > shown.length ? `Все ${count}` : 'Открыть'} <ChevronRight aria-hidden="true" />
            </Link>
          )}
        </div>
      )}
    </div>
  )
}

/** Поиск генератора; в пустом поле под ним — недавние генераторы (на странице они места не занимают) */
function SearchBox({ query, onQuery, recent }: { query: string; onQuery: (q: string) => void; recent: (ids: string[]) => { id: string; title: string }[] }) {
  const [focus, setFocus] = useState(false)
  const [list, setList] = useState<{ id: string; title: string }[]>([])
  const navigate = useNavigate()
  const boxRef = useRef<HTMLDivElement>(null)
  const open = focus && !query.trim() && list.length > 0
  return (
    <div
      ref={boxRef}
      className="gen-search-wrap"
      onFocus={() => {
        setList(recent(readIds(RECENT_KEY)).slice(0, 6))
        setFocus(true)
      }}
      onBlur={(e) => !boxRef.current?.contains(e.relatedTarget as Node) && setFocus(false)}
      onKeyDown={(e) => e.key === 'Escape' && setFocus(false)}
    >
      <label className="gen-search">
        <Search aria-hidden="true" />
        <input
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Найти генератор: дракон, таверна, эльф…"
          aria-label="Поиск генератора"
          type="search"
        />
        {query && (
          <button type="button" onClick={() => onQuery('')} aria-label="Очистить поиск">
            <X aria-hidden="true" />
          </button>
        )}
      </label>
      {open && (
        <div className="gen-recent" role="region" aria-label="Недавние генераторы">
          <span className="gen-recent-title">
            <History aria-hidden="true" /> Недавние
          </span>
          <ul>
            {list.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => {
                    setFocus(false)
                    navigate(`${HUB}/${d.id}`)
                  }}
                >
                  {d.title}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function GenNav({
  catalog,
  cat,
  favs,
  query,
  onQuery,
}: {
  catalog: NamegenCatalog
  cat: string | null
  favs: string[]
  query: string
  onQuery: (q: string) => void
}) {
  const saved = useSavedNames()
  const favCount = favs.length
  const presets = presetsOf(catalog)
  type Titled = { id: string; title: string }
  const titleOf = (id: string): Titled | undefined => catalog.generators.find((g) => g.id === id) ?? presets.find((p) => p.id === id)
  const known = (x: Titled | undefined): x is Titled => !!x
  const tree = useTree(catalog)
  const [open, setOpen] = useState<string | null>(null)
  const navRef = useRef<HTMLElement>(null)
  const hoverT = useRef(0)
  const location = useLocation()

  // переход по ссылке закрывает меню
  useEffect(() => setOpen(null), [location.key])
  // клик мимо и Esc закрывают меню
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => !navRef.current?.contains(e.target as Node) && setOpen(null)
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(null)
      navRef.current?.querySelector<HTMLElement>(`[data-section="${open}"]`)?.focus()
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  useEffect(() => () => window.clearTimeout(hoverT.current), [])

  // мышь: наведение открывает (с задержкой, чтобы не мигало при проходе курсора), уход — закрывает
  const hoverOpen = (id: string, e: ReactPointerEvent) => {
    if (e.pointerType !== 'mouse') return
    window.clearTimeout(hoverT.current)
    hoverT.current = window.setTimeout(() => setOpen(id), open ? 0 : 140)
  }
  const hoverLeave = (e: ReactPointerEvent) => {
    if (e.pointerType !== 'mouse') return
    window.clearTimeout(hoverT.current)
    hoverT.current = window.setTimeout(() => setOpen(null), 220)
  }
  const keepOpen = () => window.clearTimeout(hoverT.current)

  const sectionOf = (c: string | null) => tree.find((s) => s.cats.some((x) => x.id === c))?.id
  const activeSection = sectionOf(cat)
  const panel = tree.find((s) => s.id === open)

  return (
    <nav ref={navRef} className="gen-nav" aria-label="Разделы генераторов" onPointerLeave={hoverLeave} onPointerEnter={keepOpen}>
      <div className="gen-nav-top">
        <Link to={HUB} className={`gen-nav-home${!cat && location.pathname === HUB ? ' is-on' : ''}`} title="Обзор всех разделов">
          <LayoutGrid aria-hidden="true" />
          <span className="gold-text">Генераторы</span>
          <small>{variantsOf(catalog).visible.length.toLocaleString('ru-RU')}</small>
        </Link>
        <NavPeek
          to={hubUrl('favs')}
          on={cat === 'favs'}
          icon={<Star aria-hidden="true" />}
          label="Избранное"
          count={favCount}
          items={favs
            .map(titleOf)
            .filter(known)
            .map((d) => ({ key: d.id, label: d.title, to: `${HUB}/${d.id}` }))}
          empty="Отмечайте генераторы звёздочкой — они соберутся здесь"
        />
        <NavPeek
          to={hubUrl('saved')}
          on={cat === 'saved'}
          icon={<Bookmark aria-hidden="true" />}
          label="Мой список"
          count={saved.length}
          items={saved.map((n) => ({ key: n.text, label: n.text, to: hubUrl('saved') }))}
          empty="Откладывайте понравившиеся имена значком закладки"
        />
        <SearchBox query={query} onQuery={onQuery} recent={(ids) => ids.map(titleOf).filter(known)} />
      </div>
      <div className="gen-nav-items">
        {tree.map((s) => {
          const Icon = s.icon
          return (
            <button
              key={s.id}
              type="button"
              data-section={s.id}
              className={`gen-nav-btn${activeSection === s.id ? ' is-on' : ''}${open === s.id ? ' is-open' : ''}`}
              aria-expanded={open === s.id}
              aria-haspopup="true"
              onClick={() => setOpen((o) => (o === s.id ? null : s.id))}
              onPointerEnter={(e) => hoverOpen(s.id, e)}
            >
              <Icon aria-hidden="true" />
              <span>{s.label}</span>
              <ChevronDown className="gen-nav-chev" aria-hidden="true" />
            </button>
          )
        })}
      </div>

      {panel && (
        <div className="gen-menu-panel" role="region" aria-label={panel.label}>
          {panel.cats.map((c) => (
            <div key={c.id} className="gen-menu-col" style={{ '--cols': Math.min(3, Math.ceil(c.groups.length / 9)) } as CSSProperties}>
              <Link to={hubUrl(c.id)} className="gen-menu-cat">
                <CatIcon id={c.id} />
                <b>{c.label}</b>
                <small>{c.count}</small>
              </Link>
              <p className="gen-menu-hint">{c.hint}</p>
              <ul className="gen-menu-groups">
                {c.groups.map((g) => (
                  <li key={g.title}>
                    <Link to={groupUrl(c.id, g)}>
                      <span>{g.title || c.label}</span>
                      {!g.only && <small>{g.count}</small>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </nav>
  )
}

/* ---------- содержимое каталога ---------- */

/** Поиск на сервере (тот же движок, что у поиска по сайту: опечатки, раскладка, транслит) с задержкой ввода; id — лучшие первыми */
function useSearch(query: string): { ids: string[] | null; busy: boolean } {
  const [ids, setIds] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const q = query.trim()
    if (!q) {
      setIds(null)
      setBusy(false)
      return
    }
    setBusy(true)
    const ctl = new AbortController()
    const t = window.setTimeout(() => {
      searchGenerators(q, ctl.signal).then(
        (found) => {
          setIds(found)
          setBusy(false)
        },
        () => !ctl.signal.aborted && setBusy(false),
      )
    }, 220)
    return () => {
      window.clearTimeout(t)
      ctl.abort()
    }
  }, [query])
  return { ids, busy }
}

function Hub({ fav, catalog, query, onQuery }: { fav: Fav; catalog: NamegenCatalog; query: string; onQuery: (q: string) => void }) {
  const [params] = useSearchParams()
  const tree = useTree(catalog)
  const cats = useMemo(() => tree.flatMap((s) => s.cats), [tree])
  const current = cats.find((c) => c.id === params.get('cat'))
  const favs = params.get('cat') === 'favs'
  const searching = !!query.trim()
  const { ids: found, busy } = useSearch(query)

  if (searching) {
    // порядок — как прислал сервер: самые похожие первыми
    const byId = new Map(catalog.generators.map((g) => [g.id, g]))
    // из набора вариантов — одна карточка: та, что нашлась лучше всех («красный дракон» → красный)
    const { setOf } = variantsOf(catalog)
    const takenSets = new Set<string>()
    const list = (found ?? [])
      .map((id) => byId.get(id))
      .filter((g): g is GeneratorMeta => {
        if (!g) return false
        const v = setOf(g)
        if (!v) return true
        if (takenSets.has(v.id)) return false
        takenSets.add(v.id)
        return true
      })
    const where = (g: GeneratorMeta) => {
      const c = cats.find((x) => x.id === g.category)
      return [c?.label ?? g.category, g.group].filter(Boolean).join(' · ')
    }
    const searchCard = (g: GeneratorMeta) => {
      const v = setOf(g)
      const m = v?.members.find((x) => x.id === g.id)
      // из набора — его название и найденный вариант («Славянские мифы» · «Русалка, мавка, кикимора»)
      return v && m ? { title: v.title, kicker: m.label } : { title: g.title, kicker: where(g) }
    }
    return (
      <div className={`gen-body${busy ? ' is-busy' : ''}`}>
        <div className="gen-scope">
          <span>{busy && !found ? 'Ищем…' : `Найдено: ${list.length}`}</span>
          <button type="button" className="gen-scope-wide" onClick={() => onQuery('')}>
            Сбросить поиск
          </button>
        </div>
        {busy && !found ? (
          <Pending text="Ищем…" />
        ) : list.length ? (
          <div className="gen-grid">
            {list.map((d) => (
              <GenCard key={d.id} id={d.id} {...searchCard(d)} description={d.description} fav={fav} />
            ))}
          </div>
        ) : (
          <div className="it-empty vt-panel">
            <Corners size={16} gold />
            <Search aria-hidden="true" />
            <p>Ничего не нашлось. Попробуйте другое слово.</p>
          </div>
        )}
      </div>
    )
  }
  if (params.get('cat') === 'saved') return <SavedView />
  if (favs) {
    const favPresets = presetsOf(catalog).filter((p) => fav.isFav(p.id))
    return (
      <div className="gen-body">
        <h1 className="gen-cat-title">
          <Star aria-hidden="true" /> Избранное
        </h1>
        {favPresets.length > 0 && (
          <div className="gen-grid">
            {favPresets.map((p) => (
              <GenCard key={p.id} id={p.id} title={p.title} description={p.description} kicker="Готовый набор" fav={fav} samples={false} />
            ))}
          </div>
        )}
        <Shelves
          list={catalog.generators.filter((g) => fav.favs.includes(g.id))}
          cats={cats}
          place={variantsOf(catalog).headOf}
          fav={fav}
          empty="В избранном пока пусто — отмечайте генераторы звёздочкой."
        />
      </div>
    )
  }
  if (current) return <CategoryView cat={current} catalog={catalog} group={params.get('g')} fav={fav} section={tree.find((s) => s.cats.includes(current))} />
  return <Overview tree={tree} catalog={catalog} />
}

/** Полки «категория · подгруппа» — для избранного. place: где стоит генератор (вариант — на полке своего набора: англичане — у людей) */
function Shelves({
  list,
  cats,
  place = (g) => g,
  fav,
  empty,
}: {
  list: GeneratorMeta[]
  cats: TreeCat[]
  place?: (g: GeneratorMeta) => GeneratorMeta
  fav: Fav
  empty: string
}) {
  const shelves = cats.flatMap((c) =>
    c.groups
      .map((g) => ({
        key: `${c.id}:${g.title}`,
        cat: c,
        title: g.title ? `${c.label} · ${g.title}` : c.label,
        items: list.filter((x) => place(x).category === c.id && place(x).group === g.title),
      }))
      .filter((s) => s.items.length),
  )
  if (!shelves.length) {
    return (
      <div className="it-empty vt-panel">
        <Corners size={16} gold />
        <Search aria-hidden="true" />
        <p>{empty}</p>
      </div>
    )
  }
  return (
    <>
      {shelves.map((s) => (
        <section key={s.key} className="gen-shelf">
          <h2 className="gen-shelf-title">
            <CatIcon id={s.cat.id} />
            {s.title} <small>{s.items.length}</small>
          </h2>
          <div className="gen-grid">
            {s.items.map((d) => (
              <GenCard key={d.id} id={d.id} title={d.title} description={d.description} fav={fav} />
            ))}
          </div>
        </section>
      ))}
    </>
  )
}

/** Категория: шапка, вкладки подгрупп и карточки-«пробники» выбранной подгруппы — всё на одном экране */
function CategoryView({ cat, catalog, group, fav, section }: { cat: TreeCat; catalog: NamegenCatalog; group: string | null; fav: Fav; section?: TreeSection }) {
  const current = cat.groups.find((g) => g.title === group) ?? cat.groups[0]
  // подгруппы-генераторы (мифы, персонажи) — все карточки разом; подгруппы из многих (народы) — вкладками
  const tabs = cat.groups.some((g) => g.count > 1)
  const items = variantsOf(catalog).visible.filter((g) => g.category === cat.id && (!tabs || g.group === current?.title))
  // «Бросить все»: новый номер — каждая карточка подгруппы берёт свежие примеры; в другой подгруппе счёт с нуля
  const groupKey = `${cat.id}:${current?.title ?? ''}`
  const [tick, setTick] = useState({ key: '', n: 0 })
  const rollAll = () => setTick((t) => ({ key: groupKey, n: t.key === groupKey ? t.n + 1 : 1 }))
  const rollTick = tick.key === groupKey ? tick.n : 0
  useRollHotkeys({ roll: rollAll, row: () => undefined })
  const siblings = section ? section.cats.filter((c) => c.id !== cat.id) : []
  return (
    <div className="gen-body">
      <header className="gen-cat-head">
        <h1 className="gen-cat-title">
          {cat.label}
          <small>{cat.count}</small>
        </h1>
        {siblings.map((c) => (
          <Link key={c.id} to={hubUrl(c.id)} className="gen-sibling">
            {c.label} <small>{c.count}</small>
          </Link>
        ))}
        <button type="button" className="it-btn gen-roll-all" onClick={rollAll} title="Новые примеры во всех карточках (Пробел)">
          <Dices aria-hidden="true" /> Бросить все
        </button>
      </header>
      {tabs && cat.groups.length > 1 && (
        <nav className="gen-tabs-groups" aria-label="Подгруппы">
          {cat.groups.map((g) => {
            const on = g === current
            return (
              <Link key={g.title} to={hubUrl(cat.id, g.title)} replace className={`gen-group-tab${on ? ' is-on' : ''}`} aria-current={on ? 'page' : undefined}>
                {g.title || cat.label}
                <small>{g.count}</small>
              </Link>
            )
          })}
        </nav>
      )}
      <div className="gen-grid">
        {items.map((d) => (
          <GenCard key={d.id} id={d.id} {...cardOf(catalog, d)} fav={fav} rollTick={rollTick} />
        ))}
      </div>
    </div>
  )
}

/** Обзор: строка готовых наборов и плитки разделов. Личное (недавние, избранное, мой список) — в шапке и в поиске,
 *  поэтому страница не растёт, сколько бы пользователь ни сохранил */
function Overview({ tree, catalog }: { tree: TreeSection[]; catalog: NamegenCatalog }) {
  const presets = presetsOf(catalog)
  return (
    <div className="gen-body">
      <nav className="gen-preset-strip" aria-label="Готовые наборы">
        {presets.map((p) => {
          const Icon = p.icon
          return (
            <Link key={p.id} to={`${HUB}/${p.id}`} className="gen-preset-pill" title={p.description}>
              <Icon aria-hidden="true" />
              {p.title.replace(/ целиком$/, '')}
            </Link>
          )
        })}
      </nav>

      <div className="gen-sec-grid">
        {tree.map((s) => {
          const Icon = s.icon
          // раздел из одной категории («Существа» → «Существа»): без второго уровня, плитка сама ведёт в категорию
          const only = s.cats.length === 1 ? s.cats[0] : null
          const title = (
            <>
              <span className="gen-sec-icon">
                <Icon aria-hidden="true" />
              </span>
              {s.label}
              <small>{s.count}</small>
            </>
          )
          return (
            <article key={s.id} className={`gen-sec-tile${only ? ' is-single' : ''}`}>
              {only ? (
                <Link to={hubUrl(only.id)} className="gen-sec-title gen-sec-link">
                  {title}
                </Link>
              ) : (
                <h2 className="gen-sec-title">{title}</h2>
              )}
              <ul className="gen-sec-cats">
                {only
                  ? only.groups.map((g) => (
                      <li key={g.title}>
                        <Link to={groupUrl(only.id, g)}>
                          <span>{g.title || only.label}</span>
                          {!g.only && <small>{g.count}</small>}
                        </Link>
                      </li>
                    ))
                  : s.cats.map((c) => (
                      <li key={c.id}>
                        <Link to={hubUrl(c.id)}>
                          <span>{c.label}</span>
                          <small>{c.count}</small>
                        </Link>
                      </li>
                    ))}
              </ul>
            </article>
          )
        })}
      </div>
    </div>
  )
}

const SAMPLE_COUNT = 3

/** «Травы: «Забудь-трава», «Ведьмин корень».» → короткая подсказка и примеры из описания */
function splitDescription(d: string): { hint: string; examples: string[] } {
  // примеры — только в кавычках после двоеточия: «…с дворянским «фон»» — не пример имени, а пояснение
  const colon = d.indexOf(':')
  const examples = colon > 0 ? [...d.slice(colon).matchAll(/«([^«»]+)»/g)].map((m) => m[1].trim()).filter(Boolean) : []
  const hint = examples.length && colon > 0 ? d.slice(0, colon) : d.replace(/[.;]\s*$/, '')
  return { hint, examples: examples.slice(0, SAMPLE_COUNT) }
}

/** Примеры карточки: из описания — сразу; если их там нет — с сервера, как только карточка показалась на экране */
function useSamples(id: string, own: string[], rollTick: number, enabled: boolean) {
  const [names, setNames] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [batch, setBatch] = useState(0)
  const latest = useLatest()
  const ref = useRef<HTMLElement>(null)
  const roll = () => {
    const isLatest = latest()
    setBusy(true)
    setFailed(false)
    generateNames(id, { count: SAMPLE_COUNT, gender: 'any', family: true }).then(
      (r) => {
        if (!isLatest()) return
        setNames(r.items.map((n) => n.text))
        setBatch((b) => b + 1)
        setBusy(false)
      },
      () => {
        if (!isLatest()) return
        setBusy(false)
        setFailed(true)
      },
    )
  }
  useEffect(() => {
    if (!enabled || own.length || names) return
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return void roll()
    const io = new IntersectionObserver(
      (es) => {
        if (!es.some((e) => e.isIntersecting)) return
        io.disconnect()
        roll()
      },
      { rootMargin: '120px' },
    )
    io.observe(el)
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])
  // «Бросить все» в шапке категории
  useEffect(() => {
    if (enabled && rollTick) roll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rollTick])
  return { ref, list: names ?? (own.length ? own : null), live: !!names, busy, failed, batch, roll }
}

/** Карточка генератора: название, подсказка в строку и примеры — их можно перебросить и скопировать прямо здесь */
function GenCard({
  id,
  title,
  description,
  kicker,
  variants,
  fav,
  rollTick = 0,
  samples = true,
}: {
  id: string
  title: string
  description: string
  kicker?: string
  variants?: number
  fav: Fav
  rollTick?: number
  samples?: boolean
}) {
  const on = fav.isFav(id)
  const { examples } = useMemo(() => splitDescription(description), [description])
  const s = useSamples(id, examples, rollTick, samples)
  const { copied, copy } = useCopy()
  const to = `${HUB}/${id}`
  return (
    <article ref={s.ref} className={`gen-tile${s.busy ? ' is-busy' : ''}`}>
      <header className="gen-tile-head">
        <Link to={to} className="gen-tile-link">
          {kicker && <small className="gen-tile-kicker">{kicker}</small>}
          <b>
            {title}
            {!!variants && <small title="Вариантов">{variants}</small>}
          </b>
        </Link>
        <button
          type="button"
          className={`gen-tile-fav${on ? ' is-on' : ''}`}
          aria-pressed={on}
          onClick={() => fav.toggle(id, title)}
          title={on ? 'Убрать из избранного' : 'В избранное'}
          aria-label={on ? `Убрать «${title}» из избранного` : `«${title}» в избранное`}
        >
          <Star aria-hidden="true" />
        </button>
      </header>
      {!samples && <p className="gen-tile-hint is-full">{description}</p>}
      {samples && (
        <ul className="gen-samples" aria-label={`Примеры: ${title}`} aria-live="polite" key={s.batch}>
          {s.list ? (
            s.list.map((n, i) => (
              <li key={n} style={{ '--i': i } as CSSProperties}>
                <button type="button" className={`gen-sample${copied === n ? ' is-copied' : ''}`} onClick={() => copy(n, n)} title="Скопировать">
                  <span>{n}</span>
                  {copied === n ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                </button>
              </li>
            ))
          ) : s.failed ? (
            <li className="gen-sample-none">Примеры не загрузились</li>
          ) : (
            Array.from({ length: SAMPLE_COUNT }, (_, i) => <li key={i} className="gen-sample-ghost" aria-hidden="true" />)
          )}
        </ul>
      )}
      <footer className="gen-tile-foot">
        {samples ? (
          <button type="button" className="gen-tile-roll" onClick={s.roll} disabled={s.busy} title="Другие примеры">
            {s.busy ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />}
            {s.live ? 'Ещё' : 'Бросить'}
          </button>
        ) : (
          <span />
        )}
        <Link to={to} className="gen-tile-open" tabIndex={-1}>
          Открыть <ChevronRight aria-hidden="true" />
        </Link>
      </footer>
    </article>
  )
}

/* ---------- один генератор ---------- */

const LENGTH_KEYS: LengthChoice[] = ['any', 'short', 'medium', 'long']

/** Настройки и зерно из ссылки «Поделиться»: ?seed=…&gender=…&len=…&starts=…&like=…&family=0&latin=1 */
function optsFromLink(p: URLSearchParams): { opts: RollOpts; seed?: number; names?: string[] } {
  const gender = p.get('gender')
  const len = p.get('len') as LengthChoice | null
  const opts: RollOpts = {
    gender: gender === 'm' || gender === 'f' ? gender : 'any',
    family: p.get('family') !== '0',
    length: len && LENGTH_KEYS.includes(len) ? len : 'any',
    starts: (p.get('starts') ?? '').slice(0, 1),
    like: (p.get('like') ?? '').slice(0, 120),
    latin: p.get('latin') === '1',
  }
  const seed = Number(p.get('seed'))
  const names = p.get('names')
  return {
    opts,
    seed: p.has('seed') && Number.isInteger(seed) && seed >= 0 ? seed : undefined,
    names: names
      ? names
          .split('|')
          .map((x) => x.trim())
          .filter(Boolean)
          .slice(0, BATCH_SIZE)
      : undefined,
  }
}

/** Ссылка на этот список: зерно с настройками или, если есть закреплённые, сами имена */
function shareLink(id: string, roll: ReturnType<typeof useNameRoll>): string {
  const b = roll.batch
  const p = new URLSearchParams()
  if (b && b.seed != null) {
    p.set('seed', String(b.seed))
    if (b.opts.gender !== 'any') p.set('gender', b.opts.gender)
    if (!b.opts.family) p.set('family', '0')
    if (b.opts.length !== 'any') p.set('len', b.opts.length)
    if (b.opts.starts) p.set('starts', b.opts.starts)
    if (b.opts.like) p.set('like', b.opts.like)
    if (b.opts.latin) p.set('latin', '1')
  } else if (b) {
    p.set('names', b.items.map((n) => n.text).join('|'))
  }
  return `${window.location.origin}${HUB}/${id}?${p}`
}

function GeneratorView({ def, fav, catalog }: { def: GeneratorMeta; fav: Fav; catalog: NamegenCatalog }) {
  const [params, setParams] = useSearchParams()
  const roll = useNameRoll(def.id)
  const { copied, copy } = useCopy()
  const variants = variantsOf(catalog)
  const vset = variants.setOf(def)
  const prevId = useRef<string | null>(null)

  // другой генератор — новый список с нуля; ссылка «Поделиться» задаёт настройки и зерно;
  // другой вариант того же генератора (окрас дракона) — с теми же настройками
  useEffect(() => {
    const prev = prevId.current
    prevId.current = def.id
    const sameSet = !!prev && !!vset?.members.some((m) => m.id === prev)
    const link = optsFromLink(params)
    const fromLink = link.seed != null || !!link.names
    if (link.names) roll.show(link.names.map((text) => ({ text })))
    else roll.reset(fromLink ? link.opts : sameSet ? roll.opts : { ...DEFAULT_OPTS, gender: roll.opts.gender, latin: roll.opts.latin }, link.seed)
    // адрес снова чистый: дальше списки уже свои
    if (fromLink) setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def.id])

  const items = roll.items
  useRollHotkeys({
    roll: () => !roll.busy && roll.run(),
    row: (i) => items[i] && copy(items[i].text, `Скопировано: ${items[i].text}`),
  })

  // у варианта (англичане) путь и «похожие» — как у главного генератора набора (люди)
  const head = variants.headOf(def)
  // похожие — из той же категории, своя подгруппа первой
  const similar = variants.visible
    .filter((g) => g.id !== head.id && g.category === head.category)
    .sort((a, b) => Number(b.group === head.group) - Number(a.group === head.group))
    .slice(0, 8)
  const categoryLabel = catalog.categories.find((c) => c.id === head.category)?.label ?? head.category
  const allPinned = roll.pinned.length >= BATCH_SIZE

  return (
    <>
      <ViewHead
        title={vset ? vset.title : def.title}
        id={def.id}
        fav={fav}
        crumbs={[
          { label: categoryLabel, to: hubUrl(head.category) },
          // у генератора-подгруппы («Славянские мифы») подгруппа — он сам
          ...(head.group && !isGroupSet(vset) ? [{ label: head.group, to: hubUrl(head.category, head.group) }] : []),
        ]}
      />

      <div className={`gen-view-layout${vset ? ' has-vars' : ''}`}>
        {vset && <VariantList vset={vset} current={def.id} />}
        <div className="gen-card">
          <div className="gen-opts-row">
            {def.gendered && <Seg value={roll.opts.gender} options={GENDERS} label="Пол" onChange={(gender) => roll.change({ gender })} />}
            <NameFilters roll={roll} />
            {def.family_label && (
              <label className="gen-check">
                <input type="checkbox" checked={roll.opts.family} onChange={(e) => roll.change({ family: e.target.checked })} />
                {def.family_label}
              </label>
            )}
            {def.latin && <LatinCheck roll={roll} />}
          </div>

          {roll.failed && !roll.batch ? (
            <Failed retry={() => roll.run()} />
          ) : !roll.batch ? (
            <Pending text="Придумываем…" />
          ) : (
            <NameRows roll={roll} source={{ id: def.id, title: def.title }} mainTitle="Скопировать" onMain={(n) => copy(n.text, `Скопировано: ${n.text}`)} />
          )}

          <div className="gen-actions">
            <button
              type="button"
              className="it-btn is-main"
              onClick={() => roll.run()}
              disabled={roll.busy || allPinned}
              title={allPinned ? 'Все закреплены' : undefined}
            >
              {roll.busy ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />} Ещё
              {roll.pinned.length > 0 && <small className="gen-pinned-count">закреплено {roll.pinned.length}</small>}
            </button>
            <button type="button" className="it-btn" disabled={!items.length} onClick={() => copy(items.map((n) => n.text).join('\n'), 'Все скопированы')}>
              {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Копировать все
            </button>
            <button
              type="button"
              className="it-btn"
              disabled={!items.length}
              onClick={() => copy(shareLink(def.id, roll), 'Ссылка на этот список скопирована')}
              title="Ссылка откроет этот же список"
            >
              <Link2 aria-hidden="true" /> Ссылка
            </button>
          </div>
          <CopiedNote text={roll.failed && roll.batch ? 'Не удалось связаться с сервером — попробуйте ещё раз' : copied} />
          <ShortNote roll={roll} />
        </div>

        <aside className="gen-view-side">
          <SavedAside />
          <HistoryList
            items={roll.history}
            label={(b) =>
              `${b.items
                .slice(0, 3)
                .map((n) => n.text)
                .join(', ')}…`
            }
            onPick={roll.pickHistory}
          />
          {similar.length > 0 && (
            <section className="gen-similar">
              <h3 className="gen-history-title">Похожие генераторы</h3>
              <ul>
                {similar.map((g) => (
                  <li key={g.id}>
                    <Link to={`${HUB}/${g.id}`}>
                      {cardOf(catalog, g).title} <ChevronRight aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </>
  )
}

/** Варианты набора списком; у людей — по краям света, открыт край текущего. На узком экране — выпадающий список */
function VariantList({ vset, current }: { vset: VSet; current: string }) {
  const navigate = useNavigate()
  const groups = useMemo(() => {
    const out = new Map<string, VMember[]>()
    for (const m of vset.members) {
      const title = m.group ?? ''
      out.set(title, [...(out.get(title) ?? []), m])
    }
    return [...out].map(([title, members]) => ({ title, members }))
  }, [vset])
  const currentGroup = vset.members.find((m) => m.id === current)?.group ?? ''
  const [open, setOpen] = useState(() => new Set([currentGroup]))
  useEffect(() => setOpen((o) => (o.has(currentGroup) ? o : new Set(o).add(currentGroup))), [currentGroup])
  const toggle = (t: string) =>
    setOpen((o) => {
      const n = new Set(o)
      if (n.has(t)) n.delete(t)
      else n.add(t)
      return n
    })
  const go = (id: string) => navigate(`${HUB}/${id}`, { replace: true, state: { keepScroll: true } })
  const rows = (list: VMember[]) => (
    <ul>
      {list.map((m) => (
        <li key={m.id}>
          <Link
            to={`${HUB}/${m.id}`}
            replace
            state={{ keepScroll: true }}
            className={m.id === current ? 'is-on' : undefined}
            aria-current={m.id === current ? 'page' : undefined}
          >
            {m.label}
          </Link>
        </li>
      ))}
    </ul>
  )
  return (
    <nav className="gen-vars" aria-label={vset.label}>
      <select className="gen-vars-select" value={current} onChange={(e) => go(e.target.value)} aria-label={vset.label}>
        {groups.map((g) =>
          g.title ? (
            <optgroup key={g.title} label={g.title}>
              {g.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </optgroup>
          ) : (
            g.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))
          ),
        )}
      </select>
      <div className="gen-vars-list">
        {groups.map((g) =>
          g.title ? (
            <div key={g.title} className="gen-vars-group">
              <button type="button" className="gen-vars-head" aria-expanded={open.has(g.title)} onClick={() => toggle(g.title)}>
                {g.title}
                <small>{g.members.length}</small>
                <ChevronDown aria-hidden="true" />
              </button>
              {open.has(g.title) && rows(g.members)}
            </div>
          ) : (
            <div key="" className="gen-vars-group">
              {rows(g.members)}
            </div>
          ),
        )}
      </div>
    </nav>
  )
}

/** Последние отложенные имена сбоку от генератора */
function SavedAside() {
  const list = useSavedNames()
  const { copied, copy } = useCopy()
  if (!list.length) return null
  return (
    <section className="gen-saved-side">
      <h3 className="gen-history-title">
        <Bookmark aria-hidden="true" /> Мой список
        <Link to={hubUrl('saved')} className="gen-saved-all">
          все {list.length} <ChevronRight aria-hidden="true" />
        </Link>
      </h3>
      <ul>
        {list.slice(0, 5).map((n) => (
          <li key={n.text}>
            <button
              type="button"
              className="gen-history-item"
              onClick={() => copy(n.text, `Скопировано: ${n.text}`)}
              title={`Из «${n.genTitle}». Нажмите — скопировать`}
            >
              {n.text}
            </button>
          </li>
        ))}
      </ul>
      {copied && <span className="it-added gen-saved-copied">{copied}</span>}
    </section>
  )
}

/** «Мой список имён» целиком: что отложено, из какого генератора, копирование и удаление */
function SavedView() {
  const list = useSavedNames()
  const { copied, copy } = useCopy()
  const [sure, setSure] = useState(false)
  return (
    <div className="gen-body">
      <h1 className="gen-cat-title">
        <Bookmark aria-hidden="true" /> Мой список имён
      </h1>
      {list.length ? (
        <>
          <ul className="gen-saved">
            {list.map((n) => (
              <li key={n.text}>
                <button type="button" className="gen-name" onClick={() => copy(n.text, `Скопировано: ${n.text}`)} title="Скопировать">
                  <span className="gen-name-given">{n.text}</span>
                </button>
                <Link to={`${HUB}/${n.gen}`} className="gen-saved-from" title="Открыть генератор">
                  {n.genTitle}
                </Link>
                <button type="button" className="gen-act" onClick={() => removeSaved(n.text)} title="Убрать из списка" aria-label={`Убрать «${n.text}»`}>
                  <X aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          <div className="gen-actions">
            <button type="button" className="it-btn" onClick={() => copy(list.map((n) => n.text).join('\n'), 'Весь список скопирован')}>
              {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Копировать все
            </button>
            <button
              type="button"
              className="it-btn"
              onClick={() => {
                if (!sure) return setSure(true)
                clearSaved()
                setSure(false)
              }}
              onBlur={() => setSure(false)}
            >
              <Trash2 aria-hidden="true" /> {sure ? 'Точно очистить?' : 'Очистить'}
            </button>
            <span className="it-note gen-actions-note">Список хранится в этом браузере.</span>
          </div>
          <CopiedNote text={copied} />
        </>
      ) : (
        <div className="it-empty vt-panel">
          <Corners size={16} gold />
          <Bookmark aria-hidden="true" />
          <p>Пока пусто. В любом генераторе отмечайте понравившееся имя значком закладки — оно попадёт сюда.</p>
        </div>
      )}
    </div>
  )
}

/* ---------- общее ---------- */

function RerollBtn({ onClick, what, busy }: { onClick: () => void; what: string; busy?: boolean }) {
  return (
    <button
      type="button"
      className="it-icon-btn gen-reroll"
      onClick={onClick}
      disabled={busy}
      title={`Перебросить: ${what}`}
      aria-label={`Перебросить: ${what}`}
    >
      {busy ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />}
    </button>
  )
}

/**
 * Набор с сервера: первый бросок, «Ещё», переброс одного поля и история.
 * Пока идёт запрос, кнопки не дают отправить второй.
 */
function usePreset<T, F>(make: () => Promise<T>, reroll: (cur: T, f: F) => Promise<T>) {
  const [cur, setCur] = useState<T | null>(null)
  const [busy, setBusy] = useState<F | 'all' | null>('all')
  const [failed, setFailed] = useState(false)
  const [history, setHistory] = useState<T[]>([])
  const latest = useLatest()
  const curRef = useRef<T | null>(null)
  curRef.current = cur

  const go = (p: Promise<T>, what: F | 'all', remember: boolean) => {
    const isLatest = latest()
    setBusy(what)
    setFailed(false)
    p.then(
      (next) => {
        if (!isLatest()) return
        const old = curRef.current
        if (remember && old) setHistory((h) => pushHistory(h, old))
        setCur(next)
        setBusy(null)
      },
      () => {
        if (!isLatest()) return
        setFailed(true)
        setBusy(null)
      },
    )
  }
  const roll = (fn = make) => go(fn(), 'all', true)
  const rerollField = (f: F) => cur && go(reroll(cur, f), f, false)
  const pickHistory = (x: T) => {
    setHistory((h) =>
      cur
        ? pushHistory(
            h.filter((y) => y !== x),
            cur,
          )
        : h.filter((y) => y !== x),
    )
    setCur(x)
  }
  return { cur, busy, failed, history, roll, rerollField, pickHistory }
}

/* ---------- готовые наборы: НИП, таверна, лавка, поселение, банда, зацепка, корабль ---------- */

/** Выбранная тема — одна на все наборы («тема мира»): лавка, таверна и НИП подхватят её */
const THEME_KEY = 'vantage.generators.theme'
const RANDOM_THEME = 'random'
const NO_THEME = 'none'

function readTheme(): string {
  try {
    return localStorage.getItem(THEME_KEY) || RANDOM_THEME
  } catch {
    return RANDOM_THEME
  }
}

const setValueText = (v: string | string[]) => (Array.isArray(v) ? v.join('; ') : v)

const setToText = (set: GeneratedSet) =>
  [
    ...(set.theme ? [`Тема: ${set.theme_label}`] : []),
    ...set.fields.map((f) => (Array.isArray(f.value) ? [`${f.label}:`, ...f.value.map((x) => `  ${x}`)].join('\n') : `${f.label}: ${f.value}`)),
  ].join('\n')

/** Ссылка на набор: зерно, выбор темы и настройки — сервер соберёт тот же набор */
function setLink(meta: SetMeta, set: GeneratedSet, themeChoice: string): string {
  const p = new URLSearchParams()
  if (set.seed != null) p.set('seed', String(set.seed))
  p.set('theme', themeChoice)
  for (const [k, v] of Object.entries(set.options)) p.set(`o.${k}`, v)
  return `${window.location.origin}${HUB}/${meta.id}?${p}`
}

/** «Открыть как НИП»: генератор НИП с этим именем, народом, полом и ролью, в той же теме */
function npcHref(p: SetPerson, set: GeneratedSet): string {
  const q = new URLSearchParams({ person: p.name, people: p.people, sex: p.sex, theme: set.theme ?? NO_THEME })
  if (p.role) q.set('role', p.role)
  return `${HUB}/npc?${q}`
}

function PersonLink({ p, set }: { p: SetPerson; set: GeneratedSet }) {
  return (
    <Link
      className="gen-person"
      to={npcHref(p, set)}
      title={`Открыть как НИП: ${p.name} — внешность, характер, тайна…`}
      aria-label={`Открыть как НИП: ${p.name}`}
    >
      <UserRound aria-hidden="true" />
    </Link>
  )
}

/** откуда товар — допишется в описание сохранённого предмета: «лавка «Серебряная Пуговица»» */
function goodsSource(set: GeneratedSet): string | undefined {
  const name = set.fields.find((f) => f.key === set.title_field)?.value
  if (typeof name !== 'string' || !name) return undefined
  return set.kind === 'shop' ? `лавка «${name}»` : name
}

function SetGen({ meta, themes }: { meta: SetMeta; themes: ThemeMeta[] }) {
  const [params, setParams] = useSearchParams()
  const own = themes.filter((t) => meta.themes.includes(t.id))
  const fits = (t: string) => t === RANDOM_THEME || t === NO_THEME || meta.themes.includes(t)
  const [theme, setTheme] = useState<string>(() => (fits(readTheme()) ? readTheme() : RANDOM_THEME))
  const [opts, setOpts] = useState<Record<string, string>>(() => Object.fromEntries(meta.options.map((o) => [o.key, o.default])))
  const make =
    (t = theme, o = opts, seed?: number) =>
    () =>
      generateSet(meta.id, { theme: t, options: o, seed })
  const p = usePreset<GeneratedSet, string>(make(), rerollSet)
  const { copied, copy } = useCopy()

  useEffect(() => {
    // ссылка «Поделиться»: ?seed=…&theme=…&o.people=… — тот же набор
    const seed = Number(params.get('seed'))
    const linkTheme = params.get('theme')
    const person = params.get('person')
    if (meta.id === 'npc' && person) {
      // «Открыть как НИП» из другого набора: тот же человек целиком, в теме того набора
      const t = linkTheme && fits(linkTheme) ? linkTheme : theme
      const sex = params.get('sex') === 'f' ? 'f' : 'm'
      const role = params.get('role')
      setTheme(t)
      p.roll(() =>
        generateSet('npc', {
          theme: t,
          options: opts,
          fixed: { name: person, ...(role ? { occupation: role } : {}) },
          state: { people: params.get('people') ?? '', sex },
        }),
      )
      setParams({}, { replace: true })
    } else if (params.has('seed') && Number.isInteger(seed) && seed >= 0) {
      const t = linkTheme && fits(linkTheme) ? linkTheme : RANDOM_THEME
      const o = { ...opts }
      for (const opt of meta.options) {
        const v = params.get(`o.${opt.key}`)
        if (v && opt.choices.some((c) => c.key === v)) o[opt.key] = v
      }
      setTheme(t)
      setOpts(o)
      p.roll(make(t, o, seed))
      setParams({}, { replace: true })
    } else p.roll(make())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useRollHotkeys({ roll: () => !p.busy && p.roll(make()), row: () => undefined })

  const chooseTheme = (t: string) => {
    setTheme(t)
    try {
      localStorage.setItem(THEME_KEY, t)
    } catch {
      // без хранилища — тема просто не запомнится
    }
    p.roll(make(t))
  }
  const chooseOpt = (key: string, value: string) => {
    const o = { ...opts, [key]: value }
    setOpts(o)
    p.roll(make(theme, o))
  }

  const set = p.cur
  const head = set?.fields.find((f) => f.key === set.title_field)
  const rest = set?.fields.filter((f) => f !== head) ?? []
  const rb = (key: string, what: string) => <RerollBtn what={what.toLowerCase()} busy={p.busy === key} onClick={() => p.rerollField(key)} />
  const rolled = theme === RANDOM_THEME ? set?.theme : null

  return (
    <div className={`gen-card${p.busy === 'all' ? ' is-busy' : ''}`} aria-busy={!!p.busy}>
      <div className="gen-opts">
        <div className="gen-chips gen-themes" role="radiogroup" aria-label="Тема набора">
          {[
            { id: RANDOM_THEME, label: 'Случайная', description: 'Каждый раз новая тема' },
            { id: NO_THEME, label: 'Без темы', description: 'Всё вперемешку, как в любом краю' },
            ...own,
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={theme === t.id}
              className={`gen-chip${theme === t.id ? ' is-on' : ''}${rolled === t.id ? ' is-rolled' : ''}`}
              onClick={() => chooseTheme(t.id)}
              title={rolled === t.id ? `Выпала эта тема. ${t.description} Нажмите, чтобы оставить её.` : t.description}
            >
              {t.label}
            </button>
          ))}
        </div>
        {meta.options.length > 0 && (
          <div className="gen-opts-row">
            {meta.options.map((o) =>
              o.choices.length <= 4 ? (
                <Seg key={o.key} value={opts[o.key] ?? o.default} options={o.choices} label={o.label} onChange={(v) => chooseOpt(o.key, v)} />
              ) : (
                <div key={o.key} className="gen-chips" role="radiogroup" aria-label={o.label}>
                  {o.choices.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      role="radio"
                      aria-checked={opts[o.key] === c.key}
                      className={`gen-chip${opts[o.key] === c.key ? ' is-on' : ''}`}
                      onClick={() => chooseOpt(o.key, c.key)}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              ),
            )}
          </div>
        )}
      </div>

      {!set ? (
        p.failed ? (
          <Failed retry={() => p.roll(make())} />
        ) : (
          <Pending text="Придумываем…" />
        )
      ) : (
        <>
          {head && (
            <div className="gen-tavern-head">
              <h2 className={`gen-tavern-name${setValueText(head.value).length > 48 ? ' is-long' : ''}`}>{setValueText(head.value)}</h2>
              {rb(head.key, head.label)}
            </div>
          )}

          <dl className="gen-sheet">
            {rest.map((f) => (
              <div key={f.key} className="gen-line">
                <dt>{f.label}</dt>
                <dd>
                  {Array.isArray(f.value) && f.items ? (
                    <GoodsList values={f.value} items={f.items} source={goodsSource(set)} />
                  ) : Array.isArray(f.value) ? (
                    <ul className="gen-set-list">
                      {f.value.map((x, i) => (
                        <li key={i}>
                          {x}
                          {f.persons
                            ?.filter((w) => w.line === i)
                            .map((w) => (
                              <PersonLink key={w.name} p={w} set={set} />
                            ))}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <>
                      {f.value}
                      {f.persons
                        ?.filter((x) => x.line == null)
                        .map((x) => (
                          <PersonLink key={x.name} p={x} set={set} />
                        ))}
                    </>
                  )}
                </dd>
                {rb(f.key, f.label)}
              </div>
            ))}
          </dl>
        </>
      )}

      <div className="gen-actions">
        <button type="button" className="it-btn is-main" onClick={() => p.roll(make())} disabled={!!p.busy}>
          {p.busy === 'all' ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />} Ещё
        </button>
        <button type="button" className="it-btn" disabled={!set} onClick={() => set && copy(setToText(set))}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Копировать
        </button>
        <button
          type="button"
          className="it-btn"
          disabled={!set || set.seed == null}
          onClick={() => set && copy(setLink(meta, set, theme), 'Ссылка на этот набор скопирована')}
          title={set && set.seed == null ? 'После переброса строки набор не повторить ссылкой — нажмите «Ещё»' : 'Ссылка откроет этот же набор'}
        >
          <Link2 aria-hidden="true" /> Ссылка
        </button>
        <span className="it-note gen-keys">
          <kbd>Пробел</kbd> ещё
        </span>
      </div>
      <CopiedNote text={p.failed && set ? 'Не удалось связаться с сервером — попробуйте ещё раз' : copied} />
      {meta.note && <p className="it-note">{meta.note}</p>}
      {meta.id === 'hook' && (
        <p className="it-note">
          <Link to="/tools/quests">Целое задание — с людьми, местами, боями и развилками — на доске заданий</Link>
        </p>
      )}

      <HistoryList
        items={p.history}
        label={(x) => `${setValueText(x.fields.find((f) => f.key === x.title_field)?.value ?? x.title)}${x.theme ? ` · ${x.theme_label}` : ''}`}
        onPick={p.pickHistory}
      />
    </div>
  )
}
