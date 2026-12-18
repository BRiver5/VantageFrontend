import { describe, expect, it } from 'vitest'

import { generateWorld, makePlates, PRESET_LABEL, type Preset } from './worldgen'
import { hydrology, simplify } from './hydrology'
import { climate, DEFAULT_CLIMATE, latOf } from './climate'
import { erode } from './erosion'

const PRESETS = Object.keys(PRESET_LABEL) as Preset[]

describe('generateWorld', () => {
  it('is deterministic', () => {
    const a = generateWorld(160, 112, 42, 'continent')
    const b = generateWorld(160, 112, 42, 'continent')
    expect(a.heights).toEqual(b.heights)
    expect(a.rivers).toEqual(b.rivers)
    expect(generateWorld(160, 112, 43, 'continent').heights).not.toEqual(a.heights)
  })

  it('hits the land share of each preset and keeps the mask in step with heights', () => {
    for (const p of PRESETS) {
      const w = generateWorld(128, 90, 7, p, { quality: 'preview' })
      let land = 0
      let agree = 0
      for (let i = 0; i < w.heights.length; i++) {
        if (w.heights[i] > 0) land++
        if (w.heights[i] > 0 === w.A[i * 4] > 127) agree++
      }
      const target = { continent: 0.4, archipelago: 0.24, twin: 0.42, inland: 0.55 }[p]
      expect(Math.abs(land / w.heights.length - target)).toBeLessThan(0.03)
      expect(agree / w.heights.length).toBeGreaterThan(0.99)
    }
  })

  it('keeps the frame at sea', () => {
    const w = generateWorld(200, 140, 11, 'continent', { quality: 'preview' })
    for (let x = 0; x < 200; x++) {
      expect(w.heights[x]).toBeLessThanOrEqual(0)
      expect(w.heights[139 * 200 + x]).toBeLessThanOrEqual(0)
    }
  })

  it('runs rivers downhill into the sea or a lake', () => {
    const W = 256
    const H = 180
    const w = generateWorld(W, H, 5, 'continent')
    expect(w.rivers.length).toBeGreaterThan(3)
    for (const r of w.rivers) {
      for (const [u, v] of r.points) {
        expect(u).toBeGreaterThanOrEqual(0)
        expect(u).toBeLessThanOrEqual(1)
        expect(v).toBeGreaterThanOrEqual(0)
        expect(v).toBeLessThanOrEqual(1)
      }
    }
    const at = ([u, v]: [number, number]) => w.heights[Math.min(H - 1, Math.floor(v * H)) * W + Math.min(W - 1, Math.floor(u * W))]
    // исток выше устья (кроме рек из мелких залитых впадин)
    const downhill = w.rivers.filter((r) => at(r.points[0]) > at(r.points[r.points.length - 1])).length
    expect(downhill / w.rivers.length).toBeGreaterThan(0.9)
    // самая большая река впадает в море или озеро
    expect(at(w.rivers[0].points[w.rivers[0].points.length - 1])).toBeLessThanOrEqual(0)
  })

  it('makes some plates continental and moves them', () => {
    const ps = makePlates(3, 'continent', 0.7)
    expect(ps.some((p) => p.continental)).toBe(true)
    expect(ps.some((p) => !p.continental)).toBe(true)
    for (const p of ps) expect(Math.hypot(p.vx, p.vy)).toBeGreaterThan(0.3)
  })
})

describe('hydrology', () => {
  it('drains a slope to the sea and fills a pit into a lake', () => {
    const w = 60
    const h = 40
    const z = new Float32Array(w * h)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) z[y * w + x] = x < 4 ? -100 : x * 20
    // яма посреди склона
    for (let y = 15; y < 25; y++) for (let x = 30; x < 40; x++) z[y * w + x] = 100
    const hy = hydrology(z, w, h, { minArea: 0.02, lakeDepth: 5 })
    expect(hy.lake[20 * w + 35]).toBe(1)
    expect(hy.depth[20 * w + 35]).toBeGreaterThan(400)
    expect(hy.lake[20 * w + 50]).toBe(0)
    expect(hy.rivers.length).toBeGreaterThan(0)
    // устье — у моря слева
    for (const r of hy.rivers) {
      const last = r.points[r.points.length - 1]
      const first = r.points[0]
      expect(last[0]).toBeLessThan(first[0])
    }
  })

  it('simplifies straight runs', () => {
    expect(
      simplify(
        [
          [0, 0],
          [1, 0],
          [2, 0],
          [3, 1],
        ],
        0.1,
      ),
    ).toEqual([
      [0, 0],
      [2, 0],
      [3, 1],
    ])
  })
})

describe('climate', () => {
  it('casts a rain shadow behind a ridge', () => {
    const w = 200
    const h = 100
    const z = new Float32Array(w * h)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        z[i] = x < 20 || x > 180 ? -500 : 200 + 3000 * Math.exp(-(((x - 100) / 8) ** 2))
      }
    }
    // умеренные широты: ветер с запада
    const c = climate(z, w, h, { latitude: 'north', temperature: 0, humidity: 0 })
    const y = Math.round(h * 0.45)
    expect(latOf(y, h, 'north')).toBeGreaterThan(0.4)
    expect(c.wet[y * w + 70]).toBeGreaterThan(c.wet[y * w + 140] + 0.1)
  })

  it('is colder at the poles and on peaks', () => {
    const w = 50
    const h = 100
    const z = new Float32Array(w * h).fill(100)
    z[50 * w + 25] = 4000
    const c = climate(z, w, h, DEFAULT_CLIMATE)
    expect(c.temp[50 * w + 10]).toBeGreaterThan(c.temp[2 * w + 10] + 20)
    expect(c.temp[50 * w + 25]).toBeLessThan(c.temp[50 * w + 24] - 15)
    const warm = climate(z, w, h, { ...DEFAULT_CLIMATE, temperature: 1 })
    expect(warm.temp[50 * w + 10]).toBeGreaterThan(c.temp[50 * w + 10] + 10)
  })
})

describe('erosion', () => {
  it('changes the land but never moves the coast', () => {
    const w = generateWorld(160, 112, 9, 'continent', { quality: 'preview' })
    const z = Float32Array.from(w.heights)
    erode(z, 160, 112, 9)
    let changed = 0
    for (let i = 0; i < z.length; i++) {
      expect(z[i] > 0).toBe(w.heights[i] > 0)
      if (Math.abs(z[i] - w.heights[i]) > 1) changed++
    }
    expect(changed).toBeGreaterThan(100)
  })
})
