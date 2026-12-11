import { describe, expect, it } from 'vitest'
import { cornerHandlesOf, resizeAt, rotateHandleOf, rotationAt } from './rotateHandle'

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

describe('ручки размера', () => {
  const o = { x: 100, y: 100, w: 40, h: 20, rotation: 0, scale: 1 }
  it('углы рамки с поворотом', () => {
    expect(cornerHandlesOf(o)[2]).toEqual({ x: 120, y: 110 })
    const r = cornerHandlesOf({ ...o, rotation: 90 })[2]
    expect(r.x).toBeCloseTo(90)
    expect(r.y).toBeCloseTo(120)
  })
  it('угол дальше от центра — больше; растяжение — по осям объекта', () => {
    expect(resizeAt(o, o, { x: 120, y: 110 }, { x: 140, y: 120 }, false)).toEqual({ scale: 2 })
    expect(resizeAt(o, o, { x: 120, y: 110 }, { x: 130, y: 105 }, true)).toEqual({ w: 60, h: 10 })
  })
})
