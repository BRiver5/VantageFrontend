import { describe, expect, it } from 'vitest'

import { blur, coastDistance, decodeHeights, deriveHeights, encodeHeights, HEIGHT_MAX, HEIGHT_MIN, inputFromMasks } from './height'
import { MaskSet } from './masks'

function world(mw: number, mh: number, seed = 7) {
  const m = new MaskSet(mw, mh)
  m.generate(seed, 'continent')
  return m
}

describe('coastDistance', () => {
  it('counts pixels to the other kind on both sides of the coast', () => {
    const w = 20
    const isLand = new Uint8Array(w * 1)
    for (let x = 10; x < w; x++) isLand[x] = 1
    const d = coastDistance(w, 1, isLand)
    expect(d[9]).toBe(0.5)
    expect(d[10]).toBe(0.5)
    expect(d[0]).toBeCloseTo(9.5)
    expect(d[19]).toBeCloseTo(9.5)
  })

  it('is euclidean, not a staircase', () => {
    const w = 41
    const isLand = new Uint8Array(w * w).fill(1)
    isLand[20 * w + 20] = 0
    const d = coastDistance(w, w, isLand)
    expect(d[(20 + 12) * w + 20 + 9]).toBeCloseTo(14.5)
    expect(d[(20 + 10) * w + 20 + 10]).toBeCloseTo(Math.hypot(10, 10) - 0.5)
  })

  it('is huge when there is no coast at all', () => {
    expect(coastDistance(4, 4, new Uint8Array(16))[5]).toBeGreaterThan(1e6)
  })
})

describe('blur', () => {
  it('keeps the total of a flat field and spreads a spike', () => {
    expect(blur(new Float32Array(25).fill(2), 5, 5, 1).every((v) => Math.abs(v - 2) < 1e-5)).toBe(true)
    const spike = new Float32Array(81)
    spike[40] = 1
    const b = blur(spike, 9, 9, 1)
    expect(b[40]).toBeLessThan(1)
    expect(b[41]).toBeGreaterThan(0)
    expect(b[40]).toBeGreaterThan(b[42])
  })
})

describe('deriveHeights', () => {
  const m = world(512, 360)
  const inp = inputFromMasks(m)
  const z = deriveHeights(inp, 7)

  it('is deterministic', () => {
    expect(deriveHeights(inp, 7)).toEqual(z)
  })

  it('keeps land above sea level and sea below it', () => {
    for (let i = 0; i < z.length; i++) {
      if (inp.land[i] >= 0.5) expect(z[i]).toBeGreaterThanOrEqual(1)
      else expect(z[i]).toBeLessThanOrEqual(-1)
    }
  })

  it('stays inside the range and raises mountains above plains', () => {
    let mt = 0
    let mtN = 0
    let plain = 0
    let plainN = 0
    for (let i = 0; i < z.length; i++) {
      expect(z[i]).toBeGreaterThanOrEqual(HEIGHT_MIN)
      expect(z[i]).toBeLessThanOrEqual(HEIGHT_MAX)
      if (inp.land[i] < 0.5) continue
      if (inp.mountain[i] > 0.8) {
        mt += z[i]
        mtN++
      } else if (inp.mountain[i] < 0.05) {
        plain += z[i]
        plainN++
      }
    }
    expect(mtN).toBeGreaterThan(0)
    expect(mt / mtN).toBeGreaterThan(1000)
    expect(plain / plainN).toBeLessThan(800)
  })

  it('gives the same relief on a small and a big map', () => {
    const small = world(256, 180)
    const zs = deriveHeights(inputFromMasks(small), 7)
    // сравниваем по точкам маленькой карты: та же точка большой — в 2 раза дальше
    let diff = 0
    let n = 0
    for (let y = 0; y < small.h; y++) {
      for (let x = 0; x < small.w; x++) {
        const a = zs[y * small.w + x]
        const b = z[y * 2 * m.w + x * 2]
        if (Math.sign(a) !== Math.sign(b)) continue
        diff += Math.abs(a - b)
        n++
      }
    }
    expect(n / (small.w * small.h)).toBeGreaterThan(0.95)
    expect(diff / n).toBeLessThan(250)
  })

  it('works on a blank or a full map', () => {
    const blank = new MaskSet(64, 64)
    expect(deriveHeights(inputFromMasks(blank), 1).every((v) => v <= -1)).toBe(true)
    const full = new MaskSet(64, 64)
    for (let i = 0; i < full.data[0].length; i += 4) full.data[0][i] = 255
    expect(deriveHeights(inputFromMasks(full), 1).every((v) => v >= 1)).toBe(true)
  })
})

describe('encode/decode', () => {
  it('round-trips within a fraction of a meter and keeps the sign', () => {
    const z = Float32Array.from([HEIGHT_MIN, -3210.7, -1, 1, 0.5, 42, 5999.9, HEIGHT_MAX])
    const back = decodeHeights(encodeHeights(z))
    for (let i = 0; i < z.length; i++) {
      expect(Math.abs(back[i] - z[i])).toBeLessThan(0.1)
      if (Math.abs(z[i]) >= 1) expect(Math.sign(back[i])).toBe(Math.sign(z[i]))
    }
  })

  it('clamps values outside the range and honours a custom range', () => {
    const back = decodeHeights(encodeHeights(Float32Array.from([-9000, 9000]), -4000, 5000), -4000, 5000)
    expect(back[0]).toBeCloseTo(-4000)
    expect(back[1]).toBeCloseTo(5000)
  })
})
