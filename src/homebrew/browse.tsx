/**
 * Как показывается свой контент в Мастерской, ленте и профиле — так же, как справочник:
 * монстр — карточкой бестиария, заклинание — карточкой заклинаний, предмет — карточкой
 * предметов. Мир — баннер во всю ширину с тем, что в нём есть; книга — обложка.
 * Действия автора — в меню «⋯» в углу карточки.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Copy, Globe, Heart, Link2, Map as MapIcon, MoreHorizontal, Pencil, Swords, Trash2 } from 'lucide-react'
import type { Feat, Homebrew, HomebrewKind, HomebrewOf, Item, Spell } from '../api'
import { imageVariant } from '../api/media'
import { Img } from '../media'
import { ago, count, excerptOf, worldStats } from './browseText'
import { creatureCardOf, featCard, itemCard, spellCard } from '../pages/catalog/cards/renderers'
import { UserLink } from '../users/UserLink'
import { KIND_ICON } from './kinds'
import { KIND_LABEL, subtitleOf, toCreature } from './model'
import { LikeButton } from './publish'

/* ---------- записи в виде справочника ---------- */

const NO_BOOKS = {}

function asCreature(h: HomebrewOf<'creature'>) {
  const c = toCreature(h.id, {
    ...h.data,
    // в карточке ленты списков действий может не быть
    features: h.data.features ?? [],
    actions: h.data.actions ?? [],
    bonus_actions: h.data.bonus_actions ?? [],
    reactions: h.data.reactions ?? [],
    legendary_actions: h.data.legendary_actions ?? [],
  })
  const legendary = (h.data as { legendary?: boolean }).legendary
  return legendary && !c.legendary_actions?.length ? { ...c, legendary_actions: [{ name: '', description: '' }] } : c
}

function asSpell(h: HomebrewOf<'spell'>): Spell {
  const d = h.data
  return {
    id: `hb:${h.id}`,
    spell_name: d.name,
    spell_level: d.spell_level,
    school: d.school ?? null,
    casting_time: d.casting_time ?? null,
    range: d.range ?? null,
    concentration: d.concentration,
    ritual: d.ritual,
    description: excerptOf(h),
    available_classes: d.available_classes ?? [],
    spell_source: null,
  } as unknown as Spell
}

function asItem(h: HomebrewOf<'item'>): Item {
  const d = h.data
  return {
    id: `hb:${h.id}`,
    item_name: d.name,
    item_type: d.item_type ?? null,
    rarity: d.rarity,
    attunement_required: d.attunement_required,
    item_image_gallery: d.image ? [d.image] : null,
    cost_copper: d.cost_copper ?? null,
    item_source: null,
  } as unknown as Item
}

function asFeat(h: HomebrewOf<'feat'>): Feat {
  const d = h.data
  return {
    id: `hb:${h.id}`,
    feat_name: d.name,
    description: excerptOf(h),
    image_gallery: d.image ? [d.image] : null,
    prerequisite: d.prerequisite ?? null,
    increase_ability_scores: null,
  } as unknown as Feat
}

/**
 * Карточка как в справочнике. Для расы, подкласса и предыстории своего справочного вида нет
 * (там карточки тянут подрасы и снаряжение с сервера) — у них карточка черты: арт и описание.
 */
export function CatalogLikeCard({ h }: { h: Homebrew }) {
  switch (h.kind) {
    case 'creature':
      return creatureCardOf(asCreature(h), NO_BOOKS, true)
    case 'spell':
      return spellCard(asSpell(h), NO_BOOKS)
    case 'item':
      return itemCard(asItem(h), NO_BOOKS)
    case 'feat':
      return featCard(asFeat(h), NO_BOOKS)
    case 'setting':
      return <WorldBanner h={h} />
    case 'book':
      return <BookCover h={h} />
    default:
      return <PlainCard h={h} />
  }
}

function PlainCard({ h }: { h: Homebrew }) {
  const Icon = KIND_ICON[h.kind]
  const text = excerptOf(h)
  return (
    <article className="card card--feat hb-plain-card">
      <div className="feat-card-art">{h.data.image ? <Img src={imageVariant(h.data.image, 'medium')} alt="" loading="lazy" /> : <Icon className="feat-card-art-fallback" aria-hidden="true" />}</div>
      <div className="feat-card-body">
        <h3 className="card-name">{h.name}</h3>
        <span className="card-kicker">{subtitleOf(h)}</span>
        {text && <p className="bg-card-desc">{text}</p>}
      </div>
    </article>
  )
}

/* ---------- мир: баннер ---------- */

const hasMap = (h: HomebrewOf<'setting'>) => !!(h.data.map?.image || h.data.map_image || (h.data as { map_image?: string | null }).map_image)

export function WorldBanner({ h, author }: { h: HomebrewOf<'setting'>; author?: boolean }) {
  const stats = worldStats(h)
  const text = excerptOf(h)
  return (
    <article className="hb-world-banner">
      {h.data.image ? <Img className="hb-world-banner-art" src={h.data.image} alt="" loading="lazy" /> : <span className="hb-world-banner-art is-blank" aria-hidden="true" />}
      <div className="hb-world-banner-text">
        <span className="hb-world-banner-kicker">
          Мир{author && h.owner_name ? ` · ${h.owner_name}` : ''}
          {h.data.era ? ` · летоисчисление ${h.data.era}` : ''}
        </span>
        <h3>{h.name}</h3>
        {text && <p>{text}</p>}
        <p className="hb-world-banner-stats">
          {hasMap(h) && (
            <span>
              <MapIcon aria-hidden="true" /> карта
            </span>
          )}
          {stats.length ? stats.map((s) => <span key={s}>{s}</span>) : !hasMap(h) && <span>пока пусто</span>}
        </p>
      </div>
    </article>
  )
}

/* ---------- книга: обложка ---------- */

export function BookCover({ h }: { h: HomebrewOf<'book'> }) {
  const d = h.data
  const n = d.chapter_count ?? d.chapters?.length ?? 0
  return (
    <article className="hb-book-cover">
      <span className="hb-book-cover-art">
        {d.image ? (
          <Img src={imageVariant(d.image, 'medium')} alt="" loading="lazy" />
        ) : (
          <span className="hb-book-cover-blank">
            <b>{h.name}</b>
          </span>
        )}
      </span>
      <b className="hb-book-cover-title">{h.name}</b>
      <small>
        {[d.level_range ? `уровни ${d.level_range}` : null, n ? count(n, ['глава', 'главы', 'глав']) : null, d.setting_name].filter(Boolean).join(' · ')}
      </small>
    </article>
  )
}

/* ---------- плитка: для полосы на главной и профиля ---------- */

/** Плитка как у видео: картинка сверху, название, вид и автор — одинаковая для всех видов */
export function HbTile({ h, author = true }: { h: Homebrew; author?: boolean }) {
  const Icon = KIND_ICON[h.kind]
  return (
    <Link to={`/homebrew/${h.id}`} className={`hb-tile is-${h.kind}`}>
      <span className="hb-tile-art">
        {h.data.image ? <Img src={imageVariant(h.data.image, 'medium')} alt="" loading="lazy" /> : <Icon aria-hidden="true" />}
      </span>
      <b>{h.name}</b>
      <small>
        {KIND_LABEL[h.kind].one}
        {author && h.owner_name ? ` · ${h.owner_name}` : ''}
        {h.likes ? ` · ♥ ${h.likes}` : ''}
      </small>
    </Link>
  )
}

/* ---------- слот: ссылка + меню автора ---------- */

export interface CardActions {
  onPublish?: (h: Homebrew) => void
  onUnpublish?: (h: Homebrew) => void
  onLink?: (h: Homebrew) => void
  onDuplicate?: (h: Homebrew) => void
  onTracker?: (h: Homebrew) => void
  onDelete?: (h: Homebrew) => void
  onTake?: (h: Homebrew) => void
}

/** Запись в сетке: карточка-ссылка, в углу — значок «опубликовано» и меню «⋯» */
export function HbSlot({ h, actions, children }: { h: Homebrew; actions?: CardActions; children?: ReactNode }) {
  return (
    <div className={`ws-slot is-${h.kind}${h.hidden ? ' is-hidden' : ''}`}>
      <Link to={`/homebrew/${h.id}`} className="ws-slot-link" aria-label={h.name}>
        {children ?? <CatalogLikeCard h={h} />}
      </Link>
      <span className="ws-slot-corner">
        {h.is_mine && h.visibility === 'public' && (
          <span className="ws-slot-state" title={h.hidden ? 'Снято модератором' : 'Опубликовано'}>
            <Globe aria-hidden="true" />
            {!!h.likes && (
              <>
                <Heart aria-hidden="true" /> {h.likes}
              </>
            )}
          </span>
        )}
        {h.is_mine && h.visibility === 'link' && (
          <span className="ws-slot-state" title="Открыто по ссылке">
            <Link2 aria-hidden="true" />
          </span>
        )}
        {actions && <ActionsMenu h={h} actions={actions} />}
      </span>
    </div>
  )
}

/** Меню «⋯»: всё, что можно сделать с записью, — списком, без россыпи кнопок */
export function ActionsMenu({ h, actions }: { h: Homebrew; actions: CardActions }) {
  const navigate = useNavigate()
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
  const run = (fn?: (h: Homebrew) => void) => () => {
    setOpen(false)
    fn?.(h)
  }
  const items: { key: string; icon: typeof Pencil; label: string; fn: () => void; danger?: boolean }[] = []
  if (h.is_mine) items.push({ key: 'edit', icon: Pencil, label: 'Править', fn: () => navigate(`/homebrew/${h.id}/edit`) })
  if (actions.onPublish && h.visibility !== 'public') items.push({ key: 'pub', icon: Globe, label: 'Опубликовать', fn: run(actions.onPublish) })
  if (actions.onUnpublish && h.visibility === 'public') items.push({ key: 'unpub', icon: Globe, label: 'Снять с публикации', fn: run(actions.onUnpublish) })
  if (actions.onLink) items.push({ key: 'link', icon: Link2, label: h.visibility === 'private' ? 'Открыть по ссылке' : 'Скопировать ссылку', fn: run(actions.onLink) })
  if (actions.onTracker && h.kind === 'creature') items.push({ key: 'tracker', icon: Swords, label: 'В трекер инициативы', fn: run(actions.onTracker) })
  if (actions.onDuplicate) items.push({ key: 'dup', icon: Copy, label: 'Дублировать', fn: run(actions.onDuplicate) })
  if (actions.onTake) items.push({ key: 'take', icon: Copy, label: 'Забрать себе', fn: run(actions.onTake) })
  if (actions.onDelete) items.push({ key: 'del', icon: Trash2, label: 'Удалить', fn: run(actions.onDelete), danger: true })
  if (!items.length) return null
  return (
    <span className="ws-menu" ref={box}>
      <button type="button" className="ws-menu-btn" aria-haspopup="menu" aria-expanded={open} aria-label="Действия" title="Действия" onClick={() => setOpen((v) => !v)}>
        <MoreHorizontal aria-hidden="true" />
      </button>
      {open && (
        <span className="ws-menu-list" role="menu">
          {items.map(({ key, icon: Icon, label, fn, danger }) => (
            <button key={key} type="button" role="menuitem" className={danger ? 'is-danger' : undefined} onClick={fn}>
              <Icon aria-hidden="true" /> {label}
            </button>
          ))}
        </span>
      )}
    </span>
  )
}

/* ---------- пост ленты ---------- */

/** Что опубликовано — словом для шапки поста: «новый монстр», «новый мир» */
const POST_WHAT: Record<HomebrewKind, string> = Object.fromEntries(
  (Object.keys(KIND_LABEL) as HomebrewKind[]).map((k) => [k, KIND_LABEL[k].new.toLowerCase()]),
) as Record<HomebrewKind, string>

/**
 * Пост ленты: кто, что и когда, подпись автора, запись в своём виде (мир — баннер, монстр —
 * карточка бестиария с описанием рядом), внизу — «нравится» и «забрать себе».
 */
export function FeedPost({ h, actions }: { h: Homebrew; actions?: CardActions }) {
  const wide = h.kind === 'setting'
  const text = excerptOf(h)
  return (
    <article className={`hb-post is-${h.kind}`}>
      <header className="hb-post-head">
        <UserLink nickname={h.owner_nickname} className="hb-post-author">
          {h.owner_avatar ? <Img className="hb-post-ava" src={imageVariant(h.owner_avatar, 'low')} alt="" /> : <span className="hb-post-ava is-blank" aria-hidden="true" />}
          <b>{h.owner_name}</b>
        </UserLink>
        <span className="hb-post-what">
          {POST_WHAT[h.kind]} · {ago(h.published_at ?? h.created_at)}
        </span>
        {actions && <ActionsMenu h={h} actions={actions} />}
      </header>
      {h.summary && <p className="hb-post-summary">{h.summary}</p>}
      <Link to={`/homebrew/${h.id}`} className={`hb-post-body${wide ? ' is-wide' : ''}`}>
        {wide ? (
          <WorldBanner h={h as HomebrewOf<'setting'>} />
        ) : (
          <>
            <span className="hb-post-card">
              <CatalogLikeCard h={h} />
            </span>
            {h.kind !== 'spell' && h.kind !== 'feat' && (
              <span className="hb-post-text">
                <b>{h.name}</b>
                <small>{subtitleOf(h)}</small>
                {text && <span>{text}</span>}
              </span>
            )}
          </>
        )}
      </Link>
      {!!h.tags?.length && (
        <p className="hb-post-tags">
          {h.tags.map((t) => (
            <Link key={t} to={`/homebrew?tab=community&tag=${encodeURIComponent(t)}`}>
              #{t}
            </Link>
          ))}
        </p>
      )}
      <footer className="hb-post-foot">
        <LikeButton h={h} />
        {actions?.onTake && !h.is_mine && (
          <button type="button" className="hb-post-act" onClick={() => actions.onTake?.(h)}>
            <Copy aria-hidden="true" /> Забрать себе
          </button>
        )}
        {actions?.onTracker && h.kind === 'creature' && (
          <button type="button" className="hb-post-act" onClick={() => actions.onTracker?.(h)}>
            <Swords aria-hidden="true" /> В трекер
          </button>
        )}
        <Link to={`/homebrew/${h.id}`} className="hb-post-act is-open">
          Открыть
        </Link>
      </footer>
    </article>
  )
}
