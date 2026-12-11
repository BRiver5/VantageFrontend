/**
 * Поле нового поста. Текст — Markdown: панель ставит разметку вокруг выделения (Ctrl+B, Ctrl+I, Ctrl+K).
 * Фото и видео — кнопкой, вставкой из буфера или перетаскиванием; грузятся сразу, пост уходит, когда
 * всё загрузилось. «Карточка» ищет по справочнику и записям сообщества и вставляет адрес отдельной
 * строкой — в посте он станет карточкой. attach — запись, которой делятся из мастерской.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ClipboardEvent, type DragEvent, type KeyboardEvent } from 'react'
import { Bold, Eye, Film, ImagePlus, Italic, Library, Link2, List, Loader2, Pencil, Quote, Search, X } from 'lucide-react'
import { createPost, homebrewFeed, searchCatalog, type Homebrew, type Post, type PostMedia, type SearchHit } from '../api'
import { uploadMedia, uploadVideo } from '../api/media'
import { useAuth } from '../auth/AuthContext'
import { Img } from '../media'
import { KIND_SHORT } from './kinds'
import { PostBody, PostGallery, UrlCard, cardsOf } from './postBody'
import { HexAva, RecordAtt } from './rows'

const TEXT_MAX = 8000
const MEDIA_MAX = 10
const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime']

type Upload = PostMedia & { key: string; preview: string; busy: boolean; error?: string }

/* ---------- правка текста ---------- */

type Sel = { text: string; start: number; end: number }
type Edit = { text: string; start: number; end: number }

/** Обернуть выделение: **жирный**, *курсив*; пустое выделение — образец, выделенный для замены */
const wrap = ({ text, start, end }: Sel, mark: string, sample: string): Edit => {
  const inner = text.slice(start, end) || sample
  const next = text.slice(0, start) + mark + inner + mark + text.slice(end)
  return { text: next, start: start + mark.length, end: start + mark.length + inner.length }
}

/** Приставка к каждой строке выделения: «> » цитата, «- » список */
const prefixLines = ({ text, start, end }: Sel, prefix: string): Edit => {
  const from = text.lastIndexOf('\n', start - 1) + 1
  const block = text.slice(from, end)
  const next = block
    .split('\n')
    .map((l) => prefix + l)
    .join('\n')
  return { text: text.slice(0, from) + next + text.slice(end), start: from, end: from + next.length }
}

/** [текст](адрес): выделяется адрес — его остаётся вставить */
const link = ({ text, start, end }: Sel): Edit => {
  const label = text.slice(start, end) || 'текст'
  const head = `${text.slice(0, start)}[${label}](`
  return { text: `${head}https://)${text.slice(end)}`, start: head.length, end: head.length + 8 }
}

/** Строка отдельно от соседних — адрес карточки */
const ownLine = ({ text, start }: Sel, line: string): Edit => {
  const before = text.slice(0, start)
  const after = text.slice(start)
  const pre = before && !before.endsWith('\n') ? '\n' : ''
  const post = after.startsWith('\n') ? '' : '\n'
  const at = before.length + pre.length + line.length + post.length
  return { text: before + pre + line + post + after, start: at, end: at }
}

/** Убрать строку с адресом карточки */
const dropLine = (text: string, url: string) =>
  text
    .split('\n')
    .filter((l) => l.trim() !== url)
    .join('\n')

/* ---------- размеры вложений ---------- */

function measure(file: File, preview: string): Promise<{ width?: number; height?: number }> {
  return new Promise((done) => {
    if (file.type.startsWith('video/')) {
      const v = document.createElement('video')
      v.preload = 'metadata'
      v.onloadedmetadata = () => done({ width: v.videoWidth || undefined, height: v.videoHeight || undefined })
      v.onerror = () => done({})
      v.src = preview
    } else {
      const img = new Image()
      img.onload = () => done({ width: img.naturalWidth || undefined, height: img.naturalHeight || undefined })
      img.onerror = () => done({})
      img.src = preview
    }
  })
}

/* ---------- поле ---------- */

export function PostComposer({
  attach,
  onPosted,
  onCancel,
  autoFocus,
}: {
  attach?: Homebrew | null
  onPosted: (p: Post) => void
  onCancel?: () => void
  autoFocus?: boolean
}) {
  const { user } = useAuth()
  const area = useRef<HTMLTextAreaElement>(null)
  const files = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [record, setRecord] = useState<Homebrew | null>(attach ?? null)
  const [media, setMedia] = useState<Upload[]>([])
  const [active, setActive] = useState(!!autoFocus || !!attach)
  const [preview, setPreview] = useState(false)
  const [picker, setPicker] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [drag, setDrag] = useState(false)
  const caret = useRef<{ start: number; end: number } | null>(null)

  // поле растёт с текстом
  useLayoutEffect(() => {
    const el = area.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
    if (caret.current) {
      el.focus()
      el.setSelectionRange(caret.current.start, caret.current.end)
      caret.current = null
    }
  }, [text, preview, active, user])

  // превью из памяти браузера освобождаем, когда поле уходит
  const previews = useRef<string[]>([])
  useEffect(() => () => previews.current.forEach((u) => URL.revokeObjectURL(u)), [])

  if (!user) return null

  const sel = (): Sel => ({ text, start: area.current?.selectionStart ?? text.length, end: area.current?.selectionEnd ?? text.length })
  const apply = (e: Edit) => {
    if (e.text.length > TEXT_MAX) return
    caret.current = { start: e.start, end: e.end }
    setText(e.text)
  }

  const addFiles = (list: FileList | File[]) => {
    const room = MEDIA_MAX - media.length
    const picked = Array.from(list).filter((f) => f.type.startsWith('image/') || VIDEO_TYPES.includes(f.type))
    if (!picked.length) return setError('Подойдут картинки или видео MP4, WebM, MOV')
    if (picked.length > room) setError(`В посте до ${MEDIA_MAX} фото и видео`)
    else setError(null)
    setActive(true)
    for (const file of picked.slice(0, room)) {
      const key = `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`
      const local = URL.createObjectURL(file)
      previews.current.push(local)
      const kind = file.type.startsWith('video/') ? 'video' : 'image'
      setMedia((m) => [...m, { key, url: '', kind, preview: local, busy: true }])
      const patch = (p: Partial<Upload>) => setMedia((m) => m.map((x) => (x.key === key ? { ...x, ...p } : x)))
      void measure(file, local).then(patch)
      ;(kind === 'video' ? uploadVideo(file) : uploadMedia(file)).then(
        (r) => patch({ url: r.url, busy: false }),
        (e: unknown) => patch({ busy: false, error: e instanceof Error ? e.message : 'Не загрузилось' }),
      )
    }
  }

  const ready = media.filter((m) => m.url && !m.error)
  const loading = media.some((m) => m.busy)
  const empty = !text.trim() && !record && !ready.length
  const cards = cardsOf(text)
  // панель видна, пока в поле что-то есть, даже без фокуса
  const open = active || !!text || media.length > 0 || !!record

  const submit = async () => {
    if (empty || loading || busy) return
    setBusy(true)
    setError(null)
    try {
      const p = await createPost({
        text: text.trim(),
        homebrew_id: record?.id ?? null,
        media: ready.map(({ url, kind, width, height }) => ({ url, kind, width: width ?? null, height: height ?? null })),
      })
      setText('')
      setRecord(null)
      setMedia([])
      setPreview(false)
      setActive(false)
      onPosted(p)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не получилось')
    } finally {
      setBusy(false)
    }
  }

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(e.metaKey || e.ctrlKey)) return
    const k = e.key.toLowerCase()
    if (k === 'enter') void submit()
    else if (k === 'b' || k === 'и') apply(wrap(sel(), '**', 'жирный'))
    else if (k === 'i' || k === 'ш') apply(wrap(sel(), '*', 'курсив'))
    else if (k === 'k' || k === 'л') apply(link(sel()))
    else return
    e.preventDefault()
  }

  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = Array.from(e.clipboardData.files)
    if (!pasted.length) return
    e.preventDefault()
    addFiles(pasted)
  }

  const onDrop = (e: DragEvent) => {
    if (!e.dataTransfer.files.length) return
    e.preventDefault()
    setDrag(false)
    addFiles(e.dataTransfer.files)
  }

  const tool = (label: string, Icon: typeof Bold, run: () => void, hint?: string) => (
    <button
      type="button"
      className="pn-tool"
      title={hint ? `${label} · ${hint}` : label}
      aria-label={label}
      disabled={preview}
      onMouseDown={(e) => e.preventDefault()}
      onClick={run}
    >
      <Icon aria-hidden="true" />
    </button>
  )

  return (
    <form
      className={`post-new${open ? ' is-active' : ''}${drag ? ' is-drop' : ''}`}
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        setDrag(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(false)
      }}
      onDrop={onDrop}
    >
      <HexAva name={user.display_name || user.nickname} avatar={user.avatar_url} />
      <div className="post-new-body">
        {preview ? (
          <div className="pn-preview">
            {text.trim() ? <PostBody text={text} full /> : <p className="pn-empty">Текста нет</p>}
            {record && <RecordAtt h={record} />}
            <PostGallery media={ready} />
          </div>
        ) : (
          <>
            <textarea
              ref={area}
              className="post-new-text"
              rows={1}
              maxLength={TEXT_MAX}
              value={text}
              autoFocus={autoFocus}
              onFocus={() => setActive(true)}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKey}
              onPaste={onPaste}
              placeholder="Написать пост"
              aria-label="Текст поста"
            />
            {cards.map((url) => (
              <div className="post-new-att" key={url}>
                <UrlCard url={url} />
                <button type="button" className="post-act" onClick={() => setText((t) => dropLine(t, url))} aria-label="Убрать карточку">
                  <X aria-hidden="true" />
                </button>
              </div>
            ))}
            {record && (
              <div className="post-new-att">
                <RecordAtt h={record} />
                {!attach && (
                  <button type="button" className="post-act" onClick={() => setRecord(null)} aria-label="Убрать вложение">
                    <X aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
            {media.length > 0 && (
              <ul className="pn-media">
                {media.map((m) => (
                  <li key={m.key} className={m.error ? 'is-error' : undefined} title={m.error}>
                    {m.kind === 'video' ? <video src={m.preview} muted playsInline preload="metadata" /> : <Img src={m.preview} alt="" />}
                    {m.kind === 'video' && <Film className="pn-media-kind" aria-hidden="true" />}
                    {m.busy && <Loader2 className="it-spin pn-media-busy" aria-label="Загружается" />}
                    {m.error && <span className="pn-media-err">{m.error}</span>}
                    <button type="button" className="pn-media-x" onClick={() => setMedia((all) => all.filter((x) => x.key !== m.key))} aria-label="Убрать">
                      <X aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        {error && <p className="fav-note is-error">{error}</p>}
        {open && (
          <div className="pn-bar">
            <span className="pn-tools">
              {tool('Жирный', Bold, () => apply(wrap(sel(), '**', 'жирный')), 'Ctrl+B')}
              {tool('Курсив', Italic, () => apply(wrap(sel(), '*', 'курсив')), 'Ctrl+I')}
              {tool('Ссылка', Link2, () => apply(link(sel())), 'Ctrl+K')}
              {tool('Цитата', Quote, () => apply(prefixLines(sel(), '> ')))}
              {tool('Список', List, () => apply(prefixLines(sel(), '- ')))}
              <span className="pn-sep" aria-hidden="true" />
              <button
                type="button"
                className="pn-tool is-text"
                disabled={preview || media.length >= MEDIA_MAX}
                onClick={() => files.current?.click()}
                title="Фото или видео — можно вставить из буфера или перетащить"
              >
                <ImagePlus aria-hidden="true" /> Фото, видео
              </button>
              <span className="pn-picker-anchor">
                <button
                  type="button"
                  className="pn-tool is-text"
                  disabled={preview}
                  aria-expanded={picker}
                  onClick={() => setPicker((v) => !v)}
                  title="Мир, запись или страница справочника"
                >
                  <Library aria-hidden="true" /> Карточка
                </button>
                {picker && (
                  <CardPicker
                    onClose={() => setPicker(false)}
                    onPick={(url) => {
                      setPicker(false)
                      apply(ownLine(sel(), url))
                    }}
                  />
                )}
              </span>
              <span className="pn-sep" aria-hidden="true" />
              <button type="button" className="pn-tool is-text" aria-pressed={preview} onClick={() => setPreview((v) => !v)}>
                {preview ? <Pencil aria-hidden="true" /> : <Eye aria-hidden="true" />} {preview ? 'Править' : 'Просмотр'}
              </button>
            </span>
            <span className="post-new-acts">
              {text.length > TEXT_MAX - 500 && (
                <small className="pn-count">
                  {text.length} / {TEXT_MAX}
                </small>
              )}
              {onCancel && (
                <button type="button" className="it-btn" onClick={onCancel}>
                  Отмена
                </button>
              )}
              <button type="submit" className="cs-btn" disabled={busy || empty || loading} title={loading ? 'Дождитесь загрузки' : undefined}>
                {(busy || loading) && <Loader2 className="it-spin" aria-hidden="true" />} Опубликовать
              </button>
            </span>
          </div>
        )}
        <input
          ref={files}
          type="file"
          hidden
          multiple
          accept={`image/*,${VIDEO_TYPES.join(',')}`}
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </div>
    </form>
  )
}

/* ---------- поиск карточки ---------- */

/** Раздел поиска → адрес страницы; разделы без своей страницы не ищем */
const HIT_PATH: Record<string, { path: string; label: string }> = {
  settings: { path: '/settings', label: 'Мир' },
  creatures: { path: '/bestiary', label: 'Бестиарий' },
  spells: { path: '/spells', label: 'Заклинание' },
  items: { path: '/items', label: 'Предмет' },
  equipment: { path: '/equipment', label: 'Снаряжение' },
  races: { path: '/races', label: 'Раса' },
  subraces: { path: '/subraces', label: 'Подраса' },
  classes: { path: '/classes', label: 'Класс' },
  subclasses: { path: '/subclasses', label: 'Подкласс' },
  feats: { path: '/feats', label: 'Черта' },
  backgrounds: { path: '/backgrounds', label: 'Предыстория' },
  books: { path: '/books', label: 'Книга' },
}

type Found = { url: string; title: string; label: string }

function CardPicker({ onPick, onClose }: { onPick: (url: string) => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [q, setQ] = useState('')
  const [found, setFound] = useState<Found[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [at, setAt] = useState(0)

  useEffect(() => {
    const close = (e: Event) => {
      if (e instanceof globalThis.KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) onClose()
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [onClose])

  useEffect(() => {
    const query = q.trim()
    if (query.length < 2) {
      setFound(null)
      return
    }
    const ctrl = new AbortController()
    const t = setTimeout(() => {
      setFailed(false)
      const own = homebrewFeed({ q: query, limit: 5 }).then(
        (r) => r.items.map((h: Homebrew): Found => ({ url: `/homebrew/${h.id}`, title: h.name, label: `${KIND_SHORT[h.kind]} · сообщество` })),
        () => [] as Found[],
      )
      const hits = (entities: string[], limit: number) =>
        searchCatalog(query, { entities, limit, otherEditions: true, signal: ctrl.signal }).then(
          (r) =>
            r.items
              .filter((x: SearchHit) => HIT_PATH[x.entity])
              .map((x: SearchHit): Found => ({ url: `${HIT_PATH[x.entity].path}/${x.id}`, title: x.title, label: HIT_PATH[x.entity].label })),
          () => {
            if (!ctrl.signal.aborted) setFailed(true)
            return [] as Found[]
          },
        )
      // книги в поиске часто выше по совпадению названия — им место в конце
      const catalog = Promise.all([
        hits(
          Object.keys(HIT_PATH).filter((e) => e !== 'books'),
          10,
        ),
        hits(['books'], 3),
      ]).then(([a, b]) => [...a, ...b])
      void Promise.all([own, catalog]).then(([a, b]) => {
        if (ctrl.signal.aborted) return
        setFound([...a, ...b])
        setAt(0)
      })
    }, 250)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [q])

  return (
    <div className="pn-picker" ref={box} role="dialog" aria-label="Карточка">
      <label className="pn-picker-q">
        <Search aria-hidden="true" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Мир, монстр, заклинание, запись…"
          aria-label="Что прикрепить"
          onKeyDown={(e) => {
            if (!found?.length) return
            if (e.key === 'ArrowDown') setAt((i) => Math.min(found.length - 1, i + 1))
            else if (e.key === 'ArrowUp') setAt((i) => Math.max(0, i - 1))
            else if (e.key === 'Enter') onPick(found[at].url)
            else return
            e.preventDefault()
          }}
        />
      </label>
      {found && (
        <ul className="pn-picker-list" role="listbox">
          {found.map((f, i) => (
            <li key={f.url}>
              <button
                type="button"
                role="option"
                aria-selected={i === at}
                className={i === at ? 'is-at' : undefined}
                onMouseEnter={() => setAt(i)}
                onClick={() => onPick(f.url)}
              >
                <b>{f.title}</b>
                <small>{f.label}</small>
              </button>
            </li>
          ))}
          {!found.length && <li className="pn-picker-none">{failed ? 'Поиск не ответил' : 'Ничего не нашлось'}</li>}
        </ul>
      )}
    </div>
  )
}
