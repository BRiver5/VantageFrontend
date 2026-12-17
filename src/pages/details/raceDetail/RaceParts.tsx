/**
 * Части страницы расы и подрасы: портрет в шапке, карточка подрасы, плитка факта.
 */
import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Eye, Footprints, VenetianMask } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { isFramedArt, originImage } from '../../../api'
import type { Race, Subrace } from '../../../api'
import { TermDesc } from '../../../terms/terms'
import { RaceBoosts, boostInfo } from '../../../raceBoosts'
import { Img } from '../../../media'
import { Chip } from '../shared'

export function RaceDetailPortrait({ src, alt }: { src: string | null; alt: string }) {
  const [broken, setBroken] = useState(false)
  const framed = isFramedArt(src)
  return (
    <div className={`class-detail-portrait race-detail-portrait${framed ? ' is-framed' : ''}`}>
      {src && !broken ? (
        <Img src={src} alt={alt} full style={{ viewTransitionName: 'class-hero-img' } as CSSProperties} onError={() => setBroken(true)} />
      ) : (
        <VenetianMask className="class-detail-fallback" aria-hidden="true" />
      )}
    </div>
  )
}

/**
 * Карточка подрасы: фигура в полный рост в золотом ореоле, под ней — плашка
 * с названием, прибавками и началом описания. Без арта подрасы — арт расы.
 */
export function SubraceCard({ sr, parent, href }: { sr: Subrace; parent: Race | null; href?: string }) {
  const [broken, setBroken] = useState(false)
  const art = originImage(parent, sr)
  const framed = isFramedArt(art)
  const speed = sr.speed_bonus > 0 ? `+${sr.speed_bonus} фт.` : sr.speed != null && sr.speed !== parent?.speed ? `${sr.speed} фт.` : null
  const body = (
    <>
      <div className={`subrace-card-visual${framed ? ' is-framed' : ''}`}>
        <span className="subrace-card-aura" aria-hidden="true" />
        <span className="subrace-card-ring" aria-hidden="true" />
        {art && !broken ? (
          <Img src={art} alt={sr.subrace_name} loading="lazy" onError={() => setBroken(true)} />
        ) : (
          <VenetianMask className="subrace-card-fallback" aria-hidden="true" />
        )}
      </div>
      <div className="subrace-card-panel">
        <h3 className="subrace-card-name">{sr.subrace_name}</h3>
        <RaceBoosts info={boostInfo(sr)} />
        {(sr.darkvision_override != null || speed) && (
          <div className="card-chips subrace-card-chips">
            {speed && <Chip icon={Footprints}>скорость {speed}</Chip>}
            {sr.darkvision_override != null && <Chip icon={Eye}>тьма {sr.darkvision_override} фт.</Chip>}
          </div>
        )}
        <TermDesc text={sr.traits ?? sr.description} className="card-desc subrace-card-desc" />
        {href && (
          <span className="subrace-card-go">
            подробнее <ArrowRight aria-hidden="true" />
          </span>
        )}
      </div>
    </>
  )
  return href ? (
    <Link to={href} className="subrace-card">
      {body}
    </Link>
  ) : (
    <div className="subrace-card">{body}</div>
  )
}

/** Прибавки характеристик расы — золотые жетоны «ЛОВ +2» */
/** Плитка факта о расе: гекс с иконкой, подпись и значение */
export function RaceFact({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string | null }) {
  if (!value) return null
  return (
    <div className="race-fact">
      <span className="race-fact-icon">
        <Icon aria-hidden="true" />
      </span>
      <span className="race-fact-body">
        <i>{label}</i>
        <b>{value}</b>
      </span>
    </div>
  )
}
