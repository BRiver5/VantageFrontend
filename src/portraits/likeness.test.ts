import { describe, expect, it } from 'vitest'
// @ts-expect-error модуль без типов
import { cast, FH, FW, KIN, stir } from './likeness.mjs'
// @ts-expect-error модуль без типов
import { PEOPLE } from './likeness.data.mjs'
// @ts-expect-error модуль без типов
import { PINS } from './mold.mjs'
// @ts-expect-error модуль без типов
import { fromTags } from './people.mjs'

type Who = [number, number, number][]
type Trace = [number, number, number][]
const seeds = Array.from({ length: 120 }, (_, i) => i * 53 + 7)
const tags = (origin: string, sex: string, age = 'зрелый') => ({ people: 'человек', origin, sex, age, skin: 'светлая', hair: 'чёрные', eyes: 'карие', hair_style: 'короткие', clothes: 'рубаха' })

describe('лицо из библиотеки', () => {
  it('складывается из разных людей своего пола, доли дают единицу, главный один', () => {
    for (const kin of Object.values(KIN)) for (const seed of seeds.slice(0, 40)) for (const sex of ['f', 'm']) {
      const who: Who = cast(seed, sex, seed % 3, kin)
      expect(who.length).toBeGreaterThan(1)
      expect(new Set(who.map((q) => q[0])).size).toBe(who.length)
      expect(who.reduce((s, q) => s + q[1], 0)).toBeCloseTo(1, 6)
      expect(who[0][1]).toBeGreaterThan(0.5)
      for (const [i] of who) expect([PEOPLE[i][0], PEOPLE[i][2] === 'x']).toEqual([sex, false])
    }
  })
  it('главный человек — своего происхождения', () => {
    for (const [name, kin] of Object.entries(KIN) as [string, Record<string, number>][]) for (const seed of seeds.slice(0, 40)) expect(Object.keys(kin), name).toContain(PEOPLE[cast(seed, seed % 2 ? 'f' : 'm', 1, kin)[0][0]][2])
  })
  it('зеркальный человек меняет стороны', () => {
    const a = stir([[3, 1, 0]], 1), b = stir([[3, 1, 1]], 1)
    a.eyes[0].forEach((v: number, i: number) => expect(b.eyes[1][i]).toBeCloseTo(v, 5))
    a.brows[0].forEach((v: number, i: number) => expect(b.brows[1][i]).toBeCloseTo(v, 5))
    for (let y = 0; y < FH; y += 5) for (let x = 0; x < FW; x += 5) expect(b.form[y * FW + FW - 1 - x]).toBeCloseTo(a.form[y * FW + x], 3)
  })
  it('тот же номер — то же лицо, соседний — другое', () => {
    const at = (seed: number) => { const d = fromTags(tags('north', 'f'), seed); return JSON.stringify([d.m, d.eyes, d.pins, d.brows, d.skinColor, d.flesh]) }
    for (const seed of seeds.slice(0, 20)) { expect(at(seed)).toBe(at(seed)); expect(at(seed)).not.toBe(at(seed + 1)) }
  })
  it('глаз, бровь и рот собраны без вывихов', () => {
    for (const seed of seeds) for (const origin of ['north', 'east', 'africa', 'desert', 'steppe']) {
      const d = fromTags(tags(origin, seed % 2 ? 'f' : 'm', ['молодой', 'зрелый', 'старый'][seed % 3]), seed), y = (n: number) => d.pins[n][1]
      expect(d.pins).toHaveLength(PINS.length)
      for (const s of ['l', 'r']) {
        const e = d.eyes[s], t: Trace = d.brows.trace[s]
        expect(e.open).toBeGreaterThan(2); expect(e.open).toBeLessThan(12)
        expect(e.O[0] - e.I[0]).toBeGreaterThan(18)
        for (let i = 1; i < t.length; i++) expect(t[i][0]).toBeGreaterThan(t[i - 1][0])
        for (const [, lo, hi] of t) expect(hi).toBeGreaterThan(lo)
        expect(Math.min(...t.map((q) => q[1]))).toBeGreaterThan(Math.max(e.I[1], e.O[1]))
      }
      expect(y(PINS.length - 1)).toBeLessThan(y(14)) // низ нижней губы под уголком рта
    }
  })
})
