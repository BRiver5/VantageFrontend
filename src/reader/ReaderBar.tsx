/**
 * Верхняя полоса читалки: выход, панель страниц, название, режим чтения, масштаб с меню
 * предустановок, поиск по книге, музыка и скачивание PDF; под ней — полоска загрузки.
 */
import type { Dispatch, SetStateAction } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, BookOpen, ChevronDown, ChevronUp, Download, File, PanelLeft, Rows3, Search, ZoomIn, ZoomOut } from 'lucide-react'
import { resolvePdfUrl } from '../api'
import type { BookPdfLinks } from '../api'
import { READER_MODES, type ReaderMode } from './readerPrefs'
import { ZOOM_PRESETS } from './pdfKit'
import type { Found } from './useBookLoader'
import { SiteMusicButton } from '../music/SiteMusicPanel'
import { Button, CloseButton, IconButton, MenuItem, Segmented, TextField } from '../ui/kit'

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
        <Link to={`/books/${id}`} className="ui-icon-btn reader-btn" title="Закрыть книгу" aria-label="Закрыть книгу">
          <ArrowLeft aria-hidden="true" />
        </Link>
        <IconButton
          className="reader-btn"
          on={!!panel}
          aria-pressed={undefined}
          onClick={() => setPanel((p) => (p ? null : 'pages'))}
          label="Страницы и оглавление"
        >
          <PanelLeft aria-hidden="true" />
        </IconButton>
        <div className="reader-heading">
          <span className="reader-title">{title || 'Книга'}</span>
          <span className="reader-sub">{pages ? `${pages} стр.` : 'загрузка…'}</span>
        </div>
      </div>

      <div className="reader-center">
        <Segmented
          className="reader-seg"
          label="Режим чтения"
          value={effectiveMode}
          onChange={setMode}
          options={READER_MODES.map(({ id: m, label }) => {
            const Icon = ICONS[m]
            const disabled = m === 'spread' && narrow
            return {
              value: m,
              icon: <Icon aria-hidden="true" />,
              label: <span>{label}</span>,
              disabled,
              title: disabled ? 'Разворот не помещается на узком экране' : label,
            }
          })}
        />
        <div className="reader-zoom">
          <IconButton className="reader-btn" onClick={() => zoomBy(1 / 1.15)} label="Мельче (Ctrl −)">
            <ZoomOut aria-hidden="true" />
          </IconButton>
          <Button size="sm" className="reader-zoom-value" onClick={() => setZoomMenu((o) => !o)} aria-expanded={zoomMenu}>
            {scaleLabel}
            <ChevronDown aria-hidden="true" />
          </Button>
          <IconButton className="reader-btn" onClick={() => zoomBy(1.15)} label="Крупнее (Ctrl +)">
            <ZoomIn aria-hidden="true" />
          </IconButton>
          {zoomMenu && (
            <>
              <div className="reader-menu-scrim" onClick={() => setZoomMenu(false)} />
              <div className="ui-menu reader-menu" role="menu">
                {ZOOM_PRESETS.map((p) => (
                  <MenuItem key={p.value} onClick={() => setPreset(p.value)}>
                    {p.label}
                  </MenuItem>
                ))}
                <div className="reader-menu-hint">Щипок трекпада или Ctrl + колесо — зум к курсору</div>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="reader-side reader-side--end">
        <form
          className="reader-search-form"
          onSubmit={(e) => {
            e.preventDefault()
            runFind(found !== null)
          }}
        >
          <TextField
            className="reader-search"
            size="sm"
            icon={<Search aria-hidden="true" />}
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
            end={
              found ? (
                <>
                  <span className="reader-found">
                    {found.total ? `${found.current} из ${found.total}${found.done ? '' : '…'}` : found.done ? 'нет' : 'ищу…'}
                  </span>
                  <IconButton className="reader-mini" onClick={() => runFind(true, true)} label="Предыдущее" disabled={!found.total}>
                    <ChevronUp aria-hidden="true" />
                  </IconButton>
                  <IconButton className="reader-mini" onClick={() => runFind(true)} label="Следующее" disabled={!found.total}>
                    <ChevronDown aria-hidden="true" />
                  </IconButton>
                  <CloseButton
                    size="sm"
                    label="Очистить"
                    onClick={() => {
                      setQuery('')
                      clearFind()
                    }}
                  />
                </>
              ) : undefined
            }
          />
        </form>
        <SiteMusicButton reader />
        {links && (
          <a className="ui-icon-btn reader-btn" href={resolvePdfUrl(links.download_url)} title="Скачать PDF" aria-label="Скачать PDF" download={links.filename}>
            <Download aria-hidden="true" />
          </a>
        )}
      </div>
      {!loaded && !error && <span className="reader-loading" style={{ width: `${Math.max(4, loadShare * 100)}%` }} />}
    </header>
  )
}
