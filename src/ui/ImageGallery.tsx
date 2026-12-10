/**
 * Галерея Vantage: выбрать картинку для своей записи из всех картинок сайта (бестиарий, предметы,
 * миры, опубликованное сообществом), из своих загрузок — или загрузить новую.
 *
 * Загрузить можно тремя путями: кнопкой, перетащив файл на окно, вставив из буфера (Ctrl+V).
 * Вставленная ссылка на картинку тоже подходит.
 */
import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react'
import { createPortal } from 'react-dom'
import { ImagePlus, Loader2, Search, Upload, X } from 'lucide-react'
import { galleryImages, imageVariant, myUploads, uploadMedia, type GalleryEntity, type GalleryImage } from '../api'
import { useAuth } from '../auth/AuthContext'
import { useKeybinding } from '../input/useKeybinding'
import { useFocusTrap } from './focusTrap'

type Tab = GalleryEntity | 'all' | 'mine'

const TABS: { value: Tab; label: string }[] = [
  { value: 'all', label: 'Всё' },
  { value: 'creatures', label: 'Бестиарий' },
  { value: 'items', label: 'Предметы' },
  { value: 'equipment', label: 'Снаряжение' },
  { value: 'races', label: 'Расы' },
  { value: 'classes', label: 'Классы' },
  { value: 'subclasses', label: 'Подклассы' },
  { value: 'settings', label: 'Миры' },
  { value: 'locations', label: 'Места' },
  { value: 'homebrew', label: 'Сообщество' },
  { value: 'mine', label: 'Мои загрузки' },
]

const PAGE = 48

interface Tile {
  url: string
  name: string
}

const isImageUrl = (s: string) => /^https?:\/\/\S+\.(png|jpe?g|gif|webp)(\?\S*)?$/i.test(s.trim())

export function ImageGallery({
  value,
  query: initialQuery = '',
  onPick,
  onClose,
}: {
  value?: string | null
  /** с чего начать поиск — обычно название записи: «Тролль» сразу покажет троллей бестиария */
  query?: string
  onPick: (url: string) => void
  onClose: () => void
}) {
  const { user } = useAuth()
  const [tab, setTab] = useState<Tab>('all')
  const [q, setQ] = useState(initialQuery)
  const [tiles, setTiles] = useState<Tile[] | null>(null)
  const [more, setMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const reqRef = useRef(0)
  // сервер листает записи (у записи бывает несколько картинок), а не плитки
  const offsetRef = useRef(0)
  const fallbackTried = useRef(false)
  useFocusTrap(boxRef)
  useKeybinding('dialog.close', onClose)

  const load = useCallback(
    async (skip: number) => {
      const req = ++reqRef.current
      setLoading(true)
      setError(null)
      try {
        const page: { items: Tile[]; has_more: boolean } =
          tab === 'mine'
            ? await myUploads(skip, PAGE).then((r) => ({ items: r.items.map((i) => ({ url: i.url, name: 'Моя загрузка' })), has_more: r.has_more }))
            : await galleryImages({ q, entity: tab === 'all' ? null : tab, skip, limit: PAGE }).then((r) => ({
                items: r.items.map((i: GalleryImage) => ({ url: i.url, name: i.name })),
                has_more: r.has_more,
              }))
        if (req !== reqRef.current) return
        // название записи целиком не нашлось («Пещерный тролль») — пробуем слова: «тролль», «Пещерный»
        if (!skip && !page.items.length && tab !== 'mine' && q === initialQuery && !fallbackTried.current) {
          fallbackTried.current = true
          const words = q.trim().split(/\s+/).filter((w) => w.length >= 3)
          if (words.length > 1) {
            const order = [words[words.length - 1], words[0], ...words.slice(1, -1)]
            for (const w of order) {
              const r = await galleryImages({ q: w, entity: tab === 'all' ? null : tab, limit: 1 })
              if (req !== reqRef.current) return
              if (r.items.length) return setQ(w)
            }
          }
        }
        offsetRef.current = skip + PAGE
        setTiles((prev) => {
          const base = skip ? (prev ?? []) : []
          const seen = new Set(base.map((t) => t.url))
          return [...base, ...page.items.filter((t) => !seen.has(t.url) && (seen.add(t.url), true))]
        })
        setMore(page.has_more)
      } catch (e) {
        if (req !== reqRef.current) return
        setError(e instanceof Error ? e.message : 'Не удалось загрузить галерею')
        if (!skip) setTiles([])
      } finally {
        if (req === reqRef.current) setLoading(false)
      }
    },
    [q, tab, initialQuery],
  )

  // поиск — с паузой после ввода, смена раздела — сразу
  useEffect(() => {
    const t = window.setTimeout(() => void load(0), tab === 'mine' ? 0 : 250)
    return () => window.clearTimeout(t)
  }, [load, tab])

  const pick = (url: string) => {
    onPick(url)
    onClose()
  }

  const upload = async (file: File | undefined | null) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return setError('Это не картинка: подойдут PNG, JPEG, GIF или WebP')
    setUploading(true)
    setError(null)
    try {
      pick((await uploadMedia(file)).url)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось загрузить')
    } finally {
      setUploading(false)
    }
  }

  // Ctrl+V: файл из буфера или ссылка на картинку
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'))
      if (file) {
        e.preventDefault()
        void upload(file)
        return
      }
      const text = e.clipboardData?.getData('text') ?? ''
      if (isImageUrl(text)) {
        e.preventDefault()
        pick(text.trim())
      }
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  })

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    void upload(e.dataTransfer.files?.[0])
  }

  const tabs = user ? TABS : TABS.filter((t) => t.value !== 'mine')

  return createPortal(
    <div className="ig-layer" onClick={onClose}>
      <div
        ref={boxRef}
        className={`ig-box${dragging ? ' is-drag' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Галерея картинок"
        onClick={(e) => e.stopPropagation()}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={(e) => e.currentTarget === e.target && setDragging(false)}
        onDrop={onDrop}
      >
        <header className="ig-head">
          <label className="ig-search">
            <Search aria-hidden="true" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={tab === 'mine' ? 'Мои загрузки' : 'Найти: тролль, меч, Невервинтер…'}
              aria-label="Поиск картинки по названию"
              disabled={tab === 'mine'}
            />
          </label>
          <button type="button" className="cs-btn ig-upload" onClick={() => fileRef.current?.click()} disabled={uploading}>
            {uploading ? <Loader2 className="it-spin" aria-hidden="true" /> : <Upload aria-hidden="true" />} Загрузить
          </button>
          <button type="button" className="ig-close" onClick={onClose} aria-label="Закрыть">
            <X aria-hidden="true" />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              void upload(f)
            }}
          />
        </header>

        <nav className="ig-tabs" aria-label="Раздел галереи">
          {tabs.map((t) => (
            <button key={t.value} type="button" className={tab === t.value ? 'is-on' : undefined} aria-pressed={tab === t.value} onClick={() => setTab(t.value)}>
              {t.label}
            </button>
          ))}
        </nav>

        <div className="ig-scroll">
          {error && <p className="ig-note is-error">{error}</p>}
          {tiles && !tiles.length && !loading && (
            <p className="ig-note">
              {tab === 'mine' ? 'Вы ещё ничего не загружали.' : `Картинок${q.trim() ? ` по запросу «${q.trim()}»` : ''} не нашлось.`} Перетащите файл сюда или вставьте
              из буфера — Ctrl+V.
            </p>
          )}
          <ul className="ig-grid">
            {tiles?.map((t) => (
              <li key={t.url}>
                <button type="button" className={`ig-tile${value === t.url ? ' is-on' : ''}`} onClick={() => pick(t.url)} title={t.name}>
                  <img src={imageVariant(t.url, 'low')} alt="" loading="lazy" />
                  <span>{t.name}</span>
                </button>
              </li>
            ))}
          </ul>
          {loading && (
            <p className="ig-note">
              <Loader2 className="it-spin" aria-hidden="true" /> Ищем…
            </p>
          )}
          {more && !loading && (
            <button type="button" className="it-btn ig-more" onClick={() => void load(offsetRef.current)}>
              Ещё картинки
            </button>
          )}
        </div>

        <footer className="ig-foot">
          <ImagePlus aria-hidden="true" /> Перетащите файл на окно или вставьте картинку из буфера (Ctrl+V)
        </footer>
        {dragging && (
          <div className="ig-drop" aria-hidden="true">
            <Upload /> Отпустите — загрузим
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
