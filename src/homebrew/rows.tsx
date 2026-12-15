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
import { ago, count, excerptOf, worldStats } from './browseText'
import { useClassIndex } from './classIndex'
import { KIND_ICON, KIND_SHORT } from './kinds'
import { SIZE_LABEL, crLabel, skillLabel } from './model'
import { LikeButton } from './publish'
import { serverDate } from '../lib/time'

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
const fullDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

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
      <RecordAtt h={h} />
      <footer className="rec-meta">
        {author && (
          <UserLink nickname={h.owner_nickname} className="rec-by">
            <HexAva name={h.owner_name} avatar={h.owner_avatar} />
            <span>{h.owner_name}</span>
          </UserLink>
        )}
        <time dateTime={when} title={fullDate.format(serverDate(when))}>
          {ago(when)}
        </time>
        {pinned && <Pin className="post-pinned" aria-label="Закреплено в профиле" />}
        <span className="rec-acts">
          <LikeButton h={h} compact />
          {h.visibility === 'public' && (
            <Link to={`${href(h)}#comments`} className="post-act" title="Обсуждение" aria-label={`Обсуждение: ${h.comments ?? 0}`}>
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
    <button
      type="button"
      className={`post-save${on ? ' is-on' : ''}`}
      aria-pressed={on}
      title={on ? 'Сохранено' : 'Сохранить'}
      aria-label={on ? 'Сохранено' : 'Сохранить'}
      onClick={(e) => {
        e.preventDefault()
        void toggleFavorite('homebrew', h.id, { title: h.name.slice(0, 200), subtitle: KIND_SHORT[h.kind], image: h.data.image ?? null })
      }}
    >
      {on ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
    </button>
  )
}

/* ---------- вложение: сам объект ---------- */

/** Запись ссылкой на её страницу: мир — широким баннером, остальное — картинка и строка чисел */
export function RecordAtt({ h }: { h: Homebrew }) {
  return h.kind === 'setting' ? <WorldAtt h={h} /> : <StatAtt h={h} />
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

/** Ключевые числа записи одной строкой: «Средний нежить · ПО 5 · КД 14 · 58 хитов» */
function factsOf(h: Homebrew): string[] {
  const out: unknown[] = []
  switch (h.kind) {
    case 'creature': {
      const d = h.data
      out.push(
        [SIZE_LABEL[d.size] ?? d.size, d.creature_type].filter(Boolean).join(' '),
        `ПО ${crLabel(d.challenge_rating)}`,
        d.ac != null && `КД ${d.ac}`,
        d.hp != null && count(Number(d.hp), ['хит', 'хита', 'хитов']),
        d.speed != null && `скорость ${d.speed} фт.`,
      )
      break
    }
    case 'spell': {
      const d = h.data
      out.push(
        d.spell_level === 0 ? 'заговор' : `${d.spell_level} круг`,
        d.school,
        d.casting_time,
        d.range,
        d.concentration && 'концентрация',
        d.ritual && 'ритуал',
      )
      break
    }
    case 'item': {
      const d = h.data
      out.push(d.item_type, d.rarity, d.attunement_required && 'требует настройки')
      break
    }
    case 'race': {
      const d = h.data
      out.push(SIZE_LABEL[d.size] ?? d.size, `скорость ${d.speed} фт.`, d.darkvision && `тёмное зрение ${d.darkvision} фт.`)
      break
    }
    case 'feat': {
      const d = h.data
      out.push(d.category === 'origin' ? 'черта происхождения' : 'общая черта', d.prerequisite && `условие: ${d.prerequisite}`)
      break
    }
    case 'background': {
      const d = h.data
      out.push(d.skill_proficiencies?.length ? d.skill_proficiencies.map(skillLabel).join(', ') : null, d.feature_name)
      break
    }
    case 'subclass': {
      const d = h.data
      out.push(d.parent_class_name, `с ${d.level_available} уровня`, d.spell_count ? count(d.spell_count, ['заклинание', 'заклинания', 'заклинаний']) : null)
      break
    }
    case 'book': {
      const d = h.data
      const n = d.chapter_count ?? d.chapters?.length ?? 0
      out.push(d.level_range && `уровни ${d.level_range}`, n > 0 && count(n, ['глава', 'главы', 'глав']), d.setting_name)
      break
    }
    case 'quest': {
      const d = h.data
      out.push(d.trope_label, `уровень ${d.level}`, `героев: ${d.size}`)
      break
    }
  }
  return out.filter((x): x is string => typeof x === 'string' && x.trim() !== '')
}

function StatAtt({ h }: { h: Homebrew }) {
  const Icon = KIND_ICON[h.kind]
  const classes = useClassIndex(h.kind === 'subclass')
  const image = h.data.image || (h.kind === 'subclass' ? classes.of(h.data)?.image : null)
  const school = h.kind === 'spell' ? spellSchoolIcon(h.data.school) : null
  const facts = factsOf(h)
  const excerpt = excerptOf(h)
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
        <small className="att-kind">{KIND_SHORT[h.kind]}</small>
        <b className="att-name">{h.name}</b>
        {facts.length > 0 && <span className="att-line">{facts.join(' · ')}</span>}
        {excerpt && <span className="att-excerpt">{excerpt}</span>}
      </span>
    </Link>
  )
}
