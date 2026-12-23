/**
 * Глобус шага «Климат и размер»: карта лежит на шаре как прямоугольник широт и долгот. Чистая геометрия:
 * размер карты в км ↔ доля планеты, поворот шара и обратно — от точки экрана к широте и долготе.
 * Шар единичный, экран: x вправо, y вверх, z к смотрящему. Широта — радианы, север плюс.
 */

/** От полюса до полюса, км: планета размером с Землю */
export const PLANET_KM = 20000
/** меньше сервер не примет (schemas/homebrew.py, HomebrewMapClimate.share) */
export const MIN_SHARE = 0.05

export interface Span {
  /** доля пути от полюса до полюса по высоте карты */
  share: number
  /** широта середины карты, −1…1 */
  center: number
}
export interface View {
  /** поворот вокруг оси; 0 — середина карты перед глазами */
  spin: number
  /** наклон: широта в середине шара */
  tilt: number
}

const HALF = Math.PI / 2
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const round = (v: number) => Math.round(v * 100) / 100

/** Ширина карты в км, если по высоте она занимает share планеты */
export const kmOfShare = (share: number, aspect: number) => Math.round(share * PLANET_KM * aspect)

/** Доля планеты для карты такой ширины; маленькая карта на шаре — не меньше MIN_SHARE */
export const shareOfKm = (km: number, aspect: number) => fitSpan({ share: km / (PLANET_KM * aspect), center: 0 }).share

/** Карта целиком между полюсами; почти весь мир — это весь мир */
export function fitSpan({ share, center }: Span): Span {
  const s = share > 0.965 ? 1 : round(clamp(share, MIN_SHARE, 1))
  const room = round(1 - s)
  // «+ 0» убирает −0
  return { share: s, center: round(clamp(center, -room, room)) + 0 }
}

/** Полуширина карты по долготе, радианы */
export const halfLon = (share: number, aspect: number) => Math.min(Math.PI, share * HALF * aspect)

/** Широта и долгота (от середины карты) → точка единичного шара на экране; z < 0 — с обратной стороны */
export function project(lat: number, lon: number, v: View): [number, number, number] {
  const a = lon + v.spin
  const x = Math.cos(lat) * Math.sin(a)
  const y = Math.sin(lat)
  const z = Math.cos(lat) * Math.cos(a)
  return [x, y * Math.cos(v.tilt) - z * Math.sin(v.tilt), y * Math.sin(v.tilt) + z * Math.cos(v.tilt)]
}

/** Точка экрана → широта и долгота; мимо шара — ближайшая точка его края */
export function unproject(px: number, py: number, v: View): { lat: number; lon: number; hit: boolean } {
  const r = Math.hypot(px, py)
  const k = r > 1 ? 1 / r : 1
  const x = px * k
  const sy = py * k
  const sz = Math.sqrt(Math.max(0, 1 - x * x - sy * sy))
  const y = sy * Math.cos(v.tilt) + sz * Math.sin(v.tilt)
  const z = sz * Math.cos(v.tilt) - sy * Math.sin(v.tilt)
  const lon = Math.atan2(x, z) - v.spin
  return { lat: Math.asin(clamp(y, -1, 1)), lon: Math.atan2(Math.sin(lon), Math.cos(lon)), hit: r <= 1 }
}

export type Edge = 'top' | 'bottom' | 'left' | 'right'

/** Потянули за край до широты lat или долготы lon. Верх и низ: другой край на месте; бока: на месте середина */
export function pullEdge(edge: Edge, s: Span, to: { lat: number; lon: number }, aspect: number): Span {
  if (edge === 'left' || edge === 'right') return fitSpan({ share: Math.abs(to.lon) / (HALF * aspect), center: s.center })
  const up = edge === 'top'
  const fixed = s.center + (up ? -s.share : s.share)
  const share = fitSpan({ share: ((up ? 1 : -1) * (to.lat / HALF - fixed)) / 2, center: 0 }).share
  return fitSpan({ share, center: fixed + (up ? share : -share) })
}

/** Середины краёв карты: широта и долгота ручек */
export function edges(s: Span, aspect: number): Record<Edge, [number, number]> {
  const c = s.center * HALF
  const w = halfLon(s.share, aspect)
  return { top: [(s.center + s.share) * HALF, 0], bottom: [(s.center - s.share) * HALF, 0], left: [c, -w], right: [c, w] }
}

/** Шар наклонён к карте, но не до конца: полюс остаётся сверху */
export const tiltOf = (s: Span) => s.center * HALF * 0.6
