/**
 * Страница книги библиотеки — как страница сорсбука: объёмная книга в шапке, сведения,
 * чтение EPUB прямо на сайте, а ниже — полка её саги с соседями.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  BookOpenText,
  ChevronLeft,
  ChevronRight,
  Download,
  Feather,
  Languages,
  Library as LibraryIcon,
  Loader2,
  LogIn,
  ScrollText,
  Trash2,
  Upload,
} from 'lucide-react'
import { formatMb, getSettings, resolvePdfUrl, settingPictureUrl, splitTitle } from '../api'
import type { Setting } from '../api'
import { deleteEpub, getEpubLinks, getNovel, RU_STATUS_LABEL, uploadEpub } from '../api/library'
import type { NovelFull } from '../api/library'
import { useAuth } from '../auth/AuthContext'
import { Book3D } from '../books/Book3D'
import { Divider } from '../ornaments'
import { bgUrl } from '../media'
import { loadNovelPosition } from './novelProgress'
import { novelPath, Shelf, useSpineHover } from './Shelf'

let settingsPromise: Promise<Setting[]> | null = null
const loadSettings = () => (settingsPromise ??= getSettings().catch((e: unknown) => ((settingsPromise = null), Promise.reject(e))))

/** Сеттинг библиотеки по английскому названию: для ссылки «назад» и обоев шапки. */
function useSettingByEn(settingEn: string | undefined): Setting | null {
  const [setting, setSetting] = useState<Setting | null>(null)
  useEffect(() => {
    if (!settingEn) return
    let alive = true
    loadSettings()
      .then((list) => alive && setSetting(list.find((s) => splitTitle(s.settings_title).en?.toLowerCase() === settingEn.toLowerCase()) ?? null))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [settingEn])
  return setting
}

/** Обложка, нарисованная кодом: кожа цвета саги, рамка и название. */
export function NovelFace({ title, author, saga, hue }: { title: string; author: string; saga: string; hue: number }) {
  return (
    <span className="novel-face" style={{ '--spine-hue': hue } as CSSProperties}>
      <span className="novel-face-frame" aria-hidden="true" />
      <span className="novel-face-saga">{saga}</span>
      <span className="novel-face-title">{title}</span>
      <span className="novel-face-rule" aria-hidden="true" />
      <span className="novel-face-author">{author}</span>
    </span>
  )
}

export default function NovelPage() {
  const { world = '', id = '' } = useParams<{ world: string; id: string }>()
  const [data, setData] = useState<NovelFull | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)
  const hover = useSpineHover()
  const setting = useSettingByEn(data?.setting_en)

  useEffect(() => {
    let alive = true
    setError(null)
    getNovel(world, id)
      .then((d) => alive && setData(d))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : String(e)))
    return () => {
      alive = false
    }
  }, [world, id, reload])

  if (error) return <p className="status-line is-error">Книга не найдена: {error}</p>
  if (!data || data.book.id !== id) return <p className="status-line">Снимаем книгу с полки…</p>

  const { book, saga, shelf } = data
  const cycle = saga.cycles[book.cycle]?.title_ru
  const idx = shelf.findIndex((b) => b.id === book.id)
  const prev = shelf[idx - 1]
  const next = shelf[idx + 1]
  const back = setting ? `/settings/${setting.id}?tab=library` : '/'
  const art = setting ? settingPictureUrl(setting, 1600, 720) : null
  const readPath = `${novelPath(world, book)}/read`

  return (
    <section className="book-page novel-page">
      <Link to={back} className="back-link">
        <ArrowLeft aria-hidden="true" /> {setting ? 'в библиотеку мира' : 'назад'}
      </Link>

      <div className={`world-hero${art ? '' : ' world-hero--plain'}`}>
        {art && <span className="world-hero-bg" style={{ backgroundImage: `url("${bgUrl(art)}")` }} aria-hidden="true" />}
        <div className="world-hero-inner book-hero-inner">
          <div className="book-hero-book">
            <Book3D
              cover={book.cover ?? null}
              title={book.title_ru}
              to={book.epub_size != null ? readPath : undefined}
              size="clamp(150px, 19vw, 230px)"
              face={<NovelFace title={book.title_ru} author={book.author} saga={saga.title_ru} hue={saga.hue} />}
              leaf={
                <>
                  <BookOpenText />
                  <span>Открыть</span>
                </>
              }
            />
          </div>
          <div className="book-meta">
            <span className="setting-kicker">
              {saga.title_ru}
              {cycle ? ` · ${cycle}` : ''} · книга {book.order} из {shelf.length}
            </span>
            <h1 className="book-title gold-text">{book.title_ru}</h1>
            <span className="setting-name-en">{book.title_en}</span>
            <div className="card-chips" style={{ marginTop: 14 }}>
              <span className="chip">
                <Feather aria-hidden="true" />
                {book.author}
              </span>
              <span className="chip">
                <ScrollText aria-hidden="true" />
                {book.year}
              </span>
              <span className={`chip lib-status lib-status--${book.ru_status}`}>
                <Languages aria-hidden="true" />
                {RU_STATUS_LABEL[book.ru_status]}
              </span>
            </div>
            {book.summary && <p className="novel-summary">{book.summary}</p>}
            {book.ru_status === 'official' && book.ru_edition && (
              <p className="novel-edition">
                <b>Русские издания:</b> {book.ru_edition}
              </p>
            )}
            {book.title_ru_guess && (
              <p className="novel-edition novel-edition--muted">
                {book.ru_status === 'fan'
                  ? 'Официального русского издания нет; название — по любительскому переводу.'
                  : 'На русском книга не издавалась — название переведено дословно.'}
              </p>
            )}
            <NovelReadActions world={world} data={data} readPath={readPath} onChanged={() => setReload((n) => n + 1)} />
          </div>
        </div>
      </div>

      <Divider />

      <section className="novel-shelf" aria-label={`Полка: ${saga.title_ru}`}>
        <div className="novel-shelf-head">
          <div>
            <h2 className="section-title gold-text">{saga.title_ru}</h2>
            <p className="section-sub">{saga.about}</p>
          </div>
          <div className="novel-steps">
            {prev && (
              <Link to={novelPath(world, prev)} className="read-link" title={prev.title_ru}>
                <ChevronLeft aria-hidden="true" /> Предыдущая
              </Link>
            )}
            {next && (
              <Link to={novelPath(world, next)} className="read-link" title={next.title_ru}>
                Следующая <ChevronRight aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
        <Shelf world={world} saga={saga} books={shelf} currentId={book.id} hover={hover} />
        {hover.tip}
      </section>
    </section>
  )
}

function NovelReadActions({ world, data, readPath, onChanged }: { world: string; data: NovelFull; readPath: string; onChanged: () => void }) {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const { book } = data
  const has = book.epub_size != null
  const pos = has ? loadNovelPosition(world, book.id) : null
  const [busy, setBusy] = useState<number | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [downloading, setDownloading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setErr(null)
    setBusy(0)
    try {
      await uploadEpub(world, book.id, file, setBusy)
      onChanged()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(null)
      if (fileRef.current) fileRef.current.value = ''
    }
  }
  const onDelete = async () => {
    if (!window.confirm(`Убрать EPUB книги «${book.title_ru}»?`)) return
    try {
      await deleteEpub(world, book.id)
      onChanged()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }
  const onDownload = async () => {
    setDownloading(true)
    setErr(null)
    try {
      const links = await getEpubLinks(world, book.id)
      const a = document.createElement('a')
      a.href = resolvePdfUrl(links.download_url)
      a.download = links.filename
      a.rel = 'noopener'
      document.body.appendChild(a)
      a.click()
      a.remove()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setDownloading(false)
    }
  }

  const admin = isAdmin && (
    <>
      <input ref={fileRef} type="file" accept=".epub,application/epub+zip" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
      <button type="button" className="read-link" onClick={() => fileRef.current?.click()} disabled={busy != null}>
        {busy != null ? <Loader2 className="spin" aria-hidden="true" /> : <Upload aria-hidden="true" />}
        {busy != null ? `Загрузка ${Math.round(busy * 100)}%` : has ? 'Заменить EPUB' : 'Загрузить EPUB'}
      </button>
      {has && (
        <button type="button" className="read-link" onClick={() => void onDelete()}>
          <Trash2 aria-hidden="true" /> Убрать EPUB
        </button>
      )}
    </>
  )

  if (!has) {
    return (
      <div className="hero-read">
        <span className="hero-read-meta">
          <LibraryIcon aria-hidden="true" /> Текста книги на сайте пока нет
        </span>
        {admin && <div className="hero-read-actions">{admin}</div>}
        {err && <span className="reading-error">{err}</span>}
      </div>
    )
  }

  const target = user ? readPath : `/login?next=${encodeURIComponent(readPath)}`
  return (
    <div className="hero-read">
      {pos?.share != null && pos.share > 0.001 ? (
        <div className="hero-read-progress">
          <span className="read-progress-bar">
            <span style={{ width: `${Math.max(2, pos.share * 100)}%` }} />
          </span>
          <span>
            Прочитано {Math.round(pos.share * 100)}%{pos.chapter ? ` · ${pos.chapter}` : ''}
          </span>
        </div>
      ) : (
        <span className="hero-read-meta">EPUB · {formatMb(book.epub_size ?? 0)} · читайте прямо на сайте</span>
      )}
      <div className="hero-read-actions">
        <Link to={target} className="read-btn">
          {user ? <BookOpenText aria-hidden="true" /> : <LogIn aria-hidden="true" />}
          {!user ? 'Войдите, чтобы читать' : pos ? 'Продолжить чтение' : 'Начать читать'}
        </Link>
        {user && (
          <button type="button" className="read-link" onClick={() => void onDownload()} disabled={downloading}>
            {downloading ? <Loader2 className="spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
            Скачать EPUB
          </button>
        )}
        {admin}
      </div>
      {err && <span className="reading-error">{err}</span>}
    </div>
  )
}
