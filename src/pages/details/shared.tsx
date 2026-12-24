/**
 * Детали справочника: общие части — текст с разметкой, плашки, рамка страницы и рамка записи сообщества.
 */
import { isValidElement, useState } from 'react'
import { ReviewsPanel } from '../../reviews/Reviews'
import type { ReviewEntity } from '../../reviews/api'
import type { CSSProperties, MouseEvent as ReactMouseEvent, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ChevronRight,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type {
  CreatureTrait,
} from '../../api'
import { Corners } from '../../ornaments'
import { RichText, highlightTerms, useTermIndex } from '../../terms/terms'
import { useAppShell } from '../../shell'
import { Img } from '../../media'
import { useListHref, useOriginBack } from './hooks'
import { FavoriteStar, type FavoriteTarget } from '../../favorites/FavoriteStar'
import { useRecordRecent } from '../../recent/store'

/** Лёгкая разметка описаний: абзацы + **жирный** / ***жирный*** + ссылки на термины */
export function Rich({ text }: { text: string | null | undefined }) {
  return <RichText text={text} />
}

export function Chip({ icon, children }: { icon: LucideIcon | ReactNode; children: ReactNode }) {
  // lucide-иконки — forwardRef-объекты (typeof === 'object'), поэтому различаем
  // готовый элемент и компонент через isValidElement, иначе объект уходит в дети
  // и React падает: «Objects are not valid as a React child».
  const Icon = icon as LucideIcon
  return (
    <span className="chip">
      {isValidElement(icon) ? icon : <Icon aria-hidden="true" />}
      {children}
    </span>
  )
}

/**
 * Страница справочника для записи сообщества (homebrew): та же вёрстка, но своя «назад», без редакций
 * и звёздочки, своё обсуждение (без оценок); after — разделы, которых у записи справочника нет.
 */
export interface DetailFrame {
  back: ReactNode
  reviews: ReactNode
  after?: ReactNode
}

/** «Назад» в раздел — с теми же фильтрами и сортировкой */
/**
 * «Назад»: в каталог `base` (с его фильтрами) или, если пришли щелчком с другой страницы сайта, — к ней.
 * `to` — свой адрес по умолчанию вместо каталога (подраса → её раса).
 */
export function ListBackLink({ base, to, className = 'back-link', children }: { base: string; to?: string; className?: string; children: ReactNode }) {
  const listHref = useListHref(base)
  const origin = useOriginBack(to ?? base)
  if (origin) {
    return (
      <Link to={origin.backTo} className={className} onClick={origin.onClick}>
        <ArrowLeft aria-hidden="true" /> {origin.backLabel}
      </Link>
    )
  }
  return (
    <Link to={to ?? listHref} className={className}>
      {children}
    </Link>
  )
}

export function DetailShell({
  backTo,
  backLabel,
  onBackClick,
  kicker,
  title,
  image,
  heroHex,
  heroHexName,
  imageIcon: ImageIcon,
  badge,
  chips,
  rarity,
  cornerGlow,
  plateOverlay,
  backdrop,
  heroDeco,
  bareCover,
  coverArt,
  omitCover,
  heroNames,
  reviews,
  edition,
  favorite,
  frame,
  children,
}: {
  backTo: string
  backLabel: string
  /** перехват клика по «назад» — например, чтобы уйти с view-transition-морфом */
  onBackClick?: (e: ReactMouseEvent<HTMLAnchorElement>) => void
  kicker: string | null
  title: string
  image: string | null
  /** если задан — обложка рисуется шестиугольником (как сота), а не плашкой */
  heroHex?: string | null
  /** view-transition-name на обложке-шестиугольнике (морф из/в соту) */
  heroHexName?: string
  imageIcon: LucideIcon
  badge?: ReactNode
  chips: ReactNode
  /** ключ редкости — если задан, за артом предмета светится её цвет */
  rarity?: string
  /** серое свечение от углов плашки — для сущностей без редкости (снаряжение) */
  cornerGlow?: boolean
  /** оверлей поверх арта плашки (напр. превью вложенного содержимого в углу) */
  plateOverlay?: ReactNode
  /** декор за обложкой (напр. силуэт кости хитов у класса) */
  backdrop?: ReactNode
  /** водяной знак / декор панели героя (школа заклинания и т.п.) */
  heroDeco?: ReactNode
  /** обложка без бежевой пергаментной рамки (иконка школы и т.п.) */
  bareCover?: boolean
  /** своя обложка вместо картинки (значок заклинания) */
  coverArt?: ReactNode
  /** скрыть слот обложки целиком (заклинания без арта) */
  omitCover?: boolean
  /** общие view-transition-name для морфа из карточки каталога (арт + заголовок) */
  heroNames?: { img?: string; title?: string }
  /** оценки и обсуждение под записью */
  reviews?: { entity: ReviewEntity; id: string }
  /** переключатель редакции записи — справа от «назад» */
  edition?: ReactNode
  /** звёздочка «в избранное» — справа от «назад» */
  favorite?: FavoriteTarget
  /** запись сообщества в облике страницы справочника */
  frame?: DetailFrame
  children: ReactNode
}) {
  const [broken, setBroken] = useState(false)
  // пришли щелчком с другой страницы сайта — «назад» к ней, а не в каталог (useOriginBack)
  const origin = useOriginBack(backTo)
  const back = origin && backTo.split('?')[0] !== origin.backTo.split('?')[0] ? origin : null
  return (
    <section className="book-page">
      {frame ? (
        frame.back
      ) : (
        <DetailTopline edition={edition} favorite={favorite}>
          <Link to={back?.backTo ?? backTo} className="back-link" onClick={back?.onClick ?? onBackClick}>
            <ArrowLeft aria-hidden="true" /> {back?.backLabel ?? backLabel}
          </Link>
        </DetailTopline>
      )}
      <div className={`book-hero${heroDeco ? ' book-hero--deco' : ''}`}>
        {heroDeco}
        <Corners size={40} />
        {!omitCover && heroHex !== undefined ? (
          <div className="detail-hex">
            {heroHex && !broken ? (
              <Img
                className="detail-hex-cover"
                src={heroHex}
                alt={title}
                full
                style={heroHexName ? ({ viewTransitionName: heroHexName } as CSSProperties) : undefined}
                onError={() => setBroken(true)}
              />
            ) : (
              <span className="detail-hex-fallback"><ImageIcon aria-hidden="true" /></span>
            )}
          </div>
        ) : null}
        {!omitCover && heroHex === undefined ? (
          <div
            className={
              bareCover
                ? 'detail-school-cover'
                : [
                    'book-cover detail-plate',
                    rarity ? 'detail-plate--glow' : '',
                    !rarity && cornerGlow ? 'detail-plate--corner-glow' : '',
                  ].filter(Boolean).join(' ')
            }
            data-rarity={!bareCover && rarity ? rarity : undefined}
          >
            {backdrop}
            {coverArt ? (
              coverArt
            ) : image && !broken ? (
              <Img
                src={image}
                alt={title}
                full
                style={heroNames?.img ? ({ viewTransitionName: heroNames.img } as CSSProperties) : undefined}
                onError={() => setBroken(true)}
              />
            ) : (
              <ImageIcon className="detail-plate-fallback" aria-hidden="true" />
            )}
            {!bareCover && plateOverlay}
          </div>
        ) : null}
        <div className="book-meta">
          {kicker && <span className="setting-kicker">{kicker}</span>}
          <div className="detail-title-row">
            {badge}
            <h1
              className="book-title gold-text"
              style={heroNames?.title ? ({ viewTransitionName: heroNames.title } as CSSProperties) : undefined}
            >
              {title}
            </h1>
          </div>
          <div className="card-chips" style={{ marginTop: 14 }}>{chips}</div>
        </div>
      </div>
      <div className="book-hero-gap" aria-hidden="true" />
      {children}
      {frame?.after}
      {frame ? frame.reviews : reviews && <ReviewsPanel entity={reviews.entity} id={reviews.id} />}
    </section>
  )
}

/**
 * Строка над героем: «назад» слева, звёздочка избранного и переключатель редакции справа.
 * Запись со звёздочкой — это страница записи справочника: она же попадает в «Недавно открытое».
 */
export function DetailTopline({ edition, favorite, children }: { edition?: ReactNode; favorite?: FavoriteTarget; children: ReactNode }) {
  useRecordRecent(favorite)
  if (!edition && !favorite) return <>{children}</>
  return (
    <div className="detail-topline">
      {children}
      <span className="detail-topline-end">
        {favorite && <FavoriteStar target={favorite} />}
        {edition}
      </span>
    </div>
  )
}

export function HexBadge({ value, label }: { value: string; label: string }) {
  return (
    <span className="hex-badge" title={label}>
      <span className="hex-badge-inner">
        <b>{value}</b>
        <i>{label}</i>
      </span>
    </span>
  )
}

export function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="detail-section">
      <h2 className="detail-subtitle gold-text">{title}</h2>
      {children}
    </section>
  )
}

/** Раздел, свёрнутый до заголовка; раскрывается кликом по нему. */
export function FoldSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="detail-section detail-fold">
      <summary className="detail-subtitle gold-text">
        <ChevronRight className="detail-fold-chevron" aria-hidden="true" />
        {title}
      </summary>
      {children}
    </details>
  )
}

/** Пара «метка — значение» для строк статблока */
export function StatRow({ label, value }: { label: string; value: ReactNode }) {
  if (value == null || value === '') return null
  return (
    <div className="stat-row">
      <span className="stat-row-label">{label}</span>
      <span className="stat-row-value">{value}</span>
    </div>
  )
}

/** Список черт/действий существа: пары «название — описание» */
export function Traits({ list }: { list: CreatureTrait[] | null | undefined }) {
  const index = useTermIndex()
  if (!list || list.length === 0) return null
  return (
    <div className="trait-list">
      {list.map((t, i) => {
        const name = (t.name ?? t.title ?? Object.values(t)[0] ?? '') as string
        const desc = (t.description ?? t.desc ?? Object.values(t)[1] ?? '') as string
        return (
          <div key={i} className="trait">
            {name && t.kind !== 'bullet' && t.kind !== 'text' && <b>{name}. </b>}
            {highlightTerms(desc, index, `trait-${i}-`)}
          </div>
        )
      })}
    </div>
  )
}

/** На телефоне раздел свёрнут до заголовка, на десктопе это обычная секция. */
export function MobileFold({ title, children }: { title: string; children: ReactNode }) {
  const { app } = useAppShell()
  if (!app) return <DetailSection title={title}>{children}</DetailSection>
  return (
    <details className="mobile-fold">
      <summary className="mobile-fold-head">{title}</summary>
      {children}
    </details>
  )
}
