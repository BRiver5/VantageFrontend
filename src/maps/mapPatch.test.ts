import { describe, expect, it } from 'vitest'
import { applyMapPatch, type MapPatch } from './mapPatch'
import type { BattleMap } from './types'

const map = {
  id: 'm1',
  revision: 1,
  view_tag: 'A',
  name: 'Зал',
  tokens: [
    { id: 'a', x: 1 },
    { id: 'b', x: 2 },
  ],
  walls: [{ id: 'w' }],
  ambient: { level: 'bright', darkness: 0 },
  fog: { mode: 'dynamic', explored: ['1,1', '1,2'], explored_levels: { up: ['1,1'], low: ['2,2'] } },
} as unknown as BattleMap
const patch = (p: Partial<MapPatch>): MapPatch => ({ map_id: 'm1', revision: 2, from: 'A', to: 'B', ...p })

describe('map.patch', () => {
  it('меняет, убирает и добавляет вещи, остальное не трогает', () => {
    const next = applyMapPatch(
      map,
      patch({
        set: { revision: 2 },
        lists: { tokens: { upsert: [{ id: 'b', x: 9 }, { id: 'c' }] as never, remove: ['a'] } },
        merge: { ambient: { darkness: 1 } },
      }),
    )!
    expect(next.tokens).toEqual([{ id: 'b', x: 9 }, { id: 'c' }])
    expect(next.ambient).toEqual({ level: 'bright', darkness: 1 })
    expect(next.walls).toBe(map.walls)
    expect([next.view_tag, next.revision]).toEqual(['B', 2])
    expect(map.tokens).toHaveLength(2)
  })

  it('туман: новые клетки и сменившиеся этажи', () => {
    const next = applyMapPatch(
      map,
      patch({
        fog: {
          explored: { add: ['1,3'], remove: ['1,1'] },
          explored_levels: { up: { add: ['5,5'], remove: [] }, top: { add: ['7,7'], remove: [] } },
          gone_levels: ['low'],
        },
      }),
    )!
    expect(next.fog).toEqual({ mode: 'dynamic', explored: ['1,2', '1,3'], explored_levels: { up: ['1,1', '5,5'], top: ['7,7'] } })
  })

  it('чужая метка — перечитать, уже известное — пропустить', () => {
    expect(applyMapPatch(map, patch({ from: 'X' }))).toBeNull()
    expect(applyMapPatch({ ...map, view_tag: undefined }, patch({}))).toBeNull()
    expect(applyMapPatch({ ...map, view_tag: 'B' }, patch({}))?.view_tag).toBe('B')
    const newer = { ...map, view_tag: 'Z', revision: 5 }
    expect(applyMapPatch(newer, patch({}))).toBe(newer)
  })
})
