/** Своя запись: /homebrew/:id — видит автор, а открытую по ссылке или опубликованную — любой */
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Copy, Link2, Lock, Pencil, Swords, Trash2 } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { copyHomebrew, deleteHomebrew, getHomebrew, type Homebrew } from '../api'
import { Img } from '../media'
import { FavoriteStar } from '../favorites/FavoriteStar'
import { useRecordRecent } from '../recent/store'
import { addToTracker } from '../tools/trackerBridge'
import { UserLink } from '../users/UserLink'
import { KIND_ICON } from './kinds'
import { CHARACTER_KINDS, KIND_LABEL, homebrewLink, subtitleOf, toCreature } from './model'
import { AccessSwitch, LikeButton, ReportButton } from './publish'
import { Sigil } from '../ui/Ornate'
import { HomebrewBody } from './views'

const dateFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })

export default function HomebrewViewPage() {
  const { id = '' } = useParams<{ id: string }>()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [h, setH] = useState<Homebrew | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  useRecordRecent(h ? { kind: 'homebrew', id: h.id, title: h.name, subtitle: subtitleOf(h), image: h.data.image ?? null } : null)

  useEffect(() => {
    let alive = true
    setH(null)
    setError(null)
    getHomebrew(id)
      .then((x) => alive && setH(x))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : 'Запись не найдена'))
    return () => {
      alive = false
    }
  }, [id, user?.id])

  useEffect(() => {
    if (!notice) return
    const t = window.setTimeout(() => setNotice(null), 2600)
    return () => window.clearTimeout(t)
  }, [notice])

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не получилось')
    } finally {
      setBusy(false)
    }
  }

  const copyLink = () =>
    navigator.clipboard?.writeText(homebrewLink(id)).then(
      () => setNotice('Ссылка скопирована'),
      () => setNotice(homebrewLink(id)),
    )
  const remove = () => {
    if (!h || !window.confirm(`Удалить «${h.name}»? Вернуть не получится.`)) return
    void run(async () => {
      await deleteHomebrew(h.id)
      navigate('/homebrew', { replace: true })
    })
  }
  const copyToMine = () =>
    run(async () => {
      const mine = await copyHomebrew(id)
      navigate(`/homebrew/${mine.id}`)
    })
  const toTracker = () => {
    if (h?.kind !== 'creature') return
    addToTracker([toCreature(h.id, h.data)])
    setNotice('Добавлено в трекер инициативы')
  }

  if (error && !h)
    return (
      <section className="hb-page">
        <Link to="/homebrew" className="back-link">
          <ArrowLeft aria-hidden="true" /> в Мастерскую
        </Link>
        <div className="it-empty">
          <Lock aria-hidden="true" />
          <p>{error}</p>
        </div>
      </section>
    )
  if (!h) return <p className="status-line">Открываем…</p>

  const image = h.data.image ?? null
  const Icon = KIND_ICON[h.kind]
  const big = h.kind === 'book' || h.kind === 'setting'
  const published = h.published_at ? dateFmt.format(new Date(h.published_at)) : null

  return (
    <section className={`hb-page hb-view is-${h.kind}${big ? ' is-big' : ''}`}>
      <div className="detail-topline">
        <Link to={h.is_mine ? '/homebrew' : '/homebrew?tab=community'} className="back-link">
          <ArrowLeft aria-hidden="true" /> {h.is_mine ? 'в Мастерскую' : 'в ленту сообщества'}
        </Link>
        <span className="detail-topline-end">
          <FavoriteStar target={{ kind: 'homebrew', id: h.id, title: h.name, subtitle: subtitleOf(h), image }} />
        </span>
      </div>

      <header className={`hb-hero${h.kind === 'setting' && image ? ' has-banner' : ''}`}>
        {h.kind === 'setting' && image ? (
          <Img className="hb-hero-banner" src={image} alt="" />
        ) : (
          <span className={`hb-hero-art${h.kind === 'book' ? ' is-cover' : ''}`} aria-hidden="true">
            {image ? <Img src={image} alt="" /> : <Icon />}
          </span>
        )}
        <div className="hb-hero-text">
          <span className="setting-kicker">
            <Sigil icon={Icon} size={24} /> {KIND_LABEL[h.kind].one}
            {!h.is_mine && h.owner_name && (
              <>
                {' · '}
                <UserLink nickname={h.owner_nickname} className="hb-author">
                  {h.owner_avatar && <Img className="hb-author-ava" src={h.owner_avatar} alt="" />}
                  {h.owner_name}
                </UserLink>
              </>
            )}
            {published && h.visibility === 'public' && <> · {published}</>}
          </span>
          <h1 className="book-title gold-text">{h.name}</h1>
          <p className="hb-sub">{subtitleOf(h)}</p>
          {h.summary && <p className="hb-summary">{h.summary}</p>}
          {!!h.tags?.length && (
            <p className="hb-world-tags">
              {h.tags.map((t) => (
                <Link key={t} to={`/homebrew?tab=community&tag=${encodeURIComponent(t)}`} className="hb-tag">
                  #{t}
                </Link>
              ))}
            </p>
          )}

          <div className="hb-toolbar">
            {h.is_mine ? (
              <>
                <Link to={`/homebrew/${h.id}/edit`} className="cs-btn">
                  <Pencil aria-hidden="true" /> Править
                </Link>
                <AccessSwitch h={h} onChange={setH} onNotice={setNotice} />
              </>
            ) : (
              <>
                <LikeButton h={h} />
                {user ? (
                  <button type="button" className="cs-btn" onClick={() => void copyToMine()} disabled={busy} title="Копия в вашу Мастерскую: её можно править">
                    <Copy aria-hidden="true" /> Забрать себе
                  </button>
                ) : (
                  <Link to="/login" className="it-btn">
                    Войдите, чтобы забрать себе
                  </Link>
                )}
              </>
            )}
            {h.kind === 'creature' && (
              <button type="button" className="o-medal" onClick={toTracker} title="В трекер инициативы" aria-label="В трекер инициативы">
                <Swords aria-hidden="true" />
              </button>
            )}
            {h.visibility !== 'private' && (
              <button type="button" className="o-medal" onClick={() => void copyLink()} title="Скопировать ссылку" aria-label="Скопировать ссылку">
                <Link2 aria-hidden="true" />
              </button>
            )}
            {h.is_mine && (
              <>
                {h.visibility === 'public' && <LikeButton h={h} />}
                <button type="button" className="o-medal" onClick={() => void copyToMine()} disabled={busy} title="Дублировать" aria-label="Дублировать">
                  <Copy aria-hidden="true" />
                </button>
                <button type="button" className="o-medal is-danger" onClick={remove} disabled={busy} title="Удалить" aria-label="Удалить">
                  <Trash2 aria-hidden="true" />
                </button>
              </>
            )}
            <ReportButton h={h} onNotice={setNotice} />
          </div>
          {notice && (
            <p className="it-added" role="status">
              <Check aria-hidden="true" /> {notice}
            </p>
          )}
          {error && <p className="fav-note is-error">{error}</p>}
        </div>
      </header>

      <HomebrewBody h={h} />

      {(CHARACTER_KINDS as readonly string[]).includes(h.kind) && (
        <p className="hb-note">
          {h.is_mine
            ? 'Эту запись можно выбрать в конструкторе героя и при повышении уровня — она появится в списке первой, с пометкой «своё».'
            : 'Заберите запись себе — и её можно будет выбрать в конструкторе своего героя.'}{' '}
          {h.is_mine && <Link to="/characters/new">Создать героя</Link>}
        </p>
      )}
    </section>
  )
}
