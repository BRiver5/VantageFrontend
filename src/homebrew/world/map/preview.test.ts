import { describe, expect, it } from 'vitest'
import { MASK_SCALE, MaskSet, PRESET_LABEL, type Preset } from './masks'
import { genrePreset, genreStyle, mapPreview, previewSeeds } from './preview'

describe('превью мастера карты', () => {
  it('одно зерно — одна картинка', () => {
    const a = mapPreview(4242, 'continent', 64, 45)
    const b = mapPreview(4242, 'continent', 64, 45)
    expect(a.w).toBe(64)
    expect(a.h).toBe(45)
    expect(Buffer.from(a.rgba).equals(Buffer.from(b.rgba))).toBe(true)
    expect(Buffer.from(mapPreview(4243, 'continent', 64, 45).rgba).equals(Buffer.from(a.rgba))).toBe(false)
  })

  it('доля суши как у пресета', () => {
    for (const p of Object.keys(PRESET_LABEL) as Preset[]) {
      const { land } = mapPreview(7, p, 128, 90)
      expect(land).toBeGreaterThan(0.15)
      expect(land).toBeLessThan(0.65)
    }
  })

  it('миниатюра — уменьшенная копия настоящей карты с тем же зерном', () => {
    const seed = 913
    const small = new MaskSet(128 * MASK_SCALE, 90 * MASK_SCALE)
    small.generate(seed, 'archipelago', { quality: 'preview' })
    // большая — как в редакторе: с эрозией, озёрами и реками
    const big = new MaskSet(512 * MASK_SCALE, 360 * MASK_SCALE)
    big.generate(seed, 'archipelago')
    const k = big.w / small.w
    let same = 0
    for (let y = 0; y < small.h; y++) {
      for (let x = 0; x < small.w; x++) {
        const s = small.data[0][(y * small.w + x) * 4] > 127
        const b = big.data[0][(y * k * big.w + x * k) * 4] > 127
        if (s === b) same++
      }
    }
    expect(same / (small.w * small.h)).toBeGreaterThan(0.93)
  })

  it('«ещё варианты» дают новые зёрна в допустимых границах', () => {
    const a = previewSeeds(1, 3)
    expect(new Set(a).size).toBe(3)
    expect(previewSeeds(1, 3)).toEqual(a)
    expect(previewSeeds(2, 3)).not.toEqual(a)
    for (const s of [...a, ...previewSeeds(999_999, 50)]) {
      expect(Number.isInteger(s)).toBe(true)
      expect(s).toBeGreaterThan(0)
      expect(s).toBeLessThan(2 ** 31)
    }
  })

  it('жанр подсказывает форму и стиль', () => {
    expect(genrePreset('sea')).toBe('archipelago')
    expect(genrePreset(null)).toBe('continent')
    expect(genrePreset('свой жанр')).toBe('continent')
    expect(genreStyle('dark')).toBe('parchment')
    expect(genreStyle('classic')).toBe('painted')
  })
})
