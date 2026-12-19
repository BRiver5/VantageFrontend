/**
 * «Только в области»: перекраска по климату и новые реки меняют карту лишь там, где закрашена
 * область заселения (маска размера масок, 1 — внутри).
 */
import type { HomebrewMapLine } from '../../../api'
import type { River } from './hydrology'

/** Каналы RGBA из src переносятся в dst только в клетках области */
export function mergeInArea(dst: Uint8ClampedArray, src: ArrayLike<number>, area: Uint8Array) {
  for (let i = 0; i < area.length; i++) {
    if (!area[i]) continue
    const k = i * 4
    dst[k] = src[k]
    dst[k + 1] = src[k + 1]
    dst[k + 2] = src[k + 2]
    dst[k + 3] = src[k + 3]
  }
}

/** Доля точек линии (в долях карты) внутри области */
export function shareInArea(points: [number, number][], area: Uint8Array, w: number, h: number): number {
  if (!points.length) return 0
  let n = 0
  for (const [x, y] of points) {
    const cx = Math.min(w - 1, Math.max(0, Math.floor(x * w)))
    const cy = Math.min(h - 1, Math.max(0, Math.floor(y * h)))
    if (area[cy * w + cx]) n++
  }
  return n / points.length
}

/** Реки области заменяются новыми; реки, что в основном снаружи, остаются как были */
export function riversInArea(
  lines: HomebrewMapLine[],
  rivers: River[],
  area: Uint8Array,
  w: number,
  h: number,
  max: number,
  newId: () => string,
): HomebrewMapLine[] {
  const inside = (pts: [number, number][]) => shareInArea(pts, area, w, h) >= 0.5
  const keep = lines.filter((l) => l.kind !== 'river' || !inside(l.points))
  const fresh = rivers.filter((r) => inside(r.points))
  return [...keep, ...fresh.slice(0, Math.max(0, max - keep.length)).map((r) => ({ id: newId(), kind: 'river' as const, width: r.width, points: r.points }))]
}
