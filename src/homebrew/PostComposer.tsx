/**
 * Поле нового поста и правка поста. Текст пишется в редакторе с живым оформлением (postEditor.tsx):
 * разметка видна сразу, без отдельного просмотра. Фото и видео — кнопкой, вставкой из буфера или
 * перетаскиванием; грузятся сразу, пост уходит, когда всё загрузилось. «Карточка» ищет по справочнику
 * и записям сообщества и ставит карточку в текст. attach — запись, которой делятся из мастерской.
 */
import { useEffect, useRef, useState, type DragEvent } from 'react'
import { useEditorState } from '@tiptap/react'
import { Film, ImagePlus, Library, Loader2, Search, X } from 'lucide-react'
import { createPost, homebrewFeed, searchCatalog, updatePost, type Homebrew, type Post, type PostMedia, type SearchHit } from '../api'
import { uploadMedia, uploadVideo } from '../api/media'
import { useAuth } from '../auth/AuthContext'
import { Img } from '../media'
import { KIND_SHORT } from './kinds'
import { FormatTools, LinkInput, MOD, PostEditorContent, insertCard, postMarkdown, usePostEditor } from './postEditor'
import { HexAva, RecordAtt } from './rows'

const TEXT_MAX = 8000
const MEDIA_MAX = 10
const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime']

type Upload = PostMedia & { key: string; preview: string; busy: boolean; error?: string }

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

/* ---------- новый пост ---------- */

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
  const files = useRef<HTMLInputElement>(null)
  const [record, setRecord] = useState<Homebrew | null>(attach ?? null)
  const [media, setMedia] = useState<Upload[]>([])
  const [picker, setPicker] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [drag, setDrag] = useState(false)
  const { editor, linking, setLinking } = usePostEditor({
    placeholder: 'Написать пост',
    autoFocus,
    onSubmit: () => void submit(),
    onFiles: (f) => addFiles(f),
  })
  const state = useEditorState({ editor, selector: ({ editor: e }) => ({ empty: e.isEmpty, focused: e.isFocused }) })

  // превью из памяти браузера освобождаем, когда поле уходит
  const previews = useRef<string[]>([])
  useEffect(() => () => previews.current.forEach((u) => URL.revokeObjectURL(u)), [])

  const addFiles = (list: FileList | File[]) => {
    const room = MEDIA_MAX - media.length
    const picked = Array.from(list).filter((f) => f.type.startsWith('image/') || VIDEO_TYPES.includes(f.type))
    if (!picked.length) return setError('Подойдут картинки или видео MP4, WebM, MOV')
    if (picked.length > room) setError(`В посте до ${MEDIA_MAX} фото и видео`)
    else setError(null)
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
  const empty = state.empty && !record && !ready.length
  // панель видна, пока поле в фокусе или в нём что-то есть
  const open = state.focused || !state.empty || media.length > 0 || !!record || picker || linking

  async function submit() {
    if (empty || loading || busy) return
    const text = postMarkdown(editor)
    if (text.length > TEXT_MAX) return setError(`Текст длиннее ${TEXT_MAX} знаков`)
    setBusy(true)
    setError(null)
    try {
      const p = await createPost({
        text,
        homebrew_id: record?.id ?? null,
        media: ready.map(({ url, kind, width, height }) => ({ url, kind, width: width ?? null, height: height ?? null })),
      })
      editor.commands.clearContent(true)
      editor.commands.blur()
      setRecord(null)
      setMedia([])
      onPosted(p)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не получилось')
    } finally {
      setBusy(false)
    }
  }

  if (!user) return null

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
      onDrop={(e: DragEvent) => {
        setDrag(false)
        if (!e.dataTransfer.files.length || e.defaultPrevented) return
        e.preventDefault()
        addFiles(e.dataTransfer.files)
      }}
    >
      <HexAva name={user.display_name || user.nickname} avatar={user.avatar_url} />
      <div className="post-new-body">
        <PostEditorContent editor={editor} />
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
        {linking && <LinkInput editor={editor} onClose={() => setLinking(false)} />}
        {error && <p className="fav-note is-error">{error}</p>}
        {open && (
          <div className="pn-bar">
            <span className="pn-tools">
              <FormatTools editor={editor} onLink={() => setLinking(true)} />
              <span className="pn-sep" aria-hidden="true" />
              <button
                type="button"
                className="pn-tool is-text"
                disabled={media.length >= MEDIA_MAX}
                onClick={() => files.current?.click()}
                title="Фото или видео — можно вставить из буфера или перетащить"
              >
                <ImagePlus aria-hidden="true" /> Фото, видео
              </button>
              <span className="pn-picker-anchor">
                <button
                  type="button"
                  className="pn-tool is-text"
                  aria-expanded={picker}
                  onClick={() => setPicker((v) => !v)}
                  title="Мир, запись или страница справочника; можно просто вставить ссылку отдельной строкой"
                >
                  <Library aria-hidden="true" /> Карточка
                </button>
                {picker && (
                  <CardPicker
                    onClose={() => setPicker(false)}
                    onPick={(url) => {
                      setPicker(false)
                      insertCard(editor, url)
                    }}
                  />
                )}
              </span>
            </span>
            <span className="post-new-acts">
              {onCancel && (
                <button type="button" className="it-btn" onClick={onCancel}>
                  Отмена
                </button>
              )}
              <button type="submit" className="cs-btn" disabled={busy || empty || loading} title={loading ? 'Дождитесь загрузки' : `${MOD}Enter`}>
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

/* ---------- правка поста ---------- */

/** Правка текста опубликованного поста — тот же редактор; фото и видео не меняются */
export function PostEditForm({ p, onCancel, onDone }: { p: Post; onCancel: () => void; onDone: (p: Post) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { editor, linking, setLinking } = usePostEditor({ initial: p.text, placeholder: 'Текст поста', autoFocus: true, onSubmit: () => void save() })
  async function save() {
    const text = postMarkdown(editor)
    if (text.length > TEXT_MAX) return setError(`Текст длиннее ${TEXT_MAX} знаков`)
    setBusy(true)
    setError(null)
    try {
      onDone(await updatePost(p.id, text))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не получилось')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="post-edit">
      <PostEditorContent editor={editor} />
      {linking && <LinkInput editor={editor} onClose={() => setLinking(false)} />}
      {error && <p className="fav-note is-error">{error}</p>}
      <div className="pn-bar">
        <span className="pn-tools">
          <FormatTools editor={editor} onLink={() => setLinking(true)} />
        </span>
        <span className="post-edit-acts">
          <button type="button" className="it-btn" onClick={onCancel}>
            Отмена
          </button>
          <button type="button" className="cs-btn" disabled={busy} onClick={() => void save()} title={`${MOD}Enter`}>
            {busy && <Loader2 className="it-spin" aria-hidden="true" />} Сохранить
          </button>
        </span>
      </div>
    </div>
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
