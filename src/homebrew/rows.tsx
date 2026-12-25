/**
 * Записи сообщества строками (разделы, профиль) и вложение записи в пост.
 * Строка — сама запись: картинка, вид, название, ключевые числа; справа автор, время, отметки.
 * Подписей нет: что автор говорит о записи — в постах ленты.
 */
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, BookmarkCheck, MessageCircle, Pin } from 'lucide-react'
import type { Homebrew, HomebrewOf } from '../api'
import { imageVariant } from '../api/media'
import { toggleFavorite, useIsFavorite } from '../favorites/store'
import { Img } from '../media'
import { spellSchoolIcon } from '../spellSchools'
import { UserLink } from '../users/UserLink'
import { ActionsMenu, type CardActions } from './browse'
import { excerptOf, worldStats } from './browseText'
import { useClassIndex } from './classIndex'
import { factsOf } from './facts'
import { KIND_ICON, KIND_SHORT } from './kinds'
import { LikeButton } from './publish'
import { ago, DATE_TIME_LONG, formatServer } from '../lib/time'
import { IconButton, buttonClass } from '../ui/kit'

export interface RowOptions {
  actions?: CardActions
  /** показывать автора (в ленте — да, в профиле самого автора — нет) */
  author?: boolean
  /** запись на витрине профиля */
  pinned?: boolean
  /** своё рядом с временем (булавка в режиме оформления профиля) */
  extra?: ReactNode
}

const href = (h: Homebrew) => `/homebrew/${h.id}`

export function HbRows({
  items,
  ...o
}: { items: Homebrew[] } & Omit<RowOptions, 'pinned' | 'extra'> & { extraFor?: (h: Homebrew) => ReactNode; pinnedIds?: Set<string> }) {
  const { extraFor, pinnedIds, ...rest } = o
  return (
    <ol className="recs">
      {items.map((h) => (
        <li key={h.id}>
          <HbRow h={h} {...rest} pinned={pinnedIds?.has(h.id)} extra={extraFor?.(h)} />
        </li>
      ))}
    </ol>
  )
}

export function HbRow({ h, actions, author, pinned, extra }: { h: Homebrew } & RowOptions) {
  const when = h.published_at ?? h.created_at
  return (
    <article className={`rec is-${h.kind}`}>
      <RecordAtt h={h} showcase={!author} />
      <footer className="rec-meta">
        {author && (
          <UserLink nickname={h.owner_nickname} className="rec-by">
            <HexAva name={h.owner_name} avatar={h.owner_avatar} />
            <span>{h.owner_name}</span>
          </UserLink>
        )}
        <time dateTime={when} title={formatServer(when, DATE_TIME_LONG)}>
          {ago(when)}
        </time>
        {pinned && <Pin className="post-pinned" aria-label="Закреплено в профиле" />}
        <span className="rec-acts">
          <LikeButton h={h} compact />
          {h.visibility === 'public' && (
            <Link to={`${href(h)}#comments`} className={buttonClass({ variant: 'bare' })} title="Обсуждение" aria-label={`Обсуждение: ${h.comments ?? 0}`}>
              <MessageCircle aria-hidden="true" />
              <span>{h.comments ?? 0}</span>
            </Link>
          )}
          {extra}
          {actions && h.is_mine && <ActionsMenu h={h} actions={actions} />}
          {h.visibility === 'public' && <SaveButton h={h} />}
        </span>
      </footer>
    </article>
  )
}

/** Шестиугольная мини-аватарка */
export function HexAva({ name, avatar }: { name: string; avatar?: string | null }) {
  return (
    <span className="hex-ava" aria-hidden="true">
      {avatar ? <Img src={imageVariant(avatar, 'low')} alt="" /> : <b>{name.charAt(0).toUpperCase()}</b>}
    </span>
  )
}

/* ---------- низ поста ---------- */

export function SaveButton({ h }: { h: Homebrew }) {
  const on = useIsFavorite('homebrew', h.id)
  return (
    <IconButton
      className="post-save"
      shape="bare"
      on={on}
      label={on ? 'Сохранено' : 'Сохранить'}
      onClick={(e) => {
        e.preventDefault()
        void toggleFavorite('homebrew', h.id, { title: h.name.slice(0, 200), subtitle: KIND_SHORT[h.kind], image: h.data.image ?? null })
      }}
    >
      {on ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
    </IconButton>
  )
}

/* ---------- вложение: сам объект ---------- */

/** Запись ссылкой на её страницу: картинка, название, вид и ключевые числа. showcase — витрина профиля: мир баннером, у остального начало описания */
export function RecordAtt({ h, showcase = false }: { h: Homebrew; showcase?: boolean }) {
  return showcase && h.kind === 'setting' ? <WorldAtt h={h} /> : <StatAtt h={h} showcase={showcase} />
}

function WorldAtt({ h }: { h: HomebrewOf<'setting'> }) {
  const map = !!(h.data.map?.image || h.data.map_image)
  const stats = [map ? 'карта' : null, ...worldStats(h)].filter(Boolean)
  return (
    <Link to={href(h)} className="att att--world">
      {h.data.image ? (
        <Img className="att-world-art" src={h.data.image} alt="" loading="lazy" />
      ) : (
        <span className="att-world-art is-blank" aria-hidden="true" />
      )}
      <small className="att-kind">Мир{h.data.era ? ` · летоисчисление ${h.data.era}` : ''}</small>
      <b className="att-name">{h.name}</b>
      {stats.length > 0 && <span className="att-line">{stats.join(' · ')}</span>}
    </Link>
  )
}

function StatAtt({ h, showcase }: { h: Homebrew; showcase: boolean }) {
  const Icon = KIND_ICON[h.kind]
  const classes = useClassIndex(h.kind === 'subclass')
  const image = h.data.image || (h.kind === 'subclass' ? classes.of(h.data)?.image : null)
  const school = h.kind === 'spell' ? spellSchoolIcon(h.data.school) : null
  const facts = factsOf(h)
  const excerpt = showcase ? excerptOf(h) : null
  return (
    <Link to={href(h)} className={`att att--stat is-${h.kind}`}>
      <span className="att-pic" aria-hidden="true">
        {image ? (
          <Img src={imageVariant(image, 'medium')} alt="" loading="lazy" />
        ) : school ? (
          <img className="att-pic-school" src={school} alt="" />
        ) : (
          <Icon className="att-pic-glyph" />
        )}
      </span>
      <span className="att-body">
        <b className="att-name">{h.name}</b>
        <span className="att-line">{[KIND_SHORT[h.kind], ...facts].join(' · ')}</span>
        {excerpt && <span className="att-excerpt">{excerpt}</span>}
      </span>
    </Link>
  )
}
