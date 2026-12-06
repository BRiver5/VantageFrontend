/** Кольца выбранного источника света на холсте: какое схватили и как его тянуть. */
import type { MapLight, Pt } from '../maps/types'

export type LightRing = 'bright' | 'dim'
type Radii = Pick<MapLight, 'bright_ft' | 'dim_ft'>

/** кольцо под точкой p (в пикселях карты) или null; ppf — пикселей в футе, tol — допуск в пикселях */
export function ringAt(l: Radii & Pt, p: Pt, ppf: number, tol: number): LightRing | null {
  const d = Math.hypot(p.x - l.x, p.y - l.y)
  // у самого центра — значок: его таскают целиком
  if (d < tol * 2) return null
  const toBright = Math.abs(d - l.bright_ft * ppf)
  const toDim = Math.abs(d - (l.bright_ft + l.dim_ft) * ppf)
  if (Math.min(toBright, toDim) > tol) return null
  // кольца совпали (тусклого нет): снаружи тянем тусклый, внутри — яркий
  if (Math.abs(toBright - toDim) < 1e-6) return d >= l.bright_ft * ppf ? 'dim' : 'bright'
  return toBright < toDim ? 'bright' : 'dim'
}

/**
 * Новый радиус кольца в футах → яркий и тусклый. Яркое кольцо держит внешний край на месте
 * (тусклое ужимается), пока не упрётся в него — дальше раздвигает. snap — кратно 5 фт.
 */
export function dragRing(l: Radii, ring: LightRing, ft: number, snap: boolean): Radii {
  const r = Math.max(0, snap ? Math.round(ft / 5) * 5 : Math.round(ft))
  if (ring === 'dim') return { bright_ft: l.bright_ft, dim_ft: Math.max(0, r - l.bright_ft) }
  const outer = l.bright_ft + l.dim_ft
  return { bright_ft: r, dim_ft: Math.max(0, outer - r) }
}
