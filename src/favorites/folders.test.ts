import { describe, expect, it } from 'vitest'
import type { FavoriteCollection } from '../api/userContent'
import { childrenOf, countDescendants, isInside, pathTo, planMove } from './folders'

const col = (id: string, parent_id: string | null = null, position = 0, created_at = id): FavoriteCollection => ({
  id,
  name: id,
  description: '',
  shared: false,
  owner_name: '',
  is_mine: true,
  copied_from: null,
  parent_id,
  position,
  items: [],
  created_at,
  updated_at: created_at,
})

// a / b / c ; d ; e (в потерянной папке x)
const cols = [col('a', null, 1), col('b', 'a', 1), col('c', 'b', 1), col('d', null, 2), col('e', 'x', 1)]

describe('папки избранного', () => {
  it('дерево и путь', () => {
    expect(childrenOf(cols, null).map((c) => c.id)).toEqual(['a', 'e', 'd'])
    expect(pathTo(cols, 'c').map((c) => c.id)).toEqual(['a', 'b', 'c'])
    expect(isInside(cols, 'c', 'a')).toBe(true)
    expect(isInside(cols, 'a', 'c')).toBe(false)
    expect(countDescendants(cols, 'a')).toBe(2)
  })

  it('нельзя положить папку в себя или во вложенную', () => {
    expect(planMove(cols, 'a', 'a', 'in')).toBeNull()
    expect(planMove(cols, 'a', 'c', 'in')).toBeNull()
    expect(planMove(cols, 'a', 'c', 'before')).toBeNull()
  })

  it('внутрь — в конец, рядом — между соседями', () => {
    expect(planMove(cols, 'd', 'a', 'in')).toEqual({ parent: 'a', position: 2, renumber: [] })
    expect(planMove(cols, 'c', null, 'in')).toMatchObject({ parent: null, position: 4 })
    const m = planMove([col('p', null, 1), col('q', null, 2), col('r', null, 3)], 'r', 'q', 'before')
    expect(m).toEqual({ parent: null, position: 1.5, renumber: [] })
    expect(planMove([col('p', null, 1), col('q', null, 2)], 'q', 'p', 'before')?.position).toBe(0)
  })

  it('старые папки без мест получают места', () => {
    const old = [col('p', null, 0, '1'), col('q', null, 0, '2'), col('r', null, 0, '3')]
    expect(planMove(old, 'r', 'q', 'before')).toEqual({
      parent: null,
      position: 1.5,
      renumber: [
        { id: 'p', position: 1 },
        { id: 'q', position: 2 },
      ],
    })
  })
})
