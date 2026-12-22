/**
 * Существо: снаряжение — что оно носит и что с него можно снять. Ниже — предметы, упомянутые в описании.
 */
import { Backpack, BookOpen, Gem, Package, Shield, Sword } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { CreatureGear } from '../api'
import { RARITY_COLOR, rarityKeyOf } from '../pages/catalog/rarity'
import { BoardCard } from './BoardParts'

const KIND_ICON: Record<string, LucideIcon> = { weapon: Sword, armor: Shield, magic: Gem, mention: BookOpen }

/** Ссылка ведёт на наш каталог, только если это его путь; ссылки dnd.su старых импортов — просто текст. */
const OWN_LINK = /^\/(items|equipment)\/[0-9a-f-]{36}$/

function GearRow({ g }: { g: CreatureGear }) {
  const Icon = KIND_ICON[g.kind ?? ''] ?? Package
  const color = g.rarity ? RARITY_COLOR[rarityKeyOf(g.rarity)] : undefined
  const name = g.link && OWN_LINK.test(g.link) ? <Link to={g.link}>{g.name}</Link> : <span>{g.name}</span>
  return (
    <li className="beast-gear-row" style={color ? ({ '--rarity': color } as React.CSSProperties) : undefined}>
      <Icon className="beast-gear-icon" aria-hidden="true" />
      <span className="beast-gear-name">
        {name}
        {g.count && <i className="beast-gear-count">×{g.count}</i>}
      </span>
      {g.rarity && <span className="beast-gear-rarity">{g.rarity}</span>}
    </li>
  )
}

export function GearCard({ gear }: { gear: CreatureGear[] | null | undefined }) {
  const own = (gear ?? []).filter((g) => g.kind !== 'mention')
  const lore = (gear ?? []).filter((g) => g.kind === 'mention')
  if (!own.length && !lore.length) return null
  return (
    <BoardCard title={own.length ? 'Снаряжение' : 'Упоминается'} icon={own.length ? Backpack : BookOpen} className="beast-card--gear">
      {own.length > 0 && (
        <ul className="beast-gear">
          {own.map((g) => (
            <GearRow key={g.link ?? g.name} g={g} />
          ))}
        </ul>
      )}
      {own.length > 0 && lore.length > 0 && (
        <h3 className="beast-card-title beast-card-title--sub">
          <BookOpen aria-hidden="true" /> Упоминается
        </h3>
      )}
      {lore.length > 0 && (
        <ul className="beast-gear beast-gear--lore">
          {lore.map((g) => (
            <GearRow key={g.link ?? g.name} g={g} />
          ))}
        </ul>
      )}
    </BoardCard>
  )
}
