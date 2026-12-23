/** Панель «Вид»: как карта выглядит у всех (стиль, снег, горизонтали) и что видно только в редакторе (слои). */
import { Eye, EyeOff, Lock, LockOpen } from 'lucide-react'

import { IconButton, Segmented, Slider } from '../../../ui/kit'
import { LAYERS, type LayerId, type LayerState, type Layers } from './layers'
import { CONTOUR_STEPS, SNOW_OFF } from './relief'
import type { MapStyle } from './terrainGL'

export function ViewPanel({
  style,
  onStyle,
  snowLine,
  onSnowLine,
  contour,
  onContour,
  layers,
  counts,
  onLayers,
}: {
  style: MapStyle
  onStyle: (s: MapStyle) => void
  snowLine: number
  onSnowLine: (v: number) => void
  contour: number | null
  onContour: (v: number | null) => void
  layers: Layers
  counts: Partial<Record<LayerId, number>>
  onLayers: (next: Layers) => void
}) {
  const set = (id: LayerId, p: Partial<LayerState>) => onLayers({ ...layers, [id]: { ...layers[id], ...p } })
  const solo = (id: LayerId) => {
    const only = LAYERS.every((l) => l.id === id || layers[l.id].hidden) && !layers[id].hidden
    onLayers(Object.fromEntries(LAYERS.map((l) => [l.id, { ...layers[l.id], hidden: only ? false : l.id !== id }])) as Layers)
  }
  return (
    <>
      <h3>На карте</h3>
      <Segmented
        className="wm-seg-even"
        label="Стиль карты"
        inline={false}
        value={style}
        onChange={onStyle}
        options={[
          { value: 'painted', label: 'Цветная' },
          { value: 'parchment', label: 'Пергамент' },
        ]}
      />
      <Slider
        label="Снег на вершинах"
        showLabel
        min={1000}
        max={SNOW_OFF}
        step={100}
        value={snowLine}
        onChange={onSnowLine}
        format={(v) => (v >= SNOW_OFF ? 'нет' : `от ${v.toLocaleString('ru-RU')} м`)}
      />
      <div className="wm-field">
        <span>Горизонтали, м</span>
        <Segmented
          className="wm-seg-even"
          label="Шаг горизонталей"
          inline={false}
          value={String(contour ?? 'off')}
          onChange={(v) => onContour(v === 'off' ? null : Number(v))}
          options={CONTOUR_STEPS.map((s) => ({ value: String(s ?? 'off'), label: s ? `${s}` : 'нет' }))}
        />
      </div>
      <h3>Только в редакторе</h3>
      <ul className="wm-layers">
        {LAYERS.map((l) => {
          const s = layers[l.id]
          return (
            <li key={l.id} className={s.hidden ? 'is-hidden' : undefined}>
              <l.icon aria-hidden="true" />
              <span title={l.hint}>{l.label}</span>
              {counts[l.id] != null && <small>{counts[l.id]}</small>}
              <IconButton
                label={`${l.label}: ${s.hidden ? 'показать' : 'скрыть'}`}
                aria-pressed={!s.hidden}
                title={s.hidden ? 'Показать' : 'Скрыть. Alt+щелчок — только этот слой'}
                onClick={(e) => (e.altKey ? solo(l.id) : set(l.id, { hidden: !s.hidden }))}
              >
                {s.hidden ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </IconButton>
              <IconButton
                label={`${l.label}: ${s.locked ? 'отпереть' : 'запереть'}`}
                on={s.locked}
                title={s.locked ? 'Отпереть' : 'Запереть: видно, но не выбирается и не рисуется'}
                onClick={() => set(l.id, { locked: !s.locked })}
              >
                {s.locked ? <Lock aria-hidden="true" /> : <LockOpen aria-hidden="true" />}
              </IconButton>
            </li>
          )
        })}
      </ul>
    </>
  )
}
