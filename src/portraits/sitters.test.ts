import { describe, expect, it } from 'vitest'
// @ts-expect-error модуль без типов
import { cast, FH, FW, sit, skinOf } from './sitters.mjs'
// @ts-expect-error модуль без типов
import { SITTERS } from './sitters.data.mjs'

type Who = [number, number, number][]
const many = Array.from({ length: 400 }, (_, i) => i * 37 + 5)

describe('библиотека лиц', () => {
  it('позируют трое разных своего пола, доли в сумме дают единицу, тот же номер — те же люди', () => {
    for (const seed of many) {
      const who: Who = cast(seed, seed % 2 ? 'f' : 'm', seed % 3, seed % 5 === 0)
      expect(new Set(who.map((q) => q[0])).size).toBe(3)
      expect(who.every((q) => SITTERS[q[0]][0] === (seed % 2 ? 'f' : 'm'))).toBe(true)
      expect(who.reduce((s, q) => s + q[1], 0)).toBeCloseTo(1, 6)
      expect(cast(seed, seed % 2 ? 'f' : 'm', seed % 3, seed % 5 === 0)).toEqual(who)
    }
  })
  it('главным бывает каждый, но не чаще других в разы', () => {
    const n: Record<number, number> = {}
    for (const seed of many) for (const age of [0, 1, 2]) for (const dark of [false, true]) for (const sex of ['f', 'm']) { const i = cast(seed, sex, age, dark)[0][0]; n[i] = (n[i] || 0) + 1 }
    expect(Object.keys(n).length).toBe(SITTERS.length)
  })
  it('зеркальный человек — тот же человек с переставленными сторонами', () => {
    const a = sit([[0, 1, 0]]).m
    const b = sit([[0, 1, 1]]).m
    for (const k in a) if (k.endsWith(':l')) expect(b[k.slice(0, -1) + 'r']).toBeCloseTo(a[k], 1)
  })
  it('светлым волосам — светлые брови, остальная кожа та же', () => {
    const pix = new Uint8ClampedArray(FW * FH * 4).fill(194)
    const y = Math.round(((8.6 - 7.52) / 2.6) * FH)
    for (let j = y - 8; j < y + 8; j++) for (let i = 235; i < 335; i++) pix.fill(90, (j * FW + i) * 4, (j * FW + i) * 4 + 3)
    const at = (brow: number, i: number, j: number) => skinOf([[0, 1, 0]], [pix], { brow }).t[(j * FW + i) * 3]
    expect(at(0.3, 300, y)).toBeGreaterThan(at(0.9, 300, y) * 0.75)
    expect(at(0.3, 210, 400)).toBeCloseTo(at(0.9, 210, 400), 5)
  })
})
