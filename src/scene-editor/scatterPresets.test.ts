import { describe, expect, it } from 'vitest'
import type { BiomeAsset, BiomeSet } from '../scene/biome'
import { PRESETS, layerPool, mapBounds, scatterPreset } from './scatterPresets'
import { scatter } from './sceneOps'

const asset = (id: string, cells: number): BiomeAsset => ({ id, kind: 'decor', category: '', title: { ru: id }, footprint: { w_cells: cells, h_cells: cells }, urls: { original: `/${id}.png` } })
const biome = {
  assets: {
    'objects/trees_01': asset('t1', 3),
    'objects/trees_02': asset('t2', 2.5),
    'objects/rock_stone_01': asset('r1', 1.2),
    'objects/rock_stone_02': asset('r2', 0.4),
    'objects/bush_1a': asset('b1', 0.8),
    'objects/grass_01': asset('g1', 0.5),
    'objects/fern_01': asset('f1', 0.6),
  },
} as unknown as BiomeSet

let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const grove = PRESETS.find((p) => p.id === 'grove')!
const forest = PRESETS.find((p) => p.id === 'forest')!

describe('пресеты россыпи', () => {
  it('слой берёт ассеты по ключу и размеру', () => {
    expect(layerPool(biome, grove.layers.find((l) => l.id === 'boulder')!).map(([k]) => k)).toEqual(['objects/rock_stone_01'])
    expect(layerPool(biome, grove.layers.find((l) => l.id === 'pebble')!).map(([k]) => k)).toEqual(['objects/rock_stone_02'])
  })

  it('роща: деревья и камни, деревья не налезают друг на друга', () => {
    seed = 7
    const out = scatterPreset({ x: 0, y: 0 }, 400, grove, biome, [], 70, 1, rnd)
    const trees = out.filter((o) => o.biome_key?.startsWith('objects/trees'))
    expect(trees.length).toBeGreaterThan(0)
    expect(out.some((o) => o.biome_key?.startsWith('objects/rock'))).toBe(true)
    for (const a of trees) for (const b of trees) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(((a.w * a.scale! + b.w * b.scale!) / 2) * 1.0)
    for (const o of out) expect(Math.hypot(o.x, o.y)).toBeLessThanOrEqual(401)
  })

  it('кисть у края: ничего за пределами карты', () => {
    seed = 5
    const b = mapBounds({ offset_x: 0, offset_y: 0, cols: 10, rows: 10, cell_px: 70 })
    const out = scatterPreset({ x: 0, y: 0 }, 400, forest, biome, [], 70, 1, rnd, [], b)
    expect(out.length).toBeGreaterThan(0)
    for (const o of out) expect(o.x >= 0 && o.y >= 0 && o.x <= 700 && o.y <= 700).toBe(true)
    const own = scatter({ x: 0, y: 0 }, 300, 40, [['objects/bush_1a', biome.assets['objects/bush_1a']]], 70, rnd, b)
    expect(own.length).toBeGreaterThan(0)
    expect(own.length).toBeLessThan(40)
    for (const o of own) expect(o.x >= 0 && o.y >= 0).toBe(true)
  })

  it('лес гуще рощи', () => {
    seed = 11
    const g = scatterPreset({ x: 0, y: 0 }, 500, grove, biome, [], 70, 1, rnd).filter((o) => o.biome_key?.startsWith('objects/trees')).length
    seed = 11
    const f = scatterPreset({ x: 0, y: 0 }, 500, forest, biome, [], 70, 1, rnd).filter((o) => o.biome_key?.startsWith('objects/trees')).length
    expect(f).toBeGreaterThan(g)
  })

  it('на дорогу не сажает', () => {
    seed = 5
    const road = [{ poly: [{ x: -500, y: 0 }, { x: 500, y: 0 }], half: 40 }]
    const out = scatterPreset({ x: 0, y: 0 }, 400, forest, biome, [], 70, 1, rnd, road)
    expect(out.length).toBeGreaterThan(0)
    for (const o of out) if (!/grass|fern/.test(o.biome_key ?? '')) expect(Math.abs(o.y)).toBeGreaterThan(40)
  })

  it('повторный мазок по засаженному месту не переполняет', () => {
    seed = 3
    const first = scatterPreset({ x: 0, y: 0 }, 300, forest, biome, [], 70, 1, rnd)
    let all = first
    for (let i = 0; i < 6; i++) all = [...all, ...scatterPreset({ x: 0, y: 0 }, 300, forest, biome, all, 70, 1, rnd)]
    const trees = all.filter((o) => o.biome_key?.startsWith('objects/trees')).length
    expect(trees).toBeLessThan(first.filter((o) => o.biome_key?.startsWith('objects/trees')).length * 4 + 4)
  })

  it('валуны: крупный камень библиотеки, мелкие кучкой вокруг', () => {
    seed = 9
    const withRocks = { assets: { ...biome.assets, 'lib/boulder_stone_36': asset('B', 2.4), 'lib/rock_dirt_05': asset('m', 0.9) } } as unknown as BiomeSet
    const boulders = PRESETS.find((p) => p.id === 'boulders')!
    const out = scatterPreset({ x: 0, y: 0 }, 500, boulders, withRocks, [], 70, 1, rnd)
    const big = out.filter((o) => o.biome_key?.startsWith('lib/boulder'))
    const small = out.filter((o) => /rock/.test(o.biome_key ?? ''))
    expect(big.length).toBeGreaterThan(0)
    expect(small.length).toBeGreaterThan(0)
    // каждый мелкий камень — у какого-нибудь валуна
    for (const o of small) expect(Math.min(...big.map((b) => Math.hypot(b.x - o.x, b.y - o.y)))).toBeLessThan(70 * 2.4 * 1.6 * 2.2)
    // повторный мазок досыпает только недостающее
    const again = scatterPreset({ x: 0, y: 0 }, 500, boulders, withRocks, out, 70, 1, rnd)
    expect(again.filter((o) => o.biome_key?.startsWith('lib/boulder')).length).toBeLessThanOrEqual(1)
  })
})
