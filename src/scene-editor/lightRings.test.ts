import { describe, expect, it } from 'vitest'
import { dragRing, ringAt } from './lightRings'

const l = { x: 0, y: 0, bright_ft: 20, dim_ft: 20 }

describe('кольца света', () => {
  it('ловит ближайшее кольцо в допуске', () => {
    expect(ringAt(l, { x: 41, y: 0 }, 2, 5)).toBe('bright')
    expect(ringAt(l, { x: 0, y: 78 }, 2, 5)).toBe('dim')
    expect(ringAt(l, { x: 60, y: 0 }, 2, 5)).toBeNull()
  })
  it('без тусклого: снаружи — тусклое, внутри — яркое', () => {
    const one = { ...l, dim_ft: 0 }
    expect(ringAt(one, { x: 42, y: 0 }, 2, 5)).toBe('dim')
    expect(ringAt(one, { x: 38, y: 0 }, 2, 5)).toBe('bright')
  })
  it('яркое держит внешний край, тусклое — от яркого', () => {
    expect(dragRing(l, 'bright', 11, true)).toEqual({ bright_ft: 10, dim_ft: 30 })
    expect(dragRing(l, 'bright', 52, true)).toEqual({ bright_ft: 50, dim_ft: 0 })
    expect(dragRing(l, 'dim', 61, true)).toEqual({ bright_ft: 20, dim_ft: 40 })
    expect(dragRing(l, 'dim', 3, false)).toEqual({ bright_ft: 20, dim_ft: 0 })
  })
})
