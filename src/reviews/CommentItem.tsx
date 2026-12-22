/** Комментарий с действиями (нравится, ответить, изменить, удалить, пожаловаться) и ветка ответов */
import { useEffect, useState } from 'react'
import { Flag, Heart, Pencil, Reply, Trash2 } from 'lucide-react'
import { deleteComment, editComment, likeComment, postComment, reportComment, type ReviewComment, type ReviewEntity } from './api'
import { countLabel } from '../lib/plural'
import { UserLink } from '../users/UserLink'
import { serverDate, ago, DATE_SHORT } from '../lib/time'
import { Stars } from './Stars'
import { Avatar, CommentText, Composer } from './CommentParts'
import { Button, IconButton, TextField } from '../ui/kit'

export function CommentItem({
  c,
  entity,
  entityId,
  canAct,
  isAdmin,
  loginHref,
  run,
  onChanged,
  thread,
  onOpenThread,
  isReply = false,
  parentId,
}: {
  c: ReviewComment
  entity: ReviewEntity
  entityId: string
  canAct: boolean
  isAdmin: boolean
  loginHref: string
  run: <T>(fn: () => Promise<T>) => Promise<T | null>
  onChanged: (threadId?: string | null) => void
  thread?: ReviewComment[]
  onOpenThread?: () => void
  isReply?: boolean
  parentId?: string
}) {
  const [mode, setMode] = useState<'view' | 'edit' | 'reply' | 'report'>('view')
  const [likes, setLikes] = useState({ n: c.likes, mine: c.liked_by_me })
  const [reason, setReason] = useState('')
  useEffect(() => setLikes({ n: c.likes, mine: c.liked_by_me }), [c.likes, c.liked_by_me])
  const rootId = parentId ?? c.id
  const replies = thread ?? c.replies ?? []
  const hiddenReplies = !thread ? (c.replies_total ?? 0) - (c.replies?.length ?? 0) : 0

  return (
    <li className={`rv-item${isReply ? ' is-reply' : ''}${c.deleted ? ' is-deleted' : ''}${c.hidden ? ' is-hidden' : ''}${c.is_mine ? ' is-mine' : ''}`}>
      <UserLink nickname={c.user.nickname} decorative>
        <Avatar user={c.user} />
      </UserLink>
      <div className="rv-body">
        <header>
          <UserLink nickname={c.user.nickname} className="rv-name">
            {c.user.display_name}
          </UserLink>
          {c.rating != null && !c.deleted && <Stars value={c.rating} size="sm" label={`Оценил на ${c.rating} из 5`} />}
          <time dateTime={c.created_at} title={serverDate(c.created_at).toLocaleString('ru-RU')}>
            {ago(c.created_at, DATE_SHORT)}
          </time>
          {c.edited_at && !c.deleted && (
            <i className="rv-edited" title={`Изменено ${serverDate(c.edited_at).toLocaleString('ru-RU')}`}>
              изменено
            </i>
          )}
          {c.hidden && <em className="rv-flag">скрыт модерацией</em>}
        </header>

        {c.deleted ? (
          <p className="rv-gone">Комментарий удалён</p>
        ) : mode === 'edit' ? (
          <Composer
            initial={c.text}
            placeholder="Текст комментария"
            submitLabel="Сохранить"
            autoFocus
            onCancel={() => setMode('view')}
            onSubmit={async (t) => {
              const r = await run(() => editComment(c.id, t))
              if (r) {
                setMode('view')
                onChanged(isReply ? rootId : null)
              }
              return !!r
            }}
          />
        ) : (
          <CommentText text={c.text} />
        )}

        {!c.deleted && mode !== 'edit' && (
          <div className="rv-actions">
            <Button
              variant="quiet"
              on={likes.mine}
              className="rv-like"
              disabled={c.is_mine || !!c.hidden}
              title={c.is_mine ? 'Свой комментарий оценить нельзя' : likes.mine ? 'Убрать «нравится»' : 'Нравится'}
              onClick={() => {
                if (!canAct) return void (window.location.href = loginHref)
                void run(() => likeComment(c.id)).then((r) => r && setLikes({ n: r.likes, mine: r.liked_by_me }))
              }}
            >
              <Heart aria-hidden="true" /> {likes.n > 0 ? likes.n : ''}
            </Button>
            {canAct && (
              <Button variant="quiet" onClick={() => setMode(mode === 'reply' ? 'view' : 'reply')}>
                <Reply aria-hidden="true" /> Ответить
              </Button>
            )}
            {c.is_mine && (
              <Button variant="quiet" onClick={() => setMode('edit')}>
                <Pencil aria-hidden="true" /> Изменить
              </Button>
            )}
            {(c.is_mine || isAdmin) && (
              <Button
                variant="quiet"
                danger
                onClick={() => {
                  if (!confirm('Удалить комментарий?')) return
                  void run(() => deleteComment(c.id)).then((r) => r !== null && onChanged(isReply ? rootId : null))
                }}
              >
                <Trash2 aria-hidden="true" /> Удалить
              </Button>
            )}
            {canAct && !c.is_mine && !c.hidden && (
              <IconButton className="rv-report-btn" onClick={() => setMode(mode === 'report' ? 'view' : 'report')} label="Пожаловаться">
                <Flag aria-hidden="true" />
              </IconButton>
            )}
          </div>
        )}

        {mode === 'report' && (
          <form
            className="rv-report"
            onSubmit={(e) => {
              e.preventDefault()
              const r = reason.trim()
              if (!r) return
              void run(() => reportComment(c.id, r)).then((ok) => {
                if (ok !== null) {
                  setMode('view')
                  setReason('')
                  alert('Спасибо, жалоба отправлена модератору.')
                }
              })
            }}
          >
            <TextField
              className="rv-report-field"
              size="sm"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Что не так: спам, оскорбление, спойлер…"
              maxLength={500}
              autoFocus
              aria-label="Причина жалобы"
            />
            <Button type="submit" variant="primary" size="sm" disabled={!reason.trim()}>
              Отправить
            </Button>
            <Button size="sm" onClick={() => setMode('view')}>
              Отмена
            </Button>
          </form>
        )}

        {mode === 'reply' && (
          <Composer
            initial={isReply ? `@${c.user.display_name}, ` : ''}
            placeholder={`Ответ для ${c.user.display_name}`}
            autoFocus
            onCancel={() => setMode('view')}
            onSubmit={async (t) => {
              const r = await run(() => postComment(entity, entityId, t, rootId))
              if (r) {
                setMode('view')
                onChanged(rootId)
              }
              return !!r
            }}
          />
        )}

        {!isReply && replies.length > 0 && (
          <ul className="rv-replies">
            {replies.map((r) => (
              <CommentItem
                key={r.id}
                c={r}
                entity={entity}
                entityId={entityId}
                canAct={canAct}
                isAdmin={isAdmin}
                loginHref={loginHref}
                run={run}
                onChanged={onChanged}
                isReply
                parentId={c.id}
              />
            ))}
          </ul>
        )}
        {!isReply && hiddenReplies > 0 && onOpenThread && (
          <Button variant="link" className="rv-thread" onClick={onOpenThread}>
            Показать ещё {countLabel(hiddenReplies, ['ответ', 'ответа', 'ответов'])}
          </Button>
        )}
      </div>
    </li>
  )
}
