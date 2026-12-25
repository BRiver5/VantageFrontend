import { describe, expect, it } from 'vitest'
// @ts-expect-error модуль без типов
import { OWN_SLIDERS } from './faces.mjs'
// @ts-expect-error модуль без типов
import { OVALS, SKULLS, skullOf } from './skulls.mjs'

type M = Record<string, number>
const list = (f: boolean): M[] => Array.from({ length: 300 }, (_, i) => skullOf(i * 17 + 1, f))
const spread = (a: number[]) => {
  const m = a.reduce((x, y) => x + y) / a.length
  return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length)
}

describe('череп', () => {
  it('тот же номер — тот же череп', () => expect(skullOf(42, false)).toEqual(skullOf(42, false)))
  it('все ползунки существуют', () => {
    const keys = [...Object.values(SKULLS), ...Object.values(OVALS)].flatMap((m) => Object.keys(m as M))
    expect(keys.filter((k) => !OWN_SLIDERS.includes(k))).toEqual([])
  })
  it('лоб и затылок у людей разные', () => {
    for (const f of [true, false]) for (const k of ['k-slope', 'k-back', 'k-top']) expect(spread(list(f).map((m) => m[k]))).toBeGreaterThan(0.25)
  })
})
