/**
 * Витраж: стёкла (ячейки Вороного на сфере) и свинцовые перемычки между ними.
 */
import { rng, type P2 } from '../geom'
import { dot, add, sub, mul, norm, basis, spread, item, type V3, type Item } from './sphere'

/* ---------- витраж ---------- */
/**
 * Сферическая мозаика Вороного: стёкла вокруг равномерно разбросанных центров.
 * Раскладка зависит только от seed: слои витража с одним seed совпадают.
 * Стекло относится к группе 1 (≈45 %), 2 (≈40 %) или 3 (≈15 %) — слой «стёкла» с плотностью k
 * заливает группу k; так тремя слоями разных цветов витраж собирается целиком.
 */
function glassCells(seed: number): { group: number; ring: V3[] }[] {
  const rand = rng(seed)
  const sites = spread(rand, 46)
  return sites.map((c) => {
    const [e1, e2] = basis(c)
    // гномоническая проекция с центром в c: большие круги — прямые, биссектрисы — полуплоскости
    let poly: P2[] = [
      [-3, -3],
      [3, -3],
      [3, 3],
      [-3, 3],
    ]
    for (const d of sites) {
      if (d === c) continue
      const v = sub(c, d)
      const A = dot(e1, v)
      const B = dot(e2, v)
      const C = dot(c, v)
      const f = (q: P2) => C + A * q[0] + B * q[1]
      const out: P2[] = []
      poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length]
        const fa = f(a)
        const fb = f(b)
        if (fa >= 0) out.push(a)
        if (fa >= 0 !== fb >= 0) {
          const t = fa / (fa - fb)
          out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
        }
      })
      poly = out
      if (poly.length < 3) break
    }
    const ring: V3[] = []
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length]
      for (let k = 0; k < 4; k++) {
        const t = k / 4
        ring.push(norm(add(c, add(mul(e1, a[0] + (b[0] - a[0]) * t), mul(e2, a[1] + (b[1] - a[1]) * t)))))
      }
    })
    const r = rand()
    return { group: r < 0.45 ? 1 : r < 0.85 ? 2 : 3, ring }
  })
}

export function glass(seed: number, group: number): Item[] {
  return glassCells(seed)
    .filter((c) => c.group === group)
    .map((c) => item([], [{ pts: c.ring, sign: 1 }]))
}

/** Свинцовые перемычки: края стёкол (каждое ребро рисуется дважды — у обоих соседей, это не страшно) */
export function glassLead(seed: number, u: number): Item[] {
  const w = 0.008 * u
  return glassCells(seed).map((c) => {
    const pts = [...c.ring, c.ring[0]]
    return item([{ pts, w: pts.map(() => w) }], [])
  })
}
