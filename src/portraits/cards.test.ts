import { describe, expect, it } from 'vitest'
// @ts-expect-error — модуль без описания типов
import { cards } from './cards.mjs'
// @ts-expect-error — модуль без описания типов
import { field, heap } from './folds.mjs'

const line = (s: number) => {
  const p: number[][] = [],
    n: number[][] = []
  for (let i = 0; i <= 30; i++) {
    p.push([s, -i / 15, 0])
    n.push([0, 0, 1])
  }
  return { p, n, len: 2 }
}
const lcg = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647
const run = (seed: number, o = {}) => {
  const m = heap()
  cards(m, field(line, 0, 1, 24, 30, false), 0, 1, lcg(seed), { seed: 3, ...o })
  return m
}

describe('волосы пластинами', () => {
  it('один и тот же номер даёт одни и те же волосы', () => {
    expect(run(7).V).toEqual(run(7).V)
    expect(run(7).V).not.toEqual(run(8).V)
  })
  it('на вершину 12 чисел и касательная, все конечные', () => {
    const m = run(5, { wave: [0.05, 1, 0.3, 0.1], hook: 0.5, flip: 0.3 }),
      n = m.V.length / 12
    expect(m.T.length / 3).toBe(n)
    expect(m.V.every(Number.isFinite)).toBe(true)
    expect(Math.max(...m.I.slice(0, 5000))).toBeLessThan(n)
  })
  it('пластины повёрнуты лицом наружу', () => {
    const m = run(5),
      P = (i: number) => m.V.slice(i * 12, i * 12 + 3)
    let out = 0
    for (let k = 0; k < m.I.length; k += 3) {
      const [a, b, c] = [P(m.I[k]), P(m.I[k + 1]), P(m.I[k + 2])]
      if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) out++
    }
    expect(out / (m.I.length / 3)).toBeGreaterThan(0.95)
  })
  it('тень отбрасывает только верх плотного ряда, треугольники не теряются', () => {
    const cast: number[] = [],
      m = run(5, { cast, cut: 0.5 })
    expect(cast.length).toBeGreaterThan(0)
    expect(cast.length + m.I.length).toBe(run(5).I.length)
  })
})
