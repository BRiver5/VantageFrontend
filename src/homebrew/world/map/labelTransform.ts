/** Рамка трансформации подписи: как меняются размер, наклон и изгиб, пока тянут за ручки. */
import type { HomebrewMapLabel } from '../../../api'
import type { Pt } from './vectorBase'

export type GizmoHandle = 'nw' | 'ne' | 'se' | 'sw' | 'rotate' | 'curve'

export const SIZE_MIN = 0.4
export const SIZE_MAX = 4
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const deg = (r: number) => (r * 180) / Math.PI

/** Угол в (-180, 180] */
export function normAngle(a: number): number {
  let x = a % 360
  if (x > 180) x -= 360
  if (x <= -180) x += 360
  return x
}

export interface GizmoDrag {
  handle: GizmoHandle
  /** центр подписи и точка, где схватили (пиксели карты) */
  c: Pt
  start: Pt
  orig: Pick<HomebrewMapLabel, 'size' | 'angle' | 'curve'>
  /** ширина рамки подписи, px карты — для изгиба */
  width: number
}

/** Новое значение по положению мыши; snap — Shift: наклон шагом 15°, размер шагом 10% */
export function gizmoPatch(d: GizmoDrag, p: Pt, snap: boolean): Partial<HomebrewMapLabel> {
  const [cx, cy] = d.c
  if (d.handle === 'rotate') {
    const a0 = Math.atan2(d.start[1] - cy, d.start[0] - cx)
    const a1 = Math.atan2(p[1] - cy, p[0] - cx)
    let angle = normAngle(d.orig.angle + deg(a1 - a0))
    if (snap) angle = normAngle(Math.round(angle / 15) * 15)
    else if (Math.abs(angle) < 2) angle = 0 // ровно по горизонтали — притягивается
    return { angle: Math.round(angle * 10) / 10 }
  }
  if (d.handle === 'curve') {
    // по оси подписи: тянем середину вверх — дуга горбом, вниз — чашей
    const t = (-d.orig.angle * Math.PI) / 180
    const ly = (q: Pt) => (q[0] - cx) * Math.sin(t) + (q[1] - cy) * Math.cos(t)
    let curve = clamp((d.orig.curve ?? 0) - (ly(p) - ly(d.start)) / Math.max(40, d.width * 0.35), -1, 1)
    if (Math.abs(curve) < 0.03) curve = 0
    return { curve: Math.round(curve * 100) / 100 }
  }
  const d0 = Math.max(4, Math.hypot(d.start[0] - cx, d.start[1] - cy))
  let size = clamp((d.orig.size * Math.hypot(p[0] - cx, p[1] - cy)) / d0, SIZE_MIN, SIZE_MAX)
  if (snap) size = clamp(Math.round(size * 10) / 10, SIZE_MIN, SIZE_MAX)
  return { size: Math.round(size * 100) / 100 }
}

/** Подсказка у ручки, пока её тянут */
export function gizmoReadout(h: GizmoHandle, lb: HomebrewMapLabel): string {
  if (h === 'rotate') return `${Math.round(lb.angle)}°`
  if (h === 'curve') return `изгиб ${Math.round((lb.curve ?? 0) * 100)}`
  return `${Math.round(lb.size * 100)}%`
}
