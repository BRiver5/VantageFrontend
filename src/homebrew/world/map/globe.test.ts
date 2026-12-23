import { describe, expect, it } from 'vitest'

import { edges, fitSpan, kmOfShare, MIN_SHARE, project, pullEdge, shareOfKm, unproject } from './globe'

const A = 2048 / 1440
const HALF = Math.PI / 2

describe('globe', () => {
  it('ties map width to the share of the planet', () => {
    for (const s of [0.1, 0.42, 1]) expect(shareOfKm(kmOfShare(s, A), A)).toBe(s)
    expect(shareOfKm(100, A)).toBe(MIN_SHARE)
    expect(shareOfKm(40000, A)).toBe(1)
  })

  it('keeps the map between the poles', () => {
    expect(fitSpan({ share: 0.4, center: 0.9 })).toEqual({ share: 0.4, center: 0.6 })
    expect(fitSpan({ share: 0.98, center: -0.5 })).toEqual({ share: 1, center: 0 })
  })

  it('unprojects what it projects', () => {
    const v = { spin: 0.4, tilt: 0.5 }
    const [x, y, z] = project(0.7, -0.3, v)
    expect(z).toBeGreaterThan(0)
    const p = unproject(x, y, v)
    expect(p.lat).toBeCloseTo(0.7)
    expect(p.lon).toBeCloseTo(-0.3)
  })

  it('pulling an edge keeps the opposite one', () => {
    const s = pullEdge('top', { share: 1, center: 0 }, { lat: 0, lon: 0 }, A)
    expect(s).toEqual({ share: 0.5, center: -0.5 })
    expect(edges(s, A).bottom[0]).toBeCloseTo(-HALF)
    // вывернуть карту наизнанку нельзя
    expect(pullEdge('top', { share: 0.2, center: 0 }, { lat: -1, lon: 0 }, A).share).toBe(MIN_SHARE)
    expect(pullEdge('right', { share: 0.2, center: 0.5 }, { lat: 0, lon: 0.4 * HALF * A }, A)).toEqual({ share: 0.4, center: 0.5 })
  })
})
