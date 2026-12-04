/**
 * Вкладка «Библиотека» на странице мира: романы и антологии сеттинга на полках, по сагам.
 * Сверху — поиск и фильтры: поиск приглушает неподходящие корешки прямо на полке, фильтры
 * убирают книги. Для тех, кто пришёл за конкретной книгой, есть вид списком.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { BookOpenText, Library as LibraryIcon, LayoutList, Search, X } from 'lucide-react'
import { getLibrary, getLibraryWorlds, RU_STATUS_LABEL } from '../api/library'
import type { Library, LibrarySaga, Novel } from '../api/library'
import { countLabel } from '../lib/plural'
import { novelPath, Shelf, useSpineHover } from './Shelf'

type Filter = 'all' | 'official' | 'russian' | 'epub'
type View = 'shelves' | 'list'

const FILTERS: { id: Filter; label: string; test: (b: Novel) => boolean }[] = [
  { id: 'all', label: 'Все книги', test: () => true },
  { id: 'official', label: 'Изданы на русском', test: (b) => b.ru_status === 'official' },
  { id: 'russian', label: 'Есть любой перевод', test: (b) => b.ru_status !== 'none' },
  { id: 'epub', label: 'Можно читать здесь', test: (b) => b.epub_size != null },
]

const VIEW_KEY = 'vantage.library.view'

/** Библиотека мира по английскому названию сеттинга; null — у мира её нет, undefined — грузится. */
export function useWorldLibrary(settingEn: string | null | undefined) {
  const [lib, setLib] = useState<Library | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    setLib(undefined)
    if (!settingEn) return
    getLibraryWorlds()
      .then((list) => {
        const w = list.find((x) => x.setting_en.toLowerCase() === settingEn.toLowerCase())
        return w ? getLibrary(w.world) : null
      })
      .then((l) => alive && setLib(l))
      .catch((e: unknown) => {
        if (!alive) return
        setError(e instanceof Error ? e.message : String(e))
        setLib(null)
      })
    return () => {
      alive = false
    }
  }, [settingEn])
  return { lib, error }
}

function norm(s: string): string {
  return s.toLowerCase().replace(/ё/g, 'е')
}

export default function WorldLibrary({ settingEn, worldName }: { settingEn: string; worldName: string }) {
  const { lib, error } = useWorldLibrary(settingEn)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [view, setView] = useState<View>(() => (localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'shelves'))
  const hover = useSpineHover()
  const shelvesRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_KEY, view)
    } catch {
      /* не страшно */
    }
  }, [view])

  const words = useMemo(() => norm(q).split(/\s+/).filter(Boolean), [q])
  const match = useMemo(() => {
    if (!words.length) return undefined
    return (b: Novel) => {
      const hay = norm(`${b.title_ru} ${b.title_en} ${b.author}`)
      return words.every((w) => hay.includes(w))
    }
  }, [words])

  const shelves = useMemo(() => {
    if (!lib) return []
    const test = FILTERS.find((f) => f.id === filter)!.test
    return lib.sagas
      .map((saga) => {
        const books = lib.books.filter((b) => b.saga === saga.id && test(b)).sort((a, b) => a.order - b.order)
        const hits = match ? books.filter(match).length : books.length
        return { saga, books, hits }
      })
      .filter((s) => s.books.length && s.hits)
  }, [lib, filter, match])

  if (lib === undefined && !error) return <p className="status-line">Снимаем книги с полок…</p>
  if (!lib) {
    return (
      <div className="atlas-empty">
        <LibraryIcon aria-hidden="true" />
        <h3>У мира «{worldName}» пока нет библиотеки</h3>
        <p>{error ? `Библиотека не загрузилась: ${error}` : 'Романы и антологии по этому миру ещё не разложены по полкам.'}</p>
      </div>
    )
  }

  const official = lib.books.filter((b) => b.ru_status === 'official').length
  const readable = lib.books.filter((b) => b.epub_size != null).length
  const shown = shelves.reduce((n, s) => n + s.hits, 0)
  const jump = (id: string) => {
    const el = shelvesRef.current?.querySelector<HTMLElement>(`[data-saga="${id}"]`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section className="lib" aria-label={lib.title_ru}>
      <header className="lib-head">
        <div>
          <h2 className="section-title gold-text">{lib.title_ru}</h2>
          <p className="section-sub">
            {countLabel(lib.books.length, ['книга', 'книги', 'книг'])} · {countLabel(lib.sagas.length, ['полка', 'полки', 'полок'])} ·{' '}
            {official} изданы на русском{readable ? ` · ${readable} можно читать здесь` : ''}
          </p>
        </div>
        <div className="lib-view" role="radiogroup" aria-label="Вид">
          <button type="button" role="radio" aria-checked={view === 'shelves'} className={view === 'shelves' ? 'is-on' : ''} onClick={() => setView('shelves')}>
            <LibraryIcon aria-hidden="true" /> Полки
          </button>
          <button type="button" role="radio" aria-checked={view === 'list'} className={view === 'list' ? 'is-on' : ''} onClick={() => setView('list')}>
            <LayoutList aria-hidden="true" /> Список
          </button>
        </div>
      </header>

      <div className="lib-toolbar">
        <label className="lib-search">
          <Search aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Название, оригинал или автор" aria-label="Поиск по библиотеке" />
          {q && (
            <button type="button" onClick={() => setQ('')} aria-label="Очистить поиск">
              <X />
            </button>
          )}
        </label>
        <div className="lib-filters" role="radiogroup" aria-label="Фильтр">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" role="radio" aria-checked={filter === f.id} className={`chip${filter === f.id ? ' is-on' : ''}`} onClick={() => setFilter(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
        {(q || filter !== 'all') && <span className="lib-found">{shown ? `Нашлось: ${shown}` : 'Ничего не нашлось'}</span>}
      </div>

      {view === 'shelves' && (
        <nav className="lib-index" aria-label="Саги">
          {shelves.map(({ saga, hits }) => (
            <button key={saga.id} type="button" style={{ '--spine-hue': saga.hue } as CSSProperties} onClick={() => jump(saga.id)}>
              {saga.title_ru}
              <small>{hits}</small>
            </button>
          ))}
        </nav>
      )}

      <div ref={shelvesRef} className={view === 'shelves' ? 'lib-shelves' : 'lib-list'}>
        {shelves.map(({ saga, books, hits }) =>
          view === 'shelves' ? (
            <section key={saga.id} className="lib-shelf" data-saga={saga.id}>
              <ShelfHead saga={saga} count={books.length} hits={match ? hits : null} />
              <Shelf world={lib.world} saga={saga} books={books} match={match} hover={hover} />
            </section>
          ) : (
            <ListGroup key={saga.id} world={lib.world} saga={saga} books={match ? books.filter(match) : books} />
          ),
        )}
      </div>
      {hover.tip}

      <footer className="lib-legend">
        <span>
          <i className="lib-legend-band lib-legend-band--official" /> {RU_STATUS_LABEL.official}
        </span>
        <span>
          <i className="lib-legend-band lib-legend-band--fan" /> {RU_STATUS_LABEL.fan}
        </span>
        <span>
          <i className="lib-legend-band lib-legend-band--none" /> {RU_STATUS_LABEL.none}: название переведено дословно
        </span>
        <span>
          <i className="lib-legend-ribbon" /> закладка: книгу можно читать на сайте
        </span>
        <span className="lib-legend-src">
          Русские издания — по{' '}
          {lib.sources.map((s) => (
            <a key={s.url} href={s.url} target="_blank" rel="noreferrer noopener">
              {s.name}
            </a>
          ))}
        </span>
      </footer>
    </section>
  )
}

function ShelfHead({ saga, count, hits }: { saga: LibrarySaga; count: number; hits: number | null }) {
  return (
    <header className="lib-shelf-head" style={{ '--spine-hue': saga.hue } as CSSProperties}>
      <h3>{saga.title_ru}</h3>
      <span className="lib-shelf-en">{saga.title_en}</span>
      <span className="lib-shelf-count">{hits != null ? `${hits} из ${count}` : countLabel(count, ['книга', 'книги', 'книг'])}</span>
      {saga.about && <p>{saga.about}</p>}
    </header>
  )
}

function ListGroup({ world, saga, books }: { world: string; saga: LibrarySaga; books: Novel[] }) {
  if (!books.length) return null
  return (
    <section className="lib-group" data-saga={saga.id} style={{ '--spine-hue': saga.hue } as CSSProperties}>
      <h3>
        {saga.title_ru} <small>{saga.title_en}</small>
      </h3>
      <ol>
        {books.map((b) => (
          <li key={b.id}>
            <Link to={novelPath(world, b)} className="lib-item">
              <span className="lib-item-num">{b.order}</span>
              <span className="lib-item-title">
                {b.title_ru}
                {b.title_ru_guess && <sup title="Русского издания нет — перевод названия">*</sup>}
                <small>{b.title_en}</small>
              </span>
              <span className="lib-item-author">{b.author}</span>
              <span className="lib-item-year">{b.year}</span>
              <span className={`lib-status lib-status--${b.ru_status}`}>{RU_STATUS_LABEL[b.ru_status]}</span>
              <span className="lib-item-epub">{b.epub_size != null && <BookOpenText aria-label="Можно читать на сайте" />}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  )
}
