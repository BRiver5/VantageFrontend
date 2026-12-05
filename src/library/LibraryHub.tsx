/**
 * Библиотека: все книги сайта на одной странице — сорсбуки (PDF) и романы миров (EPUB).
 * Сверху — что читаешь сейчас, ниже — сорсбуки и саги рядами обложек, справа — авторы.
 * Во вкладке «Библиотека» мира та же страница, но только с книгами этого мира (settingEn).
 */
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BookOpenText, ChevronDown, Search, X } from 'lucide-react'
import { getBookPdfs, getBooks, getSettings, splitTitle } from '../api'
import type { Book, BookPdfInfo, Setting } from '../api'
import { getLibrary, getLibraryWorlds, RU_STATUS_LABEL } from '../api/library'
import type { Library, LibrarySaga, Novel } from '../api/library'
import { loadPosition } from '../reader/readerPrefs'
import { countLabel } from '../lib/plural'
import { Img } from '../media'
import { loadNovelPosition } from './novelProgress'

export const novelPath = (world: string, book: Pick<Novel, 'id'>) => `/library/${world}/${book.id}`

type Kind = 'all' | 'novels' | 'rules' | 'readable'
const KINDS: { id: Kind; label: string }[] = [
  { id: 'all', label: 'Всё' },
  { id: 'novels', label: 'Романы' },
  { id: 'rules', label: 'Сорсбуки' },
  { id: 'readable', label: 'Читать на сайте' },
]

interface Data {
  libs: Library[]
  books: Book[]
  pdfs: Map<string, BookPdfInfo>
  settings: Setting[]
}

/** Одна книга в общем виде: роман или сорсбук. */
interface Item {
  key: string
  to: string
  title: string
  sub: string
  year: number | null
  cover: string | null
  hue: number
  readable: boolean
  status?: Novel['ru_status']
  hay: string
}

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е')
const authorsOf = (author: string) =>
  author
    .replace(/\(.*?\)/g, '')
    .replace(/^ed\.\s*/i, '')
    .split(/,| и |&/)
    .map((a) => a.trim())
    .filter((a) => a && !/разные|антолог|ред\./i.test(a))

function novelItem(world: string, b: Novel, hue: number): Item {
  return {
    key: `n:${world}:${b.id}`,
    to: novelPath(world, b),
    title: b.title_ru,
    sub: '',
    year: b.year,
    cover: b.cover ?? null,
    hue,
    readable: b.epub_size != null,
    status: b.ru_status,
    hay: norm(`${b.title_ru} ${b.title_en} ${b.author}`),
  }
}

function bookItem(b: Book, pdfs: Map<string, BookPdfInfo>): Item {
  const t = splitTitle(b.title)
  return {
    key: `b:${b.id}`,
    to: `/books/${b.id}`,
    title: t.ru,
    sub: b.book_code,
    year: b.published_date ? new Date(b.published_date).getFullYear() : null,
    cover: b.book_cover_url,
    hue: 40,
    readable: pdfs.has(b.id),
    hay: norm(`${b.title} ${b.book_code} ${b.author}`),
  }
}

let cache: Promise<Data> | null = null
function loadData(): Promise<Data> {
  return (cache ??= Promise.all([
    getLibraryWorlds().then((ws) => Promise.all(ws.map((w) => getLibrary(w.world)))),
    getBooks(),
    getBookPdfs().catch(() => [] as BookPdfInfo[]),
    getSettings(),
  ])
    .then(([libs, books, pdfs, settings]) => ({ libs, books, pdfs: new Map(pdfs.map((p) => [p.book_id, p])), settings }))
    .catch((e: unknown) => {
      cache = null
      throw e
    }))
}

// убранное из «Продолжить чтение»: ключ → когда убрали. Позиция чтения остаётся;
// книга вернётся в ряд, если её снова открыть (позиция станет свежее).
const DISMISSED_KEY = 'vantage.library.dismissedReading'

function loadDismissed(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(DISMISSED_KEY) ?? '{}') as Record<string, number>
  } catch {
    return {}
  }
}

export function Cover({ item, progress, kicker, onRemove }: { item: Item; progress?: number; kicker?: string | null; onRemove?: () => void }) {
  return (
    <Link to={item.to} className="lh-cover" style={{ '--hue': item.hue } as CSSProperties} title={item.title}>
      {kicker !== undefined && <span className="lh-cover-kicker">{kicker ?? ' '}</span>}
      <span className="lh-cover-img">
        {item.cover ? <Img src={item.cover} alt="" sizeHint={160} loading="lazy" draggable={false} /> : <span className="lh-cover-blank">{item.title}</span>}
        {onRemove && (
          <button
            type="button"
            className="lh-cover-remove"
            title="Убрать из «Продолжить чтение»"
            aria-label="Убрать из «Продолжить чтение»"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              onRemove()
            }}
          >
            <X />
          </button>
        )}
        {progress != null && (
          <span className="lh-progress" aria-label={`Прочитано ${Math.round(progress * 100)}%`}>
            <span style={{ width: `${Math.max(3, progress * 100)}%` }} />
          </span>
        )}
      </span>
      <span className="lh-cover-title">{item.title}</span>
      <span className="lh-cover-meta">
        {item.status && item.status !== 'none' && <i className={`lh-dot lh-dot--${item.status}`} title={RU_STATUS_LABEL[item.status]} />}
        {[item.year, item.sub].filter(Boolean).join(' · ')}
        {item.readable && <BookOpenText className="lh-readable" aria-label="Можно читать на сайте" />}
      </span>
    </Link>
  )
}

function Row({ title, meta, about, grid, children }: { title: ReactNode; meta?: ReactNode; about?: string; grid?: boolean; children: ReactNode }) {
  const [more, setMore] = useState(false)
  return (
    <section className="lh-section">
      <header className="lh-section-head">
        <h3>{title}</h3>
        {meta && <span className="lh-section-meta">{meta}</span>}
      </header>
      {about && (
        <p className={`lh-about${more ? ' is-open' : ''}`} onClick={() => setMore((m) => !m)}>
          {about}
        </p>
      )}
      <div className={grid ? 'lh-grid' : 'lh-row'}>{children}</div>
    </section>
  )
}

function sagaMeta(books: Novel[]): string {
  const authors = [...new Set(books.flatMap((b) => authorsOf(b.author)))]
  const ys = books.map((b) => b.year)
  const lo = Math.min(...ys)
  const hi = Math.max(...ys)
  return [
    authors.length > 2 ? `${authors.slice(0, 2).join(', ')} и др.` : authors.join(', '),
    lo === hi ? String(lo) : `${lo}–${hi}`,
    countLabel(books.length, ['книга', 'книги', 'книг']),
  ]
    .filter(Boolean)
    .join(' · ')
}

/** Сборные полки (рассказы, отдельные романы, книги для юных) — не главные саги мира, в топ не попадают. */
const COLLECTIONS = new Set(['anthologies', 'anthology', 'tales', 'young', 'standalone'])

type SagaView = { lib: Library; saga: LibrarySaga; books: Novel[]; items: Item[] }

function SagaRow({ s: { saga, books, items }, kind }: { s: SagaView; kind: Kind }) {
  const shown = items.filter((it) => kind !== 'readable' || it.readable)
  if (!shown.length) return null
  const cycles = saga.cycles.length > 1
  let last = -1
  return (
    <Row
      title={
        <>
          <i className="lh-hue" style={{ '--hue': saga.hue } as CSSProperties} />
          {saga.title_ru}
        </>
      }
      meta={sagaMeta(books)}
      about={saga.about}
    >
      {shown.map((it) => {
        const b = books[items.indexOf(it)]
        const kicker = cycles ? (b.cycle !== last ? saga.cycles[b.cycle]?.title_ru : null) : undefined
        last = b.cycle
        return <Cover key={it.key} item={it} kicker={kicker} />
      })}
    </Row>
  )
}

export default function LibraryHub({ settingEn }: { settingEn?: string }) {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)
  // ?q= — поиск по библиотеке снаружи (общий поиск открывает автора так)
  const [params] = useSearchParams()
  const asked = params.get('q') ?? ''
  const [q, setQ] = useState(asked)
  const [seenAsked, setSeenAsked] = useState(asked)
  if (asked !== seenAsked) {
    setSeenAsked(asked)
    setQ(asked)
  }
  const [kind, setKind] = useState<Kind>('all')
  const [opened, setOpened] = useState<Set<string>>(() => new Set()) // миры, где развернуты все саги
  const [dismissed, setDismissed] = useState(loadDismissed)
  const dismiss = (key: string) => {
    const next = { ...dismissed, [key]: Date.now() }
    setDismissed(next)
    try {
      localStorage.setItem(DISMISSED_KEY, JSON.stringify(next))
    } catch {
      /* приватный режим: уберём до перезагрузки */
    }
  }
  const [pick, setPick] = useState('') // мир на общей странице: setting_en в нижнем регистре, '' — все

  useEffect(() => {
    let alive = true
    loadData()
      .then((d) => alive && setData(d))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : String(e)))
    return () => {
      alive = false
    }
  }, [])

  const view = useMemo(() => {
    if (!data) return null
    const en = settingEn?.toLowerCase() || pick
    // миры по числу книг; русское имя — из названия сеттинга «Кринн [Krynn]»
    const worlds = [...data.libs]
      .sort((a, b) => b.books.length - a.books.length)
      .map((l) => {
        const s = data.settings.find((x) => splitTitle(x.settings_title).en?.toLowerCase() === l.setting_en.toLowerCase())
        return {
          lib: l,
          key: l.setting_en.toLowerCase(),
          name: (s && splitTitle(s.settings_title).ru) || l.title_ru,
          picture: s?.settings_picture_urls?.[0] ?? null,
        }
      })
    const libs = en ? data.libs.filter((l) => l.setting_en.toLowerCase() === en) : data.libs
    const settingIds = en ? new Set(data.settings.filter((s) => splitTitle(s.settings_title).en?.toLowerCase() === en).map((s) => s.id)) : null
    const books = data.books.filter((b) => !settingIds || (b.settings_id && settingIds.has(b.settings_id)))
    const rules = books
      .map((b) => bookItem(b, data.pdfs))
      .sort((a, b) => Number(b.readable) - Number(a.readable) || (b.year ?? 0) - (a.year ?? 0))
    const sagas: SagaView[] = []
    for (const { lib } of worlds) {
      if (!libs.includes(lib)) continue
      for (const saga of lib.sagas) {
        const list = lib.books.filter((b) => b.saga === saga.id).sort((a, b) => a.order - b.order)
        if (list.length) sagas.push({ lib, saga, books: list, items: list.map((b) => novelItem(lib.world, b, saga.hue)) })
      }
    }
    // что читаешь сейчас: позиции обеих читалок из этого браузера
    const reading: { item: Item; share: number; at: number }[] = []
    for (const s of sagas) {
      s.books.forEach((b, i) => {
        if (b.epub_size == null) return
        const pos = loadNovelPosition(s.lib.world, b.id)
        if (pos) reading.push({ item: s.items[i], share: pos.share ?? 0, at: pos.at })
      })
    }
    for (const it of rules) {
      if (!it.readable) continue
      const pos = loadPosition(it.key.slice(2))
      if (pos && pos.page > 1) reading.push({ item: it, share: pos.pages ? pos.page / pos.pages : 0, at: pos.at })
    }
    reading.sort((a, b) => b.at - a.at)
    const authorCount = new Map<string, number>()
    for (const s of sagas) for (const b of s.books) for (const a of authorsOf(b.author)) authorCount.set(a, (authorCount.get(a) ?? 0) + 1)
    const photos = Object.assign({}, ...libs.map((l) => l.authors ?? {})) as NonNullable<Library['authors']>
    const authors = [...authorCount.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 18)
      .map(([name, n]) => ({ name, n, photo: photos[name] }))
    return { sagas, rules, worlds, reading, authors, total: sagas.reduce((n, s) => n + s.books.length, 0) }
  }, [data, settingEn, pick])

  if (error) return <p className="status-line is-error">Библиотека не загрузилась: {error}</p>
  if (!view) return <p className="status-line">Открываем библиотеку…</p>

  const reading = view.reading.filter((r) => !(dismissed[r.item.key] >= r.at)).slice(0, 12)
  const words = norm(q).split(/\s+/).filter(Boolean)
  const searching = words.length > 0
  const pass = (it: Item) => (kind !== 'readable' || it.readable) && words.every((w) => it.hay.includes(w))
  const showNovels = kind !== 'rules'
  const showRules = kind !== 'novels'
  const hits = searching
    ? [...(showNovels ? view.sagas.flatMap((s) => s.items) : []), ...(showRules ? view.rules : [])].filter(pass)
    : []

  return (
    <div className={`lh${settingEn ? ' lh--embedded' : ''}`}>
      <div className="lh-main">
        {!settingEn && (
          <header className="lh-head">
            <h1>Библиотека</h1>
            <p>
              {countLabel(view.total, ['роман', 'романа', 'романов'])} и {countLabel(view.rules.length, ['сорсбук', 'сорсбука', 'сорсбуков'])}
            </p>
          </header>
        )}

        <div className="lh-tools">
          <label className="lh-search">
            <Search aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Книга, оригинал или автор" aria-label="Поиск по библиотеке" />
            {q && (
              <button type="button" onClick={() => setQ('')} aria-label="Очистить">
                <X />
              </button>
            )}
          </label>
          <nav className="lh-kinds" aria-label="Что показывать">
            {KINDS.map((k) => (
              <button key={k.id} type="button" className={kind === k.id ? 'is-on' : ''} onClick={() => setKind(k.id)}>
                {k.label}
              </button>
            ))}
          </nav>
        </div>

        {!settingEn && view.worlds.length > 1 && (
          <nav className="lh-worlds" aria-label="Миры">
            <button type="button" className={pick === '' ? 'is-on' : ''} onClick={() => setPick('')}>
              Все миры
            </button>
            {view.worlds.map((w) => (
              <button key={w.key} type="button" className={pick === w.key ? 'is-on' : ''} onClick={() => setPick(pick === w.key ? '' : w.key)}>
                {w.name} <small>{w.lib.books.length}</small>
              </button>
            ))}
          </nav>
        )}

        {searching ? (
          <section className="lh-section">
            <header className="lh-section-head">
              <h3>{hits.length ? `Нашлось: ${hits.length}` : 'Ничего не нашлось'}</h3>
            </header>
            <div className="lh-grid">
              {hits.map((it) => (
                <Cover key={it.key} item={it} />
              ))}
            </div>
          </section>
        ) : (
          <>
            {reading.length > 0 && kind !== 'rules' && (
              <Row title="Продолжить чтение">
                {reading.map((r) => (
                  <Cover key={r.item.key} item={r.item} progress={r.share} onRemove={() => dismiss(r.item.key)} />
                ))}
              </Row>
            )}
            {showRules && view.rules.some((r) => kind !== 'readable' || r.readable) && (
              // на странице сеттинга сорсбуков немного — сеткой в несколько рядов, а не лентой
              <Row title="Сорсбуки" meta="правила, миры и приключения" grid={!!settingEn}>
                {view.rules.filter((r) => kind !== 'readable' || r.readable).map((it) => (
                  <Cover key={it.key} item={it} />
                ))}
              </Row>
            )}
            {showNovels &&
              (settingEn || pick
                ? view.sagas.map((s) => <SagaRow key={`${s.lib.world}:${s.saga.id}`} s={s} kind={kind} />)
                : view.worlds.map((w) => {
                    const sagas = view.sagas.filter((s) => s.lib === w.lib && s.items.some((it) => kind !== 'readable' || it.readable))
                    if (!sagas.length) return null
                    // сначала две самые большие саги мира, остальные — по разворот
                    const top = [...sagas]
                      .sort((a, b) => Number(COLLECTIONS.has(a.saga.id)) - Number(COLLECTIONS.has(b.saga.id)) || b.books.length - a.books.length)
                      .slice(0, 2)
                    // своей картинки у сеттинга нет — размытая обложка первой книги главной саги
                    const art = w.picture ?? top[0].items.find((it) => it.cover)?.cover ?? null
                    const rest = sagas.filter((s) => !top.includes(s))
                    const open = opened.has(w.key)
                    return (
                      <section key={w.key} className="lh-world">
                        <button type="button" className="lh-world-head" onClick={() => { setPick(w.key); window.scrollTo({ top: 0, behavior: 'smooth' }) }} title="Только этот мир">
                          {art && <Img src={art} alt="" sizeHint={1200} loading="lazy" className={w.picture ? undefined : 'is-blurred'} />}
                          <h2>{w.name}</h2>
                          <span>
                            {countLabel(w.lib.books.length, ['роман', 'романа', 'романов'])} · {countLabel(sagas.length, ['сага', 'саги', 'саг'])}
                          </span>
                        </button>
                        {top.map((s) => (
                          <SagaRow key={s.saga.id} s={s} kind={kind} />
                        ))}
                        {rest.length > 0 && (
                          <>
                            {open ? (
                              rest.map((s) => <SagaRow key={s.saga.id} s={s} kind={kind} />)
                            ) : (
                              <div className="lh-fade" aria-hidden="true">
                                <SagaRow s={rest[0]} kind={kind} />
                              </div>
                            )}
                            <button
                              type="button"
                              className={`lh-more${open ? ' is-open' : ''}`}
                              onClick={() => setOpened((o) => {
                                const n = new Set(o)
                                if (open) n.delete(w.key)
                                else n.add(w.key)
                                return n
                              })}
                            >
                              {open ? 'Свернуть' : `Ещё ${countLabel(rest.length, ['сага', 'саги', 'саг'])}`}
                              <ChevronDown aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </section>
                    )
                  }))}
          </>
        )}
      </div>

      {!searching && view.authors.length > 0 && (
        <aside className="lh-side" aria-label="Авторы">
          <h3>Авторы</h3>
          <AuthorHive authors={view.authors} active={q} onPick={setQ} />
          <p className="lh-credit">
            Русские издания — по <a href="https://fantlab.ru" target="_blank" rel="noreferrer noopener">Фантлабу</a>, обложки и портреты — Open Library и Wikimedia Commons.
          </p>
        </aside>
      )}
    </div>
  )
}

type HiveAuthor = { name: string; n: number; photo?: { photo: string; pos?: string; zoom?: number } }

/** Авторы сотами: ряды по 3 и 2 портрета внахлёст, имя — в подписи под ульем. */
function AuthorHive({ authors, active, onPick }: { authors: HiveAuthor[]; active: string; onPick: (name: string) => void }) {
  const [hover, setHover] = useState<HiveAuthor | null>(null)
  const rows: HiveAuthor[][] = []
  for (let i = 0, wide = true; i < authors.length; wide = !wide) {
    rows.push(authors.slice(i, i + (wide ? 3 : 2)))
    i += wide ? 3 : 2
  }
  const shown = hover ?? authors.find((a) => a.name === active) ?? null
  return (
    <div className="lh-hive" onMouseLeave={() => setHover(null)}>
      {rows.map((row, ri) => (
        <div className="lh-hive-row" key={ri}>
          {row.map((a) => (
            <button
              key={a.name}
              type="button"
              className={`lh-hex${a.name === active ? ' is-on' : ''}`}
              onClick={() => onPick(a.name === active ? '' : a.name)}
              onMouseEnter={() => setHover(a)}
              onFocus={() => setHover(a)}
              onBlur={() => setHover(null)}
              aria-label={`${a.name}: ${countLabel(a.n, ['книга', 'книги', 'книг'])}`}
            >
              <span className="lh-hex-in">
                {a.photo ? (
                  <img src={a.photo.photo} alt="" loading="lazy" style={{ objectPosition: a.photo.pos ?? '50% 30%', transformOrigin: a.photo.pos ?? '50% 30%', '--z': a.photo.zoom ?? 1 } as CSSProperties} />
                ) : (
                  <span className="lh-hex-initials">{initials(a.name)}</span>
                )}
              </span>
            </button>
          ))}
        </div>
      ))}
      <p className="lh-hive-caption" aria-hidden="true">
        {shown && (
          <>
            <span>{shown.name}</span>
            <small>{countLabel(shown.n, ['книга', 'книги', 'книг'])}</small>
          </>
        )}
      </p>
    </div>
  )
}

const initials = (name: string) => {
  const words = name.split(/\s+/).filter(Boolean)
  return words.length > 1 ? words[0][0] + words[words.length - 1][0] : name.slice(0, 2)
}
