/**
 * Вид дверей и окон сверху: косяки, полотно (закрыто — вдоль стены, открыто — повёрнуто на петле
 * на 90° в сторону swing, с бледной дугой хода), решётки, рамы и ставни. Рисуется поверх стены.
 */
import { Graphics } from 'pixi.js'
import type { Pt } from '../maps/types'
import { defaultStyle, slotGeom } from './openings'
import type { DoorSlot, SceneWall } from './types'

const WOOD = 0x7a5230
const WOOD_DARK = 0x4a3020
const IRON = 0x3a3a40
const STEEL = 0x707078
const GLASS = 0xa8d8ea

/** прямоугольник от p вдоль направления u длиной len, толщиной th (по центру) */
function bar(g: Graphics, p: Pt, ux: number, uy: number, len: number, th: number, color: number, alpha = 1) {
  const nx = -uy * (th / 2)
  const ny = ux * (th / 2)
  const q = { x: p.x + ux * len, y: p.y + uy * len }
  g.poly([p.x + nx, p.y + ny, q.x + nx, q.y + ny, q.x - nx, q.y - ny, p.x - nx, p.y - ny]).fill({ color, alpha })
  g.poly([p.x + nx, p.y + ny, q.x + nx, q.y + ny, q.x - nx, q.y - ny, p.x - nx, p.y - ny]).stroke({
    width: Math.max(0.6, th * 0.12),
    color: 0x1d140c,
    alpha: 0.7 * alpha,
  })
}

/** полотно двери: вид зависит от стиля; от p вдоль u */
function leaf(g: Graphics, style: string, p: Pt, ux: number, uy: number, len: number, th: number) {
  if (style === 'iron') {
    bar(g, p, ux, uy, len, th, 0x5a4636)
    for (const f of [0.2, 0.8]) bar(g, { x: p.x + ux * len * f - ux * th * 0.15, y: p.y + uy * len * f - uy * th * 0.15 }, ux, uy, th * 0.3, th * 1.15, IRON)
    return
  }
  bar(g, p, ux, uy, len, th, WOOD)
  // доски — продольные риски
  const nx = -uy * th * 0.18
  const ny = ux * th * 0.18
  for (const k of [-1, 1]) {
    g.moveTo(p.x + nx * k + ux * th * 0.3, p.y + ny * k + uy * th * 0.3)
      .lineTo(p.x + nx * k + ux * (len - th * 0.3), p.y + ny * k + uy * (len - th * 0.3))
      .stroke({ width: Math.max(0.5, th * 0.08), color: WOOD_DARK, alpha: 0.6 })
  }
}

/** бледная дуга хода двери вокруг петли: от направления from к направлению to, короткой стороной */
function swingArc(g: Graphics, hinge: Pt, from: Pt, to: Pt, r: number, th: number) {
  const a0 = Math.atan2(from.y, from.x)
  const a1 = Math.atan2(to.y, to.x)
  const ccw = from.x * to.y - from.y * to.x < 0
  g.moveTo(hinge.x + Math.cos(a0) * r, hinge.y + Math.sin(a0) * r)
    .arc(hinge.x, hinge.y, r, a0, a1, ccw)
    .stroke({ width: Math.max(0.6, th * 0.15), color: 0xf2e6c8, alpha: 0.3 })
}

export function drawOpening(wall: SceneWall, d: DoorSlot): Graphics | null {
  if (d.kind === 'gap') return null
  const { a, b } = slotGeom(wall, d)
  const L = Math.hypot(b.x - a.x, b.y - a.y)
  if (L < 2) return null
  const ux = (b.x - a.x) / L
  const uy = (b.y - a.y) / L
  // наружу/внутрь: нормаль к стене, сторона — swing
  const s = d.swing ?? 1
  const nx = -uy * s
  const ny = ux * s
  const W = Math.max(4, wall.width)
  const th = Math.max(2.5, W * 0.32)
  const style = d.style ?? defaultStyle(d.kind)
  const g = new Graphics()

  if (d.kind === 'door') {
    // косяки
    for (const [p, k] of [
      [a, 1],
      [b, -1],
    ] as const)
      bar(g, { x: p.x - ux * k * W * 0.12, y: p.y - uy * k * W * 0.12 }, ux * k, uy * k, W * 0.24, W * 1.05, WOOD_DARK)
    if (style === 'bars') {
      // решётка: прутья поперёк проёма; поднята (открыта) — бледная
      const n = Math.max(3, Math.round(L / (W * 0.7)))
      for (let i = 0; i <= n; i++) {
        const c = { x: a.x + (ux * (L * i)) / n, y: a.y + (uy * (L * i)) / n }
        g.circle(c.x, c.y, Math.max(1.2, W * 0.16)).fill({ color: STEEL, alpha: d.open ? 0.25 : 1 })
      }
      g.moveTo(a.x, a.y)
        .lineTo(b.x, b.y)
        .stroke({ width: Math.max(0.8, th * 0.18), color: IRON, alpha: d.open ? 0.2 : 0.9 })
      return g
    }
    if (style === 'double') {
      const half = L / 2
      if (d.open) {
        swingArc(g, a, { x: ux, y: uy }, { x: nx, y: ny }, half, th)
        swingArc(g, b, { x: -ux, y: -uy }, { x: nx, y: ny }, half, th)
        leaf(g, 'wood', a, nx, ny, half, th)
        leaf(g, 'wood', b, nx, ny, half, th)
      } else {
        leaf(g, 'wood', a, ux, uy, half, th)
        leaf(g, 'wood', b, -ux, -uy, half, th)
      }
      return g
    }
    if (d.open) {
      swingArc(g, a, { x: ux, y: uy }, { x: nx, y: ny }, L, th)
      leaf(g, style, a, nx, ny, L, th)
    } else leaf(g, style, a, ux, uy, L, th)
    return g
  }

  // окна
  const fw = W * 0.9
  for (const p of [a, b]) g.circle(p.x, p.y, Math.max(1.2, W * 0.2)).fill({ color: WOOD_DARK })
  if (style === 'slit') {
    // бойница: сплошная кладка с узкой щелью посередине
    bar(g, a, ux, uy, L, W * 0.95, 0x8a8478, 0.95)
    const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    bar(g, { x: c.x - nx * W * 0.5, y: c.y - ny * W * 0.5 }, nx, ny, W, Math.max(1.5, L * 0.12), 0x15110c)
    return g
  }
  if (style === 'bars') {
    const n = Math.max(3, Math.round(L / (W * 0.55)))
    for (let i = 1; i < n; i++) {
      const c = { x: a.x + (ux * L * i) / n, y: a.y + (uy * L * i) / n }
      g.circle(c.x, c.y, Math.max(0.8, W * 0.12)).fill({ color: IRON })
    }
    return g
  }
  if (style === 'shutters') {
    // ставни снаружи: закрыты — вдоль проёма, открыты — прижаты к стене по бокам
    const o = { x: nx * fw * 0.55, y: ny * fw * 0.55 }
    const half = L / 2
    if (d.open) {
      bar(g, { x: a.x + o.x, y: a.y + o.y }, -ux, -uy, half, th * 0.7, WOOD)
      bar(g, { x: b.x + o.x, y: b.y + o.y }, ux, uy, half, th * 0.7, WOOD)
    } else {
      bar(g, { x: a.x + o.x, y: a.y + o.y }, ux, uy, half, th * 0.7, WOOD)
      bar(g, { x: b.x + o.x, y: b.y + o.y }, -ux, -uy, half, th * 0.7, WOOD)
    }
    g.moveTo(a.x, a.y)
      .lineTo(b.x, b.y)
      .stroke({ width: Math.max(0.8, W * 0.18), color: GLASS, alpha: 0.75 })
    return g
  }
  // стекло: закрыто — стекло вдоль проёма, открыто — створки распахнуты наружу
  if (d.open) {
    const half = L / 2
    const t = Math.PI / 3
    const r = (x: number, y: number, k: number) => ({ x: x * Math.cos(t * k) - y * Math.sin(t * k), y: x * Math.sin(t * k) + y * Math.cos(t * k) })
    const u1 = r(ux, uy, s)
    const u2 = r(-ux, -uy, -s)
    bar(g, a, u1.x, u1.y, half, th * 0.45, GLASS, 0.85)
    bar(g, b, u2.x, u2.y, half, th * 0.45, GLASS, 0.85)
  } else {
    g.moveTo(a.x, a.y)
      .lineTo(b.x, b.y)
      .stroke({ width: Math.max(1, W * 0.28), color: GLASS, alpha: 0.85 })
    g.moveTo((a.x + b.x) / 2 - nx * W * 0.2, (a.y + b.y) / 2 - ny * W * 0.2)
      .lineTo((a.x + b.x) / 2 + nx * W * 0.2, (a.y + b.y) / 2 + ny * W * 0.2)
      .stroke({ width: Math.max(0.8, W * 0.1), color: WOOD_DARK })
  }
  return g
}
