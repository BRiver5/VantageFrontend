import { describe, expect, it, vi } from 'vitest'

const calls: { id: string; opts: Record<string, unknown> }[] = []
vi.mock('../../../api/namegen', () => ({
  generateNames: async (id: string, opts: Record<string, unknown>) => {
    calls.push({ id, opts })
    return { items: [{ text: opts.meaning ? 'Роттфурт' : 'Роттенбах' }, { text: 'Хагенау' }], seed: 1 }
  },
}))

import { meaningsAt, MEANING_SHARE, pickMeaning, type MeaningFields } from './placeMeaning'
import { nameBatch, withMeaning } from './placeNames'
import { rng } from './noise'
import type { Grid } from './settle'

const W = 24
function fields(edit: (g: Grid, river: Uint8Array) => void = () => {}): MeaningFields {
  const n = W * W
  const g: Grid = {
    w: W,
    h: W,
    z: new Float32Array(n).fill(100),
    mountain: new Float32Array(n),
    forest: new Float32Array(n),
    desert: new Float32Array(n),
    snow: new Float32Array(n),
    swamp: new Float32Array(n),
    lx: new Float32Array(n),
    ly: new Float32Array(n),
    lc: new Float32Array(n),
  }
  const river = new Uint8Array(n)
  edit(g, river)
  const dRiver = new Float32Array(n).fill(Infinity)
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) if (river[j]) dRiver[i] = Math.min(dRiver[i], Math.abs((i % W) - (j % W)) + Math.abs(Math.floor(i / W) - Math.floor(j / W)))
  return { g, river, dRiver, dSea: new Float32Array(n).fill(99), lake: new Uint8Array(n), roads: [] }
}
const at = (x: number, y: number) => y * W + x

describe('смысл места', () => {
  it('дорога через реку — брод, рядом с рекой — река', () => {
    const f = fields((_, river) => {
      for (let x = 0; x < W; x++) river[at(x, 12)] = 1
    })
    f.roads = [Array.from({ length: W }, (_, y) => [6.5, y + 0.5] as [number, number])]
    expect(meaningsAt(f, at(6, 12), 'town').slice(0, 2)).toEqual(['ford', 'river'])
    expect(meaningsAt(f, at(18, 13), 'town')).toEqual(['river'])
  })

  it('порт у моря, озеро, горы и руда, лес, перекрёсток', () => {
    const sea = fields((g) => {
      for (let y = 0; y < W; y++) for (let x = 0; x < 4; x++) g.z[at(x, y)] = -10
    })
    expect(meaningsAt(sea, at(5, 10), 'port')[0]).toBe('port')
    const lake = fields((g) => (g.z[at(10, 10)] = -5))
    lake.lake[at(10, 10)] = 1
    expect(meaningsAt(lake, at(12, 10), 'port')).toEqual(['lake'])
    const hills = fields((g) => {
      g.z.fill(800)
      g.mountain[at(12, 14)] = 0.8
    })
    expect(meaningsAt(hills, at(12, 12), 'town')).toEqual(['mine', 'hills'])
    const forest = fields((g) => g.forest.fill(0.8))
    expect(meaningsAt(forest, at(12, 12), 'city')).toEqual(['forest'])
    const cross = fields()
    cross.roads = [
      [
        [12.5, 12.5],
        [12.5, 2],
      ],
      [
        [12.5, 12.5],
        [2, 12.5],
      ],
      [
        [12.5, 12.5],
        [22, 22],
      ],
    ]
    expect(meaningsAt(cross, at(12, 12), 'town')).toContain('cross')
  })

  it('говорящих названий — около трети, у крепостей и руин — нет', () => {
    const f = fields((g) => g.forest.fill(0.8))
    const r = rng(5)
    let got = 0
    for (let k = 0; k < 600; k++) if (pickMeaning(f, at(12, 12), 'town', r)) got++
    expect(got / 600).toBeGreaterThan(MEANING_SHARE - 0.06)
    expect(got / 600).toBeLessThan(MEANING_SHARE + 0.06)
    for (let k = 0; k < 50; k++) expect(pickMeaning(f, at(12, 12), 'castle', r)).toBeNull()
  })

  it('смысл уходит на сервер, ключ генератора — с ним', async () => {
    calls.length = 0
    const key = withMeaning('settlements-germanic', 'ford')
    const out = await nameBatch(
      new Map([
        [key, 1],
        ['settlements-germanic', 1],
      ]),
      7,
    )
    expect(out.get(key)).toEqual(['Роттфурт'])
    expect(out.get('settlements-germanic')).toEqual(['Роттенбах'])
    const sent = calls.find((c) => c.opts.meaning)
    expect(sent?.id).toBe('settlements-germanic')
    expect(sent?.opts.meaning).toBe('ford')
  })
})
