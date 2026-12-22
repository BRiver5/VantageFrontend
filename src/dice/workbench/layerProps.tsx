/**
 * Свойства выбранного слоя (фигура, мазок, узор) и панель узоров с образцами.
 */
import { polyPath, type P2 } from '../design/geom'
import { drawPattern, PATTERN_INFO, SPECIAL_PATTERNS } from '../design/patterns'
import { PATTERN_IDS, type Layer, type PatternId, type PatternLayer } from '../design/types'
import { newPattern } from './panelUtils'
import { Row, Slider, Mini, PaintPicker } from './controls'
import { LayerCommon, ShapeGrid, FillStroke } from './layerOptions'
import { Button, Select } from '../../ui/kit'

/* ---------- свойства выбранного слоя ---------- */

export function LayerProps({ layer, onChange }: { layer: Layer; onChange: (l: Layer, commit: boolean) => void }) {
  const common = (
    <LayerCommon
      mode={layer.mode}
      blend={layer.blend}
      opacity={layer.opacity}
      material={layer.material ?? 'paint'}
      onChange={(p) => onChange({ ...layer, ...p } as Layer, true)}
    />
  )
  if (layer.t === 'shape') {
    return (
      <>
        <ShapeGrid value={layer.shape} onChange={(shape) => onChange({ ...layer, shape }, true)} />
        <FillStroke fill={layer.fill} stroke={layer.stroke} onChange={(p) => onChange({ ...layer, ...p }, true)} />
        {layer.param !== undefined && (
          <Row label={layer.shape === 'star' ? 'Лучи' : layer.shape === 'arc' ? 'Дуга' : 'Форма'}>
            <Slider
              value={layer.param}
              min={layer.shape === 'star' ? 3 : layer.shape === 'arc' ? 20 : 0.1}
              max={layer.shape === 'star' ? 16 : layer.shape === 'arc' ? 360 : 0.95}
              step={layer.shape === 'star' || layer.shape === 'arc' ? 1 : 0.01}
              onChange={(param) => onChange({ ...layer, param }, true)}
            />
          </Row>
        )}
        <Row label="Поворот">
          <Slider value={layer.rot} min={-180} max={180} step={1} onChange={(rot) => onChange({ ...layer, rot }, true)} format={(v) => `${v}°`} />
        </Row>
        {common}
      </>
    )
  }
  if (layer.t === 'stroke') {
    return (
      <>
        {!layer.erase && (
          <Row label="Краска" wide>
            <PaintPicker value={layer.brush.paint} onChange={(paint) => onChange({ ...layer, brush: { ...layer.brush, paint } }, true)} />
          </Row>
        )}
        <Row label="Толщина">
          <Slider value={layer.brush.size} min={0.02} max={1} onChange={(size) => onChange({ ...layer, brush: { ...layer.brush, size } }, true)} />
        </Row>
        {!layer.erase && (
          <Row label="Шум">
            <Slider value={layer.brush.noise} min={0} max={1} onChange={(noise) => onChange({ ...layer, brush: { ...layer.brush, noise } }, true)} />
          </Row>
        )}
        {!layer.erase && common}
      </>
    )
  }
  return <PatternProps layer={layer} onChange={onChange} />
}

function PatternProps({ layer, onChange }: { layer: PatternLayer; onChange: (l: Layer, commit: boolean) => void }) {
  const set = (p: Partial<PatternLayer>) => onChange({ ...layer, ...p }, true)
  return (
    <>
      <Row label="Узор">
        <Select
          look="bare"
          label="Узор"
          value={layer.pattern}
          options={PATTERN_IDS.filter((id) => id === layer.pattern || !SPECIAL_PATTERNS.has(id)).map((id) => ({
            value: id,
            label: `${PATTERN_INFO[id].group} · ${PATTERN_INFO[id].title}`,
          }))}
          onChange={(pattern) => set({ pattern })}
        />
      </Row>
      <Row label="Краска" wide>
        <PaintPicker value={layer.paint} onChange={(paint) => set({ paint })} />
      </Row>
      <Row label="Толщина линий">
        <Slider value={layer.width} min={0.01} max={0.2} onChange={(width) => set({ width })} />
      </Row>
      <Row label="Плотность">
        <Slider value={layer.density} min={1} max={6} step={1} onChange={(density) => set({ density })} />
      </Row>
      <Row label="Отступ от края">
        <Slider value={layer.inset} min={0} max={0.8} onChange={(inset) => set({ inset })} />
      </Row>
      <Row label="Поворот">
        <Slider value={layer.rot} min={-180} max={180} step={1} onChange={(rot) => set({ rot })} format={(v) => `${v}°`} />
      </Row>
      <Row label="Вариант">
        <Button variant="link" onClick={() => set({ seed: Math.floor(Math.random() * 1e9) })}>
          Перемешать
        </Button>
      </Row>
      <LayerCommon mode={layer.mode} blend={layer.blend} opacity={layer.opacity} material={layer.material ?? 'paint'} onChange={(p) => set(p)} />
    </>
  )
}

/* ---------- узоры ---------- */

const SAMPLE: P2[] = Array.from({ length: 6 }, (_, i) => {
  const a = Math.PI / 2 + (i / 6) * Math.PI * 2
  return [Math.cos(a) * 1.15, Math.sin(a) * 1.15]
})

export function PatternsPanel({ onAdd, only }: { onAdd: (layer: PatternLayer) => void; only?: (id: PatternId) => boolean }) {
  const ids = PATTERN_IDS.filter((id) => !SPECIAL_PATTERNS.has(id) && (!only || only(id)))
  const groups = [...new Set(ids.map((id) => PATTERN_INFO[id].group))]
  return (
    <div className="dw-patterns">
      {groups.map((group) => (
        <section key={group}>
          <h4>{group}</h4>
          <div className="dw-pattern-list">
            {ids
              .filter((id) => PATTERN_INFO[id].group === group)
              .map((id) => (
                <button key={id} type="button" className="dw-pattern-tile" onClick={() => onAdd(newPattern(id))} title={PATTERN_INFO[id].title}>
                  <Mini
                    size={64}
                    deps={[id]}
                    draw={(g, n) => {
                      g.translate(n / 2, n / 2)
                      g.scale(n / 2.5, -n / 2.5)
                      g.fillStyle = '#2b2233'
                      g.beginPath()
                      polyPath(g, SAMPLE)
                      g.fill()
                      g.save()
                      g.clip()
                      g.fillStyle = g.strokeStyle = '#d8b25a'
                      drawPattern(g, newPattern(id), SAMPLE)
                      g.restore()
                    }}
                  />
                  <span>{PATTERN_INFO[id].title}</span>
                </button>
              ))}
          </div>
        </section>
      ))}
    </div>
  )
}
