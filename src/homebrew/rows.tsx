/**
 * Записи сообщества строками во всю ширину — так их показывают лента, разделы и профиль.
 * У каждого вида своя строка: подкласс — иконка класса и знамя, мир — низкий баннер, монстр,
 * заклинание, предмет, раса, черта, предыстория и книга — полоса с названием и таблица характеристик.
 */
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, BookmarkCheck, Copy, Pin, Swords } from 'lucide-react'
import type { Homebrew, HomebrewOf } from '../api'
import { imageVariant } from '../api/media'
import { toggleFavorite, useIsFavorite } from '../favorites/store'
import { Img } from '../media'
import { spellSchoolIcon } from '../spellSchools'
import { UserLink } from '../users/UserLink'
import { ActionsMenu, type CardActions } from './browse'
import { ago, count, excerptOf, worldStats } from './browseText'
import { ClassFlag, subclassCasts, useClassIndex } from './ClassBanner'
import { KIND_ICON, KIND_SHORT } from './kinds'
import { SIZE_LABEL, crLabel, skillLabel } from './model'
import { LikeButton } from './publish'

export interface RowOptions {
  actions?: CardActions
  /** показывать автора (в ленте — да, в профиле — нет) */
  author?: boolean
  /** запись на витрине профиля */
  pinned?: boolean
  /** рядом с записью — своё (булавка в режиме оформления профиля) */
  extra?: ReactNode
}

const href = (h: Homebrew) => `/homebrew/${h.id}`

export function HbRow({ h, ...o }: { h: Homebrew } & RowOptions) {
  switch (h.kind) {
    case 'subclass':
      return <SubclassRow h={h} {...o} />
    case 'setting':
      return <WorldRow h={h} {...o} />
    default:
      return <StatRow h={h} {...o} />
  }
}

export function HbRows({
  items,
  ...o
}: { items: Homebrew[] } & Omit<RowOptions, 'pinned' | 'extra'> & { extraFor?: (h: Homebrew) => ReactNode; pinnedIds?: Set<string> }) {
  const { extraFor, pinnedIds, ...rest } = o
  return (
    <ol className="rows">
      {items.map((h) => (
        <li key={h.id}>
          <HbRow h={h} {...rest} pinned={pinnedIds?.has(h.id)} extra={extraFor?.(h)} />
        </li>
      ))}
    </ol>
  )
}

/* ---------- общее: «Сохранить» и низ строки ---------- */

export function SaveButton({ h }: { h: Homebrew }) {
  const on = useIsFavorite('homebrew', h.id)
  return (
    <button
      type="button"
      className={`row-save${on ? ' is-on' : ''}`}
      aria-pressed={on}
      onClick={(e) => {
        e.preventDefault()
        void toggleFavorite('homebrew', h.id, { title: h.name.slice(0, 200), subtitle: KIND_SHORT[h.kind], image: h.data.image ?? null })
      }}
    >
      {on ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
      {on ? 'Сохранено' : 'Сохранить'}
    </button>
  )
}

function RowFoot({ h, actions, author }: { h: Homebrew } & RowOptions) {
  return (
    <footer className="row-foot">
      {author && (
        <UserLink nickname={h.owner_nickname} className="row-by">
          {h.owner_avatar ? <Img src={imageVariant(h.owner_avatar, 'low')} alt="" /> : <span className="is-blank" aria-hidden="true" />}
          {h.owner_name}
        </UserLink>
      )}
      <time dateTime={h.published_at ?? h.created_at}>{ago(h.published_at ?? h.created_at)}</time>
      <span className="row-acts">
        <LikeButton h={h} compact />
        {actions?.onTake && !h.is_mine && (
          <button type="button" onClick={() => actions.onTake?.(h)}>
            <Copy aria-hidden="true" /> Забрать себе
          </button>
        )}
        {actions?.onTracker && h.kind === 'creature' && (
          <button type="button" onClick={() => actions.onTracker?.(h)}>
            <Swords aria-hidden="true" /> В трекер
          </button>
        )}
        {actions && h.is_mine && <ActionsMenu h={h} actions={actions} />}
      </span>
    </footer>
  )
}

function RowHead({ h, sub, extra, pinned }: { h: Homebrew; sub: ReactNode } & RowOptions) {
  return (
    <header className="row-head">
      <Link to={href(h)} className="row-name">
        {pinned && <Pin className="row-pinned" aria-label="На витрине" />}
        <span className="row-name-t">{h.name}</span>
      </Link>
      <span className="row-kind">{sub}</span>
      <span className="row-head-end">
        {extra}
        {h.visibility === 'public' && <SaveButton h={h} />}
      </span>
    </header>
  )
}

/* ---------- подкласс: иконка класса и знамя ---------- */

function SubclassRow({ h, ...o }: { h: HomebrewOf<'subclass'> } & RowOptions) {
  const d = h.data
  const cls = useClassIndex().of(d)
  const caster = subclassCasts(d, cls)
  const art = d.image || cls?.image || null
  const parent = d.parent_class_name || cls?.name || 'Подкласс'
  const features = d.feature_list ?? d.features?.map((f) => ({ level: f.level, name: f.name })) ?? []
  return (
    <article className={`row row--flag ${caster ? 'is-caster' : 'is-martial'}`}>
      <Link to={href(h)} className="fl-medal" aria-hidden="true" tabIndex={-1}>
        {art ? <Img src={imageVariant(art, 'medium')} alt="" loading="lazy" /> : <span className="is-blank">{parent.charAt(0)}</span>}
      </Link>
      <RowHead h={h} {...o} sub={`${parent} · с ${d.level_available} уровня · ${caster ? 'заклинатель' : 'без заклинаний'}`} />
      <ClassFlag caster={caster}>
        {features.slice(0, 5).map((f) => (
          <span key={`${f.level}-${f.name}`}>
            <b>{f.level}</b> {f.name}
          </span>
        ))}
      </ClassFlag>
      <RowFoot h={h} {...o} />
    </article>
  )
}

/* ---------- мир: низкий баннер на всю ширину ---------- */

function WorldRow({ h, ...o }: { h: HomebrewOf<'setting'> } & RowOptions) {
  const text = h.summary?.trim() || excerptOf(h)
  const stats = worldStats(h)
  const map = !!(h.data.map?.image || h.data.map_image)
  return (
    <article className="row row--world">
      {h.data.image ? (
        <Img className="row-world-art" src={h.data.image} alt="" loading="lazy" />
      ) : (
        <span className="row-world-art is-blank" aria-hidden="true" />
      )}
      <RowHead h={h} {...o} sub={['Мир', h.data.era ? `летоисчисление ${h.data.era}` : null].filter(Boolean).join(' · ')} />
      {text && <p className="row-text">{text}</p>}
      {(stats.length > 0 || map) && <p className="row-world-stats">{[map ? 'карта' : null, ...stats].filter(Boolean).join(' · ')}</p>}
      <RowFoot h={h} {...o} />
    </article>
  )
}

/* ---------- остальное: полоса с названием и характеристики ---------- */

type Attr = [string, ReactNode]

function attrsOf(h: Homebrew): Attr[] {
  const out: (Attr | null)[] = []
  const has = (v: unknown) => v !== null && v !== undefined && v !== ''
  switch (h.kind) {
    case 'creature': {
      const d = h.data
      out.push(
        ['Тип', [SIZE_LABEL[d.size] ?? d.size, d.creature_type].filter(Boolean).join(' ') || null],
        ['Опасность', `ПО ${crLabel(d.challenge_rating)}`],
        has(d.ac) ? ['КД', d.ac] : null,
        has(d.hp) ? ['Хиты', d.hp] : null,
        has(d.speed) ? ['Скорость', `${d.speed} фт.`] : null,
      )
      break
    }
    case 'spell': {
      const d = h.data
      out.push(
        ['Круг', d.spell_level === 0 ? 'заговор' : `${d.spell_level}`],
        has(d.school) ? ['Школа', d.school] : null,
        has(d.casting_time) ? ['Время', d.casting_time] : null,
        has(d.range) ? ['Дистанция', d.range] : null,
        d.concentration || d.ritual ? ['Особо', [d.concentration ? 'концентрация' : null, d.ritual ? 'ритуал' : null].filter(Boolean).join(', ')] : null,
      )
      break
    }
    case 'item': {
      const d = h.data
      out.push(has(d.item_type) ? ['Тип', d.item_type] : null, has(d.rarity) ? ['Редкость', d.rarity] : null, [
        'Настройка',
        d.attunement_required ? 'нужна' : 'нет',
      ])
      break
    }
    case 'race': {
      const d = h.data
      out.push(['Размер', SIZE_LABEL[d.size] ?? d.size], ['Скорость', `${d.speed} фт.`], d.darkvision ? ['Тёмное зрение', `${d.darkvision} фт.`] : null)
      break
    }
    case 'feat': {
      const d = h.data
      out.push(['Вид', d.category === 'origin' ? 'происхождения' : 'общая'], has(d.prerequisite) ? ['Условие', d.prerequisite] : null)
      break
    }
    case 'background': {
      const d = h.data
      out.push(
        d.skill_proficiencies?.length ? ['Навыки', d.skill_proficiencies.map(skillLabel).join(', ')] : null,
        has(d.feature_name) ? ['Умение', d.feature_name] : null,
      )
      break
    }
    case 'book': {
      const d = h.data
      const n = d.chapter_count ?? d.chapters?.length ?? 0
      out.push(
        has(d.level_range) ? ['Уровни', d.level_range] : null,
        n ? ['Главы', count(n, ['глава', 'главы', 'глав'])] : null,
        has(d.setting_name) ? ['Мир', d.setting_name] : null,
      )
      break
    }
  }
  return out.filter((a): a is Attr => !!a && has(a[1]))
}

function StatRow({ h, ...o }: { h: Homebrew } & RowOptions) {
  const Icon = KIND_ICON[h.kind]
  const school = h.kind === 'spell' ? spellSchoolIcon(h.data.school) : null
  const text = h.summary?.trim() || excerptOf(h)
  const attrs = attrsOf(h)
  return (
    <article className={`row row--stat is-${h.kind}`}>
      <Link to={href(h)} className="row-pic" aria-hidden="true" tabIndex={-1}>
        {h.data.image ? (
          <Img src={imageVariant(h.data.image, 'medium')} alt="" loading="lazy" />
        ) : school ? (
          <img className="row-pic-school" src={school} alt="" />
        ) : (
          <Icon className="row-pic-glyph" />
        )}
      </Link>
      <RowHead h={h} {...o} sub={KIND_SHORT[h.kind]} />
      <div className="row-cols">
        {attrs.length > 0 && (
          <dl className="row-attrs">
            {attrs.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}
        {text && <p className="row-text">{text}</p>}
      </div>
      <RowFoot h={h} {...o} />
    </article>
  )
}
