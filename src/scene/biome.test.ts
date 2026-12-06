import { describe, expect, it } from 'vitest'
import { biomeInfoOf, defaultGround, isCliffStrip } from './biome'

describe('biomeInfoOf (как biome_info на сервере)', () => {
  it('паки биомов по названию', () => {
    expect(biomeInfoOf('CH - BIOMES Summer alt v1,1')).toMatchObject({ family: 'biomes', label: 'Summer alt', season: 'summer' })
    expect(biomeInfoOf('CH - BIOMES New Winter v2')).toMatchObject({ family: 'biomes2', season: 'winter' })
    expect(biomeInfoOf('CH - Biome Test Lava')!.world.light_color).toBe('#ffb48a')
    expect(biomeInfoOf('Dungeon Crawl Stone Soup tiles (Nov 2015)')).toBeNull()
    expect(biomeInfoOf('BIOMESHOP')).toBeNull()
  })

  it('земля по умолчанию', () => {
    expect(defaultGround(['terrain/x', 'terrain/ch_grass_base'])).toBe('terrain/ch_grass_base')
    expect(defaultGround(['objects/a', 'patterns/b'])).toBe('patterns/b')
    expect(defaultGround(['objects/a'])).toBeNull()
  })
})

describe('тропы биома', () => {
  it('края обрывов — не тропы, тонкая тропинка — тропа', () => {
    expect(isCliffStrip('paths/SEASON_dirt_1')).toBe(true)
    expect(isCliffStrip('paths/SEASON_rock_4')).toBe(true)
    expect(isCliffStrip('paths/SEASON_dirt_trail')).toBe(false)
    expect(isCliffStrip('paths/path_2')).toBe(false)
  })
})
