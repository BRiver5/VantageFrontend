import { describe, expect, it } from 'vitest'
import { blankMap } from '../maps/newMaps'
import { demoSceneMap } from './demo'
import { seededRandom as seeded } from '../lib/random'

describe('demoSceneMap', () => {
  it('без набора биома — всё равно полная сцена', () => {
    const m = demoSceneMap(null, blankMap('Демо'))
    expect(m.scene!.walls_art).toHaveLength(3)
    expect(m.scene!.paths[1].segments.map((s) => s.kind)).toEqual(['bridge', 'stairs'])
    expect(m.objects!.some((o) => o.blocks_sight && o.height_ft === 8)).toBe(true)
    expect(m.lights!.some((l) => l.negative)).toBe(true)
    expect(m.lights!.some((l) => l.angle < 360)).toBe(true)
    expect(m.tokens!.some((t) => t.elevation_ft > 0)).toBe(true)
    expect(m.fog!.mode).toBe('dynamic')
  })

  it('случайный ряд повторяется', () => {
    const a = seeded(1)
    const b = seeded(1)
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })
})
