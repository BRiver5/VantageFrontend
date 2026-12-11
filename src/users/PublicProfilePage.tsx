/**
 * Публичный профиль /u/:nickname. Обложка во всю ширину, слева — шестиугольный аватар, имя, звание,
 * «о себе», дата, набор костей и герои; справа — табы: записи («обо мне», закреплённое, остальное
 * строками), посты, виды записей, герои, комментарии. Свой профиль оформляется здесь же: «Оформить
 * профиль» открывает поля над лентой (там же имя и аватар), на строках появляются булавки, сохраняется
 * кнопкой «Готово». Кость, которой человек бросает, стоит под датой регистрации и перелетает
 * на вкладку «Кости» (ProfileDice).
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CalendarDays, Camera, Check, CornerDownRight, Loader2, LogOut, Pin, PinOff, Settings, ShieldCheck, Trash2, UserRoundX } from 'lucide-react'
import {
  ApiError,
  DEFAULT_PROFILE_LOOK,
  getPublicUser,
  listPosts,
  listPublicCharacters,
  listUserHomebrew,
  uploadMedia,
  type Character,
  type GameClass,
  type Homebrew,
  type HomebrewKind,
  type Post,
  type ProfileAccent,
  type ProfileDice,
  type ProfileLook,
  type ProfileRole,
  type PublicUser,
  type Race,
  type Subrace,
} from '../api'
import { useAuth } from '../auth/AuthContext'
import { useBothEditions } from '../characters/useNames'
import { HeroBanner } from '../pages/CharactersPage'
import { HbRows } from '../homebrew/rows'
import { PostItem, confirmDeletePost } from '../homebrew/posts'
import { Die, userDiceColors } from '../dice/DieGlyph'
import { getDiceMaterial, isMaterial, materialInfo } from '../dice/diceMaterial'
import { Img } from '../media'
import { Stars } from '../reviews/Reviews'
import { commentTargetHref, getUserComments, type UserComment } from '../reviews/api'
import { UserAvatar } from './UserAvatar'
import { serverDate } from '../lib/time'
import { openSettings } from '../settings/open'
import { AvatarEditor } from './OwnProfile'
import { DiceTab, FlyingDie, SideDie, hasDie, useProfileDice } from './ProfileDice'

const COMMENTS = 20
const MAX_PINNED = 6

type Loaded = {
  user: PublicUser
  heroes: Character[]
  homebrew: Homebrew[]
  posts: Post[]
  comments: { total: number; items: UserComment[] }
}

export const ACCENTS: Record<ProfileAccent, { name: string; hex: string; rgb: string }> = {
  gold: { name: 'Золото', hex: '#d9b45a', rgb: '217 180 90' },
  crimson: { name: 'Кровь', hex: '#e0606a', rgb: '224 96 106' },
  arcane: { name: 'Аркана', hex: '#a77ff0', rgb: '167 127 240' },
  emerald: { name: 'Изумруд', hex: '#4fbf8a', rgb: '79 191 138' },
  frost: { name: 'Лёд', hex: '#6fb7e8', rgb: '111 183 232' },
  ember: { name: 'Угли', hex: '#ec8a4a', rgb: '236 138 74' },
  shadow: { name: 'Тень', hex: '#a3a8bd', rgb: '163 168 189' },
}

const ROLE_LABEL: Record<ProfileRole, string> = { dm: 'Мастер', player: 'Игрок', author: 'Автор', artist: 'Художник', lore: 'Лорщик' }

/** Табы видов в ленте профиля — когда видов больше одного */
const KIND_TABS: { id: HomebrewKind; label: string }[] = [
  { id: 'setting', label: 'Миры' },
  { id: 'book', label: 'Приключения' },
  { id: 'subclass', label: 'Классы' },
  { id: 'creature', label: 'Бестиарий' },
  { id: 'spell', label: 'Заклинания' },
  { id: 'item', label: 'Предметы' },
  { id: 'race', label: 'Народы' },
  { id: 'feat', label: 'Черты' },
  { id: 'background', label: 'Предыстории' },
]

const MONTHS_OF = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']
function joinedLabel(iso: string | null | undefined): string | null {
  if (!iso) return null
  const d = serverDate(iso)
  return Number.isNaN(d.getTime()) ? null : `На сайте с ${MONTHS_OF[d.getMonth()]} ${d.getFullYear()}`
}
const when = (iso: string) => serverDate(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })

type Tab = 'records' | 'posts' | HomebrewKind | 'heroes' | 'comments' | 'dice'
type Draft = ProfileLook & { bio: string; display_name: string }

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
  const classLine = (c: Character) =>
    c.classes
      .map((k) => `${classById.get(k.class_id)?.class_name ?? ''} ${k.level}`.trim())
      .filter(Boolean)
      .join(' / ')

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
          {heroes.length > 0 && (
            <section className="side-box">
              <header className="sec-head">
                <h3>Герои</h3>
                <button type="button" onClick={() => setTab('heroes')}>
                  Все
                </button>
              </header>
              <ul className="side-list">
                {heroes.slice(0, 5).map((c) => (
                  <li key={c.id}>
                    <button type="button" className="side-author" onClick={() => setTab('heroes')}>
                      {c.avatar_url ? <Img src={c.avatar_url} alt="" /> : <span className="is-blank" aria-hidden="true" />}
                      <b>{c.character_name}</b>
                      <small>{classLine(c)}</small>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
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
              myDice={myDice(me?.preferences?.dice)}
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

/** Свой набор костей сейчас: цвета из настроек профиля, материал — из этого браузера */
function myDice(prefs: Parameters<typeof userDiceColors>[0]): ProfileDice {
  return { ...userDiceColors(prefs), material: getDiceMaterial() }
}

function PinToggle({ on, full, onClick }: { on: boolean; full: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className={`pv-pin${on ? ' is-on' : ''}`}
      onClick={onClick}
      disabled={!on && full}
      aria-pressed={on}
      title={on ? 'Открепить' : 'Закрепить в профиле'}
    >
      {on ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}
    </button>
  )
}

/* ---------- оформление своего профиля ---------- */

function ImagePick({ value, onChange }: { value: string | null; onChange: (url: string | null) => void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const upload = async (f: File | undefined) => {
    if (!f) return
    setBusy(true)
    setErr(null)
    try {
      onChange((await uploadMedia(f)).url)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Не удалось загрузить')
    } finally {
      setBusy(false)
    }
  }
  return (
    <span className="pv-pick">
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => void upload(e.target.files?.[0])} />
      <button type="button" className="cmty-btn" onClick={() => file.current?.click()} disabled={busy}>
        {busy ? <Loader2 className="it-spin" aria-hidden="true" /> : <Camera aria-hidden="true" />} {value ? 'Заменить' : 'Загрузить'}
      </button>
      {value && (
        <button type="button" className="cmty-btn is-quiet" onClick={() => onChange(null)}>
          <Trash2 aria-hidden="true" /> Убрать
        </button>
      )}
      {err && <span className="pv-err">{err}</span>}
    </span>
  )
}

function Studio({
  draft,
  setDraft,
  onCancel,
  onSave,
  myDice,
  onDice,
}: {
  draft: Draft
  setDraft: (fn: (d: Draft | null) => Draft | null) => void
  onCancel: () => void
  onSave: () => Promise<void>
  /** свой набор костей сейчас — его и показываем в профиле */
  myDice: ProfileDice
  /** перейти на вкладку «Кости» */
  onDice: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const patch = (p: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...p } : d))
  const save = async () => {
    setBusy(true)
    setErr(null)
    try {
      await onSave()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Не удалось сохранить')
      setBusy(false)
    }
  }
  return (
    <section className="pv-studio" aria-label="Оформление профиля">
      <div className="pv-field">
        <span>Аватар</span>
        <span className="pv-studio-ava">
          <AvatarEditor name={draft.display_name.trim() || '?'} />
        </span>
      </div>
      <label className="pv-field">
        <span>Имя</span>
        <input value={draft.display_name} maxLength={80} onChange={(e) => patch({ display_name: e.target.value })} />
      </label>
      <div className="pv-field">
        <span>Обложка</span>
        <span className="pv-studio-row">
          <ImagePick value={draft.cover_url} onChange={(url) => patch({ cover_url: url, cover_y: 50 })} />
          {draft.cover_url && (
            <input
              type="range"
              min={0}
              max={100}
              value={draft.cover_y}
              onChange={(e) => patch({ cover_y: Number(e.target.value) })}
              aria-label="Кадр обложки"
            />
          )}
        </span>
      </div>
      <div className="pv-field">
        <span>Цвет</span>
        <span className="pv-swatches" role="radiogroup" aria-label="Цвет профиля">
          {(Object.keys(ACCENTS) as ProfileAccent[]).map((a) => (
            <button
              key={a}
              type="button"
              role="radio"
              aria-checked={draft.accent === a}
              className={draft.accent === a ? 'is-on' : undefined}
              style={{ '--sw': ACCENTS[a].hex } as CSSProperties}
              onClick={() => patch({ accent: a })}
              title={ACCENTS[a].name}
            >
              {draft.accent === a && <Check aria-hidden="true" />}
            </button>
          ))}
        </span>
      </div>
      <label className="pv-field">
        <span>Звание</span>
        <input value={draft.title} maxLength={48} onChange={(e) => patch({ title: e.target.value })} />
      </label>
      <div className="pv-field">
        <span>Кто вы</span>
        <span className="pv-studio-row">
          {(Object.keys(ROLE_LABEL) as ProfileRole[]).map((r) => (
            <label key={r} className="pv-check">
              <input
                type="checkbox"
                checked={draft.roles.includes(r)}
                onChange={(e) => patch({ roles: e.target.checked ? [...draft.roles, r] : draft.roles.filter((x) => x !== r) })}
              />
              {ROLE_LABEL[r]}
            </label>
          ))}
        </span>
      </div>
      <label className="pv-field">
        <span>Коротко о себе</span>
        <textarea rows={2} maxLength={300} value={draft.bio} onChange={(e) => patch({ bio: e.target.value })} />
      </label>
      <label className="pv-field">
        <span>Обо мне</span>
        <textarea rows={5} maxLength={4000} value={draft.about} onChange={(e) => patch({ about: e.target.value })} />
      </label>
      <div className="pv-field">
        <span>Картинка к «Обо мне»</span>
        <ImagePick value={draft.about_image} onChange={(url) => patch({ about_image: url })} />
      </div>
      <div className="pv-field">
        <span>Кости</span>
        <span className="pv-studio-row">
          <label className="pv-check">
            <input type="checkbox" checked={!!draft.dice} onChange={(e) => patch({ dice: e.target.checked ? myDice : null })} />
            Показывать мой набор
          </label>
          {draft.dice && <Die c={myDice} size={40} mat={isMaterial(myDice.material) ? materialInfo(myDice.material) : undefined} />}
          <button type="button" className="cmty-btn is-quiet" onClick={onDice}>
            Настроить кости
          </button>
        </span>
      </div>
      {err && (
        <p className="pv-err" role="alert">
          {err}
        </p>
      )}
      <footer>
        <button type="button" className="cmty-btn is-quiet" onClick={onCancel} disabled={busy}>
          Отмена
        </button>
        <button type="button" className="cmty-btn is-solid" onClick={() => void save()} disabled={busy}>
          {busy && <Loader2 className="it-spin" aria-hidden="true" />} Готово
        </button>
      </footer>
    </section>
  )
}
