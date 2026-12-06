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
