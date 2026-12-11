/**
 * Плитка ассета: картинка (в каталоге — с подписью), выбранный — золотая рамка, в россыпи — зелёный ромб,
 * в избранном — звезда (в каталоге её можно нажать). Клик — выбрать, Ctrl+клик — в россыпь, перетащить — на карту.
 */
import { Star } from 'lucide-react'
import { assetThumb, assetTitle } from '../maps/assets'
import { SCENE_ASSET_MIME, type Pick } from './pick'

export const pickTitle = (p: Pick) => (p.from === 'biome' ? p.asset.title.ru || p.asset.title.en || p.key.split('/').pop() || p.key : assetTitle(p.asset))
export const pickThumb = (p: Pick) => (p.from === 'biome' ? p.asset.urls.medium || p.asset.urls.original : assetThumb(p.asset))
export const pickNote = (p: Pick) => (p.from === 'biome' ? 'Биом' : p.asset.category)
/** размер в клетках (footprint), если известен */
export const pickCells = (p: Pick): { w: number; h: number } | null => {
  const f = p.asset.footprint
  return f && f.w_cells > 0 && f.h_cells > 0 ? { w: f.w_cells, h: f.h_cells } : null
}
const cellsText = (c: { w: number; h: number }) => `${+c.w.toFixed(1)}×${+c.h.toFixed(1)}`
/** в каталоге картинка тем крупнее, чем больше предмет: 1 клетка — 55% плитки, 8 и больше — вся */
const fitOf = (c: { w: number; h: number } | null) => (c ? Math.min(1, Math.max(0.5, 0.55 + 0.15 * Math.log2(Math.max(c.w, c.h)))) : 1)

type Props = {
  p: Pick
  on: boolean
  scatter: boolean
  fav: boolean
  /** большая плитка с подписью (каталог) */
  big?: boolean
  onChoose: (p: Pick, e: React.MouseEvent) => void
  onFav?: (p: Pick) => void
  onDrag?: (p: Pick) => void
  onDragEnd?: () => void
}

export function AssetTile({ p, on, scatter, fav, big, onChoose, onFav, onDrag, onDragEnd }: Props) {
  const title = pickTitle(p)
  const cells = pickCells(p)
  return (
    <div className={`se-asset${big ? ' is-big' : ''}${on ? ' is-on' : ''}${scatter ? ' is-scatter' : ''}`}>
      <button
        type="button"
        className="se-asset-pick"
        title={`${title}${cells ? ` · ${cellsText(cells)} кл.` : ''}\n${pickNote(p)}\nКлик — взять · Ctrl+клик — в россыпь · перетащите на карту`}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData(SCENE_ASSET_MIME, JSON.stringify(p))
          onDrag?.(p)
        }}
        onDragEnd={onDragEnd}
        onClick={(e) => onChoose(p, e)}
      >
        <span className="se-asset-img" style={big ? ({ '--fit': fitOf(cells) } as React.CSSProperties) : undefined}>
          <img src={pickThumb(p)} alt="" loading="lazy" draggable={false} />
        </span>
        {big && <span className="se-asset-name">{title}</span>}
        {big && cells && <span className="se-asset-size">{cellsText(cells)}</span>}
      </button>
      {onFav ? (
        <button
          type="button"
          className={`se-asset-fav${fav ? ' is-on' : ''}`}
          onClick={() => onFav(p)}
          title={fav ? 'Убрать из избранного' : 'В избранное'}
          aria-pressed={fav}
        >
          <Star aria-hidden="true" />
        </button>
      ) : (
        fav && <Star className="se-asset-star" aria-hidden="true" />
      )}
    </div>
  )
}
