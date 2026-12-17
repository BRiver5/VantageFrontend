/**
 * «Мои персонажи»: лобби героев. Знамёна в ряд со свободными слотами по бокам,
 * поиск, фильтры, свой порядок и папки, выбор нескольких, импорт и восстановление.
 * Части — в pages/heroes/.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { createCharacter, deleteCharacter, listMyCharacters, type Character, type GameClass, type Race, type Subrace } from '../api'
import { hasLegacySheet, loadLegacySheet, markLegacyMigrated, sheetDataToCharacter } from '../characters/sheetMigration'
import type { LssHero } from '../characters/lssImport'
import { LssImportDialog } from '../characters/LssImportDialog'
import { useBothEditions } from '../characters/useNames'
import { EditionToggle } from '../ui/EditionToggle'
import { editionEmptyText } from '../characters/editionFilter'
import { newHeroHref } from '../create/createEdition'
import { DirMenu } from '../ui/directory/ContextMenu'
import { MIN_SLOTS, type MenuState } from './heroes/model'
import { EmptySlot, HeroBanner } from './heroes/HeroBanner'
import { useHeroFilters } from './heroes/useHeroFilters'
import { heroMenus } from './heroes/heroMenus'
import { FolderBar, LobbyTools, PickedBar } from './heroes/LobbyTools'
import { LobbyImport } from './heroes/LobbyImport'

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

  // поиск, фильтры, порядок и папки
  const f = useHeroFilters({ items, loading, classById, raceById })
  const { edF, setEdF, newEd, setNewEd, newHref, arranging, folders, shown, otherFilters, filtered, move, dragId } = f
  const [menu, setMenu] = useState<MenuState | null>(null)
  const closeMenu = useCallback(() => setMenu(null), [])
  // выбор нескольких героев: разложить по папкам разом
  const [picked, setPicked] = useState<Set<string> | null>(null)

  /* ---------- копия и папки ---------- */
  const { folderEntries, heroMenu, folderMenu } = heroMenus({ f, setItems, setMenu, setPicked, navigate, onDelete })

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

      {(items.length > 1 || edF !== 'all') && <LobbyTools f={f} picked={picked} setPicked={setPicked} />}
      {folders.length > 0 && <FolderBar f={f} total={items.length} folderMenu={folderMenu} />}
      {arranging && <p className="lobby-hint">Перетащите героев или двигайте стрелками. Порядок запомнится.</p>}
      {picked && <PickedBar pickedIds={pickedIds} shown={shown} setPicked={setPicked} setMenu={setMenu} folderEntries={folderEntries} />}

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
        <div className="lobby-start-group" data-tour="chars-new">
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
      <LobbyImport setLss={setLss} reload={reload} />
      {menu && <DirMenu x={menu.x} y={menu.y} label={menu.label} entries={menu.entries} onClose={closeMenu} />}
      {lss && <LssImportDialog heroes={lss} onClose={() => setLss(null)} onDone={() => void reload()} />}
    </section>
  )
}
