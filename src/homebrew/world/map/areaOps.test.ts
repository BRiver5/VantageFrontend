import { describe, expect, it } from 'vitest'

import { mergeInArea, riversInArea, shareInArea } from './areaOps'
import type { HomebrewMapLine } from '../../../api'

// область — левая половина карты 4×2
const area = Uint8Array.from([1, 1, 0, 0, 1, 1, 0, 0])

describe('только в области', () => {
  it('перекрашивает клетки области и не трогает остальные', () => {
    const dst = new Uint8ClampedArray(32).fill(10)
    const src = new Uint8ClampedArray(32).fill(200)
    mergeInArea(dst, src, area)
    expect(dst[0]).toBe(200)
    expect(dst[2 * 4]).toBe(10)
    expect(dst[5 * 4 + 3]).toBe(200)
  })

  it('доля точек внутри', () => {
    expect(
      shareInArea(
        [
          [0.1, 0.1],
          [0.9, 0.9],
        ],
        area,
        4,
        2,
      ),
    ).toBe(0.5)
  })

  it('реки области заменяются, реки снаружи остаются', () => {
    const lines: HomebrewMapLine[] = [
      {
        id: 'in',
        kind: 'river',
        width: 1,
        points: [
          [0.1, 0.2],
          [0.3, 0.8],
        ],
      },
      {
        id: 'out',
        kind: 'river',
        width: 1,
        points: [
          [0.7, 0.2],
          [0.9, 0.8],
        ],
      },
      {
        id: 'road',
        kind: 'road',
        width: 1,
        points: [
          [0.1, 0.2],
          [0.2, 0.3],
        ],
      },
    ]
    const fresh = [
      {
        width: 2,
        points: [
          [0.2, 0.1],
          [0.4, 0.9],
        ] as [number, number][],
      },
      {
        width: 2,
        points: [
          [0.6, 0.1],
          [0.8, 0.9],
        ] as [number, number][],
      },
    ]
    let k = 0
    const out = riversInArea(lines, fresh, area, 4, 2, 100, () => `n${k++}`)
    expect(out.map((l) => l.id).sort()).toEqual(['n0', 'out', 'road'])
    expect(out.find((l) => l.id === 'n0')!.width).toBe(2)
  })
})
