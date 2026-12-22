/**
 * Поиск по всему сайту: окно поверх любой страницы. Открывается сочетанием
 * Ctrl+K (⌘K) или «/», кнопкой в меню и строкой на главной. Ищет сервер: он
 * понимает русский и английский, неверную раскладку и опечатки.
 *
 * Стрелки ходят по результатам, Enter открывает, Esc закрывает. Сверху — разделы
 * со счётчиками: нажатие сужает поиск до раздела.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { BookOpen, CornerDownLeft, Globe2, Loader2, ScrollText, Search, Shield, Zap, Feather, LibraryBig, History } from 'lucide-react'
import { BackgroundsIcon, BestiaryIcon, ClassesIcon, EquipmentIcon, FeatsIcon, ItemsIcon, LanguagesIcon, RacesIcon, SpellsIcon, SubracesIcon, TermsIcon } from '../ui/SectionIcons'
import type { LucideIcon } from 'lucide-react'
import { searchCatalog, searchEdition, type SearchHit, type SearchResult } from '../api'
import { OtherEditionNote } from '../editions/EditionControls'
import { otherEditionOf, preferredEditionFirst, withRecordEdition } from '../editions/edition'
import { useUserSettings } from '../settings/settings'
import { matches } from '../input/keybindings'
import { rankByQuery } from './fuzzy'
import { notifyPaletteOpen, usePaletteCommands, type PaletteCommand } from './paletteCommands'
import { clearRecent, useRecent, type RecentEntry } from '../recent/store'
import { recentMeta } from '../recent/meta'
import { Button, CloseButton, Segmented, TextField } from '../ui/kit'

/** Раздел → страница и значок. Без страницы (способности классов) результат раскрывается на месте */
const ENTITY: Record<string, { path: string | null; icon: LucideIcon; label: string; to?: (id: string) => string }> = {
  classes: { path: '/classes', icon: ClassesIcon, label: 'Классы' },
  subclasses: { path: '/subclasses', icon: Shield, label: 'Подклассы' },
  races: { path: '/races', icon: RacesIcon, label: 'Расы' },
  subraces: { path: '/subraces', icon: SubracesIcon, label: 'Подрасы' },
  backgrounds: { path: '/backgrounds', icon: BackgroundsIcon, label: 'Предыстории' },
  feats: { path: '/feats', icon: FeatsIcon, label: 'Черты' },
  spells: { path: '/spells', icon: SpellsIcon, label: 'Заклинания' },
  equipment: { path: '/equipment', icon: EquipmentIcon, label: 'Снаряжение' },
  items: { path: '/items', icon: ItemsIcon, label: 'Предметы' },
  creatures: { path: '/bestiary', icon: BestiaryIcon, label: 'Бестиарий' },
  abilities: { path: null, icon: Zap, label: 'Способности' },
  terms: { path: '/terms', icon: TermsIcon, label: 'Термины D&D' },
  languages: { path: '/languages', icon: LanguagesIcon, label: 'Языки' },
  termins: { path: '/termins', icon: ScrollText, label: 'Термины' },
  books: { path: '/books', icon: BookOpen, label: 'Книги' },
  settings: { path: '/settings', icon: Globe2, label: 'Миры' },
  // id романа — «мир/книга»; автор открывает библиотеку с поиском по имени
  novels: { path: '/library', icon: LibraryBig, label: 'Романы' },
  'novel-authors': { path: '/library', icon: Feather, label: 'Авторы романов', to: (id) => `/library?q=${encodeURIComponent(id)}` },
}
const metaOf = (entity: string, title?: string) => ENTITY[entity] ?? { path: null, icon: Search, label: title ?? entity }

const PAGE = 20
const DEBOUNCE_MS = 220

/* ---------- контекст: открыть поиск откуда угодно ---------- */

const SearchContext = createContext<(initial?: string) => void>(() => {})
export const useOpenSearch = () => useContext(SearchContext)

export function SearchProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<{ initial: string } | null>(null)
  const openSearch = useCallback((initial = '') => setOpen({ initial }), [])
  const { pathname } = useLocation()
  // в комнате палитра ещё и выполняет действия: их список даёт сама комната
  const commands = usePaletteCommands()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // сочетание уже занято полем (Ctrl+K — ссылка в редакторе кодекса)
      if (e.defaultPrevented) return
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))
      if (matches(e, 'search.open')) {
        e.preventDefault()
        setOpen((o) => (o ? null : { initial: '' }))
      } else if (!typing && matches(e, 'search.quick')) {
        e.preventDefault()
        setOpen({ initial: '' })
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  // в комнате без списка действий (экран ещё грузится) палитру не открываем
  const blocked = pathname.startsWith('/rooms/') && pathname !== '/rooms/' && !commands
  const shown = !!open && !blocked
  useEffect(() => {
    if (shown) notifyPaletteOpen()
  }, [shown])

  return (
    <SearchContext.Provider value={openSearch}>
      {children}
      {open && !blocked && <SearchPalette key={open.initial} initial={open.initial} commands={commands} onClose={() => setOpen(null)} />}
    </SearchContext.Provider>
  )
}

/* ---------- окно ---------- */

/** Подсветить найденное в тексте; регистр не важен */
function Mark({ text, q }: { text: string; q: string }) {
  const words = q
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 1)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (!words.length) return <>{text}</>
  const parts = text.split(new RegExp(`(${words.join('|')})`, 'gi'))
  return (
    <>
      {parts.map((p, i) => (i % 2 === 1 ? <mark key={i}>{p}</mark> : p))}
    </>
  )
}

function SearchPalette({ initial, commands, onClose }: { initial: string; commands: PaletteCommand[] | null; onClose: () => void }) {
  const navigate = useNavigate()
  const [q, setQ] = useState(initial)
  const [entity, setEntity] = useState<string | null>(null)
  const [result, setResult] = useState<SearchResult | null>(null)
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(false)
  const [more, setMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [active, setActive] = useState(0)
  const [expanded, setExpanded] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const query = q.trim()
  // редакция поиска (раздела или общая): подписка на настройки — смена перезапрашивает
  useUserSettings()
  const edition = searchEdition(entity ? [entity] : undefined)

  // запрос с задержкой; прежний обрывается
  useEffect(() => {
    if (!query) {
      setResult(null)
      setCounts({})
      setError(null)
      return
    }
    const ctrl = new AbortController()
    const t = setTimeout(() => {
      setLoading(true)
      setError(null)
      searchCatalog(query, { entities: entity ? [entity] : undefined, limit: PAGE, signal: ctrl.signal, edition, otherEditions: true })
        .then((r) => {
          setResult(r)
          setActive(0)
          setExpanded(null)
          // счётчики разделов берём из общего поиска, чтобы фильтр не обнулял соседей
          if (!entity) setCounts(r.counts)
        })
        .catch((e: unknown) => {
          if ((e as { name?: string })?.name !== 'AbortError') setError('Поиск сейчас недоступен. Попробуйте ещё раз.')
        })
        .finally(() => setLoading(false))
    }, DEBOUNCE_MS)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [query, entity, edition])

  // записи выбранной редакции — первыми, найденные только в другой — следом, с подписью
  const items = useMemo(() => preferredEditionFirst(result?.items ?? []), [result])
  // действия комнаты — над находками кодекса; стрелки ходят по общему списку
  const cmds = useMemo(() => (commands ? rankByQuery(query, commands, query ? 8 : 60) : []), [commands, query])
  // пустой запрос: недавно открытые записи — по ним тоже ходят стрелки
  const allRecent = useRecent()
  const recent = useMemo(() => (query || commands ? [] : allRecent.filter((r) => recentMeta(r).href)), [allRecent, query, commands])
  const total = cmds.length + items.length + recent.length
  const runCmd = (c: PaletteCommand) => {
    onClose()
    c.run()
  }
  const hasMore = !!result && result.items.length < result.total

  const loadMore = async () => {
    if (!result) return
    setMore(true)
    try {
      const r = await searchCatalog(query, { entities: entity ? [entity] : undefined, skip: result.items.length, limit: PAGE, edition, otherEditions: true })
      setResult({ ...r, items: [...result.items, ...r.items] })
    } catch {
      setError('Не удалось догрузить.')
    } finally {
      setMore(false)
    }
  }

  const go = (hit: SearchHit) => {
    const meta = metaOf(hit.entity, hit.entity_title)
    if (!meta.path) {
      setExpanded((x) => (x === hit.id ? null : hit.id))
      return
    }
    onClose()
    // запись другой редакции открывается в своей: ?ed= — её переключатель покажет ту же редакцию
    navigate(withRecordEdition(meta.to ? meta.to(hit.id) : `${meta.path}/${hit.id}`, hit))
  }

  const openRecent = (r: RecentEntry) => {
    const href = recentMeta(r).href
    if (!href) return
    onClose()
    navigate(href)
  }

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])
  useEffect(() => setActive(0), [query])

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      if (q) setQ('')
      else onClose()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(total - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter' && active < cmds.length && cmds[active]) {
      e.preventDefault()
      runCmd(cmds[active])
    } else if (e.key === 'Enter' && items[active - cmds.length]) {
      e.preventDefault()
      go(items[active - cmds.length])
    } else if (e.key === 'Enter' && recent[active - cmds.length]) {
      e.preventDefault()
      openRecent(recent[active - cmds.length])
    }
  }

  const sections = Object.entries(counts).sort((a, b) => b[1] - a[1])

  return createPortal(
    <div className="gs-layer" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="gs" role="dialog" aria-modal="true" aria-label={commands ? 'Команды и поиск' : 'Поиск по сайту'} onKeyDown={onKey}>
        <div className="gs-input">
          <TextField
            className="gs-input-field"
            icon={loading ? <Loader2 className="gs-spin" aria-hidden="true" /> : <Search aria-hidden="true" />}
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={commands ? 'Команда, статья или поиск по кодексу…' : 'Заклинание, монстр, класс, предмет…'}
            aria-label="Что ищем"
            aria-controls="gs-results"
            aria-activedescendant={
              active < cmds.length
                ? cmds[active]
                  ? `gs-cmd-${cmds[active].id}`
                  : undefined
                : items[active - cmds.length]
                  ? `gs-${items[active - cmds.length].entity}-${items[active - cmds.length].id}`
                  : recent[active - cmds.length]
                    ? `gs-recent-${active - cmds.length}`
                    : undefined
            }
          />
          <CloseButton onClick={onClose} />
        </div>

        {sections.length > 1 && (
          <Segmented
            className="gs-chips"
            label="Раздел"
            inline={false}
            value={entity ?? ''}
            onChange={(v) => setEntity(v === '' || v === entity ? null : v)}
            options={[
              {
                value: '',
                label: (
                  <>
                    Всё <small>{Object.values(counts).reduce((a, b) => a + b, 0)}</small>
                  </>
                ),
              },
              ...sections.map(([key, n]) => {
                const Icon = metaOf(key).icon
                return {
                  value: key,
                  icon: <Icon aria-hidden="true" />,
                  label: (
                    <>
                      {metaOf(key).label} <small>{n}</small>
                    </>
                  ),
                }
              }),
            ]}
          />
        )}

        <div className="gs-body" ref={listRef}>
          {cmds.length > 0 && (
            <ol className="gs-list gs-cmds" role="listbox" aria-label="Действия">
              {cmds.map((c, i) => {
                const Icon = c.icon ?? CornerDownLeft
                const head = i === 0 || cmds[i - 1].group !== c.group
                return (
                  <li key={c.id} id={`gs-cmd-${c.id}`} role="option" aria-selected={i === active} data-i={i}>
                    {head && <span className="gs-group">{c.group}</span>}
                    <button type="button" className={`gs-row gs-cmd${i === active ? ' is-active' : ''}`} onMouseMove={() => setActive(i)} onClick={() => runCmd(c)}>
                      <span className="gs-hit-icon">
                        <Icon aria-hidden="true" />
                      </span>
                      <span className="gs-hit-body">
                        <b>
                          <Mark text={c.label} q={query} />
                        </b>
                      </span>
                      {c.hint && <span className="gs-hit-kind">{c.hint}</span>}
                      {i === active && <CornerDownLeft className="gs-hit-enter" aria-hidden="true" />}
                    </button>
                  </li>
                )
              })}
            </ol>
          )}
          {!query ? (
            commands ? null : (
            <div className="gs-empty">
              {recent.length > 0 && (
                <div className="gs-recent">
                  <span className="gs-group gs-recent-head">
                    <span>
                      <History aria-hidden="true" /> Недавно открытое
                    </span>
                    <Button variant="link" className="gs-recent-clear" onClick={clearRecent}>
                      Очистить
                    </Button>
                  </span>
                  <ol id="gs-results" className="gs-list" role="listbox" aria-label="Недавно открытое">
                    {recent.map((r, j) => {
                      const i = j + cmds.length
                      const { icon: Icon, label } = recentMeta(r)
                      return (
                        <li key={`${r.kind}:${r.ref_id}`} id={`gs-recent-${j}`} role="option" aria-selected={i === active} data-i={i}>
                          <button type="button" className={`gs-row${i === active ? ' is-active' : ''}`} onMouseMove={() => setActive(i)} onClick={() => openRecent(r)}>
                            <span className="gs-hit-icon">
                              <Icon aria-hidden="true" />
                            </span>
                            <span className="gs-hit-body">
                              <b>{r.title}</b>
                              {r.subtitle && <span className="gs-hit-snippet">{r.subtitle}</span>}
                            </span>
                            <span className="gs-hit-kind">{label}</span>
                            {i === active && <CornerDownLeft className="gs-hit-enter" aria-hidden="true" />}
                          </button>
                        </li>
                      )
                    })}
                  </ol>
                </div>
              )}
              <p>Ищите по всему кодексу: классы, расы, заклинания, бестиарий, предметы, книги и миры.</p>
              <p className="gs-tip">
                <kbd>Ctrl</kbd> <kbd>K</kbd> или <kbd>/</kbd> — открыть с любой страницы.
              </p>
            </div>
            )
          ) : error ? (
            <p className="gs-empty">{error}</p>
          ) : result && items.length === 0 && !loading && cmds.length === 0 ? (
            <p className="gs-empty">По запросу «{query}» ничего не нашлось.</p>
          ) : (
            <ol id="gs-results" className="gs-list" role="listbox" aria-label="Результаты">
              {items.map((hit, j) => {
                const i = j + cmds.length
                const meta = metaOf(hit.entity, hit.entity_title)
                const Icon = meta.icon
                const open = expanded === hit.id
                return (
                  <li key={`${hit.entity}-${hit.id}`} id={`gs-${hit.entity}-${hit.id}`} role="option" aria-selected={i === active} data-i={i}>
                    <button type="button" className={`gs-row${i === active ? ' is-active' : ''}${open ? ' is-open' : ''}`} onMouseMove={() => setActive(i)} onClick={() => go(hit)}>
                      <span className="gs-hit-icon">
                        <Icon aria-hidden="true" />
                      </span>
                      <span className="gs-hit-body">
                        <b>
                          <Mark text={hit.title} q={query} />
                          {hit.alias && <i> · {hit.alias}</i>}
                        </b>
                        <OtherEditionNote edition={otherEditionOf(hit)} />
                        {hit.snippet && (
                          <span className={`gs-hit-snippet${open ? ' is-full' : ''}`}>
                            <Mark text={hit.snippet} q={query} />
                          </span>
                        )}
                      </span>
                      <span className="gs-hit-kind">{hit.entity_title || meta.label}</span>
                      {i === active && <CornerDownLeft className="gs-hit-enter" aria-hidden="true" />}
                    </button>
                  </li>
                )
              })}
              {hasMore && (
                <li className="gs-more">
                  <Button disabled={more} onClick={() => void loadMore()}>
                    {more ? 'Загружаем…' : `Показать ещё (${result.total - items.length})`}
                  </Button>
                </li>
              )}
            </ol>
          )}
        </div>
        <footer className="gs-foot">
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> выбрать
          </span>
          <span>
            <kbd>Enter</kbd> открыть
          </span>
          <span>
            <kbd>Esc</kbd> закрыть
          </span>
        </footer>
      </div>
    </div>,
    document.body,
  )
}

/** Строка поиска на главной: выглядит как поле, открывает окно поиска */
export function SearchBar() {
  const openSearch = useOpenSearch()
  return (
    <button type="button" className="ui-field-box gs-bar" onClick={() => openSearch()}>
      <Search aria-hidden="true" />
      <span>Найти заклинание, монстра, класс, предмет…</span>
      <kbd>Ctrl K</kbd>
    </button>
  )
}
