import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { parseCharacterBackup } from '../characters/backup'
import { ArrowLeft, ArrowRight, ArrowUpDown, Check, CheckSquare, ChevronLeft, Copy, ExternalLink, Folder, FolderInput, FolderMinus, FolderPlus, Hexagon, MoreHorizontal, PenLine, Swords, VenetianMask, ChevronRight, Eye, FileUp, Globe, Upload, GripVertical, Lock, Plus, Search, Trash2, UserRound, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import {
  assignCharacterFolder,
  copyCharacter,
  createCharacter,
  deleteCharacter,
  deleteCharacterFolder,
  renameCharacterFolder,
  listMyCharacters,
  originImage,
  realImage,
  type Character,
  type GameClass,
  type Race,
  type Subrace,
} from '../api'
import {
  hasLegacySheet,
  loadLegacySheet,
  markLegacyMigrated,
  sheetDataToCharacter,
} from '../characters/sheetMigration'
import { parsePortrait } from '../characters/portrait'
import { parseLss, type LssHero } from '../characters/lssImport'
import { LssImportDialog } from '../characters/LssImportDialog'
import { EditionBadge } from '../characters/EditionBadge'
import { useBothEditions } from '../characters/useNames'
import type { CharacterVisibility } from '../types/auth'
import { Img } from '../media'
import { HexSelect } from '../hexSelect'
import { EditionToggle } from '../ui/EditionToggle'
import { DEFAULT_EDITION, isEdition, type Edition } from '../editions/edition'
import {
  EDITION_FILTER_KEY,
  countByEdition,
  editionEmptyText,
  editionFilterOptions,
  matchesEditionFilter,
  sanitizeEditionFilter,
  type EditionFilter,
} from '../characters/editionFilter'
import { NEW_HERO_EDITION_KEY, newHeroHref } from '../create/createEdition'
import { DirMenu, type MenuEntry } from '../ui/directory/ContextMenu'
import { countLabel } from '../lib/plural'
import {
  ALL_FOLDERS,
  NO_FOLDER,
  folderOf,
  heroFolders,
  insertAfter,
  liveFilter,
  matchesFolder,
  normalizeFolder,
  reorderSubset,
  sanitizeFolderFilter,
  type FolderFilter,
} from '../characters/heroFolders'

type SortKey = 'custom' | 'name' | 'level-desc' | 'level-asc' | 'new' | 'updated'
const SORT_KEY = 'vantage-heroes-sort'
const ORDER_KEY = 'vantage-heroes-order'
const FOLDER_KEY = 'vantage-heroes-folder'
const HEROES: readonly [string, string, string] = ['герой', 'героя', 'героев']

/** Меню по «⋯» или правой кнопке: то же, что у списков мастера (src/ui/directory) */
interface MenuState {
  x: number
  y: number
  label: string
  entries: MenuEntry[]
}
function readPref<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function savePref(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* приватный режим */
  }
}

/** Сколько мест в «лобби» минимум: герои в центре, свободные слоты по бокам */
const MIN_SLOTS = 5

const VISIBILITY: Record<CharacterVisibility, { icon: LucideIcon; label: string }> = {
  private: { icon: Lock, label: 'Только вы' },
  unlisted: { icon: Eye, label: 'По ссылке' },
  public: { icon: Globe, label: 'Публичный' },
}

/** Пустой угловатый слот с «+» — ведёт в мастер создания */
function EmptySlot({ main = false, to }: { main?: boolean; to: string }) {
  return (
    <Link
      to={to}
      className={`lobby-slot${main ? ' lobby-slot--main' : ''}`}
      aria-label="Создать персонажа"
    >
      <span className="lobby-slot-inner">
        <Plus aria-hidden="true" />
        {main && <span className="lobby-slot-label">Новый герой</span>}
      </span>
    </Link>
  )
}

/** Знамя героя: портрет, плашка с именем, гекс уровня внизу (без onDelete — чужой герой, только посмотреть) */
export function HeroBanner({
  c,
  classById,
  race,
  subrace,
  onDelete,
  onMenu,
  pick,
  arrange,
}: {
  c: Character
  classById: Map<string, GameClass>
  race: Race | null
  subrace: Subrace | null
  onDelete?: () => void
  /** меню героя: копия, папка, удаление (нет в чужом профиле) */
  onMenu?: (x: number, y: number) => void
  /** режим выбора нескольких: щелчок отмечает героя вместо перехода в лист */
  pick?: { on: boolean; toggle: () => void }
  /** режим «свой порядок»: стрелки и перетаскивание вместо перехода в лист */
  arrange?: { first: boolean; last: boolean; onMove: (d: -1 | 1) => void; onDragStart: () => void; onDrop: () => void; dragging: boolean }
}) {
  const [broken, setBroken] = useState(false)
  const raceName = race?.race_name ?? null
  // в документе v2 только ссылки — названия и арт берём из каталога;
  // без своего портрета — арт расы, класс лишь запасной вариант
  const first = classById.get(c.classes?.[0]?.class_id ?? '')
  const art =
    parsePortrait(c.avatar_url).src || originImage(race, subrace) || realImage(first?.image_gallery)
  const classes = (c.classes ?? [])
    .map((cl) => `${classById.get(cl.class_id)?.class_name ?? 'Класс'} ${cl.level}`)
    .join(' / ')
  const level = (c.classes ?? []).reduce((s, cl) => s + cl.level, 0) || 1
  const vis = VISIBILITY[c.visibility] ?? VISIBILITY.private
  const VisIcon = vis.icon

  const dragProps = arrange
    ? {
        draggable: true,
        onDragStart: (e: DragEvent) => {
          e.dataTransfer.effectAllowed = 'move'
          arrange.onDragStart()
        },
        onDragOver: (e: DragEvent) => e.preventDefault(),
        onDrop: (e: DragEvent) => {
          e.preventDefault()
          arrange.onDrop()
        },
      }
    : {}
  const folder = folderOf(c)
  return (
    <div
      className={`lobby-hero${arrange ? ' is-arrange' : ''}${arrange?.dragging ? ' is-dragging' : ''}${pick ? ' is-picking' : ''}${pick?.on ? ' is-picked' : ''}`}
      {...dragProps}
      onContextMenu={(e) => {
        if (arrange || !onMenu) return
        e.preventDefault()
        onMenu(e.clientX, e.clientY)
      }}
    >
      {arrange && (
        <div className="lobby-arrange">
          <button type="button" disabled={arrange.first} onClick={() => arrange.onMove(-1)} aria-label={`Сдвинуть «${c.character_name}» левее`}>
            <ArrowLeft aria-hidden="true" />
          </button>
          <GripVertical aria-hidden="true" className="lobby-grip" />
          <button type="button" disabled={arrange.last} onClick={() => arrange.onMove(1)} aria-label={`Сдвинуть «${c.character_name}» правее`}>
            <ArrowRight aria-hidden="true" />
          </button>
        </div>
      )}
      <Link
        to={`/characters/${c.id}`}
        className="lobby-hero-link"
        onClick={(e) => {
          if (arrange) e.preventDefault()
          else if (pick) {
            e.preventDefault()
            pick.toggle()
          }
        }}
        draggable={false}
        aria-pressed={pick ? pick.on : undefined}
      >
        <span className="lobby-hero-frame">
          <span className="lobby-hero-art">
            {art && !broken ? (
              <Img src={art} alt="" loading="lazy" onError={() => setBroken(true)} />
            ) : (
              <UserRound className="lobby-hero-fallback" aria-hidden="true" />
            )}
          </span>
        </span>
        <span className="lobby-hero-vis" title={vis.label}>
          <VisIcon aria-hidden="true" />
        </span>
        {pick && (
          <span className="lobby-hero-pick" aria-hidden="true">
            {pick.on && <Check />}
          </span>
        )}
        <EditionBadge edition={c.edition} className="lobby-hero-ed" />
        <span className="lobby-hero-plate">
          <span className="lobby-hero-name">{c.character_name || 'Без имени'}</span>
          <span className="lobby-hero-meta">
            {[classes, raceName].filter(Boolean).join(' · ')}
          </span>
          {folder && (
            <span className="lobby-hero-folder" title="Папка">
              <Folder aria-hidden="true" /> {folder}
            </span>
          )}
        </span>
        <span className="lobby-hero-level" title="Уровень">
          <span>{level}</span>
        </span>
      </Link>
      {onMenu && (
        <button
          type="button"
          className="lobby-hero-menu"
          aria-label={`Меню «${c.character_name || 'персонажа'}»`}
          aria-haspopup="menu"
          title="Копия, папка и другое"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            onMenu(r.left, r.bottom + 4)
          }}
        >
          <MoreHorizontal aria-hidden="true" />
        </button>
      )}
      {onDelete && (
        <button
          type="button"
          className="lobby-hero-del"
          aria-label={`Удалить «${c.character_name || 'персонажа'}»`}
          title="Удалить"
          onClick={onDelete}
        >
          <Trash2 aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

export default function CharactersPage() {
  const navigate = useNavigate()
  const [items, setItems] = useState<Character[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showImport, setShowImport] = useState(false)
  const [importing, setImporting] = useState(false)
  const classes = useBothEditions<GameClass>('classes')
  const races = useBothEditions<Race>('races')
  const subraces = useBothEditions<Subrace>('subraces')

  // арт класса — портрет знамени, если у героя нет своего аватара
  const classById = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes])
  const raceById = useMemo(() => new Map(races.map((r) => [r.id, r])), [races])
  const subraceById = useMemo(() => new Map(subraces.map((s) => [s.id, s])), [subraces])

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await listMyCharacters()
      setItems(Array.isArray(list) ? list : [])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось загрузить персонажей')
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
    setShowImport(hasLegacySheet())
  }, [reload])

  const onDelete = async (c: Character) => {
    if (!c.id) return
    if (!confirm(`Удалить «${c.character_name || 'персонажа'}»?`)) return
    try {
      await deleteCharacter(c.id)
      setItems((prev) => prev.filter((x) => x.id !== c.id))
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Не удалось удалить')
    }
  }

  const dismissImport = () => {
    markLegacyMigrated()
    setShowImport(false)
  }

  const runImport = async () => {
    const data = loadLegacySheet()
    if (!data) {
      dismissImport()
      return
    }
    setImporting(true)
    try {
      // старый локальный лист — из времён 2014: при совпадении имён берём класс 2014
      const byName = (name: string) => {
        const same = classes.filter((c) => c.class_name.toLocaleLowerCase('ru') === name.trim().toLocaleLowerCase('ru'))
        return (same.find((c) => !c.editions?.length || c.editions.includes('2014')) ?? same[0])?.id ?? null
      }
      const created = await createCharacter(sheetDataToCharacter(data, byName))
      markLegacyMigrated()
      setShowImport(false)
      if (created.id) navigate(`/characters/${created.id}`)
      else await reload()
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Импорт не удался')
    } finally {
      setImporting(false)
    }
  }

  const isEmpty = !loading && !error && items.length === 0
  const [lss, setLss] = useState<LssHero[] | null>(null)

  // поиск, фильтры и порядок; сортировка и свой порядок — в браузере
  const [q, setQ] = useState('')
  const [classF, setClassF] = useState('')
  const [raceF, setRaceF] = useState('')
  const [levelF, setLevelF] = useState('')
  // редакция: фильтр и редакция нового героя запоминаются на устройстве
  const [edF, setEdF] = useState<EditionFilter>(() => sanitizeEditionFilter(readPref<unknown>(EDITION_FILTER_KEY, 'all')))
  const [newEd, setNewEd] = useState<Edition>(() => {
    const v = readPref<unknown>(NEW_HERO_EDITION_KEY, DEFAULT_EDITION)
    return isEdition(v) ? v : DEFAULT_EDITION
  })
  useEffect(() => savePref(EDITION_FILTER_KEY, edF), [edF])
  useEffect(() => savePref(NEW_HERO_EDITION_KEY, newEd), [newEd])
  const edCounts = useMemo(() => countByEdition(items), [items])
  const newHref = newHeroHref(newEd)
  const [sort, setSort] = useState<SortKey>(() => readPref<SortKey>(SORT_KEY, 'custom'))
  const [order, setOrder] = useState<string[]>(() => readPref<string[]>(ORDER_KEY, []))
  const [arranging, setArranging] = useState(false)
  const dragId = useRef<string | null>(null)
  useEffect(() => savePref(SORT_KEY, sort), [sort])
  useEffect(() => savePref(ORDER_KEY, order), [order])

  // папки: хранятся у героев на сервере; какая открыта — помнит устройство
  const folders = useMemo(() => heroFolders(items), [items])
  const unfiled = useMemo(() => items.filter((c) => !folderOf(c)).length, [items])
  const [folderPick, setFolderPick] = useState<FolderFilter>(() => sanitizeFolderFilter(readPref<unknown>(FOLDER_KEY, ALL_FOLDERS)))
  useEffect(() => savePref(FOLDER_KEY, folderPick), [folderPick])
  // папку переименовали или опустошили — показываем всех (пока список не загружен, выбор не трогаем)
  const folderF = loading ? folderPick : liveFilter(folderPick, items)
  const [menu, setMenu] = useState<MenuState | null>(null)
  const closeMenu = useCallback(() => setMenu(null), [])
  // выбор нескольких героев: разложить по папкам разом
  const [picked, setPicked] = useState<Set<string> | null>(null)

  const levelOf = (c: Character) => (c.classes ?? []).reduce((s, cl) => s + cl.level, 0) || 1
  /** все герои в своём порядке: сохранённые id сначала, новые — в конец */
  const custom = useMemo(() => {
    const pos = new Map(order.map((id, i) => [id, i]))
    return [...items].sort((a, b) => (pos.get(a.id) ?? 1e6 + Date.parse(a.created_at ?? '0') / 1e13) - (pos.get(b.id) ?? 1e6 + Date.parse(b.created_at ?? '0') / 1e13))
  }, [items, order])
  const shown = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase('ru')
    const [lo, hi] = levelF ? levelF.split('-').map(Number) : [0, 99]
    const list = custom.filter((c) => {
      if (!matchesFolder(c, folderF)) return false
      if (!matchesEditionFilter(c, edF)) return false
      if (needle) {
        const hay = [c.character_name, ...(c.classes ?? []).map((cl) => classById.get(cl.class_id)?.class_name), c.race_id ? raceById.get(c.race_id)?.race_name : ''].join(' ').toLocaleLowerCase('ru')
        if (!hay.includes(needle)) return false
      }
      if (classF && !(c.classes ?? []).some((cl) => cl.class_id === classF)) return false
      if (raceF && c.race_id !== raceF) return false
      const lv = levelOf(c)
      return lv >= lo && lv <= hi
    })
    const by: Record<SortKey, ((a: Character, b: Character) => number) | null> = {
      custom: null,
      name: (a, b) => (a.character_name || '').localeCompare(b.character_name || '', 'ru'),
      'level-desc': (a, b) => levelOf(b) - levelOf(a),
      'level-asc': (a, b) => levelOf(a) - levelOf(b),
      new: (a, b) => Date.parse(b.created_at ?? '0') - Date.parse(a.created_at ?? '0'),
      updated: (a, b) => Date.parse(b.updated_at ?? b.created_at ?? '0') - Date.parse(a.updated_at ?? a.created_at ?? '0'),
    }
    const cmp = by[sort]
    return cmp ? [...list].sort(cmp) : list
    // levelOf — чистая функция
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [custom, q, classF, raceF, levelF, edF, folderF, sort, classById, raceById])
  const otherFilters = !!(q.trim() || classF || raceF || levelF)
  // в папке «свой порядок» расставлять можно: двигаются только её герои
  const arrangeBlocked = otherFilters || edF !== 'all'
  const filtered = arrangeBlocked || folderF !== ALL_FOLDERS

  // свой порядок: сдвиг стрелкой или перетаскиванием (среди видимых)
  const move = (id: string, to: number) => {
    setOrder(reorderSubset(custom.map((c) => c.id), shown.map((c) => c.id), id, to))
  }

  /* ---------- копия и папки ---------- */

  const fail = (e: unknown, text: string) => alert(e instanceof Error ? e.message : text)

  const onCopy = async (c: Character) => {
    try {
      const created = await copyCharacter(c.id)
      setItems((prev) => [...prev, created])
      setOrder(insertAfter(custom.map((x) => x.id), c.id, created.id))
    } catch (e) {
      fail(e, 'Не удалось сделать копию')
    }
  }

  const assign = async (ids: string[], raw: string | null) => {
    const folder = normalizeFolder(raw)
    if (ids.length === 0 || (raw != null && !folder)) return
    try {
      await assignCharacterFolder(ids, folder)
      const set = new Set(ids)
      setItems((prev) => prev.map((c) => (set.has(c.id) ? { ...c, folder } : c)))
    } catch (e) {
      fail(e, 'Не удалось переложить героев')
    }
  }

  const askFolderName = (title: string, current = '') => {
    const v = prompt(title, current)
    return v == null ? null : normalizeFolder(v)
  }

  const renameFolder = async (name: string) => {
    const next = askFolderName('Новое название папки', name)
    if (!next || next === name) return
    if (folders.some((f) => f.name === next) && !confirm(`Папка «${next}» уже есть. Слить папки?`)) return
    try {
      await renameCharacterFolder(name, next)
      setItems((prev) => prev.map((c) => (folderOf(c) === name ? { ...c, folder: next } : c)))
      if (folderF === name) setFolderPick(next)
    } catch (e) {
      fail(e, 'Не удалось переименовать папку')
    }
  }

  const removeFolder = async (name: string, count: number) => {
    if (!confirm(`Удалить папку «${name}»? ${countLabel(count, HEROES)} останутся — просто без папки.`)) return
    try {
      await deleteCharacterFolder(name)
      setItems((prev) => prev.map((c) => (folderOf(c) === name ? { ...c, folder: null } : c)))
    } catch (e) {
      fail(e, 'Не удалось удалить папку')
    }
  }

  /** «В папку…»: существующие папки, новая, убрать из папки */
  const folderEntries = (ids: string[], current: string | null | undefined): MenuEntry[] => [
    ...folders
      .filter((f) => f.name !== current)
      .map<MenuEntry>((f) => ({ id: `to:${f.name}`, label: `В папку «${f.name}»`, icon: <FolderInput />, run: () => void assign(ids, f.name) })),
    {
      id: 'new-folder',
      label: 'В новую папку…',
      icon: <FolderPlus />,
      run: () => {
        const name = askFolderName('Название новой папки')
        if (name) void assign(ids, name)
      },
    },
    ...(current !== null
      ? [{ id: 'unfile', label: 'Убрать из папки', icon: <FolderMinus />, run: () => void assign(ids, null) } satisfies MenuEntry]
      : []),
  ]

  const heroMenu = (c: Character, x: number, y: number) =>
    setMenu({
      x,
      y,
      label: `Герой «${c.character_name || 'Без имени'}»`,
      entries: [
        { id: 'open', label: 'Открыть лист', icon: <ExternalLink />, run: () => navigate(`/characters/${c.id}`) },
        { id: 'copy', label: 'Сделать копию', icon: <Copy />, run: () => void onCopy(c) },
        ...folderEntries([c.id], folderOf(c)),
        { id: 'pick', label: 'Выбрать несколько', icon: <CheckSquare />, run: () => setPicked(new Set([c.id])) },
        { id: 'remove', label: 'Удалить', icon: <Trash2 />, danger: true, run: () => void onDelete(c) },
      ],
    })

  const folderMenu = (name: string, count: number, x: number, y: number) =>
    setMenu({
      x,
      y,
      label: `Папка «${name}»`,
      entries: [
        { id: 'rename', label: 'Переименовать', icon: <PenLine />, run: () => void renameFolder(name) },
        { id: 'remove', label: 'Удалить папку', icon: <Trash2 />, danger: true, run: () => void removeFolder(name, count) },
      ],
    })

  const pickedIds = picked ? shown.filter((c) => picked.has(c.id)).map((c) => c.id) : []
  const togglePick = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev ?? [])
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  // прокрутка ряда кнопками, когда герои не помещаются
  const rowRef = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ left: false, right: false })
  const measure = useCallback(() => {
    const el = rowRef.current
    if (!el) return
    setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 })
  }, [])
  useEffect(() => {
    measure()
    const el = rowRef.current
    if (!el) return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [measure, shown.length, loading])
  const scrollBy = (dir: -1 | 1) => {
    const el = rowRef.current
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' })
  }
  const usedClasses = useMemo(() => [...new Set(items.flatMap((c) => (c.classes ?? []).map((cl) => cl.class_id)))].map((id) => classById.get(id)).filter((x): x is GameClass => !!x), [items, classById])
  const usedRaces = useMemo(() => [...new Set(items.map((c) => c.race_id).filter((x): x is string => !!x))].map((id) => raceById.get(id)).filter((x): x is Race => !!x), [items, raceById])

  // свободные слоты — поровну слева и справа, хотя бы по одному с каждой стороны;
  // без героев центр занимает главный слот «Новый герой»
  const sideFree = isEmpty ? 2 : filtered || arranging ? 0 : Math.max(1, Math.ceil((MIN_SLOTS - items.length) / 2))

  return (
    <section className="chars-page lobby">
      <header className="lobby-head">
        <h1 className="section-title gold-text">Мои персонажи</h1>
        <p className="lobby-sub">
          {isEmpty
            ? 'У вас нет ни одного персонажа — займите свободный слот'
            : items.length > 0
              ? `Героев в отряде: ${items.length}`
              : ' '}
        </p>
      </header>

      {showImport && (
        <div className="chars-banner">
          <div>
            <strong>Найден локальный лист</strong>
            <p>Импортировать его в облако как нового персонажа?</p>
          </div>
          <div className="chars-banner-actions">
            <button type="button" className="cs-btn" disabled={importing} onClick={() => void runImport()}>
              {importing ? 'Импорт…' : 'Импортировать'}
            </button>
            <button type="button" className="cs-btn cs-btn--ghost" onClick={dismissImport}>
              Не сейчас
            </button>
          </div>
        </div>
      )}

      {error && <p className="auth-error">{error}</p>}

      {(items.length > 1 || edF !== 'all') && (
        <div className="lobby-tools" role="search">
          <div className="lobby-ed-filter" role="radiogroup" aria-label="Редакция правил">
            {editionFilterOptions(edCounts).map((o) => (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={edF === o.value}
                className={`sort-btn${edF === o.value ? ' is-active' : ''}`}
                title={o.title}
                onClick={() => setEdF(o.value)}
              >
                {o.label} <span className="lobby-ed-count">{o.count}</span>
              </button>
            ))}
          </div>
          <label className="lobby-search">
            <Search aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Имя, класс или раса" aria-label="Поиск по персонажам" />
            {q && (
              <button type="button" onClick={() => setQ('')} aria-label="Очистить поиск">
                <X aria-hidden="true" />
              </button>
            )}
          </label>
          {usedClasses.length > 1 && (
            <HexSelect label="Класс" icon={<Swords aria-hidden="true" />} value={classF} onChange={setClassF} options={[{ value: '', label: 'Все классы' }, ...usedClasses.map((c) => ({ value: c.id, label: c.class_name }))]} />
          )}
          {usedRaces.length > 1 && (
            <HexSelect label="Раса" icon={<VenetianMask aria-hidden="true" />} value={raceF} onChange={setRaceF} options={[{ value: '', label: 'Все расы' }, ...usedRaces.map((r) => ({ value: r.id, label: r.race_name }))]} />
          )}
          <HexSelect
            label="Уровень"
            icon={<Hexagon aria-hidden="true" />}
            value={levelF}
            onChange={setLevelF}
            options={[
              { value: '', label: 'Любой уровень' },
              { value: '1-4', label: 'Уровни 1–4' },
              { value: '5-10', label: 'Уровни 5–10' },
              { value: '11-16', label: 'Уровни 11–16' },
              { value: '17-20', label: 'Уровни 17–20' },
            ]}
          />
          <HexSelect
            label="Порядок"
            icon={<ArrowUpDown aria-hidden="true" />}
            value={sort}
            defaultValue="custom"
            onChange={(v) => {
              setSort(v as SortKey)
              setArranging(false)
            }}
            options={[
              { value: 'custom', label: 'Свой порядок' },
              { value: 'name', label: 'По имени' },
              { value: 'level-desc', label: 'Сначала старшие' },
              { value: 'level-asc', label: 'Сначала младшие' },
              { value: 'new', label: 'Сначала новые' },
              { value: 'updated', label: 'Недавно изменённые' },
            ]}
          />
          {sort === 'custom' && (
            <button
              type="button"
              className={`sort-btn lobby-arrange-btn${arranging ? ' is-active' : ''}`}
              onClick={() => {
                setArranging((v) => !v)
                setPicked(null)
              }}
              aria-pressed={arranging}
              disabled={arrangeBlocked}
            >
              <GripVertical aria-hidden="true" /> {arranging ? 'Готово' : 'Расставить'}
            </button>
          )}
          <button
            type="button"
            className={`sort-btn lobby-arrange-btn${picked ? ' is-active' : ''}`}
            onClick={() => {
              setPicked((v) => (v ? null : new Set()))
              setArranging(false)
            }}
            aria-pressed={!!picked}
            title="Отметить нескольких героев и разложить по папкам"
          >
            <CheckSquare aria-hidden="true" /> {picked ? 'Готово' : 'Выбрать'}
          </button>
        </div>
      )}
      {folders.length > 0 && (
        <div className="lobby-folders" role="radiogroup" aria-label="Папки героев">
          <button type="button" role="radio" aria-checked={folderF === ALL_FOLDERS} className={`sort-btn${folderF === ALL_FOLDERS ? ' is-active' : ''}`} onClick={() => setFolderPick(ALL_FOLDERS)}>
            Все <span className="lobby-ed-count">{items.length}</span>
          </button>
          {folders.map((f) => (
            <button
              key={f.name}
              type="button"
              role="radio"
              aria-checked={folderF === f.name}
              className={`sort-btn lobby-folder${folderF === f.name ? ' is-active' : ''}`}
              title="Правая кнопка — переименовать или удалить папку"
              onClick={() => setFolderPick(f.name)}
              onContextMenu={(e) => {
                e.preventDefault()
                folderMenu(f.name, f.count, e.clientX, e.clientY)
              }}
            >
              <Folder aria-hidden="true" /> {f.name} <span className="lobby-ed-count">{f.count}</span>
            </button>
          ))}
          {unfiled > 0 && (
            <button type="button" role="radio" aria-checked={folderF === NO_FOLDER} className={`sort-btn${folderF === NO_FOLDER ? ' is-active' : ''}`} onClick={() => setFolderPick(NO_FOLDER)}>
              Без папки <span className="lobby-ed-count">{unfiled}</span>
            </button>
          )}
          {folderF && (
            <button
              type="button"
              className="sort-btn lobby-folder-more"
              aria-label={`Папка «${folderF}»: переименовать или удалить`}
              aria-haspopup="menu"
              title="Переименовать или удалить папку"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                folderMenu(folderF, folders.find((f) => f.name === folderF)?.count ?? 0, r.left, r.bottom + 4)
              }}
            >
              <MoreHorizontal aria-hidden="true" />
            </button>
          )}
        </div>
      )}
      {arranging && <p className="lobby-hint">Перетащите героев или двигайте стрелками. Порядок запомнится.</p>}
      {picked && (
        <div className="lobby-picked" role="toolbar" aria-label="Выбранные герои">
          <span>{pickedIds.length ? `Выбрано: ${countLabel(pickedIds.length, HEROES)}` : 'Щёлкните по героям, чтобы отметить их'}</span>
          <button type="button" className="sort-btn" onClick={() => setPicked(new Set(shown.map((c) => c.id)))} disabled={pickedIds.length === shown.length}>
            Отметить всех
          </button>
          <button
            type="button"
            className="sort-btn"
            disabled={pickedIds.length === 0}
            aria-haspopup="menu"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              setMenu({ x: r.left, y: r.bottom + 4, label: 'Переложить выбранных', entries: folderEntries(pickedIds, undefined) })
            }}
          >
            <FolderInput aria-hidden="true" /> В папку…
          </button>
          <button type="button" className="sort-btn" onClick={() => setPicked(null)}>
            <X aria-hidden="true" /> Отмена
          </button>
        </div>
      )}

      {loading ? (
        <p className="muted lobby-loading">Загрузка…</p>
      ) : (
        <div className="lobby-stage">
          {edges.left && (
            <button type="button" className="lobby-scroll is-left" onClick={() => scrollBy(-1)} aria-label="Прокрутить влево">
              <ChevronLeft aria-hidden="true" />
            </button>
          )}
          {edges.right && (
            <button type="button" className="lobby-scroll is-right" onClick={() => scrollBy(1)} aria-label="Прокрутить вправо">
              <ChevronRight aria-hidden="true" />
            </button>
          )}
          {filtered && shown.length === 0 && !isEmpty && (
            <div className="lobby-none">
              <p>{editionEmptyText(otherFilters ? 'all' : edF)}</p>
              {!otherFilters && edF !== 'all' && (
                <p className="lobby-none-actions">
                  <Link to={newHeroHref(edF)} className="sort-btn">
                    <Plus aria-hidden="true" /> Создать по правилам {edF}
                  </Link>
                  <button type="button" className="sort-btn" onClick={() => setEdF('all')}>
                    Показать всех
                  </button>
                </p>
              )}
            </div>
          )}
          <div
            className="lobby-row"
            ref={rowRef}
            onScroll={measure}
            onWheel={(e) => {
              // колесо мыши крутит ряд вбок, пока есть куда
              const el = e.currentTarget
              if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth) return
              const can = e.deltaY > 0 ? el.scrollLeft + el.clientWidth < el.scrollWidth - 1 : el.scrollLeft > 0
              if (can) el.scrollLeft += e.deltaY
            }}
          >
            {Array.from({ length: sideFree }, (_, i) => (
              <EmptySlot key={`l${i}`} to={newHref} />
            ))}
            {isEmpty ? (
              <EmptySlot main to={newHref} />
            ) : (
              shown.map((c, i) => (
                <HeroBanner
                  key={c.id}
                  c={c}
                  classById={classById}
                  race={c.race_id ? (raceById.get(c.race_id) ?? null) : null}
                  subrace={c.subrace_id ? (subraceById.get(c.subrace_id) ?? null) : null}
                  onDelete={() => void onDelete(c)}
                  onMenu={(x, y) => heroMenu(c, x, y)}
                  pick={picked && !arranging ? { on: picked.has(c.id), toggle: () => togglePick(c.id) } : undefined}
                  arrange={
                    arranging
                      ? {
                          first: i === 0,
                          last: i === shown.length - 1,
                          onMove: (d) => move(c.id, i + d),
                          onDragStart: () => (dragId.current = c.id),
                          onDrop: () => {
                            if (dragId.current && dragId.current !== c.id) move(dragId.current, i)
                            dragId.current = null
                          },
                          dragging: false,
                        }
                      : undefined
                  }
                />
              ))
            )}
            {Array.from({ length: sideFree }, (_, i) => (
              <EmptySlot key={`r${i}`} to={newHref} />
            ))}
          </div>
        </div>
      )}

      <footer className="lobby-actions">
        <span className="lobby-actions-line" aria-hidden="true" />
        <div className="lobby-start-group">
          <Link to={newHref} className="lobby-start">
            <Plus aria-hidden="true" /> {isEmpty ? 'Создать первого' : 'Новый герой'}
          </Link>
          <EditionToggle
            size="compact"
            value={newEd}
            onChange={setNewEd}
            className="lobby-start-ed"
            title={`Новый герой — по правилам ${newEd}`}
          />
        </div>
        <span className="lobby-actions-line" aria-hidden="true" />
      </footer>
      <div className="lobby-import">
        <label className="lobby-import-btn" title="Файл из «Мои персонажи» → экспорт в Long Story Short">
          <FileUp aria-hidden="true" /> Импорт из Long Story Short
          <input
            type="file"
            accept=".json,application/json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              try {
                const heroes = parseLss(await f.text())
                if (heroes.length === 0) throw new Error('В файле нет персонажей')
                setLss(heroes)
              } catch (err) {
                alert(`Не похоже на экспорт Long Story Short: ${err instanceof Error ? err.message : 'файл не читается'}`)
              }
            }}
          />
        </label>
        <label className="lobby-import-btn" title="Файл, скачанный кнопкой «файл» на листе героя">
          <Upload aria-hidden="true" /> Восстановить из копии
          <input
            type="file"
            accept=".json,application/json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              try {
                const created = await createCharacter(parseCharacterBackup(await f.text()))
                if (created.id) navigate(`/characters/${created.id}`)
                else await reload()
              } catch (err) {
                alert(`Не удалось восстановить: ${err instanceof Error ? err.message : 'файл не читается'}`)
              }
            }}
          />
        </label>
      </div>
      {menu && <DirMenu x={menu.x} y={menu.y} label={menu.label} entries={menu.entries} onClose={closeMenu} />}
      {lss && <LssImportDialog heroes={lss} onClose={() => setLss(null)} onDone={() => void reload()} />}
    </section>
  )
}
