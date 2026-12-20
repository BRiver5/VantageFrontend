import { describe, expect, it } from 'vitest'

import { generateWorld } from './worldgen'
import { areaGrid, astar, rangeCurve, settle } from './settle'
import { findBridges } from './vectors'
import type { HomebrewMapLine } from '../../../api'

const world = generateWorld(512, 360, 4242, 'continent')
const zAt = (x: number, y: number) => world.heights[Math.min(359, Math.floor(y * 360)) * 512 + Math.min(511, Math.floor(x * 512))]
const rivers = world.rivers.map((r) => r.points)

describe('заселение', () => {
  const s = settle(world.heights, world.A, world.B, 512, 360, { seed: 7, rivers })

  it('города на суше, столица есть, все на расстоянии друг от друга', () => {
    expect(s.places.length).toBeGreaterThan(5)
    expect(s.places.filter((p) => p.kind === 'capital').length).toBeGreaterThanOrEqual(1)
    for (const p of s.places) expect(zAt(p.x, p.y)).toBeGreaterThan(0)
    for (let a = 0; a < s.places.length; a++)
      for (let b = a + 1; b < s.places.length; b++) expect(Math.hypot(s.places[a].x - s.places[b].x, s.places[a].y - s.places[b].y)).toBeGreaterThan(0.01)
  })

  it('дороги идут по суше и связывают города', () => {
    expect(s.roads.length).toBeGreaterThan(2)
    let wet = 0
    let all = 0
    for (const r of s.roads)
      for (const [x, y] of r) {
        all++
        if (zAt(x, y) <= 0) wet++
      }
    // точки ломаной — центры клеток сетки; у самого берега одна-две могут попасть в воду при упрощении
    expect(wet / all).toBeLessThan(0.03)
  })

  it('подписи: королевства и хотя бы море', () => {
    const what = new Set(s.labels.map((l) => l.what))
    expect(what.has('kingdom')).toBe(true)
    expect(what.has('sea')).toBe(true)
    for (const l of s.labels) expect(Math.abs(l.angle)).toBeLessThanOrEqual(50)
  })

  it('детерминирован; стоящие метки не дублируются', () => {
    const again = settle(world.heights, world.A, world.B, 512, 360, { seed: 7, rivers })
    expect(again.places).toEqual(s.places)
    const existing = s.places.slice(0, 3).map((p) => ({ x: p.x, y: p.y, kind: p.kind }))
    const more = settle(world.heights, world.A, world.B, 512, 360, { seed: 7, rivers, existing, roads: false, labels: false })
    for (const e of existing) for (const p of more.places) expect(Math.hypot(p.x - e.x, p.y - e.y)).toBeGreaterThan(0.005)
  })
})

describe('заселение по частям', () => {
  // область — левая половина карты
  const area = new Uint8Array(512 * 360)
  for (let y = 0; y < 360; y++) for (let x = 0; x < 256; x++) area[y * 512 + x] = 1

  it('только в закрашенной области: места и подписи земель', () => {
    const s = settle(world.heights, world.A, world.B, 512, 360, { seed: 7, rivers, area })
    expect(s.places.length).toBeGreaterThan(0)
    for (const p of s.places) expect(p.x).toBeLessThan(0.52)
    for (const l of s.labels) if (l.what !== 'kingdom') expect(l.x).toBeLessThan(0.52)
  })

  it('пустая область — как без области', () => {
    expect(areaGrid(new Uint8Array(512 * 360), 512, 360, 64, 45)).toBeNull()
    const a = settle(world.heights, world.A, world.B, 512, 360, { seed: 7, rivers, area: new Uint8Array(512 * 360), roads: false, labels: false })
    const b = settle(world.heights, world.A, world.B, 512, 360, { seed: 7, rivers, roads: false, labels: false })
    expect(a.places).toEqual(b.places)
  })

  it('густота, число королевств и виды мест', () => {
    const base = { seed: 7, rivers, roads: false, labels: false }
    const sparse = settle(world.heights, world.A, world.B, 512, 360, { ...base, density: 0.4 })
    const dense = settle(world.heights, world.A, world.B, 512, 360, { ...base, density: 2.2 })
    expect(dense.places.length).toBeGreaterThan(sparse.places.length)
    const two = settle(world.heights, world.A, world.B, 512, 360, { ...base, realms: 2 })
    expect(two.places.filter((p) => p.kind === 'capital').length).toBeLessThanOrEqual(2)
    const onlyCastles = settle(world.heights, world.A, world.B, 512, 360, { ...base, kinds: { capital: false, town: false, ruin: false } })
    expect(onlyCastles.places.length).toBeGreaterThan(0)
    expect(onlyCastles.places.every((p) => p.kind === 'castle')).toBe(true)
  })
})

describe('A*', () => {
  it('обходит стену', () => {
    const w = 10
    const cost = (i: number) => (i % w === 5 && Math.floor(i / w) < 8 ? Infinity : 1)
    const p = astar(w, 10, cost, 0, 9, 1)!
    expect(p[0]).toBe(0)
    expect(p[p.length - 1]).toBe(9)
    expect(p.some((i) => Math.floor(i / w) >= 8)).toBe(true)
    expect(astar(w, 10, (i) => (i % w === 5 ? Infinity : 1), 0, 9, 1)).toBeNull()
  })
})

describe('мосты', () => {
  it('там, где дорога пересекает реку', () => {
    const lines: HomebrewMapLine[] = [
      {
        id: 'r',
        kind: 'river',
        width: 1,
        points: [
          [0.5, 0],
          [0.5, 1],
        ],
      },
      {
        id: 'd',
        kind: 'road',
        width: 1,
        points: [
          [0, 0.5],
          [1, 0.5],
        ],
      },
      {
        id: 'd2',
        kind: 'road',
        width: 1,
        points: [
          [0, 0.1],
          [0.3, 0.1],
        ],
      },
    ]
    const b = findBridges(lines, 1000, 1000)
    expect(b.length).toBe(1)
    expect(b[0].x).toBeCloseTo(500)
    expect(b[0].y).toBeCloseTo(500)
  })
})

describe('изгиб подписи хребта', () => {
  const grid = (w: number, h: number, on: (x: number, y: number) => boolean) => {
    const id = new Int32Array(w * h).fill(-1)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) id[y * w + x] = 0
    return id
  }
  const centroid = (id: Int32Array, w: number) => {
    let sx = 0
    let sy = 0
    let m = 0
    id.forEach((v, i) => {
      if (v === 0) {
        sx += i % w
        sy += Math.floor(i / w)
        m++
      }
    })
    return [sx / m, sy / m]
  }

  it('прямой хребет — без изгиба, подкова — дугой вверх', () => {
    const w = 60
    const straight = grid(w, 40, (x, y) => x > 5 && x < 55 && Math.abs(y - 20) < 2)
    const [sx, sy] = centroid(straight, w)
    expect(rangeCurve(straight, 0, w, w * 40, sx, sy, 0, 50)).toBe(0)
    // ∩: концы ниже середины
    const arch = grid(w, 40, (x, y) => x > 5 && x < 55 && Math.abs(y - (10 + ((x - 30) / 25) ** 2 * 20)) < 2)
    const [ax, ay] = centroid(arch, w)
    expect(rangeCurve(arch, 0, w, w * 40, ax, ay, 0, 50)).toBeGreaterThan(0.1)
  })
})

describe('границы королевств', () => {
  it('заселение рисует границы по суше, в пределах карты', () => {
    const s = settle(world.heights, world.A, world.B, 512, 360, { seed: 7, rivers, realms: 3 })
    expect(s.borders.length).toBeGreaterThan(0)
    for (const b of s.borders) {
      expect(b.length).toBeGreaterThan(1)
      for (const [x, y] of b) {
        expect(x).toBeGreaterThanOrEqual(0)
        expect(x).toBeLessThanOrEqual(1)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(y).toBeLessThanOrEqual(1)
      }
    }
    // середина границы — на суше
    const dry = s.borders.filter((b) => zAt(...b[Math.floor(b.length / 2)]) > 0).length
    expect(dry / s.borders.length).toBeGreaterThan(0.8)
  })
})
