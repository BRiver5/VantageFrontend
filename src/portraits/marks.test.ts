import { describe, expect, it } from 'vitest'
// @ts-expect-error модуль без типов
import { GROUPS, lay, MARKS } from './marks.mjs'

const W = 105
const H = 137
const at = (t: Float32Array, x: number, y: number) => t[(Math.floor(((8.6 - y) / 2.6) * H) * W + Math.floor(((x + 1) / 2) * W)) * 3]
const paint = (set: Record<string, unknown>) => lay(new Float32Array(W * H * 3), W, H, set)

describe('роспись пятнами', () => {
  it('пустой набор ничего не красит', () => expect(paint({}).every((v: number) => v === 0)).toBe(true))
  it('пятно ложится с двух сторон, а :l — только с левой', () => {
    const both = paint({ щека: { c: [-1, -1, -1] } })
    const one = paint({ 'щека:l': { c: [-1, -1, -1] } })
    expect(at(both, 0.36, 7.04)).toBeLessThan(-0.8)
    expect(at(both, -0.36, 7.04)).toBeLessThan(-0.8)
    expect(at(one, 0.36, 7.04)).toBeLessThan(-0.8)
    expect(at(one, -0.36, 7.04)).toBeCloseTo(0, 5)
  })
  it('группа меняет силу всех своих пятен', () => {
    const t = paint({ щека: { c: [-1, -1, -1] }, '+щёки': { k: 0.5 } })
    expect(at(t, 0.36, 7.04)).toBeGreaterThan(-0.55)
  })
  it('в группах только настоящие пятна', () => expect((Object.values(GROUPS) as string[][]).flat().filter((k) => !(k in MARKS))).toEqual([]))
})
