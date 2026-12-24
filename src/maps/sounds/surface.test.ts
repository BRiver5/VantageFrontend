import { describe, expect, it } from 'vitest'
import { emptyScene, type MapScene } from '../../scene/types'
import { stepMs, surfaceAt, surfaceOf } from './surface'

const line = (a: [number, number], b: [number, number]) => [a, b].map(([x, y]) => ({ x, y }))
const scene = (over: Partial<MapScene>): MapScene => ({ ...emptyScene('b'), ground: { base: 'terrain/grass_base', tile_px: 512 }, ...over })
const road = { id: 'r', points: line([0, 0], [100, 0]), closed: false, width: 20, texture: 'terrain/cobble', edge_soft: 0, opacity: 1, z: 0, segments: [] }

describe('поверхность под ногами', () => {
  it('узнаёт по ключу биома и русскому названию', () => {
    expect(surfaceOf('terrain/dirt_base')).toBe('earth')
    expect(surfaceOf('Каменная плитка')).toBe('stone')
    expect(surfaceOf('Дощатый пол')).toBe('wood')
    expect(surfaceOf('36d9477a')).toBeNull()
  })
  it('тропа поверх травы, рядом с ней — трава', () => {
    const s = scene({ paths: [road] })
    expect(surfaceAt(s, { x: 50, y: 5 })).toBe('stone')
    expect(surfaceAt(s, { x: 50, y: 40 })).toBe('grass')
  })
  it('вода с ластиком', () => {
    const strokes = [
      { id: 'a', points: line([0, 0], [100, 0]), radius: 30 },
      { id: 'b', points: line([80, 0], [100, 0]), radius: 15, erase: true },
    ]
    const s = scene({ water: { strokes } })
    expect(surfaceAt(s, { x: 20, y: 0 })).toBe('water')
    expect(surfaceAt(s, { x: 90, y: 0 })).toBe('grass')
  })
  it('пол комнаты важнее земли, название по id ассета', () => {
    const it0 = {
      id: 'i',
      light: 0,
      floor: 'id-1',
      points: [
        { x: 0, y: 0 },
        { x: 50, y: 0 },
        { x: 50, y: 50 },
        { x: 0, y: 50 },
      ],
    }
    expect(surfaceAt(scene({ interiors: [it0] }), { x: 20, y: 20 }, null, () => 'Доски')).toBe('wood')
  })
  it('дальний путь не затягивается', () => {
    expect(stepMs(3)).toBe(170)
    expect(stepMs(26)).toBe(100)
  })
})
