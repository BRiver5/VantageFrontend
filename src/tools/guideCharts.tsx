/**
 * Простые SVG-графики для статьи: линии, гистограмма, полосы исходов. Каждый — в рамке
 * как иллюстрации заклинаний, с подписью, подсказкой при наведении и таблицей с числами.
 */
import { useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'

const W = 640
const H = 260
const M = { l: 52, r: 76, t: 18, b: 42 }
const PW = W - M.l - M.r
const PH = H - M.t - M.b

export interface TableView {
  head: string[]
  rows: (string | number)[][]
}

/** Рамка иллюстрации: рисунок, подпись, таблица с теми же числами */
export function GuideFigure({ caption, note, table, children, wide }: { caption: string; note?: ReactNode; table?: TableView; children: ReactNode; wide?: boolean }) {
  return (
    <figure className={`gd-figure${wide ? ' is-wide' : ''}`}>
      <div className="gd-figure-art">{children}</div>
      <figcaption>
        {caption}
        {note && <small>{note}</small>}
      </figcaption>
      {table && (
        <details className="gd-table">
          <summary>Числа таблицей</summary>
          <table>
            <thead>
              <tr>
                {table.head.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </figure>
  )
}

/** Подсказка рядом с курсором внутри графика */
function useTip() {
  const box = useRef<HTMLDivElement>(null)
  const [tip, setTip] = useState<{ x: number; y: number; left: boolean; body: ReactNode } | null>(null)
  const place = (e: ReactPointerEvent, body: ReactNode) => {
    const r = box.current?.getBoundingClientRect()
    if (!r) return
    // у правого края подсказка открывается влево, чтобы не обрезалась
    setTip({ x: e.clientX - r.left, y: e.clientY - r.top, left: e.clientX - r.left > r.width * 0.6, body })
  }
  const node = tip && (
    <div className={`gd-tip${tip.left ? ' is-left' : ''}`} style={{ left: tip.x, top: tip.y }} role="status">
      {tip.body}
    </div>
  )
  return { box, place, clear: () => setTip(null), node }
}

/** Перевод координат указателя в координаты viewBox */
const svgX = (e: ReactPointerEvent<SVGElement>) => {
  const svg = (e.currentTarget as SVGElement).ownerSVGElement ?? (e.currentTarget as SVGSVGElement)
  const r = svg.getBoundingClientRect()
  return ((e.clientX - r.left) / r.width) * W
}

interface Axis {
  min: number
  max: number
  ticks: number[]
  fmt: (v: number) => string
  label: string
}

function Grid({ x, y, xPos, yPos }: { x: Axis; y: Axis; xPos: (v: number) => number; yPos: (v: number) => number }) {
  return (
    <g className="gd-axes">
      {y.ticks.map((t) => (
        <g key={`y${t}`}>
          <line className="gd-grid" x1={M.l} x2={M.l + PW} y1={yPos(t)} y2={yPos(t)} />
          <text className="gd-tick" x={M.l - 8} y={yPos(t)} textAnchor="end" dominantBaseline="central">
            {y.fmt(t)}
          </text>
        </g>
      ))}
      {x.ticks.map((t) => (
        <text key={`x${t}`} className="gd-tick" x={xPos(t)} y={M.t + PH + 16} textAnchor="middle">
          {x.fmt(t)}
        </text>
      ))}
      <line className="gd-base" x1={M.l} x2={M.l + PW} y1={M.t + PH} y2={M.t + PH} />
      <text className="gd-axis-label" x={M.l + PW / 2} y={H - 4} textAnchor="middle">
        {x.label}
      </text>
      <text className="gd-axis-label" x={14} y={M.t + PH / 2} textAnchor="middle" transform={`rotate(-90 14 ${M.t + PH / 2})`}>
        {y.label}
      </text>
    </g>
  )
}

export interface LineSeries {
  key: string
  label: string
  /** цвет линии; подписи — цветом текста */
  color: string
  points: { x: number; y: number }[]
  area?: boolean
}

/** Линии с перекрестием: наведите — подсказка со значениями всех линий в этой точке */
export function LineChart({
  series,
  x,
  y,
  tip,
  refLine,
  label,
}: {
  series: LineSeries[]
  x: Axis
  y: Axis
  tip: (i: number) => ReactNode
  refLine?: { y: number; label: string }
  label: string
}) {
  const t = useTip()
  const [hover, setHover] = useState<number | null>(null)
  const xPos = (v: number) => M.l + ((v - x.min) / (x.max - x.min)) * PW
  const yPos = (v: number) => M.t + PH - ((v - y.min) / (y.max - y.min)) * PH
  const base = series[0].points
  // подписи на концах линий: разводим по вертикали, чтобы не слипались
  const labelY = (() => {
    const ys = series.map((s, i) => ({ i, y: yPos(s.points[s.points.length - 1].y) })).sort((a, b) => a.y - b.y)
    for (let k = 1; k < ys.length; k++) if (ys[k].y - ys[k - 1].y < 16) ys[k].y = ys[k - 1].y + 16
    const out: number[] = []
    for (const v of ys) out[v.i] = v.y
    return out
  })()
  const move = (e: ReactPointerEvent<SVGRectElement>) => {
    const vx = x.min + ((svgX(e) - M.l) / PW) * (x.max - x.min)
    let best = 0
    base.forEach((p, i) => {
      if (Math.abs(p.x - vx) < Math.abs(base[best].x - vx)) best = i
    })
    setHover(best)
    t.place(e, tip(best))
  }
  return (
    <div className="gd-chart" ref={t.box}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        <Grid x={x} y={y} xPos={xPos} yPos={yPos} />
        {refLine && (
          <g className="gd-ref">
            <line x1={M.l} x2={M.l + PW} y1={yPos(refLine.y)} y2={yPos(refLine.y)} />
            <text x={M.l + PW + 6} y={yPos(refLine.y)} dominantBaseline="central">
              {refLine.label}
            </text>
          </g>
        )}
        {series.map((s, si) => {
          const d = s.points.map((p, i) => `${i ? 'L' : 'M'}${xPos(p.x).toFixed(1)},${yPos(p.y).toFixed(1)}`).join('')
          const last = s.points[s.points.length - 1]
          return (
            <g key={s.key}>
              {s.area && <path d={`${d}L${xPos(last.x)},${yPos(y.min)}L${xPos(s.points[0].x)},${yPos(y.min)}Z`} fill={s.color} opacity={0.16} />}
              <path d={d} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {series.length > 1 && (
                <text className="gd-direct" x={xPos(last.x) + 8} y={labelY[si]} dominantBaseline="central">
                  {s.label}
                </text>
              )}
            </g>
          )
        })}
        {hover != null && (
          <g className="gd-cross">
            <line x1={xPos(base[hover].x)} x2={xPos(base[hover].x)} y1={M.t} y2={M.t + PH} />
            {series.map((s) => (
              <circle key={s.key} cx={xPos(s.points[hover].x)} cy={yPos(s.points[hover].y)} r={4.5} fill={s.color} />
            ))}
          </g>
        )}
        <rect
          className="gd-hit"
          x={M.l}
          y={M.t}
          width={PW}
          height={PH}
          onPointerMove={move}
          onPointerDown={move}
          onPointerLeave={() => {
            setHover(null)
            t.clear()
          }}
        />
      </svg>
      {series.length > 1 && (
        <ul className="gd-legend">
          {series.map((s) => (
            <li key={s.key}>
              <i style={{ background: s.color }} aria-hidden="true" />
              {s.label}
            </li>
          ))}
        </ul>
      )}
      {t.node}
    </div>
  )
}

/** Гистограмма: столбик на значение, выделенные — акцентом */
export function Histogram({
  bars,
  y,
  xLabel,
  tip,
  label,
  color,
  accent,
}: {
  bars: { x: number; value: number; strong?: boolean }[]
  y: Axis
  xLabel: string
  tip: (i: number) => ReactNode
  label: string
  color: string
  accent: string
}) {
  const t = useTip()
  const [hover, setHover] = useState<number | null>(null)
  const n = bars.length
  const slot = PW / n
  const bw = Math.max(2, slot - 2)
  const yPos = (v: number) => M.t + PH - ((v - y.min) / (y.max - y.min)) * PH
  const every = Math.ceil(n / 16)
  const xAxis: Axis = { min: 0, max: n, ticks: [], fmt: String, label: xLabel }
  return (
    <div className="gd-chart" ref={t.box}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        <Grid x={xAxis} y={y} xPos={() => 0} yPos={yPos} />
        {bars.map((b, i) => {
          const x0 = M.l + i * slot + 1
          const top = yPos(b.value)
          const h = M.t + PH - top
          const r = Math.min(4, h, bw / 2)
          // скругление 4px только сверху, низ — на базовой линии
          const d = `M${x0},${M.t + PH}V${top + r}Q${x0},${top} ${x0 + r},${top}H${x0 + bw - r}Q${x0 + bw},${top} ${x0 + bw},${top + r}V${M.t + PH}Z`
          return (
            <g key={b.x}>
              <path d={d} fill={b.strong ? accent : color} opacity={hover == null || hover === i ? 1 : 0.55} />
              {i % every === 0 && (
                <text className="gd-tick" x={x0 + bw / 2} y={M.t + PH + 16} textAnchor="middle">
                  {b.x}
                </text>
              )}
              <rect
                className="gd-hit"
                x={M.l + i * slot}
                y={M.t}
                width={slot}
                height={PH}
                onPointerMove={(e) => {
                  setHover(i)
                  t.place(e, tip(i))
                }}
                onPointerDown={(e) => {
                  setHover(i)
                  t.place(e, tip(i))
                }}
                onPointerLeave={() => {
                  setHover(null)
                  t.clear()
                }}
              />
            </g>
          )
        })}
      </svg>
      {t.node}
    </div>
  )
}

export interface StackPart {
  key: string
  label: string
  color: string
}

/** Горизонтальные полосы из долей (сумма — 1) с зазорами между частями */
export function StackedRows({ parts, rows, label }: { parts: StackPart[]; rows: { label: string; values: Record<string, number>; note?: string }[]; label: string }) {
  const t = useTip()
  const [hover, setHover] = useState<string | null>(null)
  const RH = 30
  const GAP = 12
  const LW = 104
  const width = W - LW - 112
  const height = rows.length * (RH + GAP) + 6
  const pct = (v: number) => (v <= 0 ? '0%' : v < 0.01 ? '<1%' : v > 0.99 && v < 1 ? '>99%' : `${Math.round(v * 100)}%`)
  return (
    <div className="gd-chart" ref={t.box}>
      <ul className="gd-legend is-top">
        {parts.map((p) => (
          <li key={p.key}>
            <i style={{ background: p.color }} aria-hidden="true" />
            {p.label}
          </li>
        ))}
      </ul>
      <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label}>
        {rows.map((r, ri) => {
          const y0 = 4 + ri * (RH + GAP)
          let x = LW
          const live = parts.filter((p) => (r.values[p.key] ?? 0) > 0)
          return (
            <g key={r.label}>
              <text className="gd-row-label" x={LW - 10} y={y0 + RH / 2} textAnchor="end" dominantBaseline="central">
                {r.label}
              </text>
              {live.map((p, pi) => {
                const v = r.values[p.key]
                // зазор 2px между частями, кроме последней
                const w = Math.max(0, v * width - (pi < live.length - 1 ? 2 : 0))
                const seg = (
                  <g key={p.key}>
                    <rect
                      x={x}
                      y={y0}
                      width={w}
                      height={RH}
                      rx={pi === 0 || pi === live.length - 1 ? 4 : 0}
                      fill={p.color}
                      opacity={hover == null || hover === `${ri}:${p.key}` ? 1 : 0.6}
                      onPointerMove={(e) => {
                        setHover(`${ri}:${p.key}`)
                        t.place(
                          e,
                          <>
                            <b>{r.label}</b>
                            <span>
                              {p.label}: {pct(v)}
                            </span>
                          </>,
                        )
                      }}
                      onPointerLeave={() => {
                        setHover(null)
                        t.clear()
                      }}
                    />
                    {v >= 0.12 && (
                      <text className="gd-in-label" x={x + w / 2} y={y0 + RH / 2} textAnchor="middle" dominantBaseline="central">
                        {pct(v)}
                      </text>
                    )}
                  </g>
                )
                x += v * width
                return seg
              })}
              {r.note && (
                <text className="gd-row-note" x={LW + width + 8} y={y0 + RH / 2} dominantBaseline="central">
                  {r.note}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      {t.node}
    </div>
  )
}
