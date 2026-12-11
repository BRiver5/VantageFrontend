/**
 * Посты ленты сообщества. Порядок чтения: кто и когда → текст автора → вложение (ссылка или запись) →
 * отметка и обсуждение. Вложение одно: запись homebrew, страница Vantage карточкой справочника или
 * внешняя ссылка строкой с доменом (превью чужих сайтов не загружаем).
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { ExternalLink, Loader2, MessageCircle, MoreHorizontal, X } from 'lucide-react'
import { createPost, deletePost, getHomebrew, getOne, likePost, updatePost, type Homebrew, type Post } from '../api'
import { imageVariant } from '../api/media'
import { useAuth } from '../auth/AuthContext'
import { favoriteKind } from '../favorites/kinds'
import { useKeybinding } from '../input/useKeybinding'
import { Img } from '../media'
import { useFocusTrap } from '../ui/focusTrap'
import { UserLink } from '../users/UserLink'
import { ago } from './browseText'
import { HeartToggle } from './publish'
import { HexAva, RecordAtt } from './rows'

const fullDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/* ---------- ссылки ---------- */

/** Страница Vantage → раздел API и подпись; homebrew — отдельно, она становится вложением-записью */
const INTERNAL: Record<string, { resource: string; fav: string }> = {
  bestiary: { resource: 'creatures', fav: 'creatures' },
  spells: { resource: 'spells', fav: 'spells' },
  items: { resource: 'items', fav: 'items' },
  equipment: { resource: 'equipment', fav: 'equipment' },
  feats: { resource: 'feats', fav: 'feats' },
  backgrounds: { resource: 'backgrounds', fav: 'backgrounds' },
  races: { resource: 'races', fav: 'races' },
  subraces: { resource: 'subraces', fav: 'races' },
  subclasses: { resource: 'subclasses', fav: 'classes' },
  classes: { resource: 'classes', fav: 'classes' },
}

const URL_RE = /https?:\/\/[^\s<>"']+/i
const HOMEBREW_RE = /^\/homebrew\/([0-9a-f-]{36})\/?$/i

/** Ссылка на свой сайт — путём («/bestiary/…»), чужая — как есть */
export function normalizeLink(raw: string): string {
  try {
    const u = new URL(raw, window.location.origin)
    if (u.origin === window.location.origin) return `${u.pathname}${u.search}${u.hash}`
    return u.href
  } catch {
    return raw
  }
}

/** Первая ссылка в тексте: запись homebrew (id) или просто ссылка */
export function linkInText(text: string): { url: string; homebrewId: string | null } | null {
  const m = text.match(URL_RE)
  if (!m) return null
  const url = normalizeLink(m[0].replace(/[).,!?»]+$/, ''))
  const hb = url.match(HOMEBREW_RE)
  return { url, homebrewId: hb ? hb[1] : null }
}

const recordName = (r: Record<string, unknown>) =>
  [r.name, r.spell_name, r.item_name, r.feat_name, r.background_name, r.race_name, r.subrace_name, r.subclass_name, r.class_name, r.equipment_name].find(
    (x): x is string => typeof x === 'string' && x !== '',
  ) ?? ''

const recordImage = (r: Record<string, unknown>) => {
  for (const k of ['image_gallery', 'item_image_gallery', 'image_url']) {
    const v = r[k]
    if (Array.isArray(v) && typeof v[0] === 'string') return v[0] as string
  }
  return typeof r.image === 'string' ? r.image : null
}

function LinkAtt({ url }: { url: string }) {
  if (url.startsWith('/')) {
    const [, section, id] = url.split(/[/?#]/)
    const known = INTERNAL[section]
    if (known && id) return <CatalogAtt url={url} resource={known.resource} fav={known.fav} id={id} />
    return (
      <Link to={url} className="att att--link">
        <span className="att-domain">Vantage</span>
        <span className="att-url">{url}</span>
      </Link>
    )
  }
  let host = url
  try {
    host = new URL(url).hostname.replace(/^www\./, '')
  } catch {
    /* оставим как есть */
  }
  return (
    <a href={url} className="att att--link" target="_blank" rel="noopener noreferrer nofollow ugc">
      <span className="att-domain">{host}</span>
      <span className="att-url">{url.replace(/^https?:\/\/(www\.)?/, '')}</span>
      <ExternalLink className="att-ext" aria-hidden="true" />
    </a>
  )
}

/** Страница справочника Vantage — карточкой: картинка, раздел, название */
function CatalogAtt({ url, resource, fav, id }: { url: string; resource: string; fav: string; id: string }) {
  const [rec, setRec] = useState<Record<string, unknown> | null | undefined>(undefined)
  useEffect(() => {
    let alive = true
    getOne<Record<string, unknown>>(resource, id)
      .then((r) => alive && setRec(r))
      .catch(() => alive && setRec(null))
    return () => {
      alive = false
    }
  }, [resource, id])
  const kind = favoriteKind(fav)
  const Icon = kind?.icon
  const image = rec ? recordImage(rec) : null
  return (
    <Link to={url} className="att att--stat is-catalog">
      <span className="att-pic" aria-hidden="true">
        {image ? <Img src={imageVariant(image, 'medium')} alt="" loading="lazy" /> : Icon ? <Icon className="att-pic-glyph" /> : null}
      </span>
      <span className="att-body">
        <small className="att-kind">{kind?.label ?? 'Справочник'}</small>
        <b className="att-name">{rec ? recordName(rec) || url : rec === null ? url : '…'}</b>
      </span>
    </Link>
  )
}

/* ---------- пост ---------- */

export function PostItem({ p, onDelete, onChange, author = true }: { p: Post; onDelete?: (p: Post) => void; onChange?: (p: Post) => void; author?: boolean }) {
  const [editing, setEditing] = useState(false)
  const name = p.author.display_name || p.author.nickname || 'Автор удалён'
  return (
    <article className={`post${author ? '' : ' no-author'}`}>
      {author && (
        <UserLink nickname={p.author.nickname} className="post-ava" decorative>
          {p.author.avatar_url ? <Img src={imageVariant(p.author.avatar_url, 'low')} alt="" /> : <b>{name.charAt(0).toUpperCase()}</b>}
        </UserLink>
      )}
      <header className="post-head">
        {author && (
          <UserLink nickname={p.author.nickname} className="post-by">
            {name}
          </UserLink>
        )}
        <Link to={`/posts/${p.id}`} className="post-when">
          <time dateTime={p.created_at} title={fullDate.format(new Date(p.created_at))}>
            {ago(p.created_at)}
          </time>
        </Link>
        {p.edited && <small className="post-edited">изменено</small>}
        {p.is_mine && (
          <span className="post-head-end">
            <PostMenu onEdit={() => setEditing(true)} onDelete={onDelete ? () => onDelete(p) : undefined} />
          </span>
        )}
      </header>
      {editing ? (
        <EditText
          p={p}
          onCancel={() => setEditing(false)}
          onDone={(next) => {
            setEditing(false)
            onChange?.(next)
          }}
        />
      ) : (
        p.text && <PostText text={p.text} />
      )}
      {p.homebrew ? (
        <RecordAtt h={p.homebrew} />
      ) : p.homebrew_gone ? (
        <p className="att att--gone">Запись закрыта автором</p>
      ) : p.link_url ? (
        <LinkAtt url={p.link_url} />
      ) : null}
      <footer className="post-bar">
        <HeartToggle liked={p.liked_by_me} likes={p.likes} send={(on) => likePost(p.id, on)} compact />
        <Link to={`/posts/${p.id}#comments`} className="post-act" title="Обсуждение" aria-label={`Обсуждение: ${p.comments}`}>
          <MessageCircle aria-hidden="true" />
          <span>{p.comments}</span>
        </Link>
      </footer>
    </article>
  )
}

/** Текст поста: ссылки кликабельны, #теги — золотом; длинный сворачивается после четырёх строк */
function PostText({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null)
  const [open, setOpen] = useState(false)
  const [long, setLong] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (el && !open) setLong(el.scrollHeight > el.clientHeight + 2)
  }, [text, open])
  const parts = useMemo(() => text.split(/(https?:\/\/[^\s<>"']+|#[\p{L}\p{N}_-]+)/u), [text])
  return (
    <div className="post-text">
      <p ref={ref} className={open ? 'is-open' : undefined}>
        {parts.map((s, i) =>
          i % 2 === 0 ? (
            s
          ) : s.startsWith('#') ? (
            <span key={i} className="post-hashtag">
              {s}
            </span>
          ) : (
            <a key={i} href={s} target="_blank" rel="noopener noreferrer nofollow ugc">
              {s.replace(/^https?:\/\/(www\.)?/, '')}
            </a>
          ),
        )}
      </p>
      {long && !open && (
        <button type="button" onClick={() => setOpen(true)}>
          ещё
        </button>
      )}
    </div>
  )
}

function PostMenu({ onEdit, onDelete }: { onEdit: () => void; onDelete?: () => void }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])
  return (
    <span className="post-menu" ref={box}>
      <button type="button" className="post-act" aria-haspopup="menu" aria-expanded={open} aria-label="Действия" onClick={() => setOpen((v) => !v)}>
        <MoreHorizontal aria-hidden="true" />
      </button>
      {open && (
        <span className="post-menu-list" role="menu">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onEdit()
            }}
          >
            Изменить текст
          </button>
          {onDelete && (
            <button
              type="button"
              role="menuitem"
              className="is-danger"
              onClick={() => {
                setOpen(false)
                onDelete()
              }}
            >
              Удалить
            </button>
          )}
        </span>
      )}
    </span>
  )
}

function EditText({ p, onCancel, onDone }: { p: Post; onCancel: () => void; onDone: (p: Post) => void }) {
  const [text, setText] = useState(p.text)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const save = async () => {
    setBusy(true)
    setError(null)
    try {
      onDone(await updatePost(p.id, text.trim()))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не получилось')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="post-edit">
      <textarea className="hb-area" rows={4} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} autoFocus aria-label="Текст поста" />
      {error && <p className="fav-note is-error">{error}</p>}
      <span className="post-edit-acts">
        <button type="button" className="it-btn" onClick={onCancel}>
          Отмена
        </button>
        <button type="button" className="cs-btn" disabled={busy} onClick={() => void save()}>
          {busy && <Loader2 className="it-spin" aria-hidden="true" />} Сохранить
        </button>
      </span>
    </div>
  )
}

/* ---------- новый пост ---------- */

/**
 * Поле нового поста. Первая ссылка из текста становится вложением: адрес записи homebrew — самой
 * записью, страница Vantage — карточкой, чужой сайт — строкой с доменом. attach — запись, которой делятся.
 */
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
  const [text, setText] = useState('')
  const [record, setRecord] = useState<Homebrew | null>(attach ?? null)
  const [dropLink, setDropLink] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const found = record ? null : linkInText(text)
  const link = found && found.url !== dropLink ? found : null
  const linked = useLinkedRecord(link?.homebrewId ?? null)

  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      // ссылка ушла во вложение — из текста её убираем
      const raw = link ? text.match(URL_RE)?.[0] : null
      const body = (raw ? text.replace(raw, '') : text).replace(/[ \t]+\n/g, '\n').trim()
      const p = await createPost({
        text: body,
        homebrew_id: record?.id ?? link?.homebrewId ?? null,
        link_url: !record && link && !link.homebrewId ? link.url : null,
      })
      setText('')
      setRecord(null)
      setDropLink(null)
      onPosted(p)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не получилось')
    } finally {
      setBusy(false)
    }
  }

  if (!user) return null
  const empty = (!text.trim() && !record && !link) || (!!link?.homebrewId && !linked)
  return (
    <form
      className="post-new"
      onSubmit={(e) => {
        e.preventDefault()
        if (!empty) void submit()
      }}
    >
      <HexAva name={user.display_name || user.nickname} avatar={user.avatar_url} />
      <div className="post-new-body">
        <textarea
          className="post-new-text"
          rows={text ? 3 : 1}
          maxLength={4000}
          value={text}
          autoFocus={autoFocus}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !empty) {
              e.preventDefault()
              void submit()
            }
          }}
          placeholder="Написать пост"
          aria-label="Текст поста"
        />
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
        {link && (
          <div className="post-new-att">
            {link.homebrewId ? (
              linked ? (
                <RecordAtt h={linked} />
              ) : (
                <span className="att att--link">
                  <span className="att-domain">{linked === null ? 'Запись закрыта автором' : '…'}</span>
                </span>
              )
            ) : (
              <LinkAtt url={link.url} />
            )}
            <button type="button" className="post-act" onClick={() => setDropLink(link.url)} aria-label="Без вложения">
              <X aria-hidden="true" />
            </button>
          </div>
        )}
        {error && <p className="fav-note is-error">{error}</p>}
        {(!empty || onCancel) && (
          <span className="post-new-acts">
            {onCancel && (
              <button type="button" className="it-btn" onClick={onCancel}>
                Отмена
              </button>
            )}
            <button type="submit" className="cs-btn" disabled={busy || empty}>
              {busy && <Loader2 className="it-spin" aria-hidden="true" />} Опубликовать
            </button>
          </span>
        )}
      </div>
    </form>
  )
}

/** Запись по ссылке из текста — для превью вложения: undefined — грузится, null — недоступна */
function useLinkedRecord(id: string | null) {
  const [rec, setRec] = useState<Homebrew | null | undefined>(undefined)
  useEffect(() => {
    setRec(undefined)
    if (!id) return
    let alive = true
    getHomebrew(id)
      .then((h) => alive && setRec(h.visibility === 'private' ? null : h))
      .catch(() => alive && setRec(null))
    return () => {
      alive = false
    }
  }, [id])
  return rec
}

/** «Поделиться в ленте»: окно с полем поста и прикреплённой записью */
export function ShareDialog({ h, onClose, onDone }: { h: Homebrew; onClose: () => void; onDone?: (p: Post) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  useKeybinding('dialog.close', onClose)
  return createPortal(
    <div className="ig-layer" onClick={onClose}>
      <div ref={ref} className="ig-box hb-publish" role="dialog" aria-modal="true" aria-label="Поделиться в ленте" onClick={(e) => e.stopPropagation()}>
        <header className="hb-publish-head">
          <div>
            <h2>Поделиться в ленте</h2>
          </div>
          <button type="button" className="ig-close" onClick={onClose} aria-label="Закрыть">
            <X aria-hidden="true" />
          </button>
        </header>
        <PostComposer
          attach={h}
          autoFocus
          onCancel={onClose}
          onPosted={(p) => {
            onDone?.(p)
            onClose()
          }}
        />
      </div>
    </div>,
    document.body,
  )
}

/** Удаление поста с подтверждением */
export async function confirmDeletePost(p: Post): Promise<boolean> {
  if (!window.confirm('Удалить пост? Запись, если она прикреплена, останется.')) return false
  await deletePost(p.id)
  return true
}
