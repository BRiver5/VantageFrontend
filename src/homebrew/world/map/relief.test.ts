import { describe, expect, it } from 'vitest'

import { fmtKm, kmPerPxFor, scaleBar, scaleOf, snowLineOf, SNOW_AUTO, SCALES } from './relief'

describe('scale', () => {
  it('maps presets to km per pixel and back', () => {
    for (const s of SCALES) expect(scaleOf(kmPerPxFor(s.km, 2048), 2048)).toBe(s.id)
    expect(scaleOf(kmPerPxFor(300, 2048), 2048)).toBeNull()
    expect(scaleOf(null, 2048)).toBeNull()
  })

  it('clamps silly widths', () => {
    expect(kmPerPxFor(0, 1000)).toBe(0.001)
    expect(kmPerPxFor(1e9, 1000)).toBe(40)
  })

  it('picks a round bar length that fits', () => {
    expect(scaleBar(1000 / 2048, 330)).toEqual({ km: 100, px: 204.8 })
    const b = scaleBar(4000 / 2048, 330)
    expect(b.km).toBe(500)
    expect(b.px).toBeLessThanOrEqual(330)
    expect(scaleBar(0.01, 100).km).toBe(1)
  })

  it('formats km in Russian', () => {
    expect(fmtKm(1000).replace(/\s/g, ' ')).toBe('1 000 км')
    expect(fmtKm(2.5)).toBe('2,5 км')
  })

  it('defaults the snow line', () => {
    expect(snowLineOf(null)).toBe(SNOW_AUTO)
    expect(snowLineOf(2000)).toBe(2000)
  })
})
