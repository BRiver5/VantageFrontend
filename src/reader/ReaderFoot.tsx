/**
 * Нижняя полоса читалки: номер страницы, бегунок по книге с подсказкой, процент прочитанного,
 * состояние копии в кеше браузера и полный экран.
 */
import type { Dispatch, FormEvent, SetStateAction } from 'react'
import { Maximize, Minimize } from 'lucide-react'
import type { CacheState } from './pdfKit'

export function ReaderFoot({
  page,
  pages,
  pageInput,
  setPageInput,
  onPageSubmit,
  scrub,
  setScrub,
  goTo,
  cache,
  fullscreen,
  toggleFullscreen,
}: {
  page: number
  pages: number
  pageInput: string
  setPageInput: Dispatch<SetStateAction<string>>
  onPageSubmit: (e: FormEvent) => void
  scrub: number | null
  setScrub: Dispatch<SetStateAction<number | null>>
  goTo: (n: number) => void
  cache: CacheState
  fullscreen: boolean
  toggleFullscreen: () => void
}) {
  const pct = pages ? Math.round((page / pages) * 100) : 0
  const cacheText =
    cache.kind === 'saving'
      ? `Сохраняем книгу для быстрого открытия… ${Math.round(cache.share * 100)}%`
      : cache.kind === 'saved'
        ? 'Книга сохранена — дальше откроется мгновенно'
        : cache.kind === 'cached'
          ? 'Открыта из сохранённой копии'
          : ''

  return (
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
  )
}
