import { describe, expect, it } from 'vitest'
import { circlePoints, CURVE_STEPS, flatten, nearest, polyLength, rectPoints, simplify, smoothHandles, strip } from './spline'

describe('spline', () => {
  it('прямой участок — один отрезок, кривая — CURVE_STEPS (как на сервере)', () => {
    expect(flatten([{ x: 0, y: 0 }, { x: 100, y: 0 }], false)).toHaveLength(2)
    const curved = flatten([{ x: 0, y: 0, h_out: { x: 50, y: 50 } }, { x: 100, y: 0 }], false)
    expect(curved).toHaveLength(CURVE_STEPS + 1)
    expect(curved[curved.length - 1]).toEqual({ x: 100, y: 0 })
  })

  it('замкнутый прямоугольник возвращается в начало', () => {
    const poly = flatten(rectPoints({ x: 0, y: 0 }, { x: 10, y: 20 }), true)
    expect(poly).toHaveLength(5)
    expect(poly[4]).toEqual(poly[0])
    expect(polyLength(poly)).toBe(60)
  })

  it('окружность близка к настоящей', () => {
    const poly = flatten(circlePoints({ x: 0, y: 0 }, 100), true)
    for (const p of poly) expect(Math.abs(Math.hypot(p.x, p.y) - 100)).toBeLessThan(0.1)
  })

  it('nearest даёт долю длины', () => {
    const r = nearest([{ x: 0, y: 0 }, { x: 100, y: 0 }], { x: 25, y: 5 })
    expect(r.t).toBeCloseTo(0.25)
    expect(r.dist).toBeCloseTo(5)
  })

  it('полоса шириной width', () => {
    const { left, right } = strip([{ x: 0, y: 0 }, { x: 100, y: 0 }], 20)
    expect(left[0].y - right[0].y).toBeCloseTo(20)
  })

  it('simplify и smoothHandles', () => {
    const line = Array.from({ length: 20 }, (_, i) => ({ x: i * 5, y: 0 }))
    expect(simplify(line, 1)).toHaveLength(2)
    const s = smoothHandles([{ x: 0, y: 0 }, { x: 50, y: 50 }, { x: 100, y: 0 }], false)
    expect(s[0].h_in).toBeNull()
    expect(s[2].h_out).toBeNull()
    expect(s[1].h_out?.x).toBeGreaterThan(0)
  })
})
