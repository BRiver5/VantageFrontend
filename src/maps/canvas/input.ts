/**
 * Ввод на холсте карты: свой обработчик (onPointer) решает первым, иначе — пан камеры; колесо —
 * масштаб у курсора (если не съел инструмент); два пальца — щипок. Короткий клик без пана — дверь,
 * потом жетон, потом onPointer('up').
 */
import type { PointerEvent as RPointerEvent, WheelEvent as RWheelEvent } from 'react'
import { doorAt, tokenAt } from '../render/hit'
import type { MapToken, Pt } from '../types'
import type { CanvasState } from './state'

export type CanvasInputProps = {
  onPointer?: (kind: 'down' | 'move' | 'up', p: Pt, e: RPointerEvent) => boolean | void
  onWheelTool?: (e: RWheelEvent) => boolean
  onToken?: (t: MapToken, e: RPointerEvent) => void
  onDoor?: (wallId: string) => void
}

/** обработчики для <canvas>: собираются заново на каждый рендер, с текущими пропсами */
export function canvasInput(s: CanvasState, { onPointer, onWheelTool, onToken, onDoor }: CanvasInputProps) {
  const { canvas, cam, dirty, flight, drag, pinch, props, drawnPos, unseen } = s
  const toMap = (e: { clientX: number; clientY: number }) => {
    const r = canvas.current!.getBoundingClientRect()
    const v = cam.current
    return { x: (e.clientX - r.left - v.x) / v.k, y: (e.clientY - r.top - v.y) / v.k }
  }
  return {
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    onWheel: (e: RWheelEvent<HTMLCanvasElement>) => {
      if (onWheelTool?.(e)) return
      const v = cam.current
      const r = canvas.current!.getBoundingClientRect()
      const mx = e.clientX - r.left
      const my = e.clientY - r.top
      const k2 = Math.max(0.15, Math.min(6, v.k * (e.deltaY < 0 ? 1.12 : 0.89)))
      v.x = mx - ((mx - v.x) / v.k) * k2
      v.y = my - ((my - v.y) / v.k) * k2
      v.k = k2
      v.touched = true
      dirty.current = true
    },
    onPointerDown: (e: RPointerEvent<HTMLCanvasElement>) => {
      canvas.current?.setPointerCapture(e.pointerId)
      pinch.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const p = toMap(e)
      const used = pinch.current.size === 1 && onPointer?.('down', p, e)
      drag.current = { x: e.clientX, y: e.clientY, cx: cam.current.x, cy: cam.current.y, moved: false, pan: !used && e.button !== 2 }
    },
    onPointerMove: (e: RPointerEvent<HTMLCanvasElement>) => {
      const prev = pinch.current.get(e.pointerId)
      if (prev) pinch.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pinch.current.size === 2 && prev) {
        // щипок: масштаб по расстоянию между пальцами
        const [a, b] = [...pinch.current.values()]
        const other = [...pinch.current.entries()].find(([id]) => id !== e.pointerId)![1]
        const d0 = Math.hypot(prev.x - other.x, prev.y - other.y)
        const d1 = Math.hypot(a.x - b.x, a.y - b.y)
        if (d0 > 0) {
          const v = cam.current
          const r = canvas.current!.getBoundingClientRect()
          const mx = (a.x + b.x) / 2 - r.left
          const my = (a.y + b.y) / 2 - r.top
          const k2 = Math.max(0.15, Math.min(6, (v.k * d1) / d0))
          v.x = mx - ((mx - v.x) / v.k) * k2
          v.y = my - ((my - v.y) / v.k) * k2
          v.k = k2
          v.touched = true
          dirty.current = true
        }
        return
      }
      const d = drag.current
      const p = toMap(e)
      if (d && Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 4) d.moved = true
      if (d?.pan && d.moved) {
        flight.current = null
        cam.current.x = d.cx + e.clientX - d.x
        cam.current.y = d.cy + e.clientY - d.y
        cam.current.touched = true
        dirty.current = true
        return
      }
      onPointer?.('move', p, e)
    },
    onPointerUp: (e: RPointerEvent<HTMLCanvasElement>) => {
      pinch.current.delete(e.pointerId)
      const d = drag.current
      drag.current = null
      const p = toMap(e)
      if (d?.pan && !d.moved) {
        const { map: m, viewer: vw } = props.current
        const door = doorAt(m, vw.isDm, p)
        if (door && onDoor) return onDoor(door)
        const t = tokenAt(m, vw.isDm, drawnPos.current, p, unseen.current)
        if (t && onToken) return onToken(t, e)
      }
      if (!d?.pan) onPointer?.('up', p, e)
      else if (!d.moved) onPointer?.('up', p, e)
    },
    onPointerCancel: (e: RPointerEvent<HTMLCanvasElement>) => {
      pinch.current.delete(e.pointerId)
      drag.current = null
    },
  }
}
