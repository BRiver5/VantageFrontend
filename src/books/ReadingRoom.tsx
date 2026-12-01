import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpenText, Download, Images, Loader2, LogIn, Settings2 } from 'lucide-react'
import { formatMb, getBookPdfLinks, getBookPdfs, resolvePdfUrl, splitTitle } from '../api'
import type { Book, BookPdfInfo } from '../api'
import { useAuth } from '../auth/AuthContext'
import { bgUrl, Img } from '../media'
import { loadPosition } from '../reader/readerPrefs'
import { Lightbox } from '../ui/Lightbox'
import { Book3D } from './Book3D'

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
      const a = document.createElement('a')
      a.href = resolvePdfUrl(links.download_url)
      a.download = links.filename
      a.rel = 'noopener'
      document.body.appendChild(a)
      a.click()
      a.remove()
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

/** Блок на странице книги: объёмная книга и баннер «Читального зала». */
export function BookShowcase({ book }: { book: Book }) {
  const { user } = useAuth()
  const pdfs = useBookPdfs()
  const download = useDownload(book.id)
  const pdf = pdfs.get(book.id)
  const isAdmin = user?.role === 'admin'
  if (!pdf) {
    return isAdmin && ADMIN_URL ? (
      <p className="showcase-admin-note">
        PDF этой книги не загружен.{' '}
        <a href={`${ADMIN_URL}/books/${book.id}`} target="_blank" rel="noreferrer">
          Загрузить в админке
        </a>
      </p>
    ) : null
  }

  const progress = readProgress(book.id, book.pages_count)
  const readPath = `/books/${book.id}/read`
  const target = user ? readPath : `/login?next=${encodeURIComponent(readPath)}`
  const { ru } = splitTitle(book.title)
  const art = bgUrl(book.banner_url || book.book_cover_url, 1200)

  return (
    <section className="showcase" aria-label="Читальный зал">
      {art && (
        <span
          className={`showcase-bg${book.banner_url ? '' : ' showcase-bg--cover'}`}
          style={{ backgroundImage: `url("${art}")` }}
          aria-hidden="true"
        />
      )}
      <div className="showcase-book">
        <Book3D
          cover={book.book_cover_url}
          title={ru}
          to={target}
          size={190}
          leaf={
            <>
              <BookOpenText />
              <span>{progress ? `стр. ${progress.page}` : 'Открыть'}</span>
            </>
          }
        />
      </div>
      <div className="showcase-text">
        <span className="showcase-kicker">Читальный зал</span>
        <h2 className="showcase-title">{ru}</h2>
        <p className="showcase-meta">
          Полная книга{book.pages_count ? ` · ${book.pages_count} стр.` : ''} · PDF {formatMb(pdf.size)}
        </p>
        {progress ? (
          <div className="showcase-progress">
            <ProgressBar share={progress.share} />
            <span>
              Вы остановились на стр. {progress.page} из {progress.pages}
            </span>
          </div>
        ) : (
          <p className="showcase-hint">Читайте лентой, по странице или разворотом — как бумажную книгу.</p>
        )}
        <div className="showcase-actions">
          <Link to={target} className="read-btn">
            {user ? <BookOpenText aria-hidden="true" /> : <LogIn aria-hidden="true" />}
            {!user ? 'Войдите, чтобы читать' : progress ? 'Продолжить чтение' : 'Начать читать'}
          </Link>
          {user && (
            <button type="button" className="read-link" onClick={download.run} disabled={download.busy}>
              {download.busy ? <Loader2 className="spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
              Скачать PDF
            </button>
          )}
          {isAdmin && ADMIN_URL && (
            <a className="read-link" href={`${ADMIN_URL}/books/${book.id}`} target="_blank" rel="noreferrer">
              <Settings2 aria-hidden="true" /> В админке
            </a>
          )}
        </div>
        {download.error && <span className="reading-error">{download.error}</span>}
      </div>
    </section>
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

function ShelfCard({ book, pdf }: { book: Book; pdf: BookPdfInfo }) {
  const { user } = useAuth()
  const { ru, en } = splitTitle(book.title)
  const progress = readProgress(book.id, book.pages_count)
  const readPath = `/books/${book.id}/read`
  const target = user ? readPath : `/login?next=${encodeURIComponent(readPath)}`
  return (
    <article className="shelf-card">
      <Book3D cover={book.book_cover_url} title={ru} to={target} size={96} />
      <div className="shelf-card-body">
        <span className="shelf-card-code">{book.book_code}</span>
        <Link to={`/books/${book.id}`} className="shelf-card-name">
          {ru}
        </Link>
        {en && <span className="shelf-card-en">{en}</span>}
        {progress ? (
          <span className="shelf-card-progress">
            <ProgressBar share={progress.share} />
            стр. {progress.page} из {progress.pages}
          </span>
        ) : (
          <span className="shelf-card-meta">
            {book.pages_count ? `${book.pages_count} стр. · ` : ''}PDF {formatMb(pdf.size)}
          </span>
        )}
        <Link to={target} className="read-link shelf-card-read">
          <BookOpenText aria-hidden="true" />
          {!user ? 'Войти и читать' : progress ? 'Продолжить' : 'Читать'}
        </Link>
      </div>
    </article>
  )
}

/** Полка мира (главная «Базовые правила», страница сеттинга): книги с PDF. */
export function ReadingShelf({ books }: { books: Book[] }) {
  const pdfs = useBookPdfs()
  const readable = books.filter((b) => pdfs.has(b.id))
  if (!readable.length) return null
  return (
    <section className="shelf" aria-label="Читальный зал">
      <h2 className="section-title gold-text">Читальный зал</h2>
      <p className="section-sub">Книги, которые можно открыть прямо на сайте</p>
      <div className="shelf-grid">
        {readable.map((b) => (
          <ShelfCard key={b.id} book={b} pdf={pdfs.get(b.id)!} />
        ))}
      </div>
    </section>
  )
}
