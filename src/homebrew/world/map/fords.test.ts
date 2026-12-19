import { describe, expect, it } from 'vitest'

import type { HomebrewMapLine } from '../../../api'
import { bridgeId, findBridges, isFord, toggleFord } from './vectors'

const W = 1000
const H = 500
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
]

describe('броды', () => {
  it('мост на пересечении дороги и реки', () => {
    const [b] = findBridges(lines, W, H)
    expect(b.x).toBeCloseTo(500, 0)
    expect(b.y).toBeCloseTo(250, 0)
    expect(bridgeId(b, W, H)).toBe('0.5000:0.5000')
  })

  it('убрать мост и вернуть его', () => {
    const id = bridgeId(findBridges(lines, W, H)[0], W, H)
    const off = toggleFord([], id, W, H)
    expect(off).toEqual([[0.5, 0.5]])
    expect(isFord(off, 500, 250, W, H)).toBe(true)
    expect(isFord(off, 560, 250, W, H)).toBe(false)
    expect(toggleFord(off, id, W, H)).toEqual([])
  })
})
