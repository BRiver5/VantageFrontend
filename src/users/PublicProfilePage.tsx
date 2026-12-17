/**
 * Публичный профиль /u/:nickname. Обложка во всю ширину, слева — шестиугольный аватар, имя, звание,
 * «о себе», дата, набор костей и герои; справа — табы: записи («обо мне», закреплённое, остальное
 * строками), посты, виды записей, герои, комментарии. Свой профиль оформляется здесь же: «Оформить
 * профиль» открывает поля над лентой (там же имя и аватар), на строках появляются булавки, сохраняется
 * кнопкой «Готово». Кость, которой человек бросает, стоит под датой регистрации и перелетает
 * на вкладку «Кости» (ProfileDice).
 */
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CalendarDays, CornerDownRight, LogOut, Settings, ShieldCheck, UserRoundX } from 'lucide-react'
import {
  ApiError,
  DEFAULT_PROFILE_LOOK,
  getPublicUser,
  listPosts,
  listPublicCharacters,
  listUserHomebrew,
  type GameClass,
  type Homebrew,
  type Post,
  type ProfileLook,
  type Race,
  type Subrace,
} from '../api'
import { useAuth } from '../auth/AuthContext'
import { useBothEditions } from '../characters/useNames'
import { HeroBanner } from '../pages/heroes/HeroBanner'
import { HbRows } from '../homebrew/rows'
import { PostItem, confirmDeletePost } from '../homebrew/posts'
import { Img } from '../media'
import { Stars } from '../reviews/Reviews'
import { commentTargetHref, getUserComments } from '../reviews/api'
import { UserAvatar } from './UserAvatar'
import { openSettings } from '../settings/open'
import { FlyingDie, SideDie, hasDie, useProfileDice } from './ProfileDice'
import { DiceTab } from './DiceTab'
import { ACCENTS, COMMENTS, KIND_TABS, MAX_PINNED, ROLE_LABEL, joinedLabel, when, type Draft, type Loaded, type Tab } from './profileLook'
import { PinToggle, Studio } from './ProfileStudio'

export default function PublicProfilePage() {
  const { nickname = '' } = useParams<{ nickname: string }>()
  const { user: me, updateMe, logout } = useAuth()
  const [params] = useSearchParams()
  const askedTab = params.get('tab') === 'dice' ? 'dice' : 'records'
  const [data, setData] = useState<Loaded | null>(null)
  const [missing, setMissing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('records')
  const [draft, setDraft] = useState<Draft | null>(null)
  const classes = useBothEditions<GameClass>('classes')
  const viewer = data && me && me.id === data.user.id ? me : null
  const dice = useProfileDice(nickname, viewer, !!viewer, data?.user.profile?.dice ?? null)
  const races = useBothEditions<Race>('races')
  const subraces = useBothEditions<Subrace>('subraces')
  const classById = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes])
  const raceById = useMemo(() => new Map(races.map((r) => [r.id, r])), [races])
  const subraceById = useMemo(() => new Map(subraces.map((s) => [s.id, s])), [subraces])

  useEffect(() => {
    let alive = true
    setData(null)
    setMissing(false)
    setError(null)
    setDraft(null)
    setTab(askedTab)
    getPublicUser(nickname)
      .then(async (user) => {
        const [heroes, homebrew, posts, comments] = await Promise.all([
          listPublicCharacters(user.nickname).catch(() => []),
          listUserHomebrew(user.nickname).catch(() => []),
          listPosts({ author: user.nickname, limit: 40 })
            .then((r) => r.items)
            .catch(() => []),
          getUserComments(user.nickname, COMMENTS).catch(() => ({ total: 0, items: [] })),
        ])
        if (alive) setData({ user, heroes, homebrew: homebrew.filter((h) => !h.hidden), posts, comments })
      })
      .catch((e: unknown) => {
        if (!alive) return
        if (e instanceof ApiError && e.status === 404) setMissing(true)
        else setError(e instanceof Error ? e.message : 'Не удалось открыть профиль')
      })
    return () => {
      alive = false
    }
    // вкладку из ?tab= берём только при входе в профиль
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nickname])

  if (missing)
    return (
      <section className="pf-page pu-page">
        <div className="it-empty">
          <UserRoundX aria-hidden="true" />
          <h1 className="section-title">Пользователь не найден</h1>
          <p>Ника «{nickname}» на сайте нет.</p>
          <Link to="/" className="pf-text-btn">
            <ArrowLeft aria-hidden="true" /> на главную
          </Link>
        </div>
      </section>
    )
  if (error) return <p className="status-line is-error">{error}</p>
  if (!data) return <p className="status-line">Открываем профиль…</p>

  const { user, heroes, homebrew, posts, comments } = data
  const isMe = !!me && me.id === user.id
  const saved: ProfileLook = { ...DEFAULT_PROFILE_LOOK, ...user.profile }
  const look: ProfileLook = draft ?? saved
  const bio = (draft ? draft.bio : user.bio).trim()
  // своё — из /auth/me: аватар там меняется сразу, без перезагрузки профиля
  const avatarUrl = isMe && me ? me.avatar_url : user.avatar_url
  const shownName = user.display_name || user.nickname
  const shownTab: Tab = tab === 'dice' && !isMe && !hasDie(dice) && !dice.sets.length ? 'records' : tab
  const accent = ACCENTS[look.accent] ?? ACCENTS.gold
  const joined = joinedLabel(user.created_at)
  const likes = homebrew.reduce((n, h) => n + (h.likes ?? 0), 0)
  const pinnedIds = new Set(look.pinned)
  const byId = new Map(homebrew.map((h) => [h.id, h]))
  const pinned = look.pinned.map((id) => byId.get(id)).filter((h): h is Homebrew => !!h)
  const rest = homebrew.filter((h) => !pinnedIds.has(h.id))
  const kindTabs = KIND_TABS.filter((k) => homebrew.some((h) => h.kind === k.id))
  const tabs: { id: Tab; label: string }[] = [
    { id: 'records', label: 'Записи' },
    ...(posts.length ? [{ id: 'posts' as const, label: 'Посты' }] : []),
    ...(kindTabs.length > 1 ? kindTabs : []),
    ...(heroes.length ? [{ id: 'heroes' as const, label: 'Герои' }] : []),
    ...(comments.total ? [{ id: 'comments' as const, label: 'Комментарии' }] : []),
    ...(isMe || hasDie(dice) || dice.sets.length ? [{ id: 'dice' as const, label: 'Кости' }] : []),
  ]

  const togglePin = (h: Homebrew) =>
    setDraft((d) => {
      if (!d) return d
      const on = d.pinned.includes(h.id)
      if (!on && d.pinned.length >= MAX_PINNED) return d
      return { ...d, pinned: on ? d.pinned.filter((x) => x !== h.id) : [...d.pinned, h.id] }
    })
  const pinFor = draft
    ? (h: Homebrew) => <PinToggle on={draft.pinned.includes(h.id)} full={draft.pinned.length >= MAX_PINNED} onClick={() => togglePin(h)} />
    : undefined

  const save = async () => {
    if (!draft) return
    const { bio: nextBio, display_name, ...profile } = draft
    if (!display_name.trim()) throw new Error('Имя не может быть пустым')
    const next = await updateMe({ profile, bio: nextBio, display_name: display_name.trim() })
    setData((d) => (d ? { ...d, user: { ...d.user, bio: next.bio, display_name: next.display_name, profile: next.profile ?? profile } } : d))
    setDraft(null)
  }

  const style = { '--pa': accent.hex, '--pa-rgb': accent.rgb } as CSSProperties
  const about = look.about.trim()

  const removePost = async (p: Post) => {
    if (await confirmDeletePost(p).catch(() => false)) setData((d) => (d ? { ...d, posts: d.posts.filter((x) => x.id !== p.id) } : d))
  }

  let body: ReactNode
  if (shownTab === 'dice') body = <DiceTab dice={dice} isMe={isMe} nickname={user.nickname} name={user.display_name || undefined} />
  else if (shownTab === 'posts')
    body = (
      <ol className="posts">
        {posts.map((p) => (
          <li key={p.id}>
            <PostItem
              p={p}
              author={false}
              onDelete={(x) => void removePost(x)}
              onChange={(next) => setData((d) => (d ? { ...d, posts: d.posts.map((x) => (x.id === next.id ? next : x)) } : d))}
            />
          </li>
        ))}
      </ol>
    )
  else if (shownTab === 'records')
    body = (
      <>
        {(about || look.about_image) && (
          <article className="pv-about">
            <div>
              <h2>Обо мне</h2>
              {about && <p>{about}</p>}
            </div>
            {look.about_image && <Img src={look.about_image} alt="" />}
          </article>
        )}
        {pinned.length > 0 && <HbRows items={pinned} pinnedIds={pinnedIds} extraFor={pinFor} />}
        {rest.length > 0 && <HbRows items={rest} extraFor={pinFor} />}
        {!homebrew.length && !about && <p className="cmty-empty">{isMe ? 'Здесь появится то, что вы опубликуете.' : 'Пока ничего не опубликовано.'}</p>}
      </>
    )
  else if (shownTab === 'heroes')
    body = (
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
    )
  else if (shownTab === 'comments')
    body = (
      <ul className="pv-comments">
        {comments.items.map((c) => {
          const href = commentTargetHref(c)
          const title = c.target?.title || 'Запись удалена'
          return (
            <li key={c.id}>
              <header>
                {c.is_reply && <CornerDownRight aria-hidden="true" />}
                {href ? <Link to={href}>{title}</Link> : <span className="is-gone">{title}</span>}
                {c.rating != null && <Stars value={c.rating} size="sm" label={`Оценка ${c.rating} из 5`} />}
                <time dateTime={c.created_at}>{when(c.created_at)}</time>
              </header>
              <p>{c.text}</p>
            </li>
          )
        })}
      </ul>
    )
  else body = <HbRows items={homebrew.filter((h) => h.kind === shownTab)} pinnedIds={pinnedIds} extraFor={pinFor} />

  return (
    <section className={`pv${draft ? ' is-dressing' : ''}`} style={style}>
      <div className={`pv-cover${look.cover_url ? '' : ' is-blank'}`}>
        {look.cover_url && <Img src={look.cover_url} alt="" style={{ objectPosition: `50% ${look.cover_y}%` }} />}
      </div>

      <div className="pv-layout">
        <FlyingDie at={shownTab === 'dice' ? 'tab' : 'side'} dice={dice} />
        <aside className="pv-side">
          <span className="pv-ava">
            <UserAvatar url={avatarUrl} name={shownName} />
          </span>
          <h1 className="pv-name">{shownName}</h1>
          <p className="pv-handle">@{user.nickname}</p>
          {(look.title.trim() || look.roles.length > 0) && (
            <p className="pv-line">{[look.title.trim(), ...look.roles.map((r) => ROLE_LABEL[r])].filter(Boolean).join(' | ')}</p>
          )}
          {bio && <p className="pv-bio">{bio}</p>}
          {joined && (
            <p className="pv-joined">
              <CalendarDays aria-hidden="true" /> {joined}
            </p>
          )}
          {homebrew.length > 0 && (
            <p className="pv-counts">
              <b>{homebrew.length}</b> публикаций · <b>{likes}</b> ♥
            </p>
          )}
          <SideDie dice={dice} away={shownTab === 'dice'} onOpen={() => setTab('dice')} />
          {isMe && !draft && (
            <div className="pv-own">
              <button type="button" className="cmty-btn" onClick={() => setDraft({ ...saved, bio: user.bio, display_name: user.display_name ?? '' })}>
                Оформить профиль
              </button>
              <button type="button" className="cmty-btn is-quiet" onClick={() => openSettings()} title="Настройки" aria-label="Настройки">
                <Settings aria-hidden="true" />
              </button>
              {me?.role === 'admin' && (
                <Link to="/moderation" className="cmty-btn is-quiet" title="Модерация: жалобы на комментарии" aria-label="Модерация">
                  <ShieldCheck aria-hidden="true" />
                </Link>
              )}
              <button type="button" className="cmty-btn is-quiet" onClick={logout} title="Выйти" aria-label="Выйти">
                <LogOut aria-hidden="true" />
              </button>
            </div>
          )}
          {isMe && me?.email && <p className="pv-email">{me.email}</p>}
        </aside>

        <div className="pv-main">
          <nav className="pv-tabs" role="tablist" aria-label="Разделы профиля">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={shownTab === t.id}
                className={shownTab === t.id ? 'is-on' : undefined}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </nav>
          {draft && (
            <Studio
              draft={draft}
              setDraft={setDraft}
              onCancel={() => setDraft(null)}
              onSave={save}
              onDice={() => {
                setDraft(null)
                setTab('dice')
              }}
            />
          )}
          {body}
        </div>
      </div>
    </section>
  )
}
