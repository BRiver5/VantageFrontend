import { legendGroups } from './mapLayers'
import { pinSvg, type LayerInfo } from './mapIcons'

/** Легенда над картой: группы слоёв, образец значка, число меток и ступень зума, с которой слой появляется */
export function MapLegend({ layers, level, hidden, onToggle }: { layers: LayerInfo[]; level: number; hidden: Set<string>; onToggle: (id: string) => void }) {
  const groups = legendGroups(layers)
  const maxTier = Math.max(1, ...layers.map((l) => l.tier))
  return (
    <div className="atlas-legend" role="group" aria-label="Слои карты" data-tour="atlas-legend">
      {groups.map((g) => (
        <section key={g.id} className="atlas-legend-group">
          <h4>{g.name}</h4>
          <div className="atlas-legend-items">
            {g.layers.map((l) => {
              const off = hidden.has(l.id)
              const far = level < l.tier - 0.01
              const steps = Math.round(l.tier * 2)
              return (
                <button
                  key={l.id}
                  type="button"
                  className={`atlas-legend-item${off ? ' is-off' : ''}${far ? ' is-far' : ''}`}
                  onClick={() => onToggle(l.id)}
                  aria-pressed={!off}
                  title={`${off ? 'Показать' : 'Скрыть'} слой${far && !off ? ' · появится при приближении' : ''}`}
                >
                  {l.style === 'label' ? (
                    <span className="atlas-legend-sample is-label">Аа</span>
                  ) : (
                    <span className="atlas-legend-sample" dangerouslySetInnerHTML={{ __html: pinSvg(l.color, 0.62) }} />
                  )}
                  <span className="atlas-legend-name">{l.name_ru}</span>
                  <span className="atlas-legend-count">{l.count}</span>
                  <span className="atlas-legend-zoom" aria-hidden="true">
                    {Array.from({ length: Math.round(maxTier * 2) + 1 }, (_, i) => (
                      <i key={i} className={i <= steps ? (i <= Math.floor(level * 2 + 0.02) ? 'is-lit' : 'is-need') : ''} />
                    ))}
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
