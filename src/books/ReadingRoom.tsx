import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpenText, Download, Loader2, LogIn, Trash2, Upload } from 'lucide-react'
import { deleteBookPdf, formatMb, getBookPdfLinks, getBookPdfs, resolvePdfUrl, splitTitle, uploadBookPdf } from '../api'
import type { Book, BookPdfInfo } from '../api'
import { useAuth } from '../auth/AuthContext'
import { Corners, CoverImage } from '../ornaments'

/** Какие книги можно читать: book_id → PDF. */
export function useBookPdfs(): { pdfs: Map<string, BookPdfInfo>; reload: () => void } {
  const [pdfs, setPdfs] = useState<Map<string, BookPdfInfo>>(new Map())
  const load = useCallback((fresh = false) => {
    getBookPdfs(fresh)
      .then((list) => setPdfs(new Map(list.map((p) => [p.book_id, p]))))
      .catch(() => {})
  }, [])
  useEffect(() => load(), [load])
  return { pdfs, reload: () => load(true) }
}

/** «Читать» и «Скачать». Гостя обе кнопки ведут на вход и возвращают обратно. */
export function PdfButtons({ bookId, size, compact = false }: { bookId: string; size: number; compact?: boolean }) {
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const readPath = `/books/${bookId}/read`

  if (!user) {
    return (
      <div className="reading-actions">
        <Link to={`/login?next=${encodeURIComponent(readPath)}`} className="cs-btn">
          <LogIn aria-hidden="true" /> Войти, чтобы читать
        </Link>
      </div>
    )
  }

  const download = async () => {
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

  return (
    <div className="reading-actions">
      <Link to={readPath} className="cs-btn">
        <BookOpenText aria-hidden="true" /> Читать
      </Link>
      <button type="button" className="cs-btn cs-btn--ghost" onClick={download} disabled={busy}>
        {busy ? <Loader2 className="spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
        {compact ? 'PDF' : 'Скачать PDF'} · {formatMb(size)}
      </button>
      {error && <span className="reading-error">{error}</span>}
    </div>
  )
}

/** Админ: загрузить, заменить или убрать PDF книги. */
function PdfAdmin({ bookId, hasPdf, onChange }: { bookId: string; hasPdf: boolean; onChange: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const upload = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    setProgress(0)
    try {
      await uploadBookPdf(bookId, file, setProgress)
      onChange()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setProgress(null)
      if (input.current) input.current.value = ''
    }
  }

  const remove = async () => {
    if (!window.confirm('Убрать PDF этой книги?')) return
    try {
      await deleteBookPdf(bookId)
      onChange()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <div className="reading-admin">
      <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => upload(e.target.files?.[0])} />
      <button type="button" className="pf-text-btn" onClick={() => input.current?.click()} disabled={progress !== null}>
        <Upload aria-hidden="true" />
        {progress !== null ? `Загрузка… ${Math.round(progress * 100)}%` : hasPdf ? 'Заменить PDF' : 'Загрузить PDF'}
      </button>
      {hasPdf && progress === null && (
        <button type="button" className="pf-text-btn" onClick={remove}>
          <Trash2 aria-hidden="true" /> Убрать
        </button>
      )}
      {error && <span className="reading-error">{error}</span>}
    </div>
  )
}

/** Блок на странице книги. Без PDF виден только админу — чтобы загрузить. */
export function BookReadingRoom({ book }: { book: Book }) {
  const { user } = useAuth()
  const { pdfs, reload } = useBookPdfs()
  const pdf = pdfs.get(book.id)
  const isAdmin = user?.role === 'admin'
  if (!pdf && !isAdmin) return null

  return (
    <div className="reading-room">
      <Corners size={38} />
      <BookOpenText className="reading-room-icon" aria-hidden="true" />
      <div className="reading-room-text">
        <div className="loot-title">Читальный зал</div>
        <p className="section-sub">
          {pdf
            ? `Полная книга в PDF${book.pages_count ? ` · ${book.pages_count} стр.` : ''}. Читайте прямо здесь — страницы подгружаются по мере чтения.`
            : 'PDF этой книги ещё не загружен.'}
        </p>
      </div>
      {pdf && <PdfButtons bookId={book.id} size={pdf.size} />}
      {isAdmin && <PdfAdmin bookId={book.id} hasPdf={!!pdf} onChange={reload} />}
    </div>
  )
}

/** Полка на странице мира: книги этого мира, у которых есть PDF. */
export function ReadingShelf({ books }: { books: Book[] }) {
  const { pdfs } = useBookPdfs()
  const readable = books.filter((b) => pdfs.has(b.id))
  if (!readable.length) return null

  return (
    <>
      <h2 className="section-title gold-text">Читальный зал</h2>
      <p className="section-sub">Книги, которые можно открыть прямо на сайте или скачать</p>
      <div className="reading-shelf">
        {readable.map((b) => {
          const t = splitTitle(b.title)
          const pdf = pdfs.get(b.id)!
          return (
            <article key={b.id} className="reading-card">
              <Link to={`/books/${b.id}`} className="reading-card-cover">
                <CoverImage src={b.book_cover_url} alt={b.title} />
              </Link>
              <div className="reading-card-body">
                <span className="reading-card-code">{b.book_code}</span>
                <Link to={`/books/${b.id}`} className="reading-card-name">{t.ru}</Link>
                {t.en && <span className="setting-name-en">{t.en}</span>}
                <PdfButtons bookId={b.id} size={pdf.size} compact />
              </div>
            </article>
          )
        })}
      </div>
    </>
  )
}
