import { describe, expect, it } from 'vitest'
import { biomeInfoOf, defaultGround } from './biome'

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
