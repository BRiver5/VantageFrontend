/**
 * Существо: снаряжение — что оно носит и что с него можно снять. Ряд предметов: арт на свечении
 * цвета редкости и подпись. Ниже — предметы, упомянутые в описании.
 */
import { useEffect, useState } from 'react'
import { Backpack, BookOpen, Gem, Package, Shield, Sword } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { CreatureGear } from '../api'
import { getOne } from '../api/catalog'
import { realImage } from '../api/media'
import { Img } from '../media'
import { rarityKeyOf } from '../pages/catalog/rarity'
import { BoardCard } from './BoardParts'
import { useSidePanel } from '../sidePanel/SidePanel'

const KIND_ICON: Record<string, LucideIcon> = { weapon: Sword, armor: Shield, magic: Gem, mention: BookOpen }

/** Ссылка ведёт на наш каталог, только если это его путь; ссылки dnd.su старых импортов — просто текст. */
const OWN_LINK = /^\/(items|equipment)\/([0-9a-f-]{36})$/

type Art = { item_image_gallery?: string[] | null; equipment_image_gallery?: string[] | null }

/** Картинки предметов по ссылкам снаряжения: link → url. */
function useGearArt(gear: CreatureGear[]): Record<string, string | null> {
  const [art, setArt] = useState<Record<string, string | null>>({})
  const links = gear.map((g) => g.link ?? '').filter((l) => OWN_LINK.test(l))
  const key = links.join('|')
  useEffect(() => {
    let alive = true
    void Promise.all(
      key
        .split('|')
        .filter(Boolean)
        .map(async (link) => {
          const [, resource, id] = OWN_LINK.exec(link)!
          try {
            const d = await getOne<Art>(resource, id)
            return [link, realImage(d.item_image_gallery ?? d.equipment_image_gallery)] as const
          } catch {
            return [link, null] as const
          }
        }),
    ).then((pairs) => alive && setArt(Object.fromEntries(pairs)))
    return () => {
      alive = false
    }
  }, [key])
  return art
}

function GearTile({ g, src }: { g: CreatureGear; src: string | null | undefined }) {
  const [broken, setBroken] = useState(false)
  const panel = useSidePanel()
  const Icon = KIND_ICON[g.kind ?? ''] ?? Package
  const own = !!g.link && OWN_LINK.test(g.link)
  const body = (
    <>
      <span className="beast-gear-art">
        <span className="beast-gear-glow" aria-hidden="true" />
        {src && !broken ? <Img src={src} alt="" sizeHint={96} onError={() => setBroken(true)} /> : <Icon className="beast-gear-fallback" aria-hidden="true" />}
        {g.count && <b className="beast-gear-count">×{g.count}</b>}
      </span>
      <span className="beast-gear-name">{g.name}</span>
    </>
  )
  const props = {
    className: 'beast-gear-tile',
    'data-rarity': g.rarity ? rarityKeyOf(g.rarity) : 'mundane',
    title: [g.name, g.rarity, g.kind === 'mention' ? 'упоминается в описании' : null].filter(Boolean).join(' · '),
  }
  // щелчок открывает предмет в правой панели, не уводя со страницы существа; с модификатором — как ссылка
  const onClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const [, resource, id] = OWN_LINK.exec(g.link!)!
    e.preventDefault()
    panel.open(resource === 'items' ? 'item' : 'equipment', id)
  }
  return own ? (
    <Link to={g.link!} {...props} onClick={onClick}>
      {body}
    </Link>
  ) : (
    <span {...props}>{body}</span>
  )
}

export function GearCard({ gear }: { gear: CreatureGear[] | null | undefined }) {
  const all = gear ?? []
  const art = useGearArt(all)
  const own = all.filter((g) => g.kind !== 'mention')
  const lore = all.filter((g) => g.kind === 'mention')
  if (!own.length && !lore.length) return null
  const tile = (g: CreatureGear) => <GearTile key={g.link ?? g.name} g={g} src={g.link ? art[g.link] : null} />
  // одна строка с прокруткой вбок: снаряжение, затем через разделитель — упомянутое в описании
  return (
    <BoardCard title={own.length ? 'Снаряжение' : 'Упоминается'} icon={own.length ? Backpack : BookOpen} wide={all.length > 3} className="beast-card--gear">
      <div className="beast-gear">
        {own.map(tile)}
        {own.length > 0 && lore.length > 0 && (
          <span className="beast-gear-split" title="Упоминается в описании">
            <BookOpen aria-hidden="true" />
          </span>
        )}
        {lore.map(tile)}
      </div>
    </BoardCard>
  )
}
