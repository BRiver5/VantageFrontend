import { describe, expect, it } from 'vitest'
import { hashString, seededRandom } from './random'

// Эталоны сняты с прежних копий в кубиках, письмах, мебели, демо, прогнозе боя и звуках.
// Если тест упал — поменялся алгоритм, и сохранённые узоры и раскладки выглядят иначе.
describe('seededRandom', () => {
  it('даёт эталонный ряд mulberry32', () => {
    const take = (seed: number) => {
      const r = seededRandom(seed)
      return [r(), r(), r()]
    }
    expect(take(1)).toEqual([0.6270739405881613, 0.002735721180215478, 0.5274470399599522])
    expect(take(42)).toEqual([0.6011037519201636, 0.44829055899754167, 0.8524657934904099])
    expect(take(4294967295)).toEqual([0.8964226141106337, 0.189478256739676, 0.7156526781618595])
  })

  it('сид 0 — свой ряд, не как у 1', () => {
    expect(seededRandom(0)()).toBe(0.26642920868471265)
  })

  it('сид берётся по модулю 2^32', () => {
    expect(seededRandom(-1)()).toBe(seededRandom(4294967295)())
    expect(seededRandom(2 ** 32 + 42)()).toBe(seededRandom(42)())
    expect(seededRandom(42.9)()).toBe(seededRandom(42)())
  })

  it('числа в [0, 1)', () => {
    const r = seededRandom(7)
    for (let i = 0; i < 1000; i++) {
      const v = r()
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })
})

describe('hashString', () => {
  it('даёт эталонный FNV-1a', () => {
    expect(hashString('')).toBe(2166136261)
    expect(hashString('Vantage')).toBe(3630983149)
    expect(hashString('ёж')).toBe(2400813822)
  })

  it('соль меняет хеш', () => {
    expect(hashString('Vantage', 3)).toBe(2409427496)
  })
})
