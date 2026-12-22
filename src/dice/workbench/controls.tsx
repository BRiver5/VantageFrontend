/**
 * Мелкие поля редактора кубиков: строка с подписью, ползунок, выбор из вариантов, маленький
 * холст-образец, выбор краски (цвет, градиент, пигменты).
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { solid, type Paint } from '../design/types'
import { shade } from './panelUtils'
import { screenDpr } from '../../lib/canvas'
import { Button, Segmented, Slider as KitSlider } from '../../ui/kit'

/* ---------- мелкие поля ---------- */

export function Row({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'dw-row is-wide' : 'dw-row'}>
      <span className="dw-row-label">{label}</span>
      <div className="dw-row-value">{children}</div>
    </div>
  )
}

/** Ползунок кита; подпись — у строки (Row), label — для чтения с экрана */
export function Slider({
  value,
  min,
  max,
  step = 0.01,
  onChange,
  format,
  label = '',
}: {
  value: number
  min: number
  max: number
  step?: number
  onChange: (v: number) => void
  format?: (v: number) => string
  label?: string
}) {
  return <KitSlider className="dw-slider" value={value} min={min} max={max} step={step} onChange={onChange} format={format ?? null} label={label} />
}

/** Выбор одного из нескольких — сегменты кита */
export function Choice<T extends string>({
  value,
  options,
  onChange,
  label = '',
}: {
  value: T
  options: [T, string][]
  onChange: (v: T) => void
  label?: string
}) {
  return <Segmented className="dw-choice" label={label} value={value} options={options.map(([v, l]) => ({ value: v, label: l }))} onChange={onChange} />
}

/** Маленький холст: образцы фигур, узоров, шрифтов */
export function Mini({ draw, size = 44, deps }: { draw: (g: CanvasRenderingContext2D, s: number) => void; size?: number; deps: unknown[] }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    const g = c?.getContext('2d')
    if (!c || !g) return
    const dpr = screenDpr()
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
            className={`dw-pigment-swatch${stops[at]?.color.toLowerCase() === color ? ' is-on' : ''}`}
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
          <Button
            variant="link"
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
          </Button>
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
