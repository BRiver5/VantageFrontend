import { describe, expect, it } from 'vitest'
import { convergence, damagePmf, exampleOgre, exampleParty, hitCurve, luckDensity, outcomesByCount } from './guideData'

describe('данные статьи', () => {
  it('распределение 2к8+4: от 6 до 20, сумма 1, чаще всего 13', () => {
    const d = damagePmf([{ n: 2, d: 8 }], 4)
    expect(d[0].value).toBe(6)
    expect(d[d.length - 1].value).toBe(20)
    expect(d.reduce((s, x) => s + x.p, 0)).toBeCloseTo(1)
    expect(d.reduce((a, b) => (b.p > a.p ? b : a)).value).toBe(13)
  })
  it('шанс попасть ограничен 5–95%', () => {
    const c = hitCurve(5, 5, 26)
    expect(c[0].y).toBe(0.95)
    expect(c[c.length - 1].y).toBe(0.05)
  })
  it('оценка сходится к итоговой', () => {
    const pts = convergence(exampleParty(), [0, 1, 2].map(exampleOgre), 600, 3, [10, 100, 600])
    expect(pts.map((p) => p.x)).toEqual([10, 100, 600])
    expect(pts[2].y).toBeGreaterThan(0.3)
    expect(pts[2].y).toBeLessThan(0.8)
  })
  it('чем больше огров, тем меньше побед', () => {
    const rows = outcomesByCount(exampleParty(), exampleOgre, [1, 3, 5], 400)
    expect(rows[0].r.win).toBeGreaterThan(rows[1].r.win)
    expect(rows[1].r.win).toBeGreaterThan(rows[2].r.win)
  })
  it('удача: треугольник с пиком на ×1', () => {
    const l = luckDensity(10)
    expect(l[0].y).toBe(0)
    expect(l[5].x).toBeCloseTo(1)
    expect(l[5].y).toBeGreaterThan(l[4].y)
  })
})
