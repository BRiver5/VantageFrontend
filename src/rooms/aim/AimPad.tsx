/**
 * Наведение с телефона: весь экран — круг с заклинателем в центре, вокруг портреты тех, кого он видит,
 * на своих местах. Палец поворачивает (и отодвигает) область; задетые загораются.
 */
import { ROMAN } from '../table/battle/heroKit'
import { useId, useRef, type PointerEvent as RPointerEvent } from 'react'
import { ELEMENT } from '../../maps/render/constants'
import type { Pt } from '../../maps/types'
import { Button, CloseButton, Segmented } from '../../ui/kit'

export interface PadTarget {
  id: string
  name: string
  art: string | null
  side: 'party' | 'enemies' | 'neutral'
  /** смещение от заклинателя в футах */
  dx: number
  dy: number
  /** размер в клетках */
  size: number
  hit?: boolean
  /** подпись задетого: шанс, хиты */
  note?: string
}

export function AimPad({
  title,
  element,
  art,
  polygon,
  radius,
  targets,
  slots,
  slot,
  busy,
  onSlot,
  onAim,
  onCast,
  onClose,
}: {
  title: string
  element: string
  /** портрет заклинателя */
  art: string | null
  /** область в футах от заклинателя */
  polygon: Pt[]
  /** сколько футов от центра до края круга */
  radius: number
  targets: PadTarget[]
  slots: { level: number; left: number }[]
  slot: number
  busy?: boolean
  onSlot: (level: number) => void
  /** куда ведёт палец, футы от заклинателя */
  onAim: (p: Pt) => void
  onCast: () => void
  onClose: () => void
}) {
  const id = useId()
  const svg = useRef<SVGSVGElement>(null)
  const down = useRef(false)
  const pal = ELEMENT[element] ?? ELEMENT.arcane
  const aim = (e: RPointerEvent) => {
    const r = svg.current!.getBoundingClientRect()
    const k = (radius * 2 * 1.06) / r.width
    onAim({ x: (e.clientX - r.left - r.width / 2) * k, y: (e.clientY - r.top - r.height / 2) * k })
  }
  const R = radius
  const hits = targets.filter((t) => t.hit)
  const face = (t: { art: string | null; name: string }, x: number, y: number, r: number, cls: string, key: string) => (
    <g key={key} className={`ap-face ${cls}`}>
      <clipPath id={`${id}${key}`}>
        <circle cx={x} cy={y} r={r} />
      </clipPath>
      <circle cx={x} cy={y} r={r} className="ap-face-bg" />
      {!t.art && (
        <text x={x} y={y} fontSize={r * 1.15} className="ap-letter">
          {t.name.charAt(0)}
        </text>
      )}
      {t.art && <image href={t.art} x={x - r} y={y - r} width={r * 2} height={r * 2} preserveAspectRatio="xMidYMin slice" clipPath={`url(#${id}${key})`} />}
      <circle cx={x} cy={y} r={r} className="ap-face-rim" />
    </g>
  )
  return (
    <div className="ap-pad" role="dialog" aria-label={title}>
      <svg
        ref={svg}
        viewBox={`${-R * 1.06} ${-R * 1.06} ${R * 2.12} ${R * 2.12}`}
        className="ap-dial"
        onPointerDown={(e) => {
          down.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
          aim(e)
        }}
        onPointerMove={(e) => down.current && aim(e)}
        onPointerUp={() => (down.current = false)}
      >
        <defs>
          <radialGradient id={`${id}f`} gradientUnits="userSpaceOnUse" cx="0" cy="0" r={R}>
            <stop offset="0" stopColor={pal[1]} stopOpacity="0.75" />
            <stop offset="1" stopColor={pal[2]} stopOpacity="0.32" />
          </radialGradient>
          <clipPath id={`${id}c`}>
            <circle r={R} />
          </clipPath>
        </defs>
        <circle r={R} className="ap-disc" />
        {[1 / 3, 2 / 3].map((k) => (
          <circle key={k} r={R * k} className="ap-ring" />
        ))}
        <g clipPath={`url(#${id}c)`}>
          <polygon points={polygon.map((p) => `${p.x},${p.y}`).join(' ')} fill={`url(#${id}f)`} stroke={pal[1]} className="ap-area" />
        </g>
        {Array.from({ length: 24 }, (_, i) => {
          const a = (i / 24) * Math.PI * 2
          const l = i % 6 ? 0.975 : 0.945
          return <line key={i} className="ap-tick" x1={Math.cos(a) * R} y1={Math.sin(a) * R} x2={Math.cos(a) * R * l} y2={Math.sin(a) * R * l} />
        })}
        <circle r={R} className="ap-rim" />
        {targets.map((t) => face(t, t.dx, t.dy, Math.max(R * 0.062, t.size * 2.5), `is-${t.side}${t.hit ? ' is-hit' : ''}`, t.id))}
        {face({ art, name: '' }, 0, 0, R * 0.075, 'is-self', 'self')}
      </svg>

      <div className="ap-side">
        <CloseButton className="ap-x" onClick={onClose} label="Отменить" />
        <h2>{title}</h2>
        <ul className="ap-hits">
          {hits.map((t) => (
            <li key={t.id} className={`is-${t.side}`} title={t.name}>
              {t.art ? <img src={t.art} alt={t.name} draggable={false} /> : <span>{t.name.charAt(0)}</span>}
              {t.note && <b>{t.note}</b>}
            </li>
          ))}
        </ul>
        {slots.length > 0 && (
          <Segmented
            className="ap-slots"
            label="Ячейка"
            value={String(slot)}
            options={slots.map((x) => ({ value: String(x.level), label: ROMAN[x.level], disabled: !x.left }))}
            onChange={(v) => onSlot(Number(v))}
          />
        )}
        <Button variant="frame" className="ap-cast" disabled={busy} onClick={onCast}>
          Сотворить
        </Button>
      </div>
    </div>
  )
}
