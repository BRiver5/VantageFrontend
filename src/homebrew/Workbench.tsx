/**
 * Мастерская — рабочий стол автора, а не лента: последняя работа и таблица своих записей.
 * Название с ключевыми числами, вид, состояние, когда правилась, отклик. Клик по строке — редактор,
 * остальное (посмотреть, опубликовать, удалить…) — в меню «⋯».
 */
import { Link } from 'react-router-dom'
import { Heart, MessageCircle } from 'lucide-react'
import type { Homebrew } from '../api'
import { imageVariant } from '../api/media'
import { Img } from '../media'
import { ActionsMenu, type CardActions } from './browse'
import { factsOf } from './facts'
import { KIND_ICON, KIND_SHORT } from './kinds'
import { buttonClass } from '../ui/kit'
import { serverDate, DATE_TIME_LONG, DAY_MON, TIME, formatServer } from '../lib/time'

const older = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' })

function shortDate(iso: string): string {
  const d = serverDate(iso)
  const now = new Date()
  if (d.toDateString() === now.toDateString()) return TIME.format(d)
  return d.getFullYear() === now.getFullYear() ? DAY_MON.format(d).replace('.', '') : older.format(d)
}

type State = 'banned' | 'public' | 'link' | 'draft'
const STATE_LABEL: Record<State, string> = { banned: 'Снято модератором', public: 'Опубликовано', link: 'По ссылке', draft: 'Черновик' }
const stateOf = (h: Homebrew): State => (h.hidden ? 'banned' : h.visibility === 'public' ? 'public' : h.visibility === 'link' ? 'link' : 'draft')

const editPath = (h: Homebrew) => `/homebrew/${h.id}/edit`

function Thumb({ h }: { h: Homebrew }) {
  const Icon = KIND_ICON[h.kind]
  return (
    <span className="wb-thumb" aria-hidden="true">
      {h.data.image ? <Img src={imageVariant(h.data.image, 'low')} alt="" loading="lazy" /> : <Icon />}
    </span>
  )
}

/** Последняя работа: крупной строкой над таблицей, клик — сразу в редактор */
export function LastWork({ h }: { h: Homebrew }) {
  const Icon = KIND_ICON[h.kind]
  const facts = factsOf(h)
  return (
    <Link to={editPath(h)} className="wb-last">
      <span className="wb-last-art" aria-hidden="true">
        {h.data.image ? <Img src={imageVariant(h.data.image, 'medium')} alt="" /> : <Icon />}
      </span>
      <span className="wb-last-text">
        <small>
          {KIND_SHORT[h.kind]} · {shortDate(h.updated_at)}
        </small>
        <b>{h.name}</b>
        {facts.length > 0 && <small>{facts.join(' · ')}</small>}
      </span>
      <span className={buttonClass({ variant: 'frame' })}>Продолжить</span>
    </Link>
  )
}

export function Workbench({ items, actions }: { items: Homebrew[]; actions: CardActions }) {
  return (
    <ol className="wb">
      {items.map((h) => (
        <WorkRow key={h.id} h={h} actions={actions} />
      ))}
    </ol>
  )
}

function WorkRow({ h, actions }: { h: Homebrew; actions: CardActions }) {
  const state = stateOf(h)
  const facts = factsOf(h)
  return (
    <li className={`wb-row is-${h.kind}`}>
      <Thumb h={h} />
      <span className="wb-name">
        <Link to={editPath(h)}>{h.name}</Link>
        {facts.length > 0 && <small>{facts.join(' · ')}</small>}
      </span>
      <span className="wb-kind">{KIND_SHORT[h.kind]}</span>
      <span className={`wb-state is-${state}`}>{STATE_LABEL[state]}</span>
      <time className="wb-date" dateTime={h.updated_at} title={`Изменено ${formatServer(h.updated_at, DATE_TIME_LONG)}`}>
        {shortDate(h.updated_at)}
      </time>
      <span className="wb-echo">
        {state === 'public' && (
          <>
            <span title="Нравится">
              <Heart aria-hidden="true" /> {h.likes ?? 0}
            </span>
            <span title="Комментарии">
              <MessageCircle aria-hidden="true" /> {h.comments ?? 0}
            </span>
          </>
        )}
      </span>
      <ActionsMenu h={h} actions={actions} />
    </li>
  )
}
