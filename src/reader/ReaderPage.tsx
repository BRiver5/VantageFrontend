import { keyOf } from '../input/keybindings'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  File,
  Maximize,
  Minimize,
  PanelLeft,
  Rows3,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import pdfViewerCss from 'pdfjs-dist/legacy/web/pdf_viewer.css?inline'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { EventBus, PDFFindController, PDFLinkService, PDFViewer } from 'pdfjs-dist/legacy/web/pdf_viewer.mjs'
import { ApiError, getBookFull, getBookPdfLinks, resolvePdfUrl, splitTitle } from '../api'
import type { BookPdfLinks } from '../api'
import { useAuth } from '../auth/AuthContext'
import { readCachedPdf, savePdfToCache } from './pdfCache'
import { loadMode, loadPosition, READER_MODES, saveMode, savePosition, type ReaderMode } from './readerPrefs'
import { Thumbnails } from './Thumbnails'
import { Outline, type OutlineNode } from './Outline'
import { attachZoomGestures } from './zoomGestures'

type ViewerKit = {
  viewer: PDFViewer
  bus: EventBus
  links: PDFLinkService
  find: PDFFindController
  doc: PDFDocumentProxy
  ScrollMode: { VERTICAL: number; PAGE: number }
  SpreadMode: { NONE: number; ODD: number }
}

type CacheState = { kind: 'idle' } | { kind: 'saving'; share: number } | { kind: 'saved' } | { kind: 'cached' }

const MIN_SCALE = 0.25
const MAX_SCALE = 5
const SCROLL_FIT_CAP = 1.3 // «по ширине» на широком мониторе не крупнее книжного листа
const PAGE_FIT_AIR = 0.95
const ZOOM_PRESETS: { label: string; value: string }[] = [
  { label: 'По ширине', value: 'page-width' },
  { label: 'Страница целиком', value: 'page-fit' },
  { label: '50%', value: '0.5' },
  { label: '75%', value: '0.75' },
  { label: '100%', value: '1' },
  { label: '125%', value: '1.25' },
  { label: '150%', value: '1.5' },
  { label: '200%', value: '2' },
  { label: '300%', value: '3' },
]
const ICONS: Record<ReaderMode, typeof Rows3> = { scroll: Rows3, page: File, spread: BookOpen }
const NARROW = '(max-width: 900px)'

/**
 * page.getTextContent() в PDF.js перебирает ReadableStream через `for await`, а Safari этого
 * не умеет и legacy-сборка не подставляет замену — текст страниц не извлекался и поиск
 * по книге всегда отвечал «нет». Рисовать страницы это не мешало.
 */
function polyfillStreamIteration() {
  const proto = ReadableStream.prototype as ReadableStream & { [Symbol.asyncIterator]?: unknown; values?: unknown }
  if (proto[Symbol.asyncIterator]) return
  async function* values(this: ReadableStream, { preventCancel = false } = {}) {
    const reader = this.getReader()
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) return
        yield value
      }
    } finally {
      if (!preventCancel) void reader.cancel().catch(() => {})
      reader.releaseLock()
    }
  }
  Object.defineProperty(proto, 'values', { value: values, writable: true, configurable: true })
  Object.defineProperty(proto, Symbol.asyncIterator, { value: values, writable: true, configurable: true })
}

/**
 * Legacy-сборка PDF.js: обычная использует новинки JS (Map.getOrInsertComputed и др.),
 * которых нет в Safari на iOS, — там книга не открывалась. В legacy они с полифиллами.
 * pdf_viewer.mjs берёт ядро из globalThis.pdfjsLib, поэтому порядок загрузки важен.
 */
async function loadPdfJs() {
  polyfillStreamIteration()
  const lib = await import('pdfjs-dist/legacy/build/pdf.mjs')
  lib.GlobalWorkerOptions.workerSrc = workerUrl
  ;(globalThis as { pdfjsLib?: unknown }).pdfjsLib = lib
  const viewer = await import('pdfjs-dist/legacy/web/pdf_viewer.mjs')
  return { lib, viewer }
}

/**
 * Стили PDF.js живут только пока открыта читалка: в них есть глобальные .sidebar/.page и
 * прочее, что ломало бы сайт после выхода из книги.
 */
function usePdfViewerStyles() {
  useEffect(() => {
    const style = document.createElement('style')
    style.dataset.owner = 'reader'
    style.textContent = pdfViewerCss
    document.head.appendChild(style)
    return () => style.remove()
  }, [])
}

export default function ReaderPage() {
  const { id = '' } = useParams<{ id: string }>()
  const location = useLocation()
  const { user, ready } = useAuth()
  usePdfViewerStyles()

  const rootRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<HTMLDivElement>(null)
  const kit = useRef<ViewerKit | null>(null)
  const zoomAcc = useRef(1)

  const [title, setTitle] = useState('')
  const [links, setLinks] = useState<BookPdfLinks | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loadShare, setLoadShare] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null)
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(0)
  const [scale, setScale] = useState(1)
  const [mode, setModeState] = useState<ReaderMode>(() => loadMode())
  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW).matches)
  const [panel, setPanel] = useState<'pages' | 'toc' | null>(() => (window.matchMedia(NARROW).matches ? null : 'pages'))
  const [outline, setOutline] = useState<OutlineNode[]>([])
  const [zoomMenu, setZoomMenu] = useState(false)
  const [query, setQuery] = useState('')
  // done: PDF.js прошёл все страницы; пока нет — «нет совпадений» показывать рано
  const [found, setFound] = useState<{ current: number; total: number; done: boolean } | null>(null)
  // события поиска приходят и после того, как запрос стёрли, — их надо отбрасывать
  const searching = useRef(false)
  const [cache, setCache] = useState<CacheState>({ kind: 'idle' })
  const [scrub, setScrub] = useState<number | null>(null)
  const [pageInput, setPageInput] = useState('1')
  const [fullscreen, setFullscreen] = useState(false)

  // разворот на узком экране не помещается — там он ведёт себя как «страница»
  const effectiveMode: ReaderMode = mode === 'spread' && narrow ? 'page' : mode

  useEffect(() => {
    const mq = window.matchMedia(NARROW)
    const on = () => setNarrow(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  useEffect(() => {
    getBookFull(id).then((b) => setTitle(splitTitle(b.title).ru)).catch(() => {})
  }, [id])

  /** Режим и масштаб «по размеру» для него. Пока читатель сам не менял масштаб, он подстраивается под окно. */
  const fitFor = useRef<ReaderMode | null>(null)
  const applyMode = useCallback((m: ReaderMode) => {
    const k = kit.current
    if (!k) return
    k.viewer.scrollMode = m === 'scroll' ? k.ScrollMode.VERTICAL : k.ScrollMode.PAGE
    k.viewer.spreadMode = m === 'spread' ? k.SpreadMode.ODD : k.SpreadMode.NONE
    if (m === 'scroll') {
      k.viewer.currentScaleValue = 'page-width'
      if (k.viewer.currentScale > SCROLL_FIT_CAP) k.viewer.currentScale = SCROLL_FIT_CAP
    } else {
      // лист целиком и немного воздуха вокруг, чтобы он не прилипал к панелям
      k.viewer.currentScaleValue = 'page-fit'
      k.viewer.currentScale = Math.round(k.viewer.currentScale * PAGE_FIT_AIR * 100) / 100
    }
    fitFor.current = m
  }, [])

  // загрузка книги: из кеша браузера, если она там есть, иначе кусками по сети
  useEffect(() => {
    if (!ready || !user) return
    let cancelled = false
    const abort = new AbortController()
    let destroy: (() => void) | null = null

    ;(async () => {
      try {
        const l = await getBookPdfLinks(id)
        if (cancelled) return
        setLinks(l)
        const version = l.version || `size-${l.size}`
        const [{ lib, viewer: v }, cached] = await Promise.all([loadPdfJs(), readCachedPdf(id, version)])
        if (cancelled || !containerRef.current || !viewerRef.current) return
        if (cached) setCache({ kind: 'cached' })

        const bus = new v.EventBus()
        const linkService = new v.PDFLinkService({ eventBus: bus })
        const find = new v.PDFFindController({ eventBus: bus, linkService })
        const viewer = new v.PDFViewer({
          container: containerRef.current,
          viewer: viewerRef.current,
          eventBus: bus,
          linkService,
          findController: find,
          removePageBorders: true,
        })
        linkService.setViewer(viewer)

        const readUrl = resolvePdfUrl(l.read_url)
        const task = lib.getDocument(
          cached
            ? { data: new Uint8Array(cached) }
            : { url: readUrl, disableAutoFetch: true, disableStream: true, rangeChunkSize: 256 * 1024 },
        )
        task.onProgress = ({ loaded: got, total }: { loaded: number; total: number }) => {
          if (total) setLoadShare(Math.min(1, got / total))
        }
        destroy = () => {
          void task.destroy()
          viewer.cleanup()
        }
        const pdfDoc = await task.promise
        if (cancelled) return destroy()

        kit.current = { viewer, bus, links: linkService, find, doc: pdfDoc, ScrollMode: v.ScrollMode, SpreadMode: v.SpreadMode }

        bus.on('pagesinit', () => {
          applyMode(loadMode() === 'spread' && window.matchMedia(NARROW).matches ? 'page' : loadMode())
          const saved = loadPosition(id)?.page ?? 0
          if (saved > 1 && saved <= pdfDoc.numPages) viewer.currentPageNumber = saved
          setLoaded(true)
          // книга открыта — в фоне сохраняем её целиком для следующих раз
          if (!cached) {
            setCache({ kind: 'saving', share: 0 })
            void savePdfToCache(id, version, readUrl, (share) => setCache({ kind: 'saving', share }), abort.signal).then(
              (ok) => !cancelled && setCache(ok ? { kind: 'saved' } : { kind: 'idle' }),
            )
          }
        })
        bus.on('pagechanging', ({ pageNumber }: { pageNumber: number }) => {
          setPage(pageNumber)
          setPageInput(String(pageNumber))
          savePosition(id, pageNumber, pdfDoc.numPages)
        })
        bus.on('scalechanging', ({ scale: s }: { scale: number }) => setScale(s))
        // PDF.js достаёт текст страниц по очереди (по сети — частями), счётчик растёт постепенно
        bus.on('updatefindmatchescount', ({ matchesCount }: { matchesCount: { current: number; total: number } }) => {
          if (searching.current) setFound((f) => ({ ...matchesCount, done: f?.done ?? false }))
        })
        bus.on(
          'updatefindcontrolstate',
          ({ state, matchesCount }: { state: number; matchesCount?: { current: number; total: number } }) => {
            if (!searching.current) return
            // 3 = PENDING: текст ещё извлекается; 1 = NOT_FOUND: обошли всю книгу
            const done = state !== v.FindState.PENDING
            setFound((f) => {
              const m = matchesCount && matchesCount.total ? matchesCount : (f ?? { current: 0, total: 0 })
              return { current: m.current, total: m.total, done: done && (state === v.FindState.NOT_FOUND || m.total > 0) }
            })
          },
        )

        viewer.setDocument(pdfDoc)
        linkService.setDocument(pdfDoc)
        setDoc(pdfDoc)
        setPages(pdfDoc.numPages)
        pdfDoc.getOutline().then((o) => !cancelled && setOutline((o ?? []) as OutlineNode[])).catch(() => {})
      } catch (e) {
        if (cancelled) return
        if (e instanceof ApiError && e.status === 404) setError('У этой книги пока нет PDF')
        else setError(e instanceof Error ? e.message : String(e))
      }
    })()

    return () => {
      cancelled = true
      abort.abort()
      kit.current = null
      destroy?.()
    }
  }, [id, ready, user, applyMode])

  // смена режима (и вынужденная — при сужении окна)
  useEffect(() => {
    if (loaded) applyMode(effectiveMode)
  }, [effectiveMode, loaded, applyMode])

  // размер «по ширине / целиком» пересчитывается при изменении окна и панели
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const v = kit.current?.viewer
      if (!v) return
      if (fitFor.current) return applyMode(fitFor.current)
      const preset = v.currentScaleValue
      if (preset === 'page-width' || preset === 'page-fit' || preset === 'auto') v.currentScaleValue = preset
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [applyMode])

  const zoomBy = useCallback((factor: number, origin?: [number, number]) => {
    const v = kit.current?.viewer
    if (!v) return
    // мелкие шаги трекпада копим: PDF.js округляет масштаб до сотых и потерял бы их
    zoomAcc.current *= factor
    const cur = v.currentScale
    const target = Math.min(MAX_SCALE, Math.max(MIN_SCALE, Math.round(cur * zoomAcc.current * 100) / 100))
    if (target === cur) return
    zoomAcc.current = 1
    fitFor.current = null
    v.updateScale({ scaleFactor: target / cur, origin, drawingDelay: 300 })
  }, [])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    return attachZoomGestures(el, zoomBy)
  }, [zoomBy])

  const goTo = useCallback((n: number) => {
    const k = kit.current
    if (!k) return
    k.viewer.currentPageNumber = Math.min(Math.max(1, n), k.doc.numPages)
  }, [])
  const next = useCallback(() => kit.current?.viewer.nextPage(), [])
  const prev = useCallback(() => kit.current?.viewer.previousPage(), [])

  const setPreset = (value: string) => {
    const v = kit.current?.viewer
    setZoomMenu(false)
    if (!v) return
    fitFor.current = null
    v.currentScaleValue = value
  }

  const setMode = (m: ReaderMode) => {
    setModeState(m)
    saveMode(m)
  }

  const runFind = (again: boolean, previous = false) => {
    const k = kit.current
    if (!k || !query.trim()) return
    searching.current = true
    if (!again) setFound({ current: 0, total: 0, done: false })
    k.bus.dispatch('find', {
      source: null,
      type: again ? 'again' : '',
      query: query.trim(),
      caseSensitive: false,
      entireWord: false,
      highlightAll: true,
      findPrevious: previous,
      matchDiacritics: false,
    })
  }

  const clearFind = () => {
    searching.current = false
    setFound(null)
    kit.current?.bus.dispatch('findbarclose', { source: null })
  }

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void rootRef.current?.requestFullscreen?.().catch(() => {})
  }
  useEffect(() => {
    const on = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])

  // клавиатура: листание, зум как в браузере, но только для книги
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement | null)?.closest('input, textarea')
      const mod = e.ctrlKey || e.metaKey
      if (mod && (e.key === '=' || e.key === '+')) zoomBy(1.1)
      else if (mod && e.key === '-') zoomBy(1 / 1.1)
      else if (mod && e.key === '0') applyMode(effectiveMode)
      else if (mod && keyOf(e) === 'f') (document.querySelector('.reader-search input') as HTMLInputElement | null)?.focus()
      else if (typing) return
      else if (e.key === 'ArrowRight' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey && effectiveMode !== 'scroll')) next()
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey && effectiveMode !== 'scroll')) prev()
      else if (e.key === 'Home') goTo(1)
      else if (e.key === 'End') goTo(pages)
      else if (keyOf(e) === 'f' && !mod) toggleFullscreen()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // в постраничных режимах колесо (без Ctrl) листает, если лист целиком на экране
  useEffect(() => {
    const el = containerRef.current
    if (!el || effectiveMode === 'scroll') return
    let acc = 0
    let lock = 0
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return
      const fits = el.scrollHeight <= el.clientHeight + 2
      const atEdge = e.deltaY > 0 ? el.scrollTop + el.clientHeight >= el.scrollHeight - 2 : el.scrollTop <= 0
      if (!fits && !atEdge) return
      e.preventDefault()
      if (Date.now() < lock) return
      acc += e.deltaY
      if (Math.abs(acc) > 60) {
        if (acc > 0) next()
        else prev()
        acc = 0
        lock = Date.now() + 350
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [effectiveMode, next, prev])

  // в постраничных режимах клик по краю листа листает (как в Kindle)
  const onStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (effectiveMode === 'scroll' || (e.target as HTMLElement).closest('a, button, .textLayer span')) return
    if (window.getSelection()?.toString()) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width
    if (x < 0.25) prev()
    else if (x > 0.75) next()
  }

  const onPageSubmit = (e: FormEvent) => {
    e.preventDefault()
    const n = Number(pageInput)
    if (n > 0) goTo(n)
    else setPageInput(String(page))
  }

  if (ready && !user) {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />
  }

  const pct = pages ? Math.round((page / pages) * 100) : 0
  const scaleLabel = `${Math.round(scale * 100)}%`
  const cacheText =
    cache.kind === 'saving'
      ? `Сохраняем книгу для быстрого открытия… ${Math.round(cache.share * 100)}%`
      : cache.kind === 'saved'
        ? 'Книга сохранена — дальше откроется мгновенно'
        : cache.kind === 'cached'
          ? 'Открыта из сохранённой копии'
          : ''

  // Портал в body: обёртка страниц сайта анимируется transform-ом, fixed внутри неё считался бы от неё.
  return createPortal(
    <div ref={rootRef} className={`reader reader--${effectiveMode}${panel ? ' has-panel' : ''}`}>
      <header className="reader-bar">
        <div className="reader-side">
          <Link to={`/books/${id}`} className="reader-btn" title="Закрыть книгу">
            <ArrowLeft aria-hidden="true" />
          </Link>
          <button
            type="button"
            className={`reader-btn${panel ? ' is-on' : ''}`}
            onClick={() => setPanel((p) => (p ? null : 'pages'))}
            title="Страницы и оглавление"
          >
            <PanelLeft aria-hidden="true" />
          </button>
          <div className="reader-heading">
            <span className="reader-title">{title || 'Книга'}</span>
            <span className="reader-sub">{pages ? `${pages} стр.` : 'загрузка…'}</span>
          </div>
        </div>

        <div className="reader-center">
          <div className="reader-seg" role="radiogroup" aria-label="Режим чтения">
            {READER_MODES.map(({ id: m, label }) => {
              const Icon = ICONS[m]
              const disabled = m === 'spread' && narrow
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={effectiveMode === m}
                  className={effectiveMode === m ? 'is-on' : ''}
                  onClick={() => setMode(m)}
                  disabled={disabled}
                  title={disabled ? 'Разворот не помещается на узком экране' : label}
                >
                  <Icon aria-hidden="true" />
                  <span>{label}</span>
                </button>
              )
            })}
          </div>
          <div className="reader-zoom">
            <button type="button" className="reader-btn" onClick={() => zoomBy(1 / 1.15)} title="Мельче (Ctrl −)">
              <ZoomOut aria-hidden="true" />
            </button>
            <button type="button" className="reader-zoom-value" onClick={() => setZoomMenu((o) => !o)} aria-expanded={zoomMenu}>
              {scaleLabel}
              <ChevronDown aria-hidden="true" />
            </button>
            <button type="button" className="reader-btn" onClick={() => zoomBy(1.15)} title="Крупнее (Ctrl +)">
              <ZoomIn aria-hidden="true" />
            </button>
            {zoomMenu && (
              <>
                <div className="reader-menu-scrim" onClick={() => setZoomMenu(false)} />
                <div className="reader-menu" role="menu">
                  {ZOOM_PRESETS.map((p) => (
                    <button key={p.value} type="button" role="menuitem" onClick={() => setPreset(p.value)}>
                      {p.label}
                    </button>
                  ))}
                  <div className="reader-menu-hint">Щипок трекпада или Ctrl + колесо — зум к курсору</div>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="reader-side reader-side--end">
          <form
            className="reader-search"
            onSubmit={(e) => {
              e.preventDefault()
              runFind(found !== null)
            }}
          >
            <Search aria-hidden="true" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                clearFind()
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && e.shiftKey) {
                  e.preventDefault()
                  runFind(true, true)
                }
                if (e.key === 'Escape') {
                  setQuery('')
                  clearFind()
                  ;(e.target as HTMLInputElement).blur()
                }
              }}
              placeholder="Поиск по книге"
              aria-label="Поиск по книге"
            />
            {found && (
              <>
                <span className="reader-found">{found.total
                    ? `${found.current} из ${found.total}${found.done ? '' : '…'}`
                    : found.done
                      ? 'нет'
                      : 'ищу…'}</span>
                <button type="button" className="reader-mini" onClick={() => runFind(true, true)} title="Предыдущее" disabled={!found.total}>
                  <ChevronUp aria-hidden="true" />
                </button>
                <button type="button" className="reader-mini" onClick={() => runFind(true)} title="Следующее" disabled={!found.total}>
                  <ChevronDown aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="reader-mini"
                  onClick={() => {
                    setQuery('')
                    clearFind()
                  }}
                  title="Очистить"
                >
                  <X aria-hidden="true" />
                </button>
              </>
            )}
          </form>
          {links && (
            <a className="reader-btn" href={resolvePdfUrl(links.download_url)} title="Скачать PDF" download={links.filename}>
              <Download aria-hidden="true" />
            </a>
          )}
        </div>
        {!loaded && !error && <span className="reader-loading" style={{ width: `${Math.max(4, loadShare * 100)}%` }} />}
      </header>

      <div className="reader-body">
        {panel && doc && (
          <aside className="reader-panel" aria-label="Навигация по книге">
            <div className="reader-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={panel === 'pages'} className={panel === 'pages' ? 'is-on' : ''} onClick={() => setPanel('pages')}>
                Страницы
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={panel === 'toc'}
                className={panel === 'toc' ? 'is-on' : ''}
                onClick={() => setPanel('toc')}
                disabled={!outline.length}
                title={outline.length ? undefined : 'В этом PDF нет оглавления'}
              >
                Оглавление
              </button>
            </div>
            {panel === 'pages' ? (
              <Thumbnails
                doc={doc}
                current={page}
                spread={effectiveMode === 'spread'}
                onPick={(n) => {
                  goTo(n)
                  if (narrow) setPanel(null)
                }}
              />
            ) : (
              <Outline
                doc={doc}
                items={outline}
                current={page}
                onPick={(dest) => {
                  kit.current?.links.goToDestination(dest as string)
                  if (narrow) setPanel(null)
                }}
              />
            )}
          </aside>
        )}
        {panel && narrow && <div className="reader-panel-scrim" onClick={() => setPanel(null)} />}

        <div className="reader-stage" onClick={onStageClick}>
          {error ? (
            <p className="status-line is-error reader-status">{error}</p>
          ) : (
            !loaded && <p className="status-line reader-status">Раскрываем фолиант…</p>
          )}
          <div ref={containerRef} className="reader-scroll">
            <div ref={viewerRef} className="pdfViewer" />
          </div>
          {effectiveMode !== 'scroll' && loaded && (
            <>
              <button type="button" className="reader-flip reader-flip--prev" onClick={prev} disabled={page <= 1} aria-label="Назад">
                <ChevronLeft aria-hidden="true" />
              </button>
              <button type="button" className="reader-flip reader-flip--next" onClick={next} disabled={page >= pages} aria-label="Вперёд">
                <ChevronRight aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </div>

      <footer className="reader-foot">
        <form onSubmit={onPageSubmit} className="reader-page">
          <input
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ''))}
            onBlur={() => setPageInput(String(page))}
            inputMode="numeric"
            aria-label="Номер страницы"
          />
          <span>из {pages || '…'}</span>
        </form>
        <div className="reader-scrub">
          <input
            type="range"
            min={1}
            max={Math.max(1, pages)}
            value={scrub ?? page}
            onChange={(e) => setScrub(Number(e.target.value))}
            onPointerUp={() => {
              if (scrub != null) goTo(scrub)
              setScrub(null)
            }}
            onKeyUp={() => {
              if (scrub != null) goTo(scrub)
              setScrub(null)
            }}
            style={{ '--fill': `${pages > 1 ? (((scrub ?? page) - 1) / (pages - 1)) * 100 : 0}%` } as React.CSSProperties}
            aria-label="Перейти к странице"
          />
          {scrub != null && (
            <span className="reader-scrub-tip" style={{ left: `${pages > 1 ? ((scrub - 1) / (pages - 1)) * 100 : 0}%` }}>
              стр. {scrub}
            </span>
          )}
        </div>
        <span className="reader-pct">{pct}%</span>
        {cacheText && <span className={`reader-cache${cache.kind === 'saving' ? ' is-busy' : ''}`}>{cacheText}</span>}
        <button type="button" className="reader-btn" onClick={toggleFullscreen} title="Во весь экран (F)">
          {fullscreen ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
        </button>
      </footer>
    </div>,
    document.body,
  )
}
