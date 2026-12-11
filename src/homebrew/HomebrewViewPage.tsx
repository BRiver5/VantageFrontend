/**
 * Запись: /homebrew/:id — видит автор, а открытую по ссылке или опубликованную — любой.
 * Монстр, предмет, заклинание, раса, подкласс, черта, предыстория рисуются теми же страницами, что
 * в справочнике (бестиарий, сокровищница, гримуар…). Справа — колонка записи: автор, даты, отметка,
 * обсуждение и действия. Книга и мир — своими видами.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Copy, Flag, Link2, Lock, MessageCircle, MoreHorizontal, Pencil, Send, Swords, Trash2 } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import {
  copyHomebrew,
  deleteHomebrew,
  getHomebrew,
  getHomebrewSource,
  reportHomebrew,
  type Background,
  type Feat,
  type Homebrew,
  type Race,
  type Subclass,
} from '../api'
import { Img } from '../media'
import { useRecordRecent } from '../recent/store'
import { addToTracker } from '../tools/trackerBridge'
import { UserLink } from '../users/UserLink'
import { CreatureDetailPage } from '../pages/details/CreatureDetail'
import { ItemDetailPage } from '../pages/details/ItemDetail'
import { SpellDetailPage } from '../pages/details/SpellDetail'
import { SubclassDetailPage } from '../pages/details/SubclassDetail'
import { FeatDetailBody } from '../pages/details/FeatDetail'
import { BackgroundDetailBody } from '../pages/details/BackgroundDetail'
import { RaceDetailBody } from '../pages/details/RaceDetail'
import { DetailSection, Rich, Traits, type DetailFrame } from '../pages/details/shared'
import { ReviewsPanel } from '../reviews/Reviews'
import { creatureOf, itemOf, spellOf } from './asCatalog'
import { useClassIndex } from './classIndex'
import { KIND_LABEL, homebrewLink, subtitleOf, toCreature } from './model'
import { ShareDialog } from './posts'
import { AccessSwitch, LikeButton } from './publish'
import { HexAva, SaveButton } from './rows'
import { HomebrewBody } from './views'
import { serverDate } from '../lib/time'

const dateFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
const SOURCE_KINDS = new Set(['race', 'subclass', 'feat', 'background'])

export default function HomebrewViewPage() {
  const { id = '' } = useParams<{ id: string }>()
  const { user } = useAuth()
  const [h, setH] = useState<Homebrew | null>(null)
  const [source, setSource] = useState<unknown>(null)
  const [error, setError] = useState<string | null>(null)
  useRecordRecent(h ? { kind: 'homebrew', id: h.id, title: h.name, subtitle: subtitleOf(h), image: h.data.image ?? null } : null)
  const { hash } = useLocation()
  const ready = !!h && (!SOURCE_KINDS.has(h.kind) || !!source)
  // из ленты по значку комментариев — сразу к обсуждению
  useEffect(() => {
    if (ready && hash === '#comments') document.getElementById('comments')?.scrollIntoView({ block: 'start' })
  }, [ready, hash])

  useEffect(() => {
    let alive = true
    setH(null)
    setSource(null)
    setError(null)
    getHomebrew(id)
      .then(async (x) => {
        if (!alive) return
        if (SOURCE_KINDS.has(x.kind)) {
          const src = await getHomebrewSource<unknown>(x.id)
          if (alive) setSource(src)
        }
        if (alive) setH(x)
      })
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : 'Запись не найдена'))
    return () => {
      alive = false
    }
  }, [id, user?.id])

  if (error && !h)
    return (
      <section className="hb-page">
        <Link to="/homebrew" className="back-link">
          <ArrowLeft aria-hidden="true" /> Сообщество
        </Link>
        <div className="it-empty">
          <Lock aria-hidden="true" />
          <p>{error}</p>
        </div>
      </section>
    )
  if (!h || !ready) return <p className="status-line">Открываем…</p>

  const frame: DetailFrame = {
    back: (
      <Link to={h.is_mine ? '/homebrew?tab=mine' : '/homebrew'} className="back-link">
        <ArrowLeft aria-hidden="true" /> {h.is_mine ? 'Мастерская' : 'Сообщество'}
      </Link>
    ),
    reviews:
      h.visibility === 'public' && !h.hidden ? (
        <div id="comments" className="hb-comments">
          <ReviewsPanel entity="homebrew" id={h.id} ratings={false} />
        </div>
      ) : null,
  }

  return (
    <section className={`hv is-${h.kind}`}>
      <div className="hv-main">
        <RecordPage h={h} source={source} frame={frame} />
      </div>
      <RecordAside h={h} onChange={setH} />
    </section>
  )
}

/** Сама запись — страницей справочника своего вида */
function RecordPage({ h, source, frame }: { h: Homebrew; source: unknown; frame: DetailFrame }) {
  const classes = useClassIndex(h.kind === 'subclass')
  switch (h.kind) {
    case 'creature':
      return (
        <CreatureDetailPage
          record={creatureOf(h)}
          frame={{
            ...frame,
            after: (
              <>
                {h.data.bonus_actions?.length ? (
                  <DetailSection title="Бонусные действия">
                    <Traits list={h.data.bonus_actions.map((t) => ({ ...t }))} />
                  </DetailSection>
                ) : null}
                {h.data.reactions?.length ? (
                  <DetailSection title="Реакции">
                    <Traits list={h.data.reactions.map((t) => ({ ...t }))} />
                  </DetailSection>
                ) : null}
              </>
            ),
          }}
        />
      )
    case 'item':
      return <ItemDetailPage record={itemOf(h)} frame={frame} />
    case 'spell':
      return <SpellDetailPage record={spellOf(h)} frame={frame} />
    case 'subclass': {
      const d = h.data
      const levels = [...new Set(d.features.map((f) => f.level))].sort((a, b) => a - b)
      const sc = source as Subclass
      // своей картинки нет — картинка родительского класса, как в ленте
      const classArt = sc.image_gallery?.length ? null : classes.of(d)?.image
      return (
        <SubclassDetailPage
          record={classArt ? { ...sc, image_gallery: [classArt] } : sc}
          frame={{
            ...frame,
            after: (
              <>
                {d.spells.length > 0 && (
                  <DetailSection title="Заклинания подкласса">
                    <Rich text={d.spells.map((s) => `**${s.level} уровень.** ${s.name}`).join('\n')} />
                  </DetailSection>
                )}
                {levels.map((lvl) => (
                  <DetailSection key={lvl} title={`${lvl} уровень`}>
                    <Traits list={d.features.filter((f) => f.level === lvl).map((f) => ({ name: f.name, description: f.description }))} />
                  </DetailSection>
                ))}
              </>
            ),
          }}
        />
      )
    }
    case 'race':
      return (
        <CatalogFrame className="race-detail-page" frame={frame}>
          <RaceDetailBody race={source as Race} world={null} />
        </CatalogFrame>
      )
    case 'feat':
      return (
        <CatalogFrame className="bg-detail-page" frame={frame}>
          <FeatDetailBody f={source as Feat} />
        </CatalogFrame>
      )
    case 'background':
      return (
        <CatalogFrame className="bg-detail-page" frame={frame}>
          <BackgroundDetailBody bg={source as Background} />
        </CatalogFrame>
      )
    case 'book':
    case 'setting':
      return (
        <CatalogFrame className={`hb-view hv-own is-${h.kind}`} frame={frame}>
          {h.kind === 'setting' && h.data.image && <Img className="hv-banner" src={h.data.image} alt="" />}
          <header className="hv-own-head">
            <span className="setting-kicker">{KIND_LABEL[h.kind].one}</span>
            <h1 className="book-title gold-text">{h.name}</h1>
          </header>
          <HomebrewBody h={h} />
        </CatalogFrame>
      )
  }
}

function CatalogFrame({ className, frame, children }: { className: string; frame: DetailFrame; children: ReactNode }) {
  return (
    <section className={`book-page ${className}`}>
      {frame.back}
      {children}
      {frame.reviews}
    </section>
  )
}

/** Колонка записи: кто и когда, отметка и обсуждение, что с записью сделать */
function RecordAside({ h, onChange }: { h: Homebrew; onChange: (h: Homebrew) => void }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [sharing, setSharing] = useState(false)
  useEffect(() => {
    if (!notice) return
    const t = window.setTimeout(() => setNotice(null), 2600)
    return () => window.clearTimeout(t)
  }, [notice])

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Не получилось')
    } finally {
      setBusy(false)
    }
  }
  const pub = h.visibility === 'public' && !h.hidden
  const copyLink = () =>
    navigator.clipboard?.writeText(homebrewLink(h.id)).then(
      () => setNotice('Ссылка скопирована'),
      () => setNotice(homebrewLink(h.id)),
    )
  const remove = () => {
    if (!window.confirm(`Удалить «${h.name}»? Вернуть не получится.`)) return
    void run(async () => {
      await deleteHomebrew(h.id)
      navigate('/homebrew?tab=mine', { replace: true })
    })
  }
  const copyToMine = () =>
    run(async () => {
      const mine = await copyHomebrew(h.id)
      navigate(`/homebrew/${mine.id}`)
    })
  const report = async () => {
    const reason = window.prompt('Что не так с записью?')
    if (reason === null) return
    await run(async () => {
      await reportHomebrew(h.id, reason)
      setNotice('Жалоба отправлена')
    })
  }

  const more: MenuItem[] = h.is_mine
    ? [
        { key: 'dup', icon: Copy, label: 'Дублировать', fn: () => void copyToMine() },
        { key: 'del', icon: Trash2, label: 'Удалить', fn: remove, danger: true },
      ]
    : user && pub
      ? [{ key: 'report', icon: Flag, label: 'Пожаловаться', fn: () => void report() }]
      : []

  return (
    <aside className="hv-aside" aria-label="О записи">
      <UserLink nickname={h.owner_nickname} className="hv-author">
        <HexAva name={h.owner_name} avatar={h.owner_avatar} />
        <span>
          <b>{h.owner_name}</b>
          {h.owner_nickname && <small>@{h.owner_nickname}</small>}
        </span>
      </UserLink>
      <dl className="hv-dates">
        <div>
          <dt>Создано</dt>
          <dd>{dateFmt.format(serverDate(h.created_at))}</dd>
        </div>
        {h.published_at && h.visibility === 'public' && (
          <div>
            <dt>Опубликовано</dt>
            <dd>{dateFmt.format(serverDate(h.published_at))}</dd>
          </div>
        )}
        {h.updated_at.slice(0, 10) !== h.created_at.slice(0, 10) && (
          <div>
            <dt>Изменено</dt>
            <dd>{dateFmt.format(serverDate(h.updated_at))}</dd>
          </div>
        )}
      </dl>

      {h.is_mine && (
        <div className="hv-own-acts">
          <Link to={`/homebrew/${h.id}/edit`} className="cmty-btn is-solid">
            <Pencil aria-hidden="true" /> Править
          </Link>
          <AccessSwitch h={h} onChange={onChange} onNotice={setNotice} menu />
        </div>
      )}

      {pub && (
        <div className="hv-counts">
          <LikeButton h={h} compact />
          <a href="#comments" className="post-act" title="Обсуждение" aria-label={`Обсуждение: ${h.comments ?? 0}`}>
            <MessageCircle aria-hidden="true" />
            <span>{h.comments ?? 0}</span>
          </a>
          {!h.is_mine && <SaveButton h={h} />}
        </div>
      )}

      <ul className="hv-acts">
        {!h.is_mine && user && (
          <li>
            <button type="button" onClick={() => void copyToMine()} disabled={busy}>
              <Copy aria-hidden="true" /> Забрать себе
            </button>
          </li>
        )}
        {!h.is_mine && !user && (
          <li>
            <Link to="/login">
              <Copy aria-hidden="true" /> Войти, чтобы забрать себе
            </Link>
          </li>
        )}
        {user && h.visibility !== 'private' && !h.hidden && (
          <li>
            <button type="button" onClick={() => setSharing(true)}>
              <Send aria-hidden="true" /> Поделиться в ленте
            </button>
          </li>
        )}
        {h.kind === 'creature' && (
          <li>
            <button
              type="button"
              onClick={() => {
                addToTracker([toCreature(h.id, h.data)])
                setNotice('Добавлено в трекер инициативы')
              }}
            >
              <Swords aria-hidden="true" /> В трекер инициативы
            </button>
          </li>
        )}
        {h.visibility !== 'private' && (
          <li>
            <button type="button" onClick={() => void copyLink()}>
              <Link2 aria-hidden="true" /> Скопировать ссылку
            </button>
          </li>
        )}
        {more.length > 0 && (
          <li>
            <MoreMenu items={more} />
          </li>
        )}
      </ul>

      {h.hidden && <p className="hv-warn">Администратор снял запись с публикации по жалобам: сейчас её видите только вы.</p>}
      {notice && (
        <p className="it-added" role="status">
          <Check aria-hidden="true" /> {notice}
        </p>
      )}
      {sharing && <ShareDialog h={h} onClose={() => setSharing(false)} onDone={() => setNotice('Пост в ленте')} />}
    </aside>
  )
}

interface MenuItem {
  key: string
  icon: typeof Copy
  label: string
  fn: () => void
  danger?: boolean
}

function MoreMenu({ items }: { items: MenuItem[] }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])
  return (
    <span className="ws-menu" ref={box}>
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <MoreHorizontal aria-hidden="true" /> Ещё
      </button>
      {open && (
        <span className="ws-menu-list" role="menu">
          {items.map(({ key, icon: Icon, label, fn, danger }) => (
            <button
              key={key}
              type="button"
              role="menuitem"
              className={danger ? 'is-danger' : undefined}
              onClick={() => {
                setOpen(false)
                fn()
              }}
            >
              <Icon aria-hidden="true" /> {label}
            </button>
          ))}
        </span>
      )}
    </span>
  )
}
