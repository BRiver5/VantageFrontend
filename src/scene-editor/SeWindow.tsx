/**
 * Плавающее окно редактора в духе BG2: гравированная рамка, заголовок — ручка для перетаскивания, × — закрыть.
 * Свойства выбранного, настройки карты, мир — всё в таких окнах поверх холста, а не колонкой справа.
 */
import { X } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'

type Props = {
  title: ReactNode
  onClose: () => void
  children: ReactNode
  /** где открыться: у правого края холста (по умолчанию) или у левого */
  side?: 'right' | 'left'
  width?: number
  /** кнопки в заголовке рядом с × */
  extra?: ReactNode
  label?: string
}

export function SeWindow({ title, onClose, children, side = 'right', width = 340, extra, label }: Props) {
  const [off, setOff] = useState({ x: 0, y: 0 })
  const grab = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null)
  return (
    <section
      className={`se-win is-${side}`}
      style={{ width, translate: `${off.x}px ${off.y}px` }}
      role="dialog"
      aria-label={label ?? (typeof title === 'string' ? title : undefined)}
      onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), onClose())}
    >
      <header
        className="se-win-head"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return
          e.currentTarget.setPointerCapture(e.pointerId)
          grab.current = { x: e.clientX, y: e.clientY, ox: off.x, oy: off.y }
        }}
        onPointerMove={(e) => {
          const g = grab.current
          if (g) setOff({ x: g.ox + e.clientX - g.x, y: g.oy + e.clientY - g.y })
        }}
        onPointerUp={() => (grab.current = null)}
      >
        <h2>{title}</h2>
        {extra}
        <button type="button" className="se-win-x" onClick={onClose} aria-label="Закрыть окно">
          <X aria-hidden="true" />
        </button>
      </header>
      <div className="se-win-body">{children}</div>
    </section>
  )
}
