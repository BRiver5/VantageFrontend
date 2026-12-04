/**
 * Вкладка «Библиотека» на странице мира: романы и антологии сеттинга на полках, по сагам.
 * Сверху — поиск и фильтры: поиск приглушает неподходящие корешки прямо на полке, фильтры
 * убирают книги. Для тех, кто пришёл за конкретной книгой, есть вид списком.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { BookOpenText, ChevronDown, Library as LibraryIcon, Search, X } from 'lucide-react'
import { getLibrary, getLibraryWorlds, RU_STATUS_LABEL } from '../api/library'
import type { Library, LibrarySaga, Novel } from '../api/library'
import { countLabel } from '../lib/plural'
import { novelPath, Shelf, spineLook, useSpineHover } from './Shelf'

type Filter = 'all' | 'official' | 'russian' | 'epub'

const FILTERS: { id: Filter; label: string; test: (b: Novel) => boolean }[] = [
  { id: 'all', label: 'Все книги', test: () => true },
  { id: 'official', label: 'Изданы на русском', test: (b) => b.ru_status === 'official' },
  { id: 'russian', label: 'Есть любой перевод', test: (b) => b.ru_status !== 'none' },
  { id: 'epub', label: 'Можно читать здесь', test: (b) => b.epub_size != null },
]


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
  const [open, setOpen] = useState<Set<string>>(() => new Set())
  const hover = useSpineHover()
  const gridRef = useRef<HTMLDivElement>(null)

  const words = useMemo(() => norm(q).split(/\s+/).filter(Boolean), [q])
  const match = useMemo(() => {
    if (!words.length) return undefined
    return (b: Novel) => words.every((w) => norm(`${b.title_ru} ${b.title_en} ${b.author}`).includes(w))
  }, [words])

  const sagas = useMemo(() => {
    if (!lib) return []
    const test = FILTERS.find((f) => f.id === filter)!.test
    return lib.sagas
      .map((saga) => {
        const books = lib.books.filter((b) => b.saga === saga.id && test(b)).sort((a, b) => a.order - b.order)
        return { saga, books, hits: match ? books.filter(match).length : books.length }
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
  const shown = sagas.reduce((n, s) => n + s.hits, 0)
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else {
        next.add(id)
        requestAnimationFrame(() => gridRef.current?.querySelector(`[data-saga="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }))
      }
      return next
    })

  return (
    <section className="lib" aria-label={lib.title_ru}>
      <header className="lib-head">
        <div>
          <h2 className="section-title gold-text">{lib.title_ru}</h2>
          <p className="section-sub">
            {countLabel(lib.books.length, ['книга', 'книги', 'книг'])} · {countLabel(lib.sagas.length, ['сага', 'саги', 'саг'])} · {official} изданы на русском
            {readable ? ` · ${readable} можно читать здесь` : ''}
          </p>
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

      <div ref={gridRef} className="lib-grid">
        {sagas.map(({ saga, books, hits }) => {
          const isOpen = open.has(saga.id) || Boolean(match)
          const shownBooks = match ? books.filter(match) : books
          return (
            <section key={saga.id} data-saga={saga.id} className={`lib-card${isOpen ? ' is-open' : ''}`} onClick={isOpen ? undefined : () => toggle(saga.id)} style={{ '--spine-hue': saga.hue } as CSSProperties}>
              <button type="button" className="lib-card-head" onClick={(e) => { e.stopPropagation(); toggle(saga.id) }} aria-expanded={isOpen}>
                <span className="lib-card-title">
                  <strong>{saga.title_ru}</strong>
                  <small>{saga.title_en}</small>
                </span>
                <span className="lib-card-count">{match ? `${hits} из ${books.length}` : books.length}</span>
                <ChevronDown className="lib-card-chev" aria-hidden="true" />
              </button>
              {!isOpen && <SagaSummary books={books} hue={saga.hue} />}
              {isOpen && (
                <div className="lib-card-body">
                  {saga.about && <p className="lib-card-about">{saga.about}</p>}
                  <Shelf world={lib.world} saga={saga} books={books} match={match} hover={hover} />
                  <BookRows world={lib.world} saga={saga} books={shownBooks} />
                </div>
              )}
            </section>
          )
        })}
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
          , обложки — Open Library
        </span>
      </footer>
    </section>
  )
}

/** Свёрнутая сага: тонкие корешки цвета саги и сводка. */
function SagaSummary({ books, hue }: { books: Novel[]; hue: number }) {
  const authors = [...new Set(books.map((b) => b.author.split(',')[0].replace(/\(.*\)/, '').trim()))]
  const years = books.map((b) => b.year)
  const ru = books.filter((b) => b.ru_status === 'official').length
  const epub = books.filter((b) => b.epub_size != null).length
  return (
    <div className="lib-card-sum">
      <div className="lib-mini" aria-hidden="true">
        {books.map((b) => (
          <i key={b.id} className={`lib-mini-b lib-mini-b--${b.ru_status}`} style={spineLook(b, hue)} />
        ))}
      </div>
      <span className="lib-card-meta">
        {authors.slice(0, 2).join(', ')}
        {authors.length > 2 ? ' и др.' : ''} · {Math.min(...years)}
        {Math.max(...years) !== Math.min(...years) ? `–${Math.max(...years)}` : ''}
      </span>
      <span className="lib-card-meta">
        {ru ? `${ru} изданы на русском` : 'на русском не издавалась'}
        {epub ? ` · ${epub} EPUB` : ''}
      </span>
    </div>
  )
}

/** Раскрытая сага: подробный список под полкой, циклы — подзаголовками. */
function BookRows({ world, saga, books }: { world: string; saga: LibrarySaga; books: Novel[] }) {
  let last = -1
  return (
    <ol className="lib-rows">
      {books.map((b) => {
        const cycle = saga.cycles.length > 1 && b.cycle !== last ? saga.cycles[b.cycle]?.title_ru : null
        last = b.cycle
        return (
          <li key={b.id}>
            {cycle && <h4 className="lib-rows-cycle">{cycle}</h4>}
            <Link to={novelPath(world, b)} className="lib-row-item">
              <span className="lib-row-cover" style={spineLook(b, saga.hue)}>
                {b.cover ? <img src={b.cover} alt="" loading="lazy" /> : <span>{b.order}</span>}
              </span>
              <span className="lib-row-main">
                <span className="lib-row-title">
                  {b.order}. {b.title_ru}
                  {b.title_ru_guess && <sup title="Русского издания нет — перевод названия">*</sup>}
                  <small>{b.title_en}</small>
                </span>
                <span className="lib-row-meta">
                  {b.author} · {b.year}
                </span>
                {b.summary && <span className="lib-row-sum">{b.summary}</span>}
              </span>
              <span className={`lib-status lib-status--${b.ru_status}`}>{RU_STATUS_LABEL[b.ru_status]}</span>
              <span className="lib-item-epub">{b.epub_size != null && <BookOpenText aria-label="Можно читать на сайте" />}</span>
            </Link>
          </li>
        )
      })}
    </ol>
  )
}
