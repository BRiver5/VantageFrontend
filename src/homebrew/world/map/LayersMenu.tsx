/** Панель «Слои»: показать или скрыть, запереть от правок; Alt+щелчок по глазу — показать только этот слой. */
import { useEffect, useRef } from 'react'
import { Eye, EyeOff, Lock, LockOpen } from 'lucide-react'
import { LAYERS, type LayerId, type LayerState, type Layers } from './layers'

export function LayersMenu({
  layers,
  counts,
  onChange,
  onClose,
}: {
  layers: Layers
  counts: Partial<Record<LayerId, number>>
  onChange: (next: Layers) => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const down = (e: PointerEvent) => {
      const el = ref.current
      if (el && !el.parentElement?.contains(e.target as Node)) onClose()
    }
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('pointerdown', down)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', down)
      document.removeEventListener('keydown', key)
    }
  }, [onClose])
  const set = (id: LayerId, p: Partial<LayerState>) => onChange({ ...layers, [id]: { ...layers[id], ...p } })
  const solo = (id: LayerId) => {
    const only = LAYERS.every((l) => l.id === id || layers[l.id].hidden) && !layers[id].hidden
    onChange(Object.fromEntries(LAYERS.map((l) => [l.id, { ...layers[l.id], hidden: only ? false : l.id !== id }])) as Layers)
  }
  return (
    <div ref={ref} className="wm-menu-list wm-relief wm-layers" role="dialog" aria-label="Слои карты">
      <h3>Слои</h3>
      <ul>
        {LAYERS.map((l) => {
          const s = layers[l.id]
          return (
            <li key={l.id} className={`${s.hidden ? 'is-hidden' : ''}${s.locked ? ' is-locked' : ''}`}>
              <button
                type="button"
                className="wm-icon"
                aria-pressed={!s.hidden}
                title={s.hidden ? 'Показать' : 'Скрыть (Alt+щелчок — только этот слой)'}
                aria-label={`${l.label}: ${s.hidden ? 'показать' : 'скрыть'}`}
                onClick={(e) => (e.altKey ? solo(l.id) : set(l.id, { hidden: !s.hidden }))}
              >
                {s.hidden ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </button>
              <l.icon className="wm-layer-ico" aria-hidden="true" />
              <span className="wm-layer-name">
                {l.label}
                <small>{l.hint}</small>
              </span>
              {counts[l.id] != null && <span className="wm-layer-n">{counts[l.id]}</span>}
              <button
                type="button"
                className={`wm-icon wm-lock${s.locked ? ' is-on' : ''}`}
                aria-pressed={s.locked}
                title={s.locked ? 'Отпереть' : 'Запереть: видно, но не выбирается и не рисуется'}
                aria-label={`${l.label}: ${s.locked ? 'отпереть' : 'запереть'}`}
                onClick={() => set(l.id, { locked: !s.locked })}
              >
                {s.locked ? <Lock aria-hidden="true" /> : <LockOpen aria-hidden="true" />}
              </button>
            </li>
          )
        })}
      </ul>
      <p className="wm-scale-note">Слои — только для редактора: на странице мира карта видна целиком.</p>
    </div>
  )
}
