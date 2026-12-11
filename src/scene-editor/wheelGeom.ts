/** Геометрия круговых колёс редактора (пространство, объект) — как у RadialMenu */
export const SIZE = 300
export const R_OUT = 146
export const R_IN = 90
export const R_DIAL = 66
export const C = SIZE / 2
/** дуга-шкала: от −135° до 135° */
export const G0 = -135
export const G1 = 135

export const polar = (r: number, deg: number) => {
  const t = ((deg - 90) * Math.PI) / 180
  return { x: C + r * Math.cos(t), y: C + r * Math.sin(t) }
}

export function sector(a0: number, a1: number, r0: number, r1: number): string {
  const p = (r: number, a: number) => {
    const q = polar(r, a)
    return `${q.x.toFixed(2)} ${q.y.toFixed(2)}`
  }
  const large = a1 - a0 > 180 ? 1 : 0
  return `M ${p(r1, a0)} A ${r1} ${r1} 0 ${large} 1 ${p(r1, a1)} L ${p(r0, a1)} A ${r0} ${r0} 0 ${large} 0 ${p(r0, a0)} Z`
}

export function arc(r: number, a0: number, a1: number): string {
  const p = polar(r, a0)
  const q = polar(r, a1)
  return `M ${p.x.toFixed(2)} ${p.y.toFixed(2)} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${q.x.toFixed(2)} ${q.y.toFixed(2)}`
}

/** доля 0..1 по шкале под курсором; el — корень колеса */
export function gaugeAt(el: Element, clientX: number, clientY: number): number {
  const r = el.getBoundingClientRect()
  const dx = clientX - (r.left + C)
  const dy = clientY - (r.top + C)
  const deg = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360
  const a = deg > 180 ? deg - 360 : deg
  return Math.max(0, Math.min(1, (a - G0) / (G1 - G0)))
}

/** колесо у курсора, но в пределах окна */
export const wheelBox = (at: { x: number; y: number }) => ({
  left: Math.max(8, Math.min(window.innerWidth - SIZE - 8, at.x - C)),
  top: Math.max(8, Math.min(window.innerHeight - SIZE - 8, at.y - C)),
})
