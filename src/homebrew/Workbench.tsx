/**
 * Мастерская — рабочий стол автора, а не лента: плотная таблица своих записей.
 * Название, вид, состояние (черновик, по ссылке, опубликовано, снято модератором), когда правилась,
 * отклик (нравится и обсуждение) и действия под рукой: «Править» и меню.
 */
import { Link } from 'react-router-dom'
import { Heart, MessageCircle, Pencil } from 'lucide-react'
import type { Homebrew } from '../api'
import { imageVariant } from '../api/media'
import { Img } from '../media'
import { ActionsMenu, type CardActions } from './browse'
import { KIND_ICON, KIND_SHORT } from './kinds'
import { serverDate } from '../lib/time'

const today = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' })
const thisYear = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' })
const older = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' })
const full = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

function shortDate(iso: string): string {
  const d = serverDate(iso)
  const now = new Date()
  if (d.toDateString() === now.toDateString()) return today.format(d)
  return d.getFullYear() === now.getFullYear() ? thisYear.format(d).replace('.', '') : older.format(d)
}

type State = 'banned' | 'public' | 'link' | 'draft'
const STATE_LABEL: Record<State, string> = { banned: 'снято модератором', public: 'опубликовано', link: 'по ссылке', draft: 'черновик' }
const stateOf = (h: Homebrew): State => (h.hidden ? 'banned' : h.visibility === 'public' ? 'public' : h.visibility === 'link' ? 'link' : 'draft')

export function Workbench({ items, actions }: { items: Homebrew[]; actions: CardActions }) {
  return (
    <ol className="wb">
      <li className="wb-head" aria-hidden="true">
        <span>Название</span>
        <span>Вид</span>
        <span>Состояние</span>
        <span>Изменено</span>
        <span className="wb-num">
          <Heart />
        </span>
        <span className="wb-num">
          <MessageCircle />
        </span>
        <span />
      </li>
      {items.map((h) => (
        <WorkRow key={h.id} h={h} actions={actions} />
      ))}
    </ol>
  )
}

function WorkRow({ h, actions }: { h: Homebrew; actions: CardActions }) {
  const Icon = KIND_ICON[h.kind]
  const state = stateOf(h)
  const pub = state === 'public'
  return (
    <li className={`wb-row is-${h.kind}`}>
      <Link to={`/homebrew/${h.id}`} className="wb-name">
        <span className="wb-thumb" aria-hidden="true">
          {h.data.image ? <Img src={imageVariant(h.data.image, 'low')} alt="" loading="lazy" /> : <Icon />}
        </span>
        <b>{h.name}</b>
      </Link>
      <span className="wb-kind">{KIND_SHORT[h.kind]}</span>
      <span className={`wb-state is-${state}`}>{STATE_LABEL[state]}</span>
      <time className="wb-date" dateTime={h.updated_at} title={`Изменено ${full.format(serverDate(h.updated_at))}`}>
        {shortDate(h.updated_at)}
      </time>
      <span className="wb-num" title="Нравится">
        <Heart aria-hidden="true" />
        {pub ? (h.likes ?? 0) : '—'}
      </span>
      <span className="wb-num" title="Комментарии">
        <MessageCircle aria-hidden="true" />
        {pub ? (h.comments ?? 0) : '—'}
      </span>
      <span className="wb-acts">
        <Link to={`/homebrew/${h.id}/edit`} className="wb-edit">
          <Pencil aria-hidden="true" /> Править
        </Link>
        <ActionsMenu h={h} actions={actions} />
      </span>
    </li>
  )
}
