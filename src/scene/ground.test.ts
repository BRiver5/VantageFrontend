import { describe, expect, it } from 'vitest'
import { blurField } from './ground'

describe('blurField', () => {
  it('сохраняет сумму и размывает точку симметрично', () => {
    const w = 41
    const src = new Float32Array(w * w)
    src[20 * w + 20] = 1
    const out = blurField(src, w, w, 4)
    const sum = out.reduce((a, b) => a + b, 0)
    expect(sum).toBeCloseTo(1, 4)
    expect(out[20 * w + 16]).toBeCloseTo(out[20 * w + 24], 6)
    expect(out[16 * w + 20]).toBeCloseTo(out[24 * w + 20], 6)
    expect(out[20 * w + 20]).toBeGreaterThan(out[20 * w + 24])
  })

  it('по кругу: плитка остаётся бесшовной', () => {
    const w = 16
    const src = new Float32Array(w * w)
    for (let y = 0; y < w; y++) src[y * w] = 1 // левый столбец
    const out = blurField(src, w, w, 2, true)
    expect(out[3 * w + 1]).toBeCloseTo(out[3 * w + w - 1], 6)
  })
})
