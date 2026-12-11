import { describe, expect, it } from 'vitest'
import { sdAt, waterField, waterRocks } from './water'

const lake = () => waterField([{ id: 'w', points: [{ x: 400, y: 400 }], radius: 300 }], 800, 800, 4)

describe('камни в воде', () => {
  it('лежат в воде, детерминированы, плотность 0 — без камней', () => {
    const f = lake()
    const a = waterRocks(f, 1, 70)
    expect(a.length).toBeGreaterThan(3)
    for (const k of a) expect(sdAt(f, k.x, k.y)).toBeGreaterThan(k.r * 0.4)
    expect(waterRocks(f, 1, 70)).toEqual(a)
    expect(waterRocks(f, 0, 70)).toEqual([])
    expect(waterRocks(f, 0.3, 70).length).toBeLessThan(a.length)
  })

  it('avoid убирает камни', () => {
    const f = lake()
    const left = waterRocks(f, 1, 70, (x) => x > 400)
    expect(left.every((k) => k.x <= 400)).toBe(true)
  })
})
