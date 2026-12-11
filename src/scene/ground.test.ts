import { describe, expect, it } from 'vitest'
import { blurField, halfWidths, pathField, resample } from './ground'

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

describe('поле пути', () => {
  const stroke = {
    poly: [
      { x: 0, y: 50 },
      { x: 400, y: 50 },
    ],
    closed: false,
    width: 40,
    soft: 8,
  }
  it('середина — 1, номинальный край ≈ 0,5, снаружи — 0', () => {
    const f = pathField([stroke], 100, 25, 0.25)
    const at = (x: number, y: number) => f[Math.floor(y * 0.25) * 100 + Math.floor(x * 0.25)]
    expect(at(200, 50)).toBe(1)
    expect(at(200, 90)).toBe(0)
    expect(at(200, 2)).toBe(0)
    // у оси грунт, в 30 px — уже трава
    expect(at(200, 34)).toBeGreaterThan(0.3)
  })
  it('концы сужаются', () => {
    const pts = resample(stroke.poly, 10)
    const hw = halfWidths(pts, false, 40)
    expect(hw[0]).toBeLessThan(hw[Math.floor(hw.length / 2)] * 0.7)
    expect(hw[hw.length - 1]).toBeLessThan(hw[Math.floor(hw.length / 2)] * 0.7)
    // замкнутый — без сужения
    expect(Math.min(...halfWidths(pts, true, 40))).toBeGreaterThan(20 * 0.8)
  })
  it('конец у края карты не сужается и не обрывается кляксой', () => {
    // путь от середины к правому краю карты 400×100
    const f = pathField(
      [
        {
          ...stroke,
          poly: [
            { x: 100, y: 50 },
            { x: 400, y: 50 },
          ],
        },
      ],
      100,
      25,
      0.25,
    )
    const at = (x: number, y: number) => f[Math.floor(y * 0.25) * 100 + Math.floor(x * 0.25)]
    // у самого края полоса той же ширины, что в середине
    expect(at(396, 34)).toBeCloseTo(at(250, 34), 1)
    // свободный конец всё ещё сужается
    expect(at(104, 34)).toBeLessThan(at(250, 34))
    const pts = resample(stroke.poly, 10)
    const hw = halfWidths(pts, false, 40, { start: true, end: false })
    expect(hw[hw.length - 1]).toBeGreaterThan(20 * 0.8)
  })
})
