/**
 * Посты ленты сообщества. Порядок чтения: кто и когда → текст автора (Markdown, ссылки отдельной строкой —
 * карточками) → фото и видео → прикреплённая запись → отметка и обсуждение. Тело поста — postBody.tsx,
 * поле нового поста и правка — PostComposer.tsx (редактор грузится отдельным куском).
 */
import { Suspense, lazy, useEffect, useRef, useState, type ComponentProps } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { Loader2, MessageCircle, MoreHorizontal, X } from 'lucide-react'
import { deletePost, likePost, type Homebrew, type Post } from '../api'
import { useAuth } from '../auth/AuthContext'
import { imageVariant } from '../api/media'
import { useKeybinding } from '../input/useKeybinding'
import { serverDate } from '../lib/time'
import { Img } from '../media'
import { useFocusTrap } from '../ui/focusTrap'
import { UserLink } from '../users/UserLink'
import { ago } from './browseText'
import { PostBody, PostGallery, UrlCard } from './postBody'
import { HeartToggle } from './publish'
import { HexAva, RecordAtt } from './rows'

const fullDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/* ---------- пост ---------- */

export function PostItem({
  p,
  onDelete,
  onChange,
  author = true,
  full = false,
}: {
  p: Post
  onDelete?: (p: Post) => void
  onChange?: (p: Post) => void
  author?: boolean
  /** страница поста: текст не сворачивается */
  full?: boolean
}) {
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
          <time dateTime={p.created_at} title={fullDate.format(serverDate(p.created_at))}>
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
        p.text && <PostBody text={p.text} full={full} />
      )}
      <PostGallery media={p.media ?? []} />
      {p.homebrew ? (
        <RecordAtt h={p.homebrew} />
      ) : p.homebrew_gone ? (
        <p className="att att--gone">Запись закрыта автором</p>
      ) : p.link_url ? (
        <UrlCard url={p.link_url} />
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

/* ---------- редактор: грузится отдельно, когда нужен ---------- */

const loadComposer = () => import('./PostComposer')
const ComposerLazy = lazy(() => loadComposer().then((m) => ({ default: m.PostComposer })))
const EditFormLazy = lazy(() => loadComposer().then((m) => ({ default: m.PostEditForm })))

/**
 * Поле нового поста. Редактор тяжёлый, поэтому в ленте сначала стоит строка «Написать пост»:
 * наведение подгружает редактор, клик или фокус открывает его.
 */
export function PostComposer(props: ComponentProps<typeof ComposerLazy>) {
  const { user } = useAuth()
  const [armed, setArmed] = useState(!!props.autoFocus || !!props.attach)
  if (!user) return null
  const stub = (
    <div className="post-new">
      <HexAva name={user.display_name || user.nickname} avatar={user.avatar_url} />
      <div className="post-new-body">
        <p
          className="pe-wait"
          role="textbox"
          tabIndex={0}
          aria-label="Написать пост"
          onPointerEnter={() => void loadComposer()}
          onPointerDown={() => setArmed(true)}
          onFocus={() => setArmed(true)}
        >
          Написать пост
        </p>
      </div>
    </div>
  )
  if (!armed) return stub
  return (
    <Suspense fallback={stub}>
      <ComposerLazy {...props} autoFocus={props.autoFocus ?? true} />
    </Suspense>
  )
}

function EditText(props: ComponentProps<typeof EditFormLazy>) {
  return (
    <Suspense fallback={<Loader2 className="it-spin" aria-label="Загружается" />}>
      <EditFormLazy {...props} />
    </Suspense>
  )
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
