/**
 * Публичный профиль /u/:nickname — как пользователя видят другие.
 *
 * Только то, что он сам открыл всем: имя, аватар, «о себе», герои с видимостью
 * «Публичный», свой контент «в профиле» и видимые комментарии. Герои и записи
 * «по ссылке» здесь не показываются — их видит только тот, кому дали ссылку.
 */
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CornerDownRight, FlaskConical, MessageSquare, PencilLine, ScrollText, UserRoundX } from 'lucide-react'
import {
  ApiError,
  getPublicUser,
  listPublicCharacters,
  listUserHomebrew,
  type Character,
  type GameClass,
  type Homebrew,
  type PublicUser,
  type Race,
  type Subrace,
} from '../api'
import { useAuth } from '../auth/AuthContext'
import { useCatalogList } from '../create/useCatalog'
import { HeroBanner } from '../pages/CharactersPage'
import { HomebrewCard } from '../homebrew/HomebrewPage'
import { Stars } from '../reviews/Reviews'
import { commentTargetHref, getUserComments, type UserComment } from '../reviews/api'
import { countLabel } from '../lib/plural'
import { UserAvatar } from './UserAvatar'

const COMMENTS = 10

type Loaded = {
  user: PublicUser
  heroes: Character[]
  homebrew: Homebrew[]
  comments: { total: number; items: UserComment[] }
}

const MONTHS_OF = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']

/** «на сайте с декабря 2026» — месяц в родительном падеже */
function sinceLabel(iso: string | null | undefined): string | null {
  if (!iso) return null
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : `${MONTHS_OF[d.getMonth()]} ${d.getFullYear()}`
}

const when = (iso: string) => new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })

export default function PublicProfilePage() {
  const { nickname = '' } = useParams<{ nickname: string }>()
  const { user: me } = useAuth()
  const [data, setData] = useState<Loaded | null>(null)
  const [missing, setMissing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { items: classes } = useCatalogList<GameClass>('classes')
  const { items: races } = useCatalogList<Race>('races')
  const { items: subraces } = useCatalogList<Subrace>('subraces')
  const classById = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes])
  const raceById = useMemo(() => new Map(races.map((r) => [r.id, r])), [races])
  const subraceById = useMemo(() => new Map(subraces.map((s) => [s.id, s])), [subraces])

  useEffect(() => {
    let alive = true
    setData(null)
    setMissing(false)
    setError(null)
    // профиль главный: без него страницы нет; остальное — по возможности
    getPublicUser(nickname)
      .then(async (user) => {
        const [heroes, homebrew, comments] = await Promise.all([
          listPublicCharacters(user.nickname).catch(() => []),
          listUserHomebrew(user.nickname).catch(() => []),
          getUserComments(user.nickname, COMMENTS).catch(() => ({ total: 0, items: [] })),
        ])
        if (alive) setData({ user, heroes, homebrew, comments })
      })
      .catch((e: unknown) => {
        if (!alive) return
        if (e instanceof ApiError && e.status === 404) setMissing(true)
        else setError(e instanceof Error ? e.message : 'Не удалось открыть профиль')
      })
    return () => {
      alive = false
    }
  }, [nickname])

  if (missing)
    return (
      <section className="pf-page pu-page">
        <div className="it-empty">
          <UserRoundX aria-hidden="true" />
          <h1 className="section-title">Пользователь не найден</h1>
          <p>Ника «{nickname}» на сайте нет: возможно, в ссылке опечатка или профиль удалён.</p>
          <Link to="/" className="pf-text-btn">
            <ArrowLeft aria-hidden="true" /> на главную
          </Link>
        </div>
      </section>
    )
  if (error) return <p className="status-line is-error">{error}</p>
  if (!data) return <p className="status-line">Открываем профиль…</p>

  const { user, heroes, homebrew, comments } = data
  const isMe = !!me && me.id === user.id
  const joined = sinceLabel(user.created_at)
  const stats = [
    heroes.length ? countLabel(heroes.length, ['герой', 'героя', 'героев']) : null,
    homebrew.length ? countLabel(homebrew.length, ['запись', 'записи', 'записей']) : null,
    comments.total ? countLabel(comments.total, ['комментарий', 'комментария', 'комментариев']) : null,
  ].filter(Boolean)
  const empty = !heroes.length && !homebrew.length && !comments.items.length

  return (
    <section className="pf-page pu-page">
      {isMe && (
        <nav className="pf-top" aria-label="Переходы">
          <span className="pu-note">Так ваш профиль видят другие</span>
          <Link to="/me" className="pf-text-btn">
            <PencilLine aria-hidden="true" /> Править профиль
          </Link>
        </nav>
      )}

      <section className="pf-card pf-id pu-id" aria-label="Профиль">
        <UserAvatar url={user.avatar_url} name={user.display_name || user.nickname} />
        <h1 className="pf-name pu-name">{user.display_name || user.nickname}</h1>
        <p className="pf-handle">
          @{user.nickname}
          {joined && <i>на сайте с {joined}</i>}
        </p>
        {user.bio.trim() && <p className="pu-bio">{user.bio.trim()}</p>}
        {stats.length > 0 && <p className="pu-stats">{stats.join(' · ')}</p>}
      </section>

      {heroes.length > 0 && (
        <section className="pu-section" aria-label="Герои">
          <h2 className="pu-title">
            <ScrollText aria-hidden="true" /> Герои
          </h2>
          <div className="lobby pu-lobby">
            <div className="lobby-row">
              {heroes.map((c) => (
                <HeroBanner
                  key={c.id}
                  c={c}
                  classById={classById}
                  race={c.race_id ? (raceById.get(c.race_id) ?? null) : null}
                  subrace={c.subrace_id ? (subraceById.get(c.subrace_id) ?? null) : null}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {homebrew.length > 0 && (
        <section className="pu-section" aria-label="Свой контент">
          <h2 className="pu-title">
            <FlaskConical aria-hidden="true" /> Свой контент
          </h2>
          <ul className="hb-grid-cards">
            {homebrew.map((h) => (
              <li key={h.id}>
                <HomebrewCard h={h} showVisibility={false} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {comments.items.length > 0 && (
        <section className="pu-section" aria-label="Комментарии">
          <h2 className="pu-title">
            <MessageSquare aria-hidden="true" /> Последние комментарии
          </h2>
          <ul className="pu-comments">
            {comments.items.map((c) => {
              const href = commentTargetHref(c)
              const title = c.target?.title || 'Запись удалена'
              return (
                <li key={c.id} className="pu-comment">
                  <header>
                    {c.is_reply && <CornerDownRight aria-hidden="true" className="pu-reply" />}
                    {href ? (
                      <Link to={href} className="pu-target">
                        {title}
                      </Link>
                    ) : (
                      <span className="pu-target is-gone">{title}</span>
                    )}
                    {c.rating != null && <Stars value={c.rating} size="sm" label={`Оценка ${c.rating} из 5`} />}
                    <time dateTime={c.created_at}>{when(c.created_at)}</time>
                  </header>
                  <p>{c.text}</p>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {empty && (
        <div className="it-empty">
          <p>{isMe ? 'Пока здесь пусто: сделайте героя публичным или вынесите своё в профиль — оно появится тут.' : 'Пользователь пока ничем не поделился.'}</p>
        </div>
      )}
    </section>
  )
}
