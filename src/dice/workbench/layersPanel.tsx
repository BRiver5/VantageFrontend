/**
 * Список слоёв грани или кубика: порядок, видимость, удаление, где лежит слой; образец краски.
 */
import { ChevronDown, ChevronUp, Eye, EyeOff, Trash2 } from 'lucide-react'
import { PATTERN_INFO } from '../design/patterns'
import { solid, type DiceDesign, type Layer } from '../design/types'
import { SCOPE_TITLES, layersAt, type LayerRef, type Place, type Scope } from './state'
import { Row, Choice } from './controls'
import { SHAPE_TITLES } from './panelUtils'

/* ---------- слои ---------- */

/** Где лежит выбранный слой: перенести на грань, на все грани кубика или на весь набор */
export function LayerPlaceRow({ place, scope, onChange }: { place: Place; scope: Scope; onChange: (s: Scope) => void }) {
  return (
    <Row label="Где">
      <Choice
        value={scope}
        options={[
          ['face', `Грань ${place.face}`],
          ['die', `Все ${place.die}`],
          ['set', 'Набор'],
        ]}
        onChange={onChange}
      />
    </Row>
  )
}

const layerTitle = (l: Layer) =>
  l.t === 'pattern'
    ? PATTERN_INFO[l.pattern].title
    : l.t === 'shape'
      ? SHAPE_TITLES[l.shape]
      : l.erase
        ? 'Ластик'
        : l.brush.noise > 0.01
          ? 'Мазок (шум)'
          : 'Мазок'

export function LayersPanel({
  design,
  place,
  selected,
  onSelect,
  onToggle,
  onMove,
  onDelete,
}: {
  design: DiceDesign
  place: Place
  selected: LayerRef | null
  onSelect: (r: LayerRef) => void
  onToggle: (r: LayerRef) => void
  onMove: (r: LayerRef, d: number) => void
  onDelete: (r: LayerRef) => void
}) {
  // на картинке внутри — только её слои
  const scopes: Scope[] = place.scope === 'core' ? ['core'] : ['face', 'die', 'set']
  const title = (s: Scope) => (s === 'face' ? `Грань ${place.face}` : s === 'die' ? `Все грани ${place.die}` : SCOPE_TITLES[s])
  return (
    <div className="dw-layers">
      {scopes.map((scope) => {
        const p = { ...place, scope }
        const list = layersAt(design, p)
        if (!list.length) return null
        return (
          <section key={scope}>
            <h4>{title(scope)}</h4>
            <ol>
              {[...list].reverse().map((l) => {
                const ref = { place: p, id: l.id }
                const on = selected?.id === l.id
                return (
                  <li key={l.id} className={on ? 'is-on' : ''}>
                    <button type="button" className="dw-layer-name" onClick={() => onSelect(ref)}>
                      <span className="dw-layer-swatch" style={{ background: swatch(l) }} />
                      {layerTitle(l)}
                      {l.mode === 'engrave' && <em> · гравировка</em>}
                    </button>
                    <button type="button" className="dw-icon" onClick={() => onToggle(ref)} aria-label={l.hidden ? 'Показать' : 'Скрыть'}>
                      {l.hidden ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                    <button type="button" className="dw-icon" onClick={() => onMove(ref, 1)} aria-label="Выше">
                      <ChevronUp size={15} />
                    </button>
                    <button type="button" className="dw-icon" onClick={() => onMove(ref, -1)} aria-label="Ниже">
                      <ChevronDown size={15} />
                    </button>
                    <button type="button" className="dw-icon" onClick={() => onDelete(ref)} aria-label="Удалить">
                      <Trash2 size={15} />
                    </button>
                  </li>
                )
              })}
            </ol>
          </section>
        )
      })}
    </div>
  )
}

function swatch(l: Layer): string {
  const p = l.t === 'stroke' ? l.brush.paint : l.t === 'shape' ? (l.fill ?? l.stroke?.paint ?? solid('#888')) : l.paint
  return p.kind === 'solid' ? p.color : `linear-gradient(90deg, ${p.stops.map((s) => s.color).join(', ')})`
}
