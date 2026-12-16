import { describe, expect, it } from 'vitest'
import { clamp, clamp01, clampInt } from './math'

describe('clamp', () => {
  it('держит в пределах', () => {
    expect(clamp(5, 0, 3)).toBe(3)
    expect(clamp(-1, 0, 3)).toBe(0)
    expect(clamp(1.5, 0, 3)).toBe(1.5)
  })
  it('при lo > hi отдаёт hi', () => {
    expect(clamp(0, 0, -1)).toBe(-1)
  })
  it('clamp01', () => {
    expect(clamp01(1.2)).toBe(1)
    expect(clamp01(-0.2)).toBe(0)
  })
})

describe('clampInt', () => {
  it('округляет и держит в пределах', () => {
    expect(clampInt(3.6, 1, 20)).toBe(4)
    expect(clampInt(99, 1, 20)).toBe(20)
  })
  it('мусор из ввода — нижняя граница', () => {
    expect(clampInt(NaN, 1, 20)).toBe(1)
    expect(clampInt(0, 1, 8)).toBe(1)
  })
})
