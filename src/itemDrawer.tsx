/**
 * Магический предмет в правой панели (оболочка — src/sidePanel/SidePanel.tsx): арт на свечении редкости,
 * тип, настройка, описание и ссылка на полную страницу. Открывается, например, из снаряжения существа.
 */
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Gem, Link2, Scale } from 'lucide-react'
import type { Item } from './api'
import { realImage } from './api'
import { formatWeight } from './equipment'
import { ItemArt } from './pages/details/ItemDetail'
import { rarityKeyOf, useOne } from './pages/details/hooks'
import { useSidePanel } from './sidePanel/SidePanel'
import { RichText } from './terms/terms'

/** Открыть магический предмет в правой панели вместо перехода на его страницу */
export function useItemDrawer(): { open: (id: string) => void; close: () => void } {
  const panel = useSidePanel()
  return useMemo(() => ({ open: (id: string) => panel.open('item', id), close: panel.close }), [panel])
}

export function ItemDrawerBody({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: it, error } = useOne<Item>('items', id)
  if (error) return <p className="status-line is-error">Предмет не найден: {error}</p>
  if (!it) return <p className="status-line">Открываем сокровищницу…</p>
  const weight = formatWeight(it.weight)
  return (
    <div className="eq-drawer-scroll item-drawer" data-rarity={rarityKeyOf(it.rarity)}>
      <header className="item-drawer-hero">
        <ItemArt src={realImage(it.item_image_gallery)} alt={it.item_name} />
        <span className="setting-kicker">{[it.item_type, it.rarity].filter(Boolean).join(' · ') || 'магический предмет'}</span>
        <h2 className="eq-drawer-title gold-text">{it.item_name}</h2>
      </header>

      <div className="card-chips eq-drawer-chips">
        {it.attunement_required && (
          <span className="chip">
            <Link2 aria-hidden="true" /> требует настройки
          </span>
        )}
        {weight && (
          <span className="chip">
            <Scale aria-hidden="true" /> {weight}
          </span>
        )}
        {it.rarity && (
          <span className="chip">
            <Gem aria-hidden="true" /> {it.rarity}
          </span>
        )}
      </div>

      {it.description && (
        <section className="eq-drawer-section">
          <h3 className="detail-subtitle gold-text">Описание</h3>
          <RichText text={it.description} />
        </section>
      )}

      <Link to={`/items/${it.id}`} className="eq-drawer-full" onClick={onClose}>
        открыть полную страницу <ArrowUpRight aria-hidden="true" />
      </Link>
    </div>
  )
}
