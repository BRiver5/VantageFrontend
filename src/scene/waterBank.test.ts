import { describe, expect, it } from 'vitest'
import { bankHatches, waterField } from './water'

describe('штрихи откоса у воды', () => {
  it('прямая река: штрихи на обоих берегах, поперёк берега и к воде', () => {
    // река вдоль y, x ∈ [150, 250]
    const f = waterField(
      [
        {
          id: 'w',
          points: [
            { x: 200, y: -50 },
            { x: 200, y: 450 },
          ],
          radius: 50,
        },
      ],
      400,
      400,
      4,
    )
    const hs = bankHatches(f)
    expect(hs.length).toBeGreaterThan(40)
    for (const [x, , nx, ny, len] of hs) {
      // точка — на берегу (около x = 150 или 250)
      expect(Math.min(Math.abs(x - 150), Math.abs(x - 250))).toBeLessThan(6)
      // направление — поперёк берега (по x), к воде (к x = 200), с небольшим разбросом
      expect(Math.abs(nx)).toBeGreaterThan(0.95)
      expect(Math.abs(ny)).toBeLessThan(0.3)
      expect(Math.sign(nx)).toBe(Math.sign(200 - x))
      expect(len).toBeGreaterThanOrEqual(5)
      expect(len).toBeLessThanOrEqual(16)
    }
  })

  it('без воды — штрихов нет', () => {
    expect(bankHatches(waterField([], 200, 200, 4))).toEqual([])
  })
})
