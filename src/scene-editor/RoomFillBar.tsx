/**
 * Кнопки у контура обставленного помещения: принять, убрать, ещё раз.
 * Держатся у точки карты at и ходят за камерой (позиция — каждый кадр, без перерисовки React).
 */
import { Check, Loader2, RefreshCw, X } from 'lucide-react'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import type { MapCanvasHandle } from '../maps/render/types'
import type { Pt } from '../maps/types'

type Props = {
  canvas: RefObject<MapCanvasHandle | null>
  /** контур помещения: кнопки — над его верхним краем, посередине */
  poly: Pt[]
  label: string
  busy: boolean
  onAccept: () => void
  onReject: () => void
  onRetry: () => void
}

export function RoomFillBar({ canvas, poly, label, busy, onAccept, onReject, onRetry }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const at = useMemo(() => {
    const xs = poly.map((q) => q.x)
    return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: Math.min(...poly.map((q) => q.y)) }
  }, [poly])
  useEffect(() => {
    let raf = 0
    const tick = () => {
      const c = canvas.current
      const el = box.current
      if (c && el) {
        const p = c.toClient(at)
        el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, calc(-100% - 10px))`
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [canvas, at])
  return (
    <div ref={box} className="se-fillbar" role="toolbar" aria-label="Обстановка помещения">
      <span className="se-fillbar-label">{busy ? 'Расставляем…' : label}</span>
      <button type="button" className="se-bbtn is-icon is-accent" title="Принять" aria-label="Принять" disabled={busy} onClick={onAccept}>
        <Check aria-hidden="true" />
      </button>
      <button type="button" className="se-bbtn is-icon is-danger" title="Убрать всё расставленное" aria-label="Убрать" disabled={busy} onClick={onReject}>
        <X aria-hidden="true" />
      </button>
      <button type="button" className="se-bbtn is-icon" title="Расставить ещё раз, по-другому" aria-label="Ещё раз" disabled={busy} onClick={onRetry}>
        {busy ? <Loader2 className="se-spin" aria-hidden="true" /> : <RefreshCw aria-hidden="true" />}
      </button>
    </div>
  )
}
