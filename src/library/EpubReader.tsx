/**
 * Читалка EPUB для книг библиотеки (epub.js). Оформление и раскладка — общие с PDF-читалкой
 * сорсбуков (классы reader-*): шапка, оглавление сбоку, листание, ползунок внизу.
 *
 * Файл качается целиком по временной ссылке и кладётся в Cache Storage (reader/pdfCache):
 * второй раз книга открывается мгновенно. Где остановился читатель (CFI), разметка страниц
 * и вкусы (тема, шрифт) — в localStorage (./novelProgress).
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Maximize, Minimize, PanelLeft, Rows3, BookOpen, AArrowDown, AArrowUp } from 'lucide-react'
import ePub from 'epubjs'
import type { Book, Rendition, Location as EpubLocation, NavItem } from 'epubjs'
import { ApiError, resolvePdfUrl } from '../api'
import { getEpubLinks, getNovel } from '../api/library'
import type { EpubLinks, NovelFull } from '../api/library'
import { useAuth } from '../auth/AuthContext'
import { readCachedPdf, savePdfToCache } from '../reader/pdfCache'
import {
  loadLocations,
  loadNovelPosition,
  loadReaderPrefs,
  saveLocations,
  saveNovelPosition,
  saveReaderPrefs,
  type NovelReaderPrefs,
  type ReaderTheme,
} from './novelProgress'
import { novelPath } from './LibraryHub'
import { writeString, readString } from '../lib/storage'
import { useAsync } from '../hooks/useAsync'
import { SiteMusicButton } from '../music/SiteMusicPanel'
import { IconButton, Segmented, Slider, Tabs } from '../ui/kit'

type Flow = 'paginated' | 'scrolled-doc'

/**
 * В «Ленте» прокрутка на всю ширину окна (полоса у края экрана), а строка — колонкой
 * ~760px посередине: широкие поля вместо узкого контейнера. vw внутри книги — ширина её окна.
 * Через стили книги с !important: свои отступы epub.js пишет в style и перетёр бы override.
 */
const COLUMN_PAD = 'max(24px, calc((100vw - 760px) / 2)) !important'
type TocRow = { id: string; href: string; label: string; depth: number }

const THEMES: { id: ReaderTheme; label: string; bg: string; fg: string; link: string }[] = [
  { id: 'parchment', label: 'Пергамент', bg: '#f3e8cd', fg: '#2b2116', link: '#7a4f13' },
  { id: 'sepia', label: 'Сепия', bg: '#e9d9b8', fg: '#3b2a17', link: '#6b3f0c' },
  { id: 'night', label: 'Ночь', bg: '#16171b', fg: '#d9d2c2', link: '#e3c46e' },
]
const FLOW_KEY = 'vantage.novel.flow'
const LOC_CHARS = 1600

function flattenToc(items: NavItem[], depth = 0, out: TocRow[] = []): TocRow[] {
  for (const it of items) {
    out.push({ id: it.id || `${it.href}#${out.length}`, href: it.href, label: it.label.trim(), depth })
    if (it.subitems?.length) flattenToc(it.subitems, depth + 1, out)
  }
  return out
}

const baseHref = (href: string) => href.split('#')[0].replace(/^\.?\//, '')

/** Файл книги: из кеша браузера или по ссылке (и сразу в кеш). */
async function fetchEpub(world: string, id: string, links: EpubLinks, onProgress: (share: number) => void, signal: AbortSignal): Promise<ArrayBuffer> {
  const cacheKey = `novel-${world}-${id}`
  const cached = await readCachedPdf(cacheKey, links.version)
  if (cached) return cached
  const url = resolvePdfUrl(links.read_url)
  if (await savePdfToCache(cacheKey, links.version, url, onProgress, signal)) {
    const saved = await readCachedPdf(cacheKey, links.version)
    if (saved) return saved
  }
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`Книга не скачалась: ${res.status}`)
  return res.arrayBuffer()
}

export default function EpubReader() {
  const { world = '', id = '' } = useParams<{ world: string; id: string }>()
  const location = useLocation()
  const { user, ready } = useAuth()

  const rootRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const bookRef = useRef<Book | null>(null)
  const rendRef = useRef<Rendition | null>(null)
  const tocRef = useRef<TocRow[]>([])

  const [meta, setMeta] = useState<NovelFull | null>(null)
  const [links, setLinks] = useState<EpubLinks | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loadShare, setLoadShare] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [toc, setToc] = useState<TocRow[]>([])
  const [panel, setPanel] = useState(false)
  const [prefs, setPrefs] = useState<NovelReaderPrefs>(loadReaderPrefs)
  const [flow, setFlow] = useState<Flow>(() => (readString(FLOW_KEY) === 'scrolled-doc' ? 'scrolled-doc' : 'paginated'))
  const [locReady, setLocReady] = useState(false)
  const [where, setWhere] = useState<{ cfi: string; share: number | null; chapter: string; href: string; atStart: boolean; atEnd: boolean } | null>(null)
  const [scrub, setScrub] = useState<number | null>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const narrow = typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches

  // книга и ссылки
  useAsync(
    [world, id, user],
    () => {
      if (!user) return
      return Promise.all([getNovel(world, id), getEpubLinks(world, id)])
    },
    ([m, l]) => {
      setMeta(m)
      setLinks(l)
    },
    (e: unknown) => {
      setError(e instanceof ApiError && e.status === 404 ? 'У этой книги нет EPUB' : e instanceof Error ? e.message : String(e))
    },
  )

  const chapterOf = useCallback((href: string) => {
    const base = baseHref(href)
    let found = ''
    for (const row of tocRef.current) if (baseHref(row.href) === base) found = row.label
    return found
  }, [])

  // открыть книгу
  useEffect(() => {
    if (!links || !stageRef.current) return
    const ctrl = new AbortController()
    let book: Book | null = null
    let alive = true
    const stage = stageRef.current
    ;(async () => {
      try {
        const data = await fetchEpub(world, id, links, setLoadShare, ctrl.signal)
        if (!alive) return
        book = ePub(data as unknown as string)
        bookRef.current = book
        const rendition = book.renderTo(stage, {
          width: '100%',
          height: '100%',
          flow,
          spread: 'auto',
          minSpreadWidth: 1000,
          allowScriptedContent: false,
        } as Parameters<Book['renderTo']>[1])
        rendRef.current = rendition
        for (const t of THEMES) {
          rendition.themes.register(t.id, {
            body: {
              background: `${t.bg} !important`,
              color: `${t.fg} !important`,
              'font-family': "'Literata', 'PT Serif', Georgia, serif !important",
              'line-height': '1.6 !important',
              'text-align': 'justify',
              hyphens: 'auto',
            },
            'p, div, span, li': { color: 'inherit !important', 'font-family': 'inherit !important' },
            a: { color: `${t.link} !important` },
            img: { 'max-width': '100% !important', height: 'auto !important' },
            // в «Ленте» окно книги растёт по содержимому: высота в vh у картинок схлопывается в ноль
            'html.v-scrolled img': { 'max-height': 'none !important' },
            'html.v-scrolled body': { 'padding-left': COLUMN_PAD, 'padding-right': COLUMN_PAD },
          })
        }
        const p = loadReaderPrefs()
        rendition.themes.select(p.theme)
        rendition.themes.fontSize(`${p.font}%`)

        // листание с клавиатуры, когда фокус внутри страницы книги, и свайпы
        rendition.on('keydown', (e: KeyboardEvent) => onKey(e))
        rendition.hooks.content.register((contents: { document: Document }) => {
          contents.document.documentElement.classList.toggle('v-scrolled', rendition.settings.flow === 'scrolled-doc')
          let x0 = 0
          let y0 = 0
          contents.document.addEventListener('touchstart', (e) => {
            x0 = e.touches[0].clientX
            y0 = e.touches[0].clientY
          }, { passive: true })
          contents.document.addEventListener('touchend', (e) => {
            const dx = e.changedTouches[0].clientX - x0
            const dy = e.changedTouches[0].clientY - y0
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) void (dx < 0 ? rendition.next() : rendition.prev())
          }, { passive: true })
        })

        rendition.on('relocated', (loc: EpubLocation) => {
          const b = bookRef.current
          const ready = Boolean(b && b.locations.length())
          const share = ready ? b!.locations.percentageFromCfi(loc.start.cfi) : null
          const chapter = chapterOf(loc.start.href)
          setWhere({ cfi: loc.start.cfi, share, chapter, href: loc.start.href, atStart: loc.atStart, atEnd: loc.atEnd })
          saveNovelPosition(world, id, { cfi: loc.start.cfi, share, chapter })
        })

        book.loaded.navigation.then((nav) => {
          const rows = flattenToc(nav.toc)
          tocRef.current = rows
          if (alive) setToc(rows)
        })

        const pos = loadNovelPosition(world, id)
        await rendition.display(pos?.cfi || undefined)
        if (!alive) return
        setLoaded(true)

        // разметка страниц для процентов и ползунка
        await book.ready
        const saved = loadLocations(world, id, links.version)
        if (saved) book.locations.load(saved)
        else {
          await book.locations.generate(LOC_CHARS)
          saveLocations(world, id, links.version, book.locations.save())
        }
        if (!alive) return
        setLocReady(true)
        const cur = rendition.currentLocation() as unknown as EpubLocation | undefined
        if (cur?.start) {
          const share = book.locations.percentageFromCfi(cur.start.cfi)
          setWhere((w) => (w ? { ...w, share } : w))
          saveNovelPosition(world, id, { cfi: cur.start.cfi, share, chapter: chapterOf(cur.start.href) })
        }
      } catch (e) {
        if (alive && !ctrl.signal.aborted) setError(e instanceof Error ? e.message : String(e))
      }
    })()
    return () => {
      alive = false
      ctrl.abort()
      rendRef.current = null
      bookRef.current = null
      book?.destroy()
      setLoaded(false)
      setLocReady(false)
    }
    // flow меняется на лету (rendition.flow), книгу из-за него не переоткрываем
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [links, world, id, chapterOf])

  const next = useCallback(() => void rendRef.current?.next(), [])
  const prev = useCallback(() => void rendRef.current?.prev(), [])

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void rootRef.current?.requestFullscreen?.().catch(() => {})
  }, [])

  // onKey вызывается и из iframe книги — через ref, чтобы не пересоздавать книгу
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {})
  keyRef.current = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey && flow === 'paginated')) {
      e.preventDefault()
      next()
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey && flow === 'paginated')) {
      e.preventDefault()
      prev()
    } else if (e.key === 'f' || e.key === 'F' || e.key === 'а' || e.key === 'А') {
      toggleFullscreen()
    }
  }
  function onKey(e: KeyboardEvent) {
    keyRef.current(e)
  }
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e)
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [])

  useEffect(() => {
    const on = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])

  // ширина сцены меняется (оглавление, полный экран) — переложить страницы
  useEffect(() => {
    const el = stageRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    let raf = 0
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        // пока книга открывается, менеджера страниц у epub.js ещё нет: размер он возьмёт сам, когда появится
        const r = rendRef.current as (Rendition & { manager?: unknown }) | null
        if (r?.manager && el.clientWidth && el.clientHeight) r.resize(el.clientWidth, el.clientHeight)
      })
    })
    ro.observe(el)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [])

  const updatePrefs = (patch: Partial<NovelReaderPrefs>) => {
    setPrefs((p) => {
      const n = { ...p, ...patch }
      saveReaderPrefs(n)
      const r = rendRef.current
      if (r) {
        if (patch.theme) r.themes.select(n.theme)
        if (patch.font) r.themes.fontSize(`${n.font}%`)
      }
      return n
    })
  }

  const changeFlow = (f: Flow) => {
    setFlow(f)
    writeString(FLOW_KEY, f)
    const r = rendRef.current
    if (!r) return
    const cfi = where?.cfi
    r.flow(f)
    // уже показанные страницы хук content не пройдут ещё раз — переключаем класс сами
    for (const c of r.getContents() as unknown as { document: Document }[]) c.document.documentElement.classList.toggle('v-scrolled', f === 'scrolled-doc')
    if (cfi) void r.display(cfi)
  }

  const goShare = (share: number) => {
    const b = bookRef.current
    const r = rendRef.current
    if (!b || !r || !b.locations.length()) return
    void r.display(b.locations.cfiFromPercentage(Math.min(0.9999, Math.max(0, share))))
  }

  if (ready && !user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />

  const theme = THEMES.find((t) => t.id === prefs.theme) ?? THEMES[0]
  const title = meta?.book.title_ru ?? 'Книга'
  const pct = where?.share != null ? Math.round(where.share * 100) : null
  const shown = scrub ?? (where?.share != null ? Math.round(where.share * 1000) : 0)
  const backTo = meta ? novelPath(world, meta.book) : `/library/${world}/${id}`

  return createPortal(
    <div
      ref={rootRef}
      className={`reader novel-reader novel-reader--${prefs.theme}${flow === 'scrolled-doc' ? ' is-scrolled' : ''}${panel ? ' has-panel' : ''}`}
      style={{ '--novel-bg': theme.bg, '--novel-fg': theme.fg } as CSSProperties}
    >
      <header className="reader-bar">
        <div className="reader-side">
          <Link to={backTo} className="ui-icon-btn reader-btn" title="Закрыть книгу" aria-label="Закрыть книгу">
            <ArrowLeft aria-hidden="true" />
          </Link>
          <IconButton className="reader-btn" on={panel} onClick={() => setPanel((o) => !o)} label="Оглавление" disabled={!toc.length}>
            <PanelLeft aria-hidden="true" />
          </IconButton>
          <div className="reader-heading">
            <span className="reader-title">{title}</span>
            <span className="reader-sub">{where?.chapter || meta?.book.author || 'загрузка…'}</span>
          </div>
        </div>

        <div className="reader-center">
          <Segmented
            className="reader-seg"
            label="Режим чтения"
            value={flow}
            onChange={changeFlow}
            options={[
              { value: 'paginated', icon: <BookOpen aria-hidden="true" />, label: <span>Страницы</span>, title: 'Страницы' },
              { value: 'scrolled-doc', icon: <Rows3 aria-hidden="true" />, label: <span>Лента</span>, title: 'Лента' },
            ]}
          />
          <div className="reader-zoom">
            <IconButton className="reader-btn" onClick={() => updatePrefs({ font: Math.max(70, prefs.font - 10) })} label="Мельче" disabled={prefs.font <= 70}>
              <AArrowDown aria-hidden="true" />
            </IconButton>
            <span className="reader-zoom-value">{prefs.font}%</span>
            <IconButton className="reader-btn" onClick={() => updatePrefs({ font: Math.min(200, prefs.font + 10) })} label="Крупнее" disabled={prefs.font >= 200}>
              <AArrowUp aria-hidden="true" />
            </IconButton>
          </div>
          <div className="novel-themes" role="radiogroup" aria-label="Тема">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={prefs.theme === t.id}
                className={`novel-theme-swatch${prefs.theme === t.id ? ' is-on' : ''}`}
                style={{ background: t.bg, color: t.fg }}
                onClick={() => updatePrefs({ theme: t.id })}
                title={t.label}
              >
                Аа
              </button>
            ))}
          </div>
        </div>

        <div className="reader-side reader-side--end">
          <SiteMusicButton reader />
          {links && (
            <a className="ui-icon-btn reader-btn" href={resolvePdfUrl(links.download_url)} title="Скачать EPUB" aria-label="Скачать EPUB" download={links.filename}>
              <Download aria-hidden="true" />
            </a>
          )}
        </div>
        {!loaded && !error && <span className="reader-loading" style={{ width: `${Math.max(4, loadShare * 100)}%` }} />}
      </header>

      <div className="reader-body">
        {panel && toc.length > 0 && (
          <aside className="reader-panel" aria-label="Оглавление">
            <Tabs className="reader-tabs" variant="box" label="Оглавление" value="toc" onChange={() => {}} options={[{ value: 'toc', label: 'Оглавление' }]} />
            <ul className="reader-toc">
              {toc.map((row) => (
                <li key={row.id} style={{ paddingLeft: row.depth * 14 }}>
                  <button
                    type="button"
                    className={`reader-toc-row${row.depth === 0 ? ' is-top' : ''}${where && baseHref(row.href) === baseHref(where.href) ? ' is-current' : ''}`}
                    onClick={() => {
                      void rendRef.current?.display(row.href)
                      if (narrow) setPanel(false)
                    }}
                  >
                    <span>{row.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        )}
        {panel && narrow && <div className="reader-panel-scrim" onClick={() => setPanel(false)} />}

        <div className="reader-stage novel-stage" data-skin={prefs.theme === 'night' ? undefined : 'parchment'}>
          {error ? (
            <p className="status-line is-error reader-status">{error}</p>
          ) : (
            !loaded && <p className="status-line reader-status">Раскрываем книгу… {loadShare > 0 && loadShare < 1 ? `${Math.round(loadShare * 100)}%` : ''}</p>
          )}
          <div ref={stageRef} className="novel-pages" />
          {loaded && flow === 'paginated' && (
            <>
              <IconButton shape="hex" className="reader-flip reader-flip--prev" onClick={prev} disabled={where?.atStart} label="Назад" title={undefined}>
                <ChevronLeft aria-hidden="true" />
              </IconButton>
              <IconButton shape="hex" className="reader-flip reader-flip--next" onClick={next} disabled={where?.atEnd} label="Вперёд" title={undefined}>
                <ChevronRight aria-hidden="true" />
              </IconButton>
            </>
          )}
        </div>
      </div>

      <footer className="reader-foot">
        <span className="reader-page novel-chapter">{where?.chapter || ' '}</span>
        <div className="reader-scrub" title={locReady ? undefined : 'Размечаем страницы книги…'}>
          <Slider
            min={0}
            max={1000}
            value={shown}
            disabled={!locReady}
            onChange={setScrub}
            onRelease={() => {
              if (scrub != null) goShare(scrub / 1000)
              setScrub(null)
            }}
            format={null}
            label="Перейти к месту в книге"
          />
          {scrub != null && (
            <span className="reader-scrub-tip" style={{ left: `${scrub / 10}%` }}>
              {Math.round(scrub / 10)}%
            </span>
          )}
        </div>
        <span className="reader-pct">{pct != null ? `${pct}%` : locReady ? '0%' : '…'}</span>
        <IconButton className="reader-btn" onClick={toggleFullscreen} label="Во весь экран (F)">
          {fullscreen ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
        </IconButton>
      </footer>
    </div>,
    document.body,
  )
}
