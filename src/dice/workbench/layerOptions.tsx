/**
 * Общие свойства слоя (смешивание, материал, прозрачность) и настройки инструментов: фигуры,
 * кисть с пробой мазка, симметрия, заливка и обводка.
 */
import { useEffect, useRef } from 'react'
import type { P2 } from '../design/geom'
import { drawStroke, paintColor, shapePath } from '../design/render'
import { BLEND_MODES, SHAPES, solid, type Layer, type Material, type ShapeKind, type Brush } from '../design/types'
import type { Symmetry, ToolOpts } from './FaceCanvas'
import { screenDpr } from '../../lib/canvas'
import { Row, Slider, Choice, Mini, PaintPicker } from './controls'
import { shade, SHAPE_TITLES } from './panelUtils'

/* ---------- общие свойства слоя ---------- */

const BLEND_TITLES: Record<(typeof BLEND_MODES)[number], string> = {
  'source-over': 'Обычное',
  multiply: 'Умножение',
  screen: 'Осветление',
  overlay: 'Перекрытие',
  'soft-light': 'Мягкий свет',
  'color-dodge': 'Осветление основы',
  'color-burn': 'Затемнение основы',
  'hard-light': 'Жёсткий свет',
  difference: 'Разница',
  lighter: 'Сложение',
}

const MATERIAL_TITLES: [Material, string][] = [
  ['paint', 'Краска'],
  ['metal', 'Металл'],
  ['glow', 'Свечение'],
]
const MATERIAL_HINT = 'Металл блестит и отражает, тонируется краской (золотая краска — золото). Свечение светится своей краской, видно и в темноте.'

/** Материал слоя или чисел */
export function MaterialRow({ value, onChange }: { value: Material; onChange: (m: Material) => void }) {
  return (
    <Row label="Материал" wide>
      <span title={MATERIAL_HINT}>
        <Choice value={value} options={MATERIAL_TITLES} onChange={onChange} />
      </span>
    </Row>
  )
}

export function LayerCommon({
  mode,
  blend,
  opacity,
  material,
  onChange,
}: {
  mode: Layer['mode']
  blend: Layer['blend']
  opacity: number
  material: Material
  onChange: (p: Partial<Pick<Layer, 'mode' | 'blend' | 'opacity' | 'material'>>) => void
}) {
  return (
    <>
      <MaterialRow value={material} onChange={(m) => onChange({ material: m })} />
      <Row label="Нанести">
        <Choice
          value={mode}
          options={[
            ['paint', 'Краской'],
            ['engrave', 'Гравировкой'],
          ]}
          onChange={(m) => onChange({ mode: m })}
        />
      </Row>
      <Row label="Смешивание">
        <select value={blend} onChange={(e) => onChange({ blend: e.target.value as Layer['blend'] })}>
          {BLEND_MODES.map((b) => (
            <option key={b} value={b}>
              {BLEND_TITLES[b]}
            </option>
          ))}
        </select>
      </Row>
      <Row label="Непрозрачность">
        <Slider value={opacity} min={0.05} max={1} onChange={(v) => onChange({ opacity: v })} />
      </Row>
    </>
  )
}

export function ShapeGrid({ value, onChange }: { value: ShapeKind; onChange: (s: ShapeKind) => void }) {
  return (
    <div className="dw-grid">
      {SHAPES.map((s) => (
        <button
          key={s}
          type="button"
          title={SHAPE_TITLES[s]}
          aria-label={SHAPE_TITLES[s]}
          aria-pressed={s === value}
          className={s === value ? 'is-on' : ''}
          onClick={() => onChange(s)}
        >
          <Mini
            size={30}
            deps={[s, s === value]}
            draw={(g, n) => {
              g.translate(n / 2, n / 2)
              g.scale(n / 2.6, -n / 2.6)
              const p = shapePath({ shape: s, w: 2, h: s === 'line' ? 0 : 2, param: { star: 5, ring: 0.6, cross: 0.3, crescent: 0.35, arc: 200 }[s as string] })
              g.lineWidth = 0.14
              g.strokeStyle = g.fillStyle = s === value ? '#e8c46a' : '#bfb091'
              if (s === 'line' || s === 'arc') g.stroke(p)
              else g.fill(p, 'evenodd')
            }}
          />
        </button>
      ))}
    </div>
  )
}

/* ---------- настройки инструмента ---------- */

export function BrushOptions({
  opts,
  set,
  kind,
  ground,
}: {
  opts: ToolOpts
  set: (o: Partial<ToolOpts>) => void
  kind: 'brush' | 'eraser' | 'glyph'
  ground: string
}) {
  const eraser = kind !== 'brush'
  const b = opts.brush
  const setBrush = (p: Partial<ToolOpts['brush']>) => set({ brush: { ...b, ...p } })
  return (
    <>
      <BrushProof brush={b} ground={ground} eraser={kind === 'eraser'} />
      <Row label="Размер">
        <Slider value={b.size} min={0.02} max={1} onChange={(size) => setBrush({ size })} />
      </Row>
      {!eraser && (
        <>
          <Row label="Шум">
            <Slider value={b.noise} min={0} max={1} onChange={(noise) => setBrush({ noise })} />
          </Row>
          <Row label="Мягкость">
            <Slider value={b.softness} min={0} max={1} onChange={(softness) => setBrush({ softness })} />
          </Row>
          <Row label="Краска" wide>
            <PaintPicker value={b.paint} onChange={(paint) => setBrush({ paint })} />
          </Row>
          <Row label="Второй цвет">
            <span className="dw-inline">
              <input
                type="checkbox"
                checked={!!b.mix}
                onChange={(e) => setBrush({ mix: e.target.checked ? shade(paintColor(b.paint)) : null })}
                aria-label="Плавный переход вдоль мазка"
              />
              {b.mix && <input type="color" value={b.mix} onChange={(e) => setBrush({ mix: e.target.value })} aria-label="Второй цвет мазка" />}
            </span>
          </Row>
          <LayerCommon mode={opts.mode} blend={opts.blend} opacity={opts.opacity} material={opts.material} onChange={set} />
        </>
      )}
      <SymmetryRow value={opts.symmetry} onChange={(symmetry) => set({ symmetry })} />
    </>
  )
}

/** Проба кисти: мазок текущей кистью на цвете корпуса */
function BrushProof({ brush, ground, eraser }: { brush: Brush; ground: string; eraser?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    const g = c?.getContext('2d')
    if (!c || !g) return
    const w = c.clientWidth || 260
    const h = 64
    const dpr = screenDpr()
    c.width = w * dpr
    c.height = h * dpr
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.fillStyle = ground
    g.fillRect(0, 0, w, h)
    // единица грани — 48 px: так толщина кисти видна в том же масштабе, что на грани
    const u = 48
    g.translate(w / 2, h / 2)
    g.scale(u, -u)
    const half = w / 2 / u - 0.35
    const pts: [number, number, number][] = []
    for (let i = 0; i <= 40; i++) {
      const x = -half + (i / 40) * half * 2
      pts.push([x, Math.sin(x * 1.6) * 0.28, 1])
    }
    const poly: P2[] = [
      [-half, -0.6],
      [half, -0.6],
      [half, 0.6],
      [-half, 0.6],
    ]
    const stroke = { id: 'proof', t: 'stroke' as const, mode: 'paint' as const, blend: 'source-over' as const, opacity: 1, brush, pts }
    if (eraser) drawStroke(g, { ...stroke, brush: { ...brush, noise: 0, paint: solid('#e9dcbc') } }, poly, null)
    else drawStroke(g, stroke, poly, null)
  }, [brush, ground, eraser])
  return <canvas ref={ref} className="dw-proof" aria-hidden="true" />
}

export function SymmetryRow({ value, onChange }: { value: Symmetry; onChange: (s: Symmetry) => void }) {
  return (
    <Row label="Симметрия">
      <Choice
        value={value}
        options={[
          ['none', 'Нет'],
          ['mirror', 'Зеркало'],
          ['radial', 'По углам'],
        ]}
        onChange={onChange}
      />
    </Row>
  )
}

export function ShapeOptions({ opts, set }: { opts: ToolOpts; set: (o: Partial<ToolOpts>) => void }) {
  return (
    <>
      <ShapeGrid value={opts.shape} onChange={(shape) => set({ shape })} />
      <FillStroke fill={opts.fill} stroke={opts.stroke} onChange={set} />
      <LayerCommon mode={opts.mode} blend={opts.blend} opacity={opts.opacity} material={opts.material} onChange={set} />
      <SymmetryRow value={opts.symmetry} onChange={(symmetry) => set({ symmetry })} />
    </>
  )
}

export function FillStroke({
  fill,
  stroke,
  onChange,
}: {
  fill: ToolOpts['fill']
  stroke: ToolOpts['stroke']
  onChange: (p: { fill?: ToolOpts['fill']; stroke?: ToolOpts['stroke'] }) => void
}) {
  return (
    <>
      <Row label="Заливка">
        <span className="dw-inline">
          <input type="checkbox" checked={!!fill} onChange={(e) => onChange({ fill: e.target.checked ? solid('#d8b25a') : null })} aria-label="Заливка" />
          {fill && <PaintPicker value={fill} onChange={(f) => onChange({ fill: f })} />}
        </span>
      </Row>
      <Row label="Контур">
        <span className="dw-inline">
          <input
            type="checkbox"
            checked={!!stroke}
            onChange={(e) => onChange({ stroke: e.target.checked ? { paint: solid('#d8b25a'), width: 0.06 } : null })}
            aria-label="Контур"
          />
          {stroke && (
            <>
              <PaintPicker value={stroke.paint} onChange={(paint) => onChange({ stroke: { ...stroke, paint } })} />
              <Slider value={stroke.width} min={0.01} max={0.4} onChange={(width) => onChange({ stroke: { ...stroke, width } })} />
            </>
          )}
        </span>
      </Row>
    </>
  )
}
