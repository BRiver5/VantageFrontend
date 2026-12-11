/** Каркас кругового колеса редактора: подложка, сектора с иконками, центр — свой у каждого колеса */
import { useEffect, useRef, type ComponentType, type ReactNode } from 'react'
import type { LucideProps } from 'lucide-react'
import { C, polar, R_IN, R_OUT, sector, SIZE, wheelBox } from './wheelGeom'

export type WheelSector = {
  id: string
  label: string
  icon: ComponentType<LucideProps>
  run: () => void
  /** точка «включено» у края */
  on?: boolean
  /** подсвечен (текущая вкладка/стиль) */
  active?: boolean
  off?: boolean
}

type Props = {
  at: { x: number; y: number }
  label: string
  sectors: WheelSector[]
  /** что в центре; hot — подпись сектора под курсором */
  center: ReactNode
  onHot: (label: string | null) => void
  onClose: () => void
}

export function Wheel({ at, label, sectors, center, onHot, onClose }: Props) {
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const step = 360 / sectors.length
  const gap = 1.2
  const { left, top } = wheelBox(at)
  return (
    <>
      <div
        className="rm-backdrop"
        onPointerDown={(e) => {
          e.preventDefault()
          e.stopPropagation()
          onClose()
        }}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div className="rm-root" style={{ left, top, width: SIZE, height: SIZE }} onContextMenu={(e) => e.preventDefault()} role="menu" aria-label={label}>
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          {sectors.map((it, i) => {
            const a0 = i * step - step / 2 + gap
            const a1 = i * step + step / 2 - gap
            const ic = polar((R_IN + R_OUT) / 2, i * step)
            const dot = polar(R_OUT - 12, i * step)
            const Icon = it.icon
            return (
              <g
                key={it.id}
                className={`rm-sector${it.active ? ' is-on' : ''}${it.off ? ' is-off' : ''}`}
                role="menuitem"
                aria-label={it.label}
                onPointerEnter={() => onHot(it.label)}
                onPointerLeave={() => onHot(null)}
                onClick={() => !it.off && it.run()}
              >
                <path d={sector(a0, a1, R_IN, R_OUT)} />
                <Icon x={ic.x - 13} y={ic.y - 13} width={26} height={26} strokeWidth={2} />
                {it.on && <circle className="rm-dot" cx={dot.x} cy={dot.y} r={3.5} />}
              </g>
            )
          })}
          <g className="rm-dial rm-weather">
            <circle className="rm-face" cx={C} cy={C} r={R_IN - 6} />
            {center}
          </g>
        </svg>
      </div>
    </>
  )
}

/** центр: заголовок, кнопка-переключатель и подпись */
export function WheelCenter({
  title,
  sub,
  hint,
  toggle,
}: {
  title: string
  sub?: string
  hint: string
  toggle?: { on: boolean; text: [string, string]; run: () => void }
}) {
  return (
    <>
      <text className="rm-label" x={C} y={C - 40} textAnchor="middle">
        {title.length > 16 ? `${title.slice(0, 15)}…` : title}
      </text>
      {sub && (
        <text className="rm-label" x={C} y={C - 25} textAnchor="middle" opacity={0.7}>
          {sub}
        </text>
      )}
      {toggle && (
        <g
          className={`rm-toggle${toggle.on ? ' is-on' : ''}`}
          role="switch"
          aria-checked={toggle.on}
          onClick={(e) => {
            e.stopPropagation()
            toggle.run()
          }}
        >
          <circle cx={C} cy={C + 8} r={26} />
          <text className="rm-label is-dark" x={C} y={C + 12} textAnchor="middle">
            {toggle.on ? toggle.text[0] : toggle.text[1]}
          </text>
        </g>
      )}
      <text className="rm-label" x={C} y={toggle ? C + 52 : C + 10} textAnchor="middle">
        {hint}
      </text>
    </>
  )
}
