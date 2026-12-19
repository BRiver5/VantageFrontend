import { describe, expect, it } from 'vitest'

import { cityHit, generateCity, inset, area, type CityRecipe } from './cityGen'

const base: CityRecipe = { seed: 42, size: 'town', coast: 'none' }

const count = (r: CityRecipe) => {
  const plan = generateCity(r)
  return { plan, houses: plan.wards.reduce((s, w) => s + w.buildings.length, 0) }
}

describe('генератор города', () => {
  it('одинаковый рецепт — одинаковый план', () => {
    expect(JSON.stringify(generateCity(base))).toBe(JSON.stringify(generateCity(base)))
    expect(JSON.stringify(generateCity({ ...base, seed: 43 }))).not.toBe(JSON.stringify(generateCity(base)))
  })

  it('город: стена, ворота, площадь, храм, дома', () => {
    const { plan, houses } = count(base)
    expect(plan.walls.length).toBeGreaterThan(0)
    expect(plan.gates.length).toBeGreaterThanOrEqual(2)
    expect(plan.wards.filter((w) => w.kind === 'market')).toHaveLength(1)
    expect(plan.wards.some((w) => w.kind === 'temple')).toBe(true)
    expect(plan.wards.filter((w) => w.inner)).toHaveLength(15)
    expect(houses).toBeGreaterThan(150)
    expect(plan.streets.length).toBeGreaterThanOrEqual(plan.gates.length)
  })

  it('столица больше города, деревня без стен', () => {
    const cap = count({ ...base, size: 'capital' })
    expect(cap.houses).toBeGreaterThan(count(base).houses)
    expect(cap.plan.wards.some((w) => w.kind === 'castle')).toBe(true)
    const v = generateCity({ ...base, size: 'village' })
    expect(v.walls).toEqual([])
    expect(v.gates).toEqual([])
  })

  it('берег: вода с нужной стороны, порт у воды', () => {
    const plan = generateCity({ ...base, seed: 7, coast: 'e', size: 'city' })
    expect(plan.water).not.toBeNull()
    const water = plan.wards.filter((w) => w.kind === 'water')
    expect(water.length).toBeGreaterThan(0)
    expect(water.every((w) => w.center[0] > 500)).toBe(true)
    expect(plan.wards.some((w) => w.kind === 'harbour')).toBe(true)
  })

  it('река и мосты', () => {
    const plan = generateCity({ ...base, river: true, size: 'city' })
    expect(plan.river?.length).toBeGreaterThan(2)
    expect(plan.bridges.length).toBeGreaterThan(0)
  })

  it('правки: вид квартала, снос дома, имя', () => {
    const plan = generateCity(base)
    const w = plan.wards.find((x) => x.kind === 'residential')!
    const b = w.buildings[2]
    const edited = generateCity(base, [
      { target: w.id, op: 'ward', value: 'park' },
      { target: w.id, op: 'name', value: 'Липовый сад' },
      { target: plan.wards[0].buildings[0]?.id ?? 'x', op: 'remove', value: '' },
    ])
    const w2 = edited.wards.find((x) => x.id === w.id)!
    expect(w2.kind).toBe('park')
    expect(w2.name).toBe('Липовый сад')
    expect(edited.wards[0].buildings[0]?.removed).toBe(true)
    expect(
      cityHit(
        plan,
        b.poly.reduce(([sx, sy], [x, y]) => [sx + x / b.poly.length, sy + y / b.poly.length], [0, 0]),
      )?.building?.id,
    ).toBe(b.id)
  })

  it('сжатие выпуклого многоугольника', () => {
    const sq: [number, number][] = [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ]
    expect(Math.abs(area(inset(sq, 1)))).toBeCloseTo(64, 5)
    expect(inset(sq, 6)).toEqual([])
  })
})
