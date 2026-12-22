/**
 * Чтение книги на её странице: есть ли PDF, где читатель остановился, кнопки чтения
 * и «Иллюстрации из книги».
 */
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpenText, Download, Images, Loader2, LogIn, Settings2 } from 'lucide-react'
import { formatMb, getBookPdfLinks, getBookPdfs, resolvePdfUrl, splitTitle } from '../api'
import type { Book, BookPdfInfo } from '../api'
import { useAuth } from '../auth/AuthContext'
import { Img } from '../media'
import { loadPosition } from '../reader/readerPrefs'
import { Lightbox } from '../ui/Lightbox'
import { downloadUrl } from '../lib/download'
import { Button, buttonClass } from '../ui/kit'

const ADMIN_URL = import.meta.env.VITE_ADMIN_URL?.replace(/\/$/, '')

/** Какие книги можно читать: book_id → PDF. */
function useBookPdfs(): Map<string, BookPdfInfo> {
  const [pdfs, setPdfs] = useState<Map<string, BookPdfInfo>>(new Map())
  const load = useCallback(() => {
    getBookPdfs()
      .then((list) => setPdfs(new Map(list.map((p) => [p.book_id, p]))))
      .catch(() => {})
  }, [])
  useEffect(load, [load])
  return pdfs
}

/** Где читатель остановился в этой книге (в этом браузере). */
function readProgress(bookId: string, pagesFallback: number) {
  const pos = loadPosition(bookId)
  const pages = pos?.pages || pagesFallback
  return pos && pos.page > 1 && pages ? { page: pos.page, pages, share: Math.min(1, pos.page / pages) } : null
}

function useDownload(bookId: string) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      const links = await getBookPdfLinks(bookId)
      downloadUrl(resolvePdfUrl(links.download_url), links.filename)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

function ProgressBar({ share }: { share: number }) {
  return (
    <span className="read-progress-bar">
      <span style={{ width: `${Math.max(2, share * 100)}%` }} />
    </span>
  )
}

/** PDF книги и прогресс чтения: для хиро страницы книги. */
export function useBookReading(book: Book | null) {
  const pdfs = useBookPdfs()
  const { user } = useAuth()
  const pdf = (book && pdfs.get(book.id)) || null
  if (!book || !pdf) return { pdf: null, progress: null, target: undefined }
  const readPath = `/books/${book.id}/read`
  return {
    pdf,
    progress: readProgress(book.id, book.pages_count),
    target: user ? readPath : `/login?next=${encodeURIComponent(readPath)}`,
  }
}

/** Прогресс и кнопки чтения в хиро книги (только если у книги есть PDF). */
export function BookReadActions({ book, reading }: { book: Book; reading: ReturnType<typeof useBookReading> }) {
  const { user } = useAuth()
  const download = useDownload(book.id)
  const isAdmin = user?.role === 'admin'
  const { pdf, progress, target } = reading
  if (!pdf || !target) {
    return isAdmin && ADMIN_URL ? (
      <p className="hero-read-note">
        PDF не загружен.{' '}
        <a href={`${ADMIN_URL}/books/${book.id}`} target="_blank" rel="noreferrer">
          Загрузить в админке
        </a>
      </p>
    ) : null
  }
  return (
    <div className="hero-read" data-tour="book-read">
      {progress ? (
        <div className="hero-read-progress">
          <ProgressBar share={progress.share} />
          <span>
            Вы остановились на стр. {progress.page} из {progress.pages}
          </span>
        </div>
      ) : (
        <span className="hero-read-meta">Полная книга в PDF · {formatMb(pdf.size)} · читайте прямо на сайте</span>
      )}
      <div className="hero-read-actions">
        <Link to={target} className={buttonClass({ variant: 'primary' })}>
          {user ? <BookOpenText aria-hidden="true" /> : <LogIn aria-hidden="true" />}
          {!user ? 'Войдите, чтобы читать' : progress ? 'Продолжить чтение' : 'Начать читать'}
        </Link>
        {user && (
          <Button variant="quiet" onClick={download.run} disabled={download.busy}>
            {download.busy ? <Loader2 className="spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
            Скачать PDF · {formatMb(pdf.size)}
          </Button>
        )}
        {isAdmin && ADMIN_URL && (
          <a className={buttonClass({ variant: 'quiet' })} href={`${ADMIN_URL}/books/${book.id}`} target="_blank" rel="noreferrer">
            <Settings2 aria-hidden="true" /> В админке
          </a>
        )}
      </div>
      {download.error && <span className="reading-error">{download.error}</span>}
    </div>
  )
}

/** «Иллюстрации из книги»: сетка превью и просмотр на весь экран. Видна всем. */
export function BookGallery({ book }: { book: Book }) {
  const images = (book.image_gallery ?? []).filter(Boolean)
  const [open, setOpen] = useState<number | null>(null)
  if (!images.length) return null
  const { ru } = splitTitle(book.title)
  return (
    <section className="book-gallery" aria-label="Иллюстрации из книги">
      <h2 className="section-title gold-text">Иллюстрации из книги</h2>
      <p className="section-sub">
        <Images aria-hidden="true" /> {images.length} — нажмите, чтобы рассмотреть
      </p>
      <div className="book-gallery-grid">
        {images.map((src, i) => (
          <button key={src} type="button" className="book-gallery-item" onClick={() => setOpen(i)} aria-label={`Иллюстрация ${i + 1}`}>
            <Img src={src} alt="" sizeHint={320} loading="lazy" draggable={false} />
          </button>
        ))}
      </div>
      {open != null && <Lightbox images={images} index={open} title={ru} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </section>
  )
}
