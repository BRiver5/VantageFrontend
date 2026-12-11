/** Ручка поворота выбранного объекта: кружок над верхним краем рамки (с учётом поворота). */
import type { MapObject, Pt } from '../maps/types'

/** где ручка: над серединой верхнего края, gap — отступ в px карты */
export function rotateHandleOf(o: Pick<MapObject, 'x' | 'y' | 'h' | 'rotation' | 'scale'>, gap: number): { handle: Pt; base: Pt } {
  const a = (o.rotation * Math.PI) / 180
  const top = (o.h * (o.scale ?? 1)) / 2
  const at = (d: number) => ({ x: o.x + Math.sin(a) * d, y: o.y - Math.cos(a) * d })
  return { handle: at(top + gap), base: at(top) }
}

/** угол объекта, если ручку тянут в точку p: 0° — ручка над центром; snap — шаг в градусах (0 — свободно) */
export function rotationAt(center: Pt, p: Pt, snap = 15): number {
  const deg = ((Math.atan2(p.x - center.x, -(p.y - center.y)) * 180) / Math.PI + 360) % 360
  const r = snap > 0 ? Math.round(deg / snap) * snap : Math.round(deg)
  return r % 360
}

type Box = Pick<MapObject, 'x' | 'y' | 'w' | 'h' | 'rotation' | 'scale'>

/** точка в осях объекта (центр — 0, без поворота) */
export function toLocal(o: Pick<MapObject, 'x' | 'y' | 'rotation'>, p: Pt): Pt {
  const a = (-o.rotation * Math.PI) / 180
  const dx = p.x - o.x
  const dy = p.y - o.y
  return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) }
}

/** Ручки размера — углы рамки (с поворотом): ↖ ↗ ↘ ↙ */
export function cornerHandlesOf(o: Box): Pt[] {
  const a = (o.rotation * Math.PI) / 180
  const k = o.scale ?? 1
  const hw = (o.w * k) / 2
  const hh = (o.h * k) / 2
  return [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ].map(([x, y]) => ({ x: o.x + x * Math.cos(a) - y * Math.sin(a), y: o.y + x * Math.sin(a) + y * Math.cos(a) }))
}

/**
 * Размер, если угол рамки тянут в p (центр стоит на месте):
 * пропорционально — новый scale по расстоянию до центра; stretch — ширина и высота отдельно (в осях объекта).
 * snap — шаг масштаба (0 — свободно).
 */
export function resizeAt(o: Box, start: Box, from: Pt, p: Pt, stretch: boolean, snap = 0.05): Partial<MapObject> {
  if (stretch) {
    const q = toLocal(o, p)
    const k = start.scale ?? 1
    const w = Math.max(4, Math.round((Math.abs(q.x) * 2) / k))
    const h = Math.max(4, Math.round((Math.abs(q.y) * 2) / k))
    return { w, h }
  }
  const d0 = Math.max(1, Math.hypot(from.x - start.x, from.y - start.y))
  const d1 = Math.hypot(p.x - start.x, p.y - start.y)
  let s = ((start.scale ?? 1) * d1) / d0
  if (snap > 0) s = Math.round(s / snap) * snap
  return { scale: Math.min(10, Math.max(0.1, +s.toFixed(3))) }
}
