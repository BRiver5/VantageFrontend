/** Панели редактора кубиков: краска, инструменты, узоры, числа, корпус, слои */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ChevronDown, ChevronUp, Eye, EyeOff, Trash2 } from 'lucide-react'
import { DICE_FONTS, diceFont, fontCss, loadDiceFont } from '../design/fonts'
import { polyPath, type P2 } from '../design/geom'
import { SYSTEM_TITLES, glyphText } from '../design/numbers'
import { drawPattern, PATTERN_INFO, SPECIAL_PATTERNS } from '../design/patterns'
import { drawStroke, paintColor, shapePath } from '../design/render'
import {
  BEVEL_DEFAULT,
  BEVEL_MAX,
  BLEND_MODES,
  CLARITY_DEFAULT,
  LABEL_MAX,
  LOCKED_FINISHES,
  NUMBER_SYSTEMS,
  PATTERN_IDS,
  SHAPES,
  defaultNumbers,
  isGlassy,
  numbersOf,
  shapeAllowed,
  solid,
  uid,
  type DiceCore,
  type DiceDesign,
  type DieKind,
  type DieShape,
  type Finish,
  type Layer,
  type Material,
  type NumberStyle,
  type Paint,
  type PatternId,
  type PatternLayer,
  type ShapeKind,
  type ShapeLayer,
  type Brush,
} from '../design/types'
import type { Symmetry, ToolOpts } from './FaceCanvas'
import { SCOPE_TITLES, layersAt, type LayerRef, type Place, type Scope } from './state'

/* ---------- мелкие поля ---------- */

export function Row({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'dw-row is-wide' : 'dw-row'}>
      <span className="dw-row-label">{label}</span>
      <div className="dw-row-value">{children}</div>
    </div>
  )
}

export function Slider({
  value,
  min,
  max,
  step = 0.01,
  onChange,
  format,
}: {
  value: number
  min: number
  max: number
  step?: number
  onChange: (v: number) => void
  format?: (v: number) => string
}) {
  const pct = `${(((value - min) / (max - min)) * 100).toFixed(1)}%`
  return (
    <span className="dw-slider" style={{ '--v': pct } as CSSProperties}>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      {format && <output>{format(value)}</output>}
    </span>
  )
}

function Choice<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <span className="dw-choice" role="radiogroup">
      {options.map(([v, label]) => (
        <button key={v} type="button" role="radio" aria-checked={v === value} className={v === value ? 'is-on' : ''} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
    </span>
  )
}

/** Маленький холст: образцы фигур, узоров, шрифтов */
function Mini({ draw, size = 44, deps }: { draw: (g: CanvasRenderingContext2D, s: number) => void; size?: number; deps: unknown[] }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    const g = c?.getContext('2d')
    if (!c || !g) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    c.width = c.height = size * dpr
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, size, size)
    draw(g, size)
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} style={{ width: size, height: size }} aria-hidden="true" />
}

/* ---------- краска ---------- */

export function PaintPicker({ value, onChange }: { value: Paint; onChange: (p: Paint) => void }) {
  const stops = value.kind === 'solid' ? [{ at: 0, color: value.color }] : value.stops
  const setKind = (kind: Paint['kind']) => {
    const a = stops[0]?.color ?? '#ffffff'
    const b = stops[1]?.color ?? shade(a)
    if (kind === 'solid') onChange(solid(a))
    else if (kind === 'linear')
      onChange({
        kind,
        angle: value.kind === 'linear' ? value.angle : 90,
        stops: [
          { at: 0, color: a },
          { at: 1, color: b },
        ],
      })
    else
      onChange({
        kind,
        x: 0,
        y: 0,
        r: 1,
        stops: [
          { at: 0, color: a },
          { at: 1, color: b },
        ],
      })
  }
  const [active, setActive] = useState(0)
  const at = Math.min(active, stops.length - 1)
  const setStop = (i: number, color: string) => {
    if (value.kind === 'solid') return onChange(solid(color))
    onChange({ ...value, stops: value.stops.map((s, j) => (j === i ? { ...s, color } : s)) })
  }
  return (
    <div className="dw-paint">
      <Choice
        value={value.kind}
        options={[
          ['solid', 'Цвет'],
          ['linear', 'Градиент'],
          ['radial', 'Из центра'],
        ]}
        onChange={setKind}
      />
      <span className="dw-pigments" role="group" aria-label="Пигменты">
        {PIGMENTS.map(([color, name]) => (
          <button
            key={color}
            type="button"
            title={name}
            aria-label={name}
            className={stops[at]?.color.toLowerCase() === color ? 'is-on' : ''}
            style={{ background: color }}
            onClick={() => setStop(at, color)}
          />
        ))}
      </span>
      <span className="dw-paint-stops">
        {stops.map((s, i) => (
          <label key={i} className={`dw-swatch${stops.length > 1 && i === at ? ' is-on' : ''}`} onPointerDown={() => setActive(i)}>
            <input type="color" value={s.color} onChange={(e) => setStop(i, e.target.value)} aria-label={`Цвет ${i + 1}`} />
          </label>
        ))}
        {value.kind !== 'solid' && value.stops.length < 4 && (
          <button
            type="button"
            className="dw-link"
            onClick={() =>
              onChange({
                ...value,
                stops: [
                  ...value.stops.map((s, i) => ({ ...s, at: i / value.stops.length })),
                  { at: 1, color: shade(value.stops[value.stops.length - 1].color) },
                ],
              })
            }
          >
            + цвет
          </button>
        )}
      </span>
      {value.kind === 'linear' && (
        <Slider value={value.angle} min={0} max={360} step={1} onChange={(angle) => onChange({ ...value, angle })} format={(v) => `${v}°`} />
      )}
      {value.kind === 'radial' && <Slider value={value.r} min={0.2} max={2} onChange={(r) => onChange({ ...value, r })} />}
    </div>
  )
}

/** Пигменты под рукой: клик красит выбранный цвет краски */
const PIGMENTS: [string, string][] = [
  ['#f4ebd9', 'Кость'],
  ['#d8b25a', 'Золото'],
  ['#c9ccd2', 'Серебро'],
  ['#b87333', 'Медь'],
  ['#c8160f', 'Киноварь'],
  ['#e0782a', 'Охра'],
  ['#2f7a56', 'Ярь'],
  ['#2b4c7e', 'Индиго'],
  ['#5b2a6e', 'Пурпур'],
  ['#141014', 'Сажа'],
]

/** Чуть темнее — второй цвет градиента по умолчанию */
function shade(hex: string): string {
  const n = parseInt(hex.slice(1), 16)
  const c = (s: number) => Math.round(((n >> s) & 255) * 0.45)
  return `#${((c(16) << 16) | (c(8) << 8) | c(0)).toString(16).padStart(6, '0')}`
}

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
function MaterialRow({ value, onChange }: { value: Material; onChange: (m: Material) => void }) {
  return (
    <Row label="Материал" wide>
      <span title={MATERIAL_HINT}>
        <Choice value={value} options={MATERIAL_TITLES} onChange={onChange} />
      </span>
    </Row>
  )
}

function LayerCommon({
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

const SHAPE_TITLES: Record<ShapeKind, string> = {
  circle: 'Круг',
  ring: 'Кольцо',
  triangle: 'Треугольник',
  square: 'Квадрат',
  diamond: 'Ромб',
  pentagon: 'Пятиугольник',
  hexagon: 'Шестиугольник',
  star: 'Звезда',
  cross: 'Крест',
  crescent: 'Полумесяц',
  line: 'Линия',
  arc: 'Дуга',
  rect: 'Прямоугольник',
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
    const dpr = Math.min(2, window.devicePixelRatio || 1)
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

function FillStroke({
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
        <select value={layer.pattern} onChange={(e) => set({ pattern: e.target.value as PatternId })}>
          {PATTERN_IDS.filter((id) => id === layer.pattern || !SPECIAL_PATTERNS.has(id)).map((id) => (
            <option key={id} value={id}>
              {PATTERN_INFO[id].group} · {PATTERN_INFO[id].title}
            </option>
          ))}
        </select>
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
        <button type="button" className="dw-link" onClick={() => set({ seed: Math.floor(Math.random() * 1e9) })}>
          Перемешать
        </button>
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
            {ids.filter((id) => PATTERN_INFO[id].group === group).map((id) => (
              <button key={id} type="button" onClick={() => onAdd(newPattern(id))} title={PATTERN_INFO[id].title}>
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

export function newPattern(pattern: PatternId): PatternLayer {
  const dense = pattern === 'deco-fan' || pattern === 'dwarf-hexes' || pattern === 'deco-chevron'
  return {
    id: uid(),
    t: 'pattern',
    pattern,
    paint: solid('#d8b25a'),
    width: dense ? 0.03 : 0.05,
    density: 2,
    inset: pattern.startsWith('dwarf') || pattern === 'deco-steps' || pattern === 'elf-filigree' ? 0.1 : 0,
    rot: 0,
    seed: Math.floor(Math.random() * 1e9),
    mode: 'paint',
    blend: 'source-over',
    opacity: 1,
  }
}

/* ---------- числа ---------- */

export function NumbersPanel({
  design,
  die,
  face,
  onChange,
}: {
  design: DiceDesign
  die: DieKind
  /** значение выбранной грани: для своего слова на ней */
  face?: number
  onChange: (d: DiceDesign) => void
}) {
  const own = !!design.dice[die].numbers
  const style = numbersOf(design, die)
  const [, tick] = useState(0)
  const set = (p: Partial<NumberStyle>) => {
    const next = { ...style, ...p }
    onChange(own ? { ...design, dice: { ...design.dice, [die]: { ...design.dice[die], numbers: next } } } : { ...design, numbers: next })
  }
  // образцы шрифтов: подгружаем по мере показа
  useEffect(() => {
    let on = true
    void Promise.all(DICE_FONTS.map((f) => loadDiceFont(f))).then(() => on && tick((t) => t + 1))
    return () => {
      on = false
    }
  }, [])
  const usesFont = style.system !== 'pips' && style.system !== 'custom' && style.system !== 'runes'
  const fonts = style.system === 'script' ? DICE_FONTS.filter((f) => f.script) : DICE_FONTS.filter((f) => !f.script)
  return (
    <>
      <Row label="Для кубиков">
        <Choice
          value={own ? 'die' : 'all'}
          options={[
            ['all', 'Всех'],
            ['die', `Только ${die}`],
          ]}
          onChange={(v) => {
            if (v === 'all' && own && !window.confirm(`У ${die} свои настройки чисел — они заменятся общими для набора. Продолжить?`)) return
            onChange(
              v === 'die'
                ? { ...design, dice: { ...design.dice, [die]: { ...design.dice[die], numbers: { ...design.numbers } } } }
                : { ...design, dice: { ...design.dice, [die]: { ...design.dice[die], numbers: null } } },
            )
          }}
        />
      </Row>
      <Row label="Знаки">
        <select
          value={style.system}
          onChange={(e) => {
            const system = e.target.value as NumberStyle['system']
            const font = system === 'script' ? 'script-dethek' : diceFont(style.font).script ? defaultNumbers().font : style.font
            set({ system, font })
          }}
        >
          {NUMBER_SYSTEMS.map((s) => (
            <option key={s} value={s}>
              {SYSTEM_TITLES[s]}
            </option>
          ))}
        </select>
      </Row>
      {usesFont && (
        <div className="dw-fonts" role="listbox" aria-label="Шрифт">
          {fonts.map((f) => (
            <button
              key={f.id}
              type="button"
              role="option"
              aria-selected={f.id === style.font}
              className={f.id === style.font ? 'is-on' : ''}
              onClick={() => set({ font: f.id })}
            >
              <span className="dw-font-sample" style={{ font: fontCss(f, 22 * (f.scale ?? 1)) }}>
                {['1', '7', '13', '20'].map((v) => glyphText(style.system, v)).join(' ')}
              </span>
              <span className="dw-font-name">{f.title}</span>
            </button>
          ))}
        </div>
      )}
      <Row label="Краска" wide>
        <PaintPicker value={style.paint} onChange={(paint) => set({ paint })} />
      </Row>
      <MaterialRow value={style.material ?? 'paint'} onChange={(material) => set({ material })} />
      <Row label="Обводка">
        <span className="dw-inline">
          <input
            type="checkbox"
            checked={!!style.outline}
            onChange={(e) => set({ outline: e.target.checked ? { color: '#1a1410', width: 0.06 } : null })}
            aria-label="Обводка"
          />
          {style.outline && (
            <>
              <input
                type="color"
                value={style.outline.color}
                onChange={(e) => set({ outline: { ...style.outline!, color: e.target.value } })}
                aria-label="Цвет обводки"
              />
              <Slider value={style.outline.width} min={0.01} max={0.25} onChange={(width) => set({ outline: { ...style.outline!, width } })} />
            </>
          )}
        </span>
      </Row>
      <Row label="Размер">
        <Slider value={style.size} min={0.4} max={1.8} onChange={(size) => set({ size })} />
      </Row>
      <Row label="Гравировка">
        <input type="checkbox" checked={style.engrave} onChange={(e) => set({ engrave: e.target.checked })} aria-label="Числа выгравированы" />
      </Row>
      {(style.system === 'arabic' || style.system === 'script') && (
        <Row label="Черта 6 и 9">
          <input type="checkbox" checked={style.mark69} onChange={(e) => set({ mark69: e.target.checked })} aria-label="Черта под 6 и 9" />
        </Row>
      )}
      {face !== undefined && face >= 0 && (
        <FaceWord design={design} die={die} value={face} onChange={onChange} />
      )}
      <Row label="Крит без числа">
        <input
          type="checkbox"
          checked={!!style.blankTop}
          onChange={(e) => set({ blankTop: e.target.checked })}
          aria-label="Старшая грань без числа (кроме d4)"
          title="Старшая грань без числа (кроме d4)"
        />
      </Row>
    </>
  )
}

/** Своё слово на грани вместо числа (у d4 — во всех углах, где стоит это число) */
function FaceWord({ design, die, value, onChange }: { design: DiceDesign; die: DieKind; value: number; onChange: (d: DiceDesign) => void }) {
  const key = String(value)
  const labels = design.dice[die].labels ?? {}
  const shown = die === 'd100' ? String(value).padStart(2, '0') : key
  const setWord = (text: string) => {
    const next = { ...labels }
    const t = [...text].slice(0, LABEL_MAX).join('')
    if (t.trim()) next[key] = t
    else delete next[key]
    const dieDesign = { ...design.dice[die] }
    if (Object.keys(next).length) dieDesign.labels = next
    else delete dieDesign.labels
    onChange({ ...design, dice: { ...design.dice, [die]: dieDesign } })
  }
  return (
    <Row label={`Текст на грани ${shown}`}>
      <input
        type="text"
        value={labels[key] ?? ''}
        maxLength={LABEL_MAX}
        placeholder={shown}
        onChange={(e) => setWord(e.target.value)}
        aria-label={`Своё слово вместо числа ${shown}`}
        title="Своё слово вместо числа — например «КРИТ» на 20. Пусто — обычное число. Бросок читается как прежде."
      />
    </Row>
  )
}

/* ---------- корпус ---------- */

const FINISH_TITLES: [Finish, string][] = [
  ['matte', 'Матовый'],
  ['satin', 'Сатин'],
  ['gloss', 'Глянец'],
  ['metal', 'Металл'],
  ['chrome', 'Хром'],
  ['pearl', 'Перламутр'],
  ['glitter', 'Блёстки'],
  ['glass', 'Хрусталь'],
  ['frost', 'Матовое стекло'],
]

/**
 * Отделки и формы только для администратора (хром, полые кубики): пока это витрина-вариант,
 * а не инструмент для всех. Уже выбранное значение показывается и остальным — иначе
 * открытый чужой набор выглядел бы так, будто отделка не выбрана.
 */
const ADMIN_FINISHES = LOCKED_FINISHES
const ADMIN_SHAPES: readonly DieShape[] = ['hollow']

export function BodyPanel({
  design,
  die,
  onChange,
  admin,
  onEditCore,
}: {
  design: DiceDesign
  die: DieKind
  onChange: (d: DiceDesign) => void
  admin: boolean
  /** перейти к рисованию на картинке внутри */
  onEditCore: () => void
}) {
  const own = !!design.dice[die].body
  const body = design.dice[die].body ?? design.body
  const glass = isGlassy(design.finish)
  return (
    <>
      <Row label="Для кубиков">
        <Choice
          value={own ? 'die' : 'all'}
          options={[
            ['all', 'Всех'],
            ['die', `Только ${die}`],
          ]}
          onChange={(v) => {
            if (v === 'all' && own && !window.confirm(`У ${die} свой корпус — он заменится общим для набора. Продолжить?`)) return
            onChange({ ...design, dice: { ...design.dice, [die]: { ...design.dice[die], body: v === 'die' ? design.body : null } } })
          }}
        />
      </Row>
      <Row label={glass ? 'Цвет хрусталя' : 'Корпус'} wide>
        <PaintPicker
          value={body}
          onChange={(p) => onChange(own ? { ...design, dice: { ...design.dice, [die]: { ...design.dice[die], body: p } } } : { ...design, body: p })}
        />
      </Row>
      <Row label="Рёбра">
        <input type="color" value={design.edge} onChange={(e) => onChange({ ...design, edge: e.target.value })} aria-label="Цвет рёбер" />
      </Row>
      <Row label="Скругление рёбер">
        <Slider
          value={design.bevel ?? BEVEL_DEFAULT}
          min={0}
          max={BEVEL_MAX}
          step={0.05}
          onChange={(bevel) => onChange({ ...design, bevel })}
          format={(v) => (v < 0.03 ? 'острые' : `${Math.round(v * 100)}%`)}
        />
      </Row>
      <Row label="Отделка">
        <Choice
          value={design.finish}
          options={FINISH_TITLES.filter(([f]) => admin || !ADMIN_FINISHES.includes(f) || f === design.finish)}
          onChange={(finish) => onChange({ ...design, finish })}
        />
      </Row>
      {glass && (
        <>
          <Row label="Прозрачность">
            <Slider
              value={design.clarity ?? CLARITY_DEFAULT}
              min={0}
              max={1}
              onChange={(clarity) => onChange({ ...design, clarity })}
              format={(v) => `${Math.round(v * 100)}%`}
            />
          </Row>
          <CorePanel design={design} onChange={onChange} onEdit={onEditCore} />
        </>
      )}
    </>
  )
}

/* ---------- картинка внутри хрусталя ---------- */

function newCoreShape(shape: ShapeKind): ShapeLayer {
  return {
    id: uid(),
    t: 'shape',
    shape,
    x: 0,
    y: 0,
    w: 1.3,
    h: 1.3,
    rot: 0,
    param: shape === 'star' ? 5 : undefined,
    fill: solid('#ffd27a'),
    stroke: null,
    mode: 'paint',
    blend: 'source-over',
    opacity: 1,
  }
}

/**
 * Картинка внутри хрусталя: рисовать на ней (холст переходит к ней — все инструменты, слои в списке
 * «Картинка внутри»), добавить готовый узор или фигуру; её размер, свечение и куда она смотрит.
 */
function CorePanel({ design, onChange, onEdit }: { design: DiceDesign; onChange: (d: DiceDesign) => void; onEdit: () => void }) {
  const core: DiceCore = design.core ?? { layers: [], size: 0.8, glow: null }
  const [adding, setAdding] = useState<'pattern' | 'shape' | null>(null)
  const set = (p: Partial<DiceCore>) => onChange({ ...design, core: { ...core, ...p } })
  const add = (l: Layer) => {
    set({ layers: [...core.layers, l] })
    setAdding(null)
    onEdit()
  }
  return (
    <div className="dw-core">
      <h4>Картинка внутри</h4>
      <Row label="Рисунок">
        <button type="button" className="dw-link" onClick={onEdit}>
          {core.layers.length ? `Рисовать на ней · слоёв: ${core.layers.length}` : 'Нарисовать'}
        </button>
      </Row>
      <Row label="Добавить">
        <Choice
          value={adding ?? ('none' as const)}
          options={[
            ['pattern', 'Узор'],
            ['shape', 'Фигуру'],
          ]}
          onChange={(v) => setAdding(adding === v ? null : (v as 'pattern' | 'shape'))}
        />
      </Row>
      {adding === 'pattern' && <PatternsPanel onAdd={add} only={(id) => !id.startsWith('wrap-')} />}
      {adding === 'shape' && <ShapeGrid value={'none' as ShapeKind} onChange={(shape) => add(newCoreShape(shape))} />}
      <Row label="Смотрит">
        <Choice
          value={core.facing ?? 'top'}
          options={[
            ['top', 'Сквозь крит'],
            ['camera', 'Всегда на зрителя'],
          ]}
          onChange={(facing) => set({ facing })}
        />
      </Row>
      <Row label="Размер">
        <Slider value={core.size} min={0.2} max={1.2} onChange={(size) => set({ size })} format={(v) => `${Math.round(v * 100)}%`} />
      </Row>
      <Row label="Свечение">
        <span className="dw-inline">
          <input type="checkbox" checked={!!core.glow} onChange={(e) => set({ glow: e.target.checked ? '#ff9a3c' : null })} aria-label="Свечение" />
          {core.glow && <input type="color" value={core.glow} onChange={(e) => set({ glow: e.target.value })} aria-label="Цвет свечения" />}
        </span>
      </Row>
    </div>
  )
}

/* ---------- форма кубика ---------- */

const DIE_SHAPE_TITLES: [DieShape, string][] = [
  ['solid', 'Обычный'],
  ['crystal', 'Кристалл'],
  ['hollow', 'Полый'],
]

export function ShapeSwitch({ design, die, onChange, admin }: { design: DiceDesign; die: DieKind; onChange: (d: DiceDesign) => void; admin: boolean }) {
  const current = design.dice[die].shape
  const options = DIE_SHAPE_TITLES.filter(([s]) => shapeAllowed(die, s) && (admin || !ADMIN_SHAPES.includes(s) || s === current))
  if (options.length < 2) return null
  return (
    <Choice
      value={current}
      options={options}
      onChange={(shape) => onChange({ ...design, dice: { ...design.dice, [die]: { ...design.dice[die], shape } } })}
    />
  )
}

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

/** CSS-фон для образца краски (корпус в списке наборов) */
export function paintCss(p: Paint): string {
  if (p.kind === 'solid') return p.color
  const stops = p.stops.map((s) => `${s.color} ${Math.round(s.at * 100)}%`).join(', ')
  return p.kind === 'linear' ? `linear-gradient(${90 - p.angle}deg, ${stops})` : `radial-gradient(circle, ${stops})`
}
