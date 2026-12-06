import { describe, expect, it } from 'vitest'
import { rotateHandleOf, rotationAt } from './rotateHandle'

describe('rotateHandle', () => {
  it('ручка над объектом и поворачивается вместе с ним', () => {
    const o = { x: 100, y: 100, h: 40, rotation: 0, scale: 1 }
    expect(rotateHandleOf(o, 10).handle).toEqual({ x: 100, y: 70 })
    const r = rotateHandleOf({ ...o, rotation: 90 }, 10).handle
    expect(r.x).toBeCloseTo(130)
    expect(r.y).toBeCloseTo(100)
  })
  it('угол по точке: шаг 15°, Shift — свободно', () => {
    const c = { x: 0, y: 0 }
    expect(rotationAt(c, { x: 0, y: -10 })).toBe(0)
    expect(rotationAt(c, { x: 10, y: 0 })).toBe(90)
    expect(rotationAt(c, { x: -10, y: 0 })).toBe(270)
    expect(rotationAt(c, { x: 10, y: -9 })).toBe(45)
    expect(rotationAt(c, { x: 10, y: -9 }, 0)).toBe(48)
  })
})
