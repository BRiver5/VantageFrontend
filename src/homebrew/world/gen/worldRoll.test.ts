import { describe, expect, it } from 'vitest'
import { latitudeRange, latOf, LATITUDE_PLACE } from '../map/climate'
import { rollText, rollWorld } from './worldRoll'

describe('мир от сида', () => {
  it('тот же бросок и те же замки — тот же мир', () => {
    expect(rollWorld(12345, new Set(), null, 'sea')).toEqual(rollWorld(12345, new Set(), null, 'sea'))
    expect(rollWorld(12345, new Set(), null)).not.toEqual(rollWorld(54321, new Set(), null))
  })

  it('запертое остаётся, остальное меняется; части не зависят друг от друга', () => {
    const a = rollWorld(111, new Set(), null)
    const b = rollWorld(222, new Set(['shape', 'peoples']), a)
    expect([b.preset, b.terrain, b.realms, b.culture]).toEqual([a.preset, a.terrain, a.realms, a.culture])
    // незапертые части — те же, что у броска 222 без замков
    const free = rollWorld(222, new Set(), null)
    expect([b.share, b.center, b.temperature, b.humidity]).toEqual([free.share, free.center, free.temperature, free.humidity])
  })

  it('значения в границах, которые примет сервер', () => {
    for (let roll = 1; roll < 300; roll++) {
      const w = rollWorld(roll, new Set(), null, 'dark')
      expect(w.share).toBeGreaterThanOrEqual(0.05)
      expect(w.share).toBeLessThanOrEqual(1)
      expect(Math.abs(w.center)).toBeLessThanOrEqual(1)
      expect(Math.abs(w.temperature)).toBeLessThanOrEqual(1)
      expect(Math.abs(w.humidity)).toBeLessThanOrEqual(1)
      expect(w.realms).toBeGreaterThanOrEqual(2)
      expect(w.realms).toBeLessThanOrEqual(8)
      expect(w.terrain).toBeGreaterThan(0)
      expect(Object.values(rollText(w)).every((t) => t.length > 0)).toBe(true)
    }
  })
})

describe('положение на планете', () => {
  it('прежние «весь мир / север / юг» считаются как раньше', () => {
    const h = 100
    for (const y of [0, 25, 50, 75, 99]) {
      const t = (y + 0.5) / h
      expect(latOf(y, h, 'globe')).toBeCloseTo(Math.abs(t - 0.5) * 2, 6)
      expect(latOf(y, h, 'north')).toBeCloseTo(0.92 - 0.84 * t, 6)
      expect(latOf(y, h, 'south')).toBeCloseTo(0.08 + 0.84 * t, 6)
    }
    expect(LATITUDE_PLACE.globe).toEqual({ share: 1, center: 0 })
  })

  it('доля и середина: экваториальная полоса тёплая, карта за полюсом не холоднее полюса', () => {
    const eq = { latitude: 'globe' as const, share: 0.2, center: 0 }
    expect(latOf(0, 100, eq)).toBeLessThan(0.25)
    expect(latitudeRange(eq)).toEqual([18, -18])
    const polar = { latitude: 'globe' as const, share: 0.4, center: 0.8 }
    expect(latitudeRange(polar)[0]).toBe(90)
    for (let y = 0; y < 100; y += 7) expect(latOf(y, 100, polar)).toBeLessThanOrEqual(1)
  })
})
