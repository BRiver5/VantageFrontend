/**
 * Превью случайного мира для мастера карты. Генератор масок считает в долях ширины, поэтому маленькая
 * карта с тем же зерном и пресетом — уменьшенная копия большой: выбрал миниатюру — получишь ту же форму.
 * Цвета — грубое подобие шейдера (terrainGL), без рельефа и волн.
 */
import { MASK_SCALE, MaskSet, type Preset } from './masks'
import type { MapStyle } from './terrainGL'
import type { ClimateOpts } from './climate'

type RGB = [number, number, number]
const PAINTED: Record<'deep' | 'land' | 'forest' | 'desert' | 'swamp' | 'snow' | 'rock', RGB> = {
  deep: [31, 74, 102],
  land: [148, 165, 99],
  forest: [92, 122, 64],
  desert: [217, 189, 128],
  swamp: [107, 117, 84],
  snow: [237, 240, 242],
  rock: [163, 152, 122],
}
const PARCHMENT: typeof PAINTED = {
  deep: [205, 202, 186],
  land: [226, 208, 166],
  forest: [196, 186, 132],
  desert: [232, 206, 150],
  swamp: [186, 180, 140],
  snow: [245, 242, 232],
  rock: [170, 150, 112],
}

const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

/** RGBA превью w×h (w, h — размер маски: карта в MASK_SCALE раз больше) */
export function mapPreview(
  seed: number,
  preset: Preset,
  w: number,
  h: number,
  style: MapStyle = 'painted',
  climate?: ClimateOpts,
): { w: number; h: number; rgba: Uint8ClampedArray<ArrayBuffer>; land: number } {
  // MaskSet делит размер карты на MASK_SCALE: просим больше, чтобы маска была w×h
  const m = new MaskSet(w * MASK_SCALE, h * MASK_SCALE)
  m.generate(seed, preset, { quality: 'preview', climate })
  const C = style === 'parchment' ? PARCHMENT : PAINTED
  const [A, B] = m.data
  const out = new Uint8ClampedArray(m.w * m.h * 4)
  let landSum = 0
  for (let i = 0; i < m.w * m.h; i++) {
    const p = i * 4
    const land = A[p] / 255
    landSum += land
    let g = C.land
    g = mix(g, C.forest, (A[p + 2] / 255) * 0.85)
    g = mix(g, C.desert, B[p] / 255)
    g = mix(g, C.swamp, (B[p + 2] / 255) * 0.9)
    g = mix(g, C.rock, A[p + 1] / 255)
    g = mix(g, C.snow, B[p + 1] / 255)
    const c = mix(C.deep, g, land)
    out[p] = c[0]
    out[p + 1] = c[1]
    out[p + 2] = c[2]
    out[p + 3] = 255
  }
  return { w: m.w, h: m.h, rgba: out, land: landSum / (m.w * m.h) }
}

/** Зёрна для ряда превью: детерминированно от «броска», чтобы «ещё варианты» давали новые */
export function previewSeeds(roll: number, count: number): number[] {
  const out: number[] = []
  let s = (roll * 2654435761) >>> 0 || 1
  for (let i = 0; i < count; i++) {
    s = (s * 1103515245 + 12345) >>> 0
    out.push((s % 999_983) + 1)
  }
  return out
}

/** Что подходит к жанру мира (мастер мира, шаг «Жанр») */
const GENRE_PRESET: Record<string, Preset> = { sea: 'archipelago', highmagic: 'archipelago', war: 'twin', magitech: 'twin', desert: 'inland' }
const GENRE_STYLE: Record<string, MapStyle> = { dark: 'parchment', war: 'parchment', desert: 'parchment' }
export const genrePreset = (genre?: string | null): Preset => (genre && GENRE_PRESET[genre]) || 'continent'
export const genreStyle = (genre?: string | null): MapStyle => (genre && GENRE_STYLE[genre]) || 'painted'
