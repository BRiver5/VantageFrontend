/**
 * Физика сети связей атласа (см. AtlasNetwork): тела и рёбра, подобранные константы сил,
 * детерминированный старт, кадр камеры на всю сеть и раскладка «вслепую» для «Встряхнуть».
 */
import type { GraphNode } from '../api/atlas'
import { hashString } from '../lib/random'

export interface Body {
  node: GraphNode
  x: number
  y: number
  vx: number
  vy: number
  r: number
  color: string
  phase: number
  pinned: boolean
  /** второстепенная статья (мало связей) — можно скрыть */
  minor: boolean
}

export type Edge = { a: Body; b: Body; w: number; k: number }

// подобрано прогоном на графах Планов (86 узлов, 631 связь) и Кринна (447 / ~2800): без ограничения скорости
// узлы «выстреливают» за край, без ослабления пружин у узлов-хабов всё слипается в комок
export const LINK_LEN = 90
export const REPULSE = 9000
export const SPRING = 0.02
export const GRAVITY = 0.01
export const DAMP = 0.86
export const VMAX = 8

// детерминированный «случайный» старт: одинаковая раскладка при каждом заходе
export const hash = (s: string): number => hashString(s) / 4294967295

/** Камера на всю сеть: по 3–97-му процентилю координат, чтобы одиночки на краю не мельчили всё остальное */
export function frame(bodies: Body[], w: number, h: number) {
  const xs = bodies.map((b) => b.x).sort((a, b) => a - b)
  const ys = bodies.map((b) => b.y).sort((a, b) => a - b)
  const q = (a: number[], p: number) => a[Math.floor(p * (a.length - 1))]
  const [x0, x1, y0, y1] = [q(xs, 0.03), q(xs, 0.97), q(ys, 0.03), q(ys, 0.97)]
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, k: Math.min(2, w / (x1 - x0 + 120), h / (y1 - y0 + 120)) }
}

/**
 * Новая раскладка «вслепую» (для «Встряхнуть»): та же физика, но от новой случайной расстановки и без отрисовки —
 * сеть приходит в другой локальный минимум, то есть заметно меняет вид. ~300 шагов: на Кринне (447 узлов) — доли секунды.
 */
export function relayout(bodies: Body[], edges: Edge[]): [number, number][] {
  const n = bodies.length
  const R = 40 * Math.sqrt(n)
  const idx = new Map(bodies.map((b, i) => [b, i]))
  const x = new Float64Array(n)
  const y = new Float64Array(n)
  const vx = new Float64Array(n)
  const vy = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2
    const d = Math.sqrt(Math.random()) * R
    x[i] = Math.cos(a) * d
    y[i] = Math.sin(a) * d
  }
  const E = edges.map((e) => [idx.get(e.a)!, idx.get(e.b)!, e.k] as const)
  let heat = 1
  for (let step = 0; step < 320; step++) {
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let dx = x[i] - x[j]
        let dy = y[i] - y[j]
        let d2 = dx * dx + dy * dy
        if (d2 < 1) {
          dx = Math.random() - 0.5
          dy = Math.random() - 0.5
          d2 = 1
        }
        const d = Math.sqrt(d2)
        const f = (REPULSE * heat) / d2
        dx = (dx / d) * f
        dy = (dy / d) * f
        vx[i] += dx
        vy[i] += dy
        vx[j] -= dx
        vy[j] -= dy
      }
    }
    for (const [a, b, k] of E) {
      const dx = x[b] - x[a]
      const dy = y[b] - y[a]
      const d = Math.sqrt(dx * dx + dy * dy) || 1
      const f = (d - LINK_LEN) * SPRING * heat * k
      vx[a] += (dx / d) * f
      vy[a] += (dy / d) * f
      vx[b] -= (dx / d) * f
      vy[b] -= (dy / d) * f
    }
    const damp = DAMP - 0.14 * heat
    for (let i = 0; i < n; i++) {
      vx[i] = (vx[i] - x[i] * GRAVITY * heat) * damp
      vy[i] = (vy[i] - y[i] * GRAVITY * heat) * damp
      const v = Math.hypot(vx[i], vy[i])
      if (v > VMAX) {
        vx[i] *= VMAX / v
        vy[i] *= VMAX / v
      }
      x[i] += vx[i]
      y[i] += vy[i]
    }
    heat = Math.max(0.05, heat * 0.99)
  }
  return bodies.map((_, i) => [x[i], y[i]])
}
