/**
 * Читалка PDF книги (/books/:id/read) на PDF.js: режимы страницы, разворот и лента, листание,
 * масштаб, поиск, оглавление и миниатюры. Ссылки на файл — только после входа.
 */
import { useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Navigate, useLocation, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { BookPdfLinks } from '../api'
import { useAuth } from '../auth/AuthContext'
import { loadMode, saveMode, type ReaderMode } from './readerPrefs'
import { Thumbnails } from './Thumbnails'
import { Outline, type OutlineNode } from './Outline'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { NARROW, usePdfViewerStyles, type CacheState, type ViewerKit } from './pdfKit'
import { useBookLoader } from './useBookLoader'
import { useReaderControls } from './useReaderControls'
import { ReaderBar } from './ReaderBar'
import { ReaderFoot } from './ReaderFoot'

export default function ReaderPage() {
  const { id = '' } = useParams<{ id: string }>()
  const location = useLocation()
  const { user, ready } = useAuth()
  usePdfViewerStyles()

  const rootRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<HTMLDivElement>(null)
  const kit = useRef<ViewerKit | null>(null)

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
  const narrow = useMediaQuery(NARROW)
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

  const { applyMode, fitFor } = useBookLoader({
    id,
    ready,
    user,
    containerRef,
    viewerRef,
    kit,
    searching,
    effectiveMode,
    loaded,
    setTitle,
    setLinks,
    setError,
    setLoadShare,
    setLoaded,
    setDoc,
    setPage,
    setPages,
    setScale,
    setOutline,
    setFound,
    setCache,
    setPageInput,
  })
  const { zoomBy, goTo, next, prev, toggleFullscreen } = useReaderControls({
    rootRef,
    containerRef,
    kit,
    fitFor,
    applyMode,
    effectiveMode,
    pages,
    setFullscreen,
  })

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

  const scaleLabel = `${Math.round(scale * 100)}%`

  // Портал в body: обёртка страниц сайта анимируется transform-ом, fixed внутри неё считался бы от неё.
  return createPortal(
    <div ref={rootRef} className={`reader reader--${effectiveMode}${panel ? ' has-panel' : ''}`}>
      <ReaderBar
        id={id}
        title={title}
        pages={pages}
        panel={panel}
        setPanel={setPanel}
        effectiveMode={effectiveMode}
        narrow={narrow}
        setMode={setMode}
        zoomBy={zoomBy}
        zoomMenu={zoomMenu}
        setZoomMenu={setZoomMenu}
        scaleLabel={scaleLabel}
        setPreset={setPreset}
        query={query}
        setQuery={setQuery}
        found={found}
        runFind={runFind}
        clearFind={clearFind}
        links={links}
        loaded={loaded}
        error={error}
        loadShare={loadShare}
      />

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

      <ReaderFoot
        page={page}
        pages={pages}
        pageInput={pageInput}
        setPageInput={setPageInput}
        onPageSubmit={onPageSubmit}
        scrub={scrub}
        setScrub={setScrub}
        goTo={goTo}
        cache={cache}
        fullscreen={fullscreen}
        toggleFullscreen={toggleFullscreen}
      />
    </div>,
    document.body,
  )
}
