/**
 * Посты ленты сообщества. Порядок чтения: кто и когда → текст автора (Markdown, ссылки отдельной строкой —
 * карточками) → фото и видео → прикреплённая запись → отметка и обсуждение. Тело поста — postBody.tsx,
 * поле нового поста и правка — PostComposer.tsx (редактор грузится отдельным куском).
 */
import { Suspense, lazy, useState, type ComponentProps } from 'react'
import { Link } from 'react-router-dom'
import { ImagePlus, Library, Loader2, MessageCircle, MoreHorizontal } from 'lucide-react'
import { deletePost, likePost, type Homebrew, type Post } from '../api'
import { useAuth } from '../auth/AuthContext'
import { imageVariant } from '../api/media'
import { ago, DATE_TIME_LONG, formatServer } from '../lib/time'
import { Img } from '../media'
import { IconButton, Menu, MenuItem, Modal, buttonClass } from '../ui/kit'
import { UserLink } from '../users/UserLink'
import { PostBody, PostGallery, UrlCard } from './postBody'
import { HeartToggle } from './publish'
import { HexAva, RecordAtt } from './rows'

/* ---------- пост ---------- */

/** Одна вертикальная картинка при тексте встаёт сбоку, а не полотном под ним */
function sidePicture(p: Post): boolean {
  const m = p.media?.length === 1 ? p.media[0] : null
  return !!p.text && m?.kind === 'image' && !!m.width && !!m.height && m.height > m.width * 1.05
}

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
    <article className={`post${sidePicture(p) ? ' has-side' : ''}`}>
      <header className="post-head">
        {author && (
          <>
            <UserLink nickname={p.author.nickname} className="post-ava" decorative>
              {p.author.avatar_url ? <Img src={imageVariant(p.author.avatar_url, 'low')} alt="" /> : <b>{name.charAt(0).toUpperCase()}</b>}
            </UserLink>
            <UserLink nickname={p.author.nickname} className="post-by">
              {name}
            </UserLink>
          </>
        )}
        <Link to={`/posts/${p.id}`} className="post-when">
          <time dateTime={p.created_at} title={formatServer(p.created_at, DATE_TIME_LONG)}>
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
        <Link to={`/posts/${p.id}#comments`} className={buttonClass({ variant: 'bare' })} title="Обсуждение" aria-label={`Обсуждение: ${p.comments}`}>
          <MessageCircle aria-hidden="true" />
          <span>{p.comments}</span>
        </Link>
      </footer>
    </article>
  )
}

function PostMenu({ onEdit, onDelete }: { onEdit: () => void; onDelete?: () => void }) {
  return (
    <Menu
      label="Действия"
      align="end"
      trigger={({ open, toggle }) => (
        <IconButton shape="bare" label="Действия" aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
          <MoreHorizontal aria-hidden="true" />
        </IconButton>
      )}
    >
      <MenuItem onClick={onEdit}>Изменить текст</MenuItem>
      {onDelete && (
        <MenuItem danger onClick={onDelete}>
          Удалить
        </MenuItem>
      )}
    </Menu>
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
  const [armed, setArmed] = useState<true | 'files' | 'card' | false>(!!props.autoFocus || !!props.attach)
  if (!user) return null
  const stub = (
    <div className="post-new">
      <HexAva name={user.display_name || user.nickname} avatar={user.avatar_url} />
      <div className="post-new-body is-stub">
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
        <IconButton shape="bare" label="Фото или видео" onPointerEnter={() => void loadComposer()} onClick={() => setArmed('files')}>
          <ImagePlus aria-hidden="true" />
        </IconButton>
        <IconButton shape="bare" label="Карточка" onPointerEnter={() => void loadComposer()} onClick={() => setArmed('card')}>
          <Library aria-hidden="true" />
        </IconButton>
      </div>
    </div>
  )
  if (!armed) return stub
  return (
    <Suspense fallback={stub}>
      <ComposerLazy {...props} autoFocus={props.autoFocus ?? armed === true} start={typeof armed === 'string' ? armed : undefined} />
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
  return (
    <Modal open onClose={onClose} title="Поделиться в ленте" bodyClassName="hb-publish">
      <PostComposer
        attach={h}
        autoFocus
        onCancel={onClose}
        onPosted={(p) => {
          onDone?.(p)
          onClose()
        }}
      />
    </Modal>
  )
}

/** Удаление поста с подтверждением */
export async function confirmDeletePost(p: Post): Promise<boolean> {
  if (!window.confirm('Удалить пост? Запись, если она прикреплена, останется.')) return false
  await deletePost(p.id)
  return true
}
