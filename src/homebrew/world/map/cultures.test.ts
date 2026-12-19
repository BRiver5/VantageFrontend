import { describe, expect, it } from 'vitest'
import { cultureFor, expand, realmKinds, type KindFields } from './cultures'
import { placeGenerator } from './placeNames'
import type { Grid } from './settle'

type Cell = Partial<Record<'z' | 'mountain' | 'forest' | 'desert' | 'snow' | 'swamp', number>>

function fields(w: number, h: number, at: (x: number, y: number) => Cell, river: (x: number, y: number) => boolean = () => false): KindFields {
  const n = w * h
  const g: Grid = {
    w,
    h,
    z: new Float32Array(n),
    mountain: new Float32Array(n),
    forest: new Float32Array(n),
    desert: new Float32Array(n),
    snow: new Float32Array(n),
    swamp: new Float32Array(n),
    lx: new Float32Array(n),
    ly: new Float32Array(n),
    lc: new Float32Array(n),
  }
  const dRiver = new Float32Array(n).fill(99)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const c = { z: 100, ...at(x, y) }
      g.z[i] = c.z
      g.mountain[i] = c.mountain ?? 0
      g.forest[i] = c.forest ?? 0
      g.desert[i] = c.desert ?? 0
      g.snow[i] = c.snow ?? 0
      g.swamp[i] = c.swamp ?? 0
      if (river(x, y)) dRiver[i] = 0
    }
  // до моря — по прямой до ближайшей воды (для тестов хватает)
  const dSea = new Float32Array(n).fill(99)
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) if (g.z[j] <= 0) dSea[i] = Math.min(dSea[i], Math.abs((i % w) - (j % w)) + Math.abs(Math.floor(i / w) - Math.floor(j / w)))
  return { g, dSea, dRiver, lake: new Uint8Array(n) }
}

/** Тип народа, которому досталась вся карта */
const kindOf = (f: KindFields) => realmKinds(f, new Int16Array(f.g.w * f.g.h).fill(0), 1)[0]

describe('тип народа по его земле', () => {
  it('пустыня, горы, тайга, берег, река, обычная равнина', () => {
    expect(kindOf(fields(15, 15, () => ({ desert: 0.8 })))).toBe('nomad')
    expect(kindOf(fields(15, 15, () => ({ z: 1500, mountain: 0.5 })))).toBe('highland')
    expect(kindOf(fields(15, 15, () => ({ snow: 0.6, forest: 0.4 })))).toBe('hunter')
    // узкое побережье — мореходы, широкая земля с одним берегом — нет
    expect(kindOf(fields(15, 15, (x) => (x < 10 ? { z: -50 } : {})))).toBe('naval')
    expect(kindOf(fields(15, 15, (x) => (x < 2 ? { z: -50 } : {})))).toBe('generic')
    expect(
      kindOf(
        fields(
          15,
          15,
          () => ({}),
          (x) => x === 7,
        ),
      ),
    ).toBe('river')
    expect(kindOf(fields(15, 15, () => ({ forest: 0.3 })))).toBe('generic')
  })

  it('столица у моря, но земля в горах — горцы', () => {
    expect(kindOf(fields(15, 15, (x) => (x < 1 ? { z: -50 } : { z: 1500, mountain: 0.4 })))).toBe('highland')
  })
})

describe('земли королевств', () => {
  // два острова через широкий пролив
  const islands = fields(40, 10, (x) => (x >= 12 && x < 28 ? { z: -100 } : {}))
  it('мореходы переходят море, обычный народ — нет', () => {
    const naval = expand(islands, [{ i: 5 * 40 + 5, kind: 'naval' }], 80)
    const plain = expand(islands, [{ i: 5 * 40 + 5, kind: 'generic' }], 80)
    expect(naval[5 * 40 + 35]).toBe(0)
    expect(plain[5 * 40 + 35]).toBe(-1)
    // вода никому не принадлежит
    expect(naval[5 * 40 + 20]).toBe(-1)
  })

  it('в пустыне кочевники уходят дальше соседей, в лесу — наоборот', () => {
    const desert = fields(41, 5, () => ({ desert: 0.9 }))
    const forest = fields(41, 5, () => ({ forest: 0.9 }))
    const caps = (f: KindFields) =>
      expand(
        f,
        [
          { i: 2 * 41 + 5, kind: 'nomad' },
          { i: 2 * 41 + 35, kind: 'hunter' },
        ],
        1000,
      )
    const share = (o: Int16Array, k: number) => o.filter((v) => v === k).length
    const d = caps(desert)
    const f = caps(forest)
    expect(share(d, 0)).toBeGreaterThan(share(d, 1))
    expect(share(f, 1)).toBeGreaterThan(share(f, 0))
  })
})

describe('культура королевства', () => {
  it('из набора — подходящая народу, иначе по кругу', () => {
    const pool = ['settlements-germanic', 'settlements-celtic', 'settlements-steppe']
    expect(cultureFor(pool, 'nomad', 0)).toBe('settlements-steppe')
    expect(cultureFor(pool, 'highland', 3)).toBe('settlements-celtic')
    expect(cultureFor(pool, 'generic', 1)).toBe('settlements-celtic')
    expect(cultureFor(pool, null, 4)).toBe('settlements-celtic')
  })

  it('placeGenerator: одна культура, набор, жанр', () => {
    expect(placeGenerator('town', 2, 'classic', 'settlements-orc', 'nomad')).toBe('settlements-orc')
    expect(placeGenerator('town', 0, 'classic', 'set:eastern', 'nomad')).toBe('settlements-steppe')
    expect(placeGenerator('capital', 0, 'classic', '', 'highland')).toBe('settlements-dwarf')
    expect(placeGenerator('capital', 1, 'classic', '', 'highland')).toBe('settlements-celtic')
    expect(placeGenerator('castle', 1, 'classic', '', 'highland')).toBe('settlements-fortress')
    // ничьи города — без народа
    expect(placeGenerator('town', -1, 'classic', '', 'nomad')).toBe('settlements-germanic')
  })
})
