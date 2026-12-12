import { describe, expect, it } from 'vitest'
import { crossfadeLoop, hitsBetween, loopOffset, type RandomLayerClock } from './schedule'

const clock: RandomLayerClock = { seed: 12345, layerId: 'thunder', startedAt: 1_000_000, everyMin: 20, everyMax: 60 }

describe('random layer schedule', () => {
  it('is the same for every client and any window', () => {
    const whole = hitsBetween(clock, clock.startedAt, clock.startedAt + 3_600_000)
    const a = hitsBetween(clock, clock.startedAt + 600_000, clock.startedAt + 900_000)
    expect(a).toEqual(whole.filter((h) => h.at >= clock.startedAt + 600_000 && h.at < clock.startedAt + 900_000))
    expect(hitsBetween({ ...clock }, clock.startedAt, clock.startedAt + 3_600_000)).toEqual(whole)
  })

  it('keeps gaps inside the interval and starts early', () => {
    const hits = hitsBetween(clock, 0, clock.startedAt + 3_600_000)
    expect(hits[0].at - clock.startedAt).toBeLessThanOrEqual(30_000)
    for (let i = 1; i < hits.length; i++) {
      const gap = hits[i].at - hits[i - 1].at
      expect(gap).toBeGreaterThanOrEqual(20_000)
      expect(gap).toBeLessThanOrEqual(60_000)
    }
    // час при среднем 40 с — порядка 90 ударов
    expect(hits.length).toBeGreaterThan(55)
    expect(hits.length).toBeLessThan(180)
    for (const h of hits) expect(h.rate).toBeGreaterThanOrEqual(0.94)
  })

  it('differs between layers and seeds', () => {
    const base = hitsBetween(clock, 0, clock.startedAt + 600_000).map((h) => h.at)
    expect(hitsBetween({ ...clock, layerId: 'wolf' }, 0, clock.startedAt + 600_000).map((h) => h.at)).not.toEqual(base)
    expect(hitsBetween({ ...clock, seed: 7 }, 0, clock.startedAt + 600_000).map((h) => h.at)).not.toEqual(base)
  })

  it('tolerates a swapped interval', () => {
    expect(hitsBetween({ ...clock, everyMin: 60, everyMax: 20 }, 0, clock.startedAt + 600_000)).toEqual(hitsBetween(clock, 0, clock.startedAt + 600_000))
  })
})

describe('loopOffset', () => {
  it('wraps around the duration', () => {
    expect(loopOffset(0, 125_000, 60)).toBeCloseTo(5)
    expect(loopOffset(10_000, 0, 60)).toBeCloseTo(50)
    expect(loopOffset(0, 1000, 0)).toBe(0)
  })
})

describe('crossfadeLoop', () => {
  it('joins the end to the start without a jump', () => {
    // пила: на стыке обычной петли скачок с 0.999 до 0
    const saw = Float32Array.from({ length: 1000 }, (_, i) => i / 1000)
    const out = crossfadeLoop(saw, 100)
    expect(out.length).toBe(900)
    // конец новой дорожки (899) и её начало (0) — соседние сэмплы исходной записи
    expect(Math.abs(out[0] - saw[900])).toBeLessThan(0.002)
    expect(Math.abs(out[899] - saw[899])).toBe(0)
    // середина не тронута
    expect(out[500]).toBe(saw[500])
  })

  it('leaves tiny clips alone and caps the fade', () => {
    expect(crossfadeLoop(new Float32Array([1, 2, 3]), 10)).toEqual(new Float32Array([1, 2, 3]))
    expect(crossfadeLoop(new Float32Array(100), 1000).length).toBe(75)
  })
})
