import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  ListTree,
  Maximize2,
  Search,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import 'pdfjs-dist/web/pdf_viewer.css'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { EventBus, PDFFindController, PDFLinkService, PDFViewer } from 'pdfjs-dist/web/pdf_viewer.mjs'
import { ApiError, getBookFull, getBookPdfLinks, resolvePdfUrl, splitTitle } from '../api'
import type { BookPdfLinks } from '../api'
import { useAuth } from '../auth/AuthContext'

type OutlineNode = { title: string; dest: unknown; items: OutlineNode[] }

type Viewer = {
  viewer: PDFViewer
  bus: EventBus
  links: PDFLinkService
  find: PDFFindController
  doc: PDFDocumentProxy
}

const ZOOM_STEPS = [0.5, 0.67, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3]
const lastPageKey = (id: string) => `vantage.reader.page.${id}`

/** pdf_viewer.mjs берёт ядро PDF.js из globalThis.pdfjsLib, поэтому порядок загрузки важен. */
async function loadPdfJs() {
  const lib = await import('pdfjs-dist')
  lib.GlobalWorkerOptions.workerSrc = workerUrl
  ;(globalThis as { pdfjsLib?: unknown }).pdfjsLib = lib
  const viewer = await import('pdfjs-dist/web/pdf_viewer.mjs')
  return { lib, viewer }
}

export default function BookReaderPage() {
  const { id = '' } = useParams<{ id: string }>()
  const location = useLocation()
  const { user, ready } = useAuth()
  const containerRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<HTMLDivElement>(null)
  const pdf = useRef<Viewer | null>(null)

  const [title, setTitle] = useState('')
  const [links, setLinks] = useState<BookPdfLinks | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [page, setPage] = useState(1)
  const [pageInput, setPageInput] = useState('1')
  const [pages, setPages] = useState(0)
  const [scale, setScale] = useState(1)
  const [outline, setOutline] = useState<OutlineNode[]>([])
  const [sidebar, setSidebar] = useState(false)
  const [query, setQuery] = useState('')
  const [found, setFound] = useState<{ current: number; total: number } | null>(null)

  useEffect(() => {
    getBookFull(id).then((b) => setTitle(splitTitle(b.title).ru)).catch(() => {})
  }, [id])

  useEffect(() => {
    if (!ready || !user) return
    let cancelled = false
    let destroy: (() => void) | null = null

    ;(async () => {
      try {
        const l = await getBookPdfLinks(id)
        if (cancelled) return
        setLinks(l)
        const { lib, viewer: v } = await loadPdfJs()
        if (cancelled || !containerRef.current || !viewerRef.current) return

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

        // Книга грузится кусками (Range): открытие не ждёт весь файл.
        const task = lib.getDocument({
          url: resolvePdfUrl(l.read_url),
          disableAutoFetch: true,
          disableStream: true,
          rangeChunkSize: 256 * 1024,
        })
        task.onProgress = ({ loaded: got, total }: { loaded: number; total: number }) => {
          if (total) setProgress(Math.min(1, got / total))
        }
        destroy = () => {
          void task.destroy()
          viewer.cleanup()
        }
        const doc = await task.promise
        if (cancelled) return destroy()

        bus.on('pagesinit', () => {
          viewer.currentScaleValue = 'page-width'
          const saved = Number(localStorage.getItem(lastPageKey(id)))
          if (saved > 1 && saved <= doc.numPages) viewer.currentPageNumber = saved
          setLoaded(true)
        })
        bus.on('pagechanging', ({ pageNumber }: { pageNumber: number }) => {
          setPage(pageNumber)
          setPageInput(String(pageNumber))
          localStorage.setItem(lastPageKey(id), String(pageNumber))
        })
        bus.on('scalechanging', ({ scale: s }: { scale: number }) => setScale(s))
        bus.on('updatefindmatchescount', ({ matchesCount }: { matchesCount: { current: number; total: number } }) =>
          setFound(matchesCount),
        )
        bus.on('updatefindcontrolstate', ({ matchesCount }: { matchesCount?: { current: number; total: number } }) => {
          if (matchesCount) setFound(matchesCount)
        })

        viewer.setDocument(doc)
        linkService.setDocument(doc)
        pdf.current = { viewer, bus, links: linkService, find, doc }
        setPages(doc.numPages)
        doc.getOutline().then((o) => !cancelled && setOutline((o ?? []) as OutlineNode[])).catch(() => {})
      } catch (e) {
        if (cancelled) return
        if (e instanceof ApiError && e.status === 404) setError('У этой книги пока нет PDF')
        else setError(e instanceof Error ? e.message : String(e))
      }
    })()

    return () => {
      cancelled = true
      pdf.current = null
      destroy?.()
    }
  }, [id, ready, user])

  const goTo = useCallback((n: number) => {
    const p = pdf.current
    if (!p) return
    p.viewer.currentPageNumber = Math.min(Math.max(1, n), p.doc.numPages)
  }, [])

  const zoom = (dir: 1 | -1) => {
    const p = pdf.current
    if (!p) return
    const cur = p.viewer.currentScale
    const next = dir > 0 ? ZOOM_STEPS.find((s) => s > cur + 0.01) : [...ZOOM_STEPS].reverse().find((s) => s < cur - 0.01)
    if (next) p.viewer.currentScale = next
  }

  const runFind = (again: boolean, previous = false) => {
    const p = pdf.current
    if (!p || !query.trim()) return
    p.bus.dispatch('find', {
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

  const onPageSubmit = (e: FormEvent) => {
    e.preventDefault()
    const n = Number(pageInput)
    if (Number.isFinite(n)) goTo(n)
    else setPageInput(String(page))
  }

  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('input')) return
    if (e.key === 'ArrowRight' || e.key === 'PageDown') goTo(page + 1)
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') goTo(page - 1)
    else return
    e.preventDefault()
  }

  if (ready && !user) {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />
  }

  return (
    <div className="reader" onKeyDown={onKey} tabIndex={-1}>
      <header className="reader-bar">
        <Link to={`/books/${id}`} className="reader-btn" title="К странице книги">
          <ArrowLeft aria-hidden="true" />
        </Link>
        <button
          type="button"
          className={`reader-btn${sidebar ? ' is-on' : ''}`}
          onClick={() => setSidebar((s) => !s)}
          disabled={!outline.length}
          title={outline.length ? 'Оглавление' : 'В PDF нет оглавления'}
        >
          <ListTree aria-hidden="true" />
        </button>
        <span className="reader-title gold-text">{title || 'Книга'}</span>

        <div className="reader-group">
          <button type="button" className="reader-btn" onClick={() => goTo(page - 1)} disabled={page <= 1} title="Предыдущая страница">
            <ChevronLeft aria-hidden="true" />
          </button>
          <form onSubmit={onPageSubmit} className="reader-page">
            <input
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ''))}
              onBlur={() => setPageInput(String(page))}
              inputMode="numeric"
              aria-label="Номер страницы"
            />
            <span>/ {pages || '…'}</span>
          </form>
          <button type="button" className="reader-btn" onClick={() => goTo(page + 1)} disabled={!pages || page >= pages} title="Следующая страница">
            <ChevronRight aria-hidden="true" />
          </button>
        </div>

        <div className="reader-group">
          <button type="button" className="reader-btn" onClick={() => zoom(-1)} title="Мельче"><ZoomOut aria-hidden="true" /></button>
          <span className="reader-zoom">{Math.round(scale * 100)}%</span>
          <button type="button" className="reader-btn" onClick={() => zoom(1)} title="Крупнее"><ZoomIn aria-hidden="true" /></button>
          <button
            type="button"
            className="reader-btn"
            onClick={() => pdf.current && (pdf.current.viewer.currentScaleValue = 'page-width')}
            title="По ширине"
          >
            <Maximize2 aria-hidden="true" />
          </button>
        </div>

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
              setFound(null)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && e.shiftKey) {
                e.preventDefault()
                runFind(true, true)
              }
            }}
            placeholder="Поиск по книге"
            aria-label="Поиск по книге"
          />
          {found && <span className="reader-found">{found.total ? `${found.current}/${found.total}` : 'нет'}</span>}
        </form>

        {links && (
          <a className="reader-btn" href={resolvePdfUrl(links.download_url)} title="Скачать PDF" download={links.filename}>
            <Download aria-hidden="true" />
          </a>
        )}
      </header>

      {!loaded && !error && (
        <div className="reader-progress" aria-hidden="true">
          <span style={{ width: `${Math.max(4, progress * 100)}%` }} />
        </div>
      )}

      <div className="reader-body">
        {sidebar && outline.length > 0 && (
          <nav className="reader-outline" aria-label="Оглавление">
            <OutlineList items={outline} onPick={(dest) => pdf.current?.links.goToDestination(dest as string)} />
          </nav>
        )}
        <div className="reader-stage">
          {error ? (
            <p className="status-line is-error reader-error">{error}</p>
          ) : (
            !loaded && <p className="status-line reader-status">Раскрываем фолиант…</p>
          )}
          <div ref={containerRef} className="reader-scroll">
            <div ref={viewerRef} className="pdfViewer" />
          </div>
        </div>
      </div>
    </div>
  )
}

function OutlineList({ items, onPick }: { items: OutlineNode[]; onPick: (dest: unknown) => void }) {
  return (
    <ul>
      {items.map((item, i) => (
        <li key={`${item.title}-${i}`}>
          <button type="button" onClick={() => onPick(item.dest)}>{item.title}</button>
          {item.items?.length > 0 && <OutlineList items={item.items} onPick={onPick} />}
        </li>
      ))}
    </ul>
  )
}
