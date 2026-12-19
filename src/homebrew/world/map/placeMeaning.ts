/**
 * Смысл места для названия (E4 плана карты): что вокруг города — река, брод, гавань, горы, руда, лес,
 * болото, озеро, перекрёсток. Около трети городов получают говорящее название: сервер выражает смысл
 * звучанием культуры («Роттфурт», «Переброд», «Вельвад»), остальные — просто звучание культуры.
 */
import type { Grid, PlaceKind } from './settle'

export type PlaceMeaning = 'capital' | 'port' | 'river' | 'ford' | 'hills' | 'mine' | 'forest' | 'swamp' | 'lake' | 'cross'

/** Доля мест с говорящим названием */
export const MEANING_SHARE = 1 / 3

export interface MeaningFields {
  g: Grid
  river: Uint8Array
  dRiver: Float32Array
  dSea: Float32Array
  lake: Uint8Array
  /** дороги в клетках сетки */
  roads: [number, number][][]
}

const NAMED: Partial<Record<PlaceKind, true>> = { capital: true, city: true, town: true, port: true }

/** Всё, что о месте можно сказать, — по убыванию заметности */
export function meaningsAt(f: MeaningFields, i: number, kind: PlaceKind): PlaceMeaning[] {
  const { g } = f
  const x = i % g.w
  const y = Math.floor(i / g.w)
  const around = (r: number, fn: (j: number) => void) => {
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const xx = x + dx
        const yy = y + dy
        if (xx >= 0 && yy >= 0 && xx < g.w && yy < g.h && dx * dx + dy * dy <= r * r) fn(yy * g.w + xx)
      }
  }
  let lakeNear = false
  let seaNear = false
  around(3, (j) => {
    if (g.z[j] > 0) return
    if (f.lake[j]) lakeNear = true
    else seaNear = true
  })
  // клетки дорог рядом: брод — дорога по реке, перекрёсток — три дороги и больше
  const near = new Set<number>()
  let ford = false
  f.roads.forEach((road, k) => {
    for (const [px, py] of road) {
      const cx = Math.floor(px)
      const cy = Math.floor(py)
      const d2 = (cx - x) ** 2 + (cy - y) ** 2
      if (d2 <= 4) near.add(k)
      if (d2 <= 4 && cx >= 0 && cy >= 0 && cx < g.w && cy < g.h && f.river[cy * g.w + cx]) ford = true
    }
  })
  let mount = 0
  let high = 0
  let forest = 0
  let swamp = 0
  let cnt = 0
  around(4, (j) => {
    if (g.z[j] <= 0) return
    cnt++
    mount = Math.max(mount, g.mountain[j])
    high += g.z[j] > 500 ? 1 : 0
    forest += g.forest[j]
    swamp += g.swamp[j]
  })
  const share = (v: number) => (cnt ? v / cnt : 0)
  const out: PlaceMeaning[] = []
  if (kind === 'port' && seaNear) out.push('port')
  if (ford) out.push('ford')
  if (kind === 'capital') out.push('capital')
  if (near.size >= 3) out.push('cross')
  if (f.dRiver[i] <= 1) out.push('river')
  if (lakeNear) out.push('lake')
  if (mount > 0.55) out.push('mine')
  if (share(high) > 0.4 || mount > 0.25) out.push('hills')
  if (share(swamp) > 0.35) out.push('swamp')
  if (share(forest) > 0.45) out.push('forest')
  return out
}

/**
 * Смысл названия места или null (обычное звучание). rnd — свой поток случая, чтобы расстановка городов
 * от смыслов не зависела. Чаще берётся самое заметное: у брода — брод, у порта — гавань.
 */
export function pickMeaning(f: MeaningFields, i: number, kind: PlaceKind, rnd: () => number): PlaceMeaning | null {
  const a = rnd()
  const b = rnd()
  if (!NAMED[kind] || a >= MEANING_SHARE) return null
  const all = meaningsAt(f, i, kind)
  if (!all.length) return null
  return all[Math.floor(b * b * all.length)]
}
