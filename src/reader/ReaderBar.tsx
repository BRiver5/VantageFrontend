/**
 * Верхняя полоса читалки: выход, панель страниц, название, режим чтения, масштаб с меню
 * предустановок, поиск по книге и скачивание PDF; под ней — полоска загрузки.
 */
import type { Dispatch, SetStateAction } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, BookOpen, ChevronDown, ChevronUp, Download, File, PanelLeft, Rows3, Search, X, ZoomIn, ZoomOut } from 'lucide-react'
import { resolvePdfUrl } from '../api'
import type { BookPdfLinks } from '../api'
import { READER_MODES, type ReaderMode } from './readerPrefs'
import { ZOOM_PRESETS } from './pdfKit'
import type { Found } from './useBookLoader'

const ICONS: Record<ReaderMode, typeof Rows3> = { scroll: Rows3, page: File, spread: BookOpen }

export function ReaderBar({
  id,
  title,
  pages,
  panel,
  setPanel,
  effectiveMode,
  narrow,
  setMode,
  zoomBy,
  zoomMenu,
  setZoomMenu,
  scaleLabel,
  setPreset,
  query,
  setQuery,
  found,
  runFind,
  clearFind,
  links,
  loaded,
  error,
  loadShare,
}: {
  id: string
  title: string
  pages: number
  panel: 'pages' | 'toc' | null
  setPanel: Dispatch<SetStateAction<'pages' | 'toc' | null>>
  effectiveMode: ReaderMode
  narrow: boolean
  setMode: (m: ReaderMode) => void
  zoomBy: (factor: number) => void
  zoomMenu: boolean
  setZoomMenu: Dispatch<SetStateAction<boolean>>
  scaleLabel: string
  setPreset: (value: string) => void
  query: string
  setQuery: Dispatch<SetStateAction<string>>
  found: Found | null
  runFind: (again: boolean, previous?: boolean) => void
  clearFind: () => void
  links: BookPdfLinks | null
  loaded: boolean
  error: string | null
  loadShare: number
}) {
  return (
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
              <span className="reader-found">{found.total ? `${found.current} из ${found.total}${found.done ? '' : '…'}` : found.done ? 'нет' : 'ищу…'}</span>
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
  )
}
