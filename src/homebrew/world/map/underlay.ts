/** Подложка редактора карты: совмещение по двум точкам (подобие: сдвиг, поворот, масштаб). */
import type { HomebrewMapUnderlay } from '../../../api'
import type { Pt } from './vectorBase'

/** Подобие, переводящее p1→q1 и p2→q2, применённое к подложке (всё в пикселях карты) */
export function alignUnderlay(u: HomebrewMapUnderlay, W: number, H: number, p1: Pt, q1: Pt, p2: Pt, q2: Pt): HomebrewMapUnderlay {
  const pa = Math.atan2(p2[1] - p1[1], p2[0] - p1[0])
  const qa = Math.atan2(q2[1] - q1[1], q2[0] - q1[0])
  const pl = Math.hypot(p2[0] - p1[0], p2[1] - p1[1])
  const ql = Math.hypot(q2[0] - q1[0], q2[1] - q1[1])
  if (pl < 1e-6 || ql < 1e-6) return u
  const s = ql / pl
  const th = qa - pa
  const c = Math.cos(th) * s
  const sn = Math.sin(th) * s
  const tx = u.x * W - p1[0]
  const ty = u.y * H - p1[1]
  const nx = q1[0] + c * tx - sn * ty
  const ny = q1[1] + sn * tx + c * ty
  let angle = u.angle + (th * 180) / Math.PI
  angle = ((((angle + 180) % 360) + 360) % 360) - 180
  return { ...u, x: nx / W, y: ny / H, scale: Math.min(20, u.scale * s), angle }
}

export type AlignStep = 0 | 1 | 2 | 3

export const ALIGN_HINT: Record<AlignStep, string> = {
  0: 'Щёлкните заметное место на подложке (1 из 2)',
  1: 'Теперь щёлкните, где это место на карте',
  2: 'Щёлкните второе место на подложке — подальше от первого',
  3: 'И где оно на карте',
}
