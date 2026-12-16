/** Ячейки заклинаний созвездием: у каждого круга свой узор, ячейка — звезда, потраченная гаснет. */
import type { CSSProperties, KeyboardEvent } from 'react'
import { plural } from '../../lib/plural'
import { ROMAN } from './spellModel'

/**
 * Узор созвездия для каждого круга (в долях поля 100 × 60): ковш, зигзаг,
 * корона, арка, ромб… Ячеек меньше, чем точек, — берутся первые, и фигура
 * растягивается на всё поле. Ромб пятого круга замыкается.
 */
const SKY: Record<number, [number, number][]> = {
  1: [
    [10, 46],
    [32, 30],
    [56, 36],
    [86, 12],
  ],
  2: [
    [10, 14],
    [36, 44],
    [62, 18],
    [90, 44],
  ],
  3: [
    [10, 40],
    [30, 14],
    [54, 32],
    [88, 10],
  ],
  4: [
    [12, 48],
    [26, 16],
    [64, 10],
    [88, 40],
  ],
  5: [
    [50, 6],
    [88, 30],
    [50, 54],
    [12, 30],
  ],
  6: [
    [14, 48],
    [50, 10],
    [86, 48],
    [50, 32],
  ],
  7: [
    [10, 28],
    [36, 10],
    [62, 46],
    [90, 26],
  ],
  8: [
    [20, 44],
    [70, 14],
    [44, 22],
    [90, 50],
  ],
  9: [
    [50, 30],
    [16, 12],
    [84, 12],
    [50, 56],
  ],
}
const CLOSED = new Set([5])
// пыль на фоне — у каждого круга своя, неподвижная
const DUST: [number, number][] = [
  [6, 8],
  [22, 54],
  [44, 4],
  [70, 56],
  [94, 6],
  [80, 30],
  [4, 34],
  [60, 8],
]

const STAR = 'M0,-7 C0.9,-1.4 1.4,-0.9 7,0 C1.4,0.9 0.9,1.4 0,7 C-0.9,1.4 -1.4,0.9 -7,0 C-1.4,-0.9 -0.9,-1.4 0,-7 Z'

function skyPoints(circle: number, n: number): [number, number][] {
  if (n <= 0) return []
  if (n === 1) return [[50, 30]]
  const base = SKY[circle] ?? SKY[1]
  const pts =
    n <= base.length ? base.slice(0, n) : Array.from({ length: n }, (_, i): [number, number] => [10 + (i * 80) / (n - 1), 30 + Math.sin(i * 1.7) * 18])
  // вписать фигуру в поле с отступами
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  return pts.map(([x, y]) => [x1 > x0 ? 12 + ((x - x0) / (x1 - x0)) * 76 : 50, y1 > y0 ? 10 + ((y - y0) / (y1 - y0)) * 40 : 30])
}

/** Созвездие круга: горящие звёзды — свободные ячейки; клик тратит или возвращает */
export function Constellation({
  circle,
  max,
  used,
  fresh = 0,
  locked = false,
  onToggle,
}: {
  circle: number
  max: number
  used: number
  /** последние звёзды — ячейки, добавленные новым уровнем; горят зелёным */
  fresh?: number
  /** ячейки меняет сервер — звёзды только показывают */
  locked?: boolean
  onToggle?: (spent: boolean) => void
}) {
  const pts = skyPoints(circle, max)
  // used < 0 — ячейки сверх максимума (очки чародейства): все звёзды горят
  const lit = (i: number) => i < max - used
  const isNew = (i: number) => i >= max - fresh
  const edges = pts.slice(1).map((_, i) => [i, i + 1] as const)
  if (CLOSED.has(circle) && pts.length >= 4) edges.push([pts.length - 1, 0] as const)
  const left = max - used
  const key = (spent: boolean) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onToggle?.(spent)
    }
  }

  return (
    <div className={`cw-sky${left === 0 ? ' is-empty' : ''}${locked ? ' is-locked' : ''}${left > max ? ' is-over' : ''}`}>
      <svg viewBox="0 0 100 60" aria-label={`${circle} круг: ${left} из ${max} ${plural(max, ['ячейки', 'ячеек', 'ячеек'])}`}>
        <g className="cw-sky-dust" aria-hidden="true">
          {DUST.map(([x, y], i) => (
            <circle key={i} cx={(x + circle * 13) % 100} cy={y} r={i % 3 === 0 ? 0.7 : 0.45} />
          ))}
        </g>
        {edges.map(([a, b]) => (
          <line
            key={`${a}-${b}`}
            className={`cw-sky-edge${lit(a) && lit(b) ? '' : ' is-off'}${isNew(b) ? ' is-new' : ''}`}
            x1={pts[a][0]}
            y1={pts[a][1]}
            x2={pts[b][0]}
            y2={pts[b][1]}
          />
        ))}
        {pts.map(([x, y], i) => {
          const spent = !lit(i)
          return (
            <g
              key={i}
              className={`cw-star${spent ? ' is-spent' : ''}${isNew(i) ? ' is-new' : ''}`}
              transform={`translate(${x} ${y})`}
              role={locked ? undefined : 'button'}
              tabIndex={locked ? undefined : 0}
              aria-label={locked ? undefined : `${circle} круг: ${spent ? 'вернуть' : 'потратить'} ячейку`}
              onClick={locked ? undefined : () => onToggle?.(spent)}
              onKeyDown={locked ? undefined : key(spent)}
              style={{ '--twinkle': `${(i * 0.73 + circle * 0.41) % 3}s` } as CSSProperties}
            >
              <title>{isNew(i) ? 'Новая ячейка' : locked ? (spent ? 'Потрачена' : 'Свободна') : spent ? 'Вернуть ячейку' : 'Потратить ячейку'}</title>
              <circle className="cw-star-hit" r="9" />
              <circle className="cw-star-ring" r="3.2" />
              <path className="cw-star-flare" d={STAR} />
              <circle className="cw-star-core" r="1.7" />
            </g>
          )
        })}
      </svg>
      <span className="cw-sky-cap">
        <b>{ROMAN[circle] ?? circle}</b>
        {fresh > 0 ? (
          <>
            <i>{max}</i>
            <i className="cw-sky-fresh">+{fresh}</i>
          </>
        ) : (
          <i>
            {left}/{max}
          </i>
        )}
      </span>
    </div>
  )
}
