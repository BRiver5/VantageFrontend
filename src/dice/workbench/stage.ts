/** Свет и фон превью: студия, стол под лампой, тёмная комната со свечой, яркое солнце */
export const STAGES = ['studio', 'table', 'dark', 'sun'] as const
export type Stage = (typeof STAGES)[number]
export const STAGE_TITLES: Record<Stage, string> = { studio: 'Студия', table: 'Стол', dark: 'Тёмная комната', sun: 'Солнце' }

type RGB = [number, number, number]
export interface Lights {
  hemi: number
  sky: RGB
  ground: RGB
  sun: number
  sunColor: RGB
  candle: number
  candleColor: RGB
}
export const LIGHTS: Record<Stage, Lights> = {
  studio: { hemi: 0.5, sky: [1, 1, 1], ground: [0.2, 0.16, 0.14], sun: 0.95, sunColor: [1, 1, 1], candle: 0.3, candleColor: [1, 0.72, 0.42] },
  // лампа над столом: тёплый свет, снизу отсвет дерева
  table: { hemi: 0.38, sky: [1, 0.93, 0.82], ground: [0.38, 0.22, 0.1], sun: 0.95, sunColor: [1, 0.86, 0.66], candle: 0.18, candleColor: [1, 0.7, 0.4] },
  // почти темно, только свеча сбоку: видно, что светится
  dark: { hemi: 0.06, sky: [0.5, 0.55, 0.8], ground: [0.02, 0.02, 0.03], sun: 0.1, sunColor: [0.6, 0.65, 1], candle: 0.5, candleColor: [1, 0.62, 0.3] },
  // яркое холодное солнце сверху и голубое небо
  sun: { hemi: 0.75, sky: [0.82, 0.9, 1], ground: [0.35, 0.32, 0.26], sun: 1.35, sunColor: [1, 0.98, 0.93], candle: 0, candleColor: [1, 1, 1] },
}

/**
 * Свет полки — им сняты портреты наборов (design/portrait.ts): тёплый, ключевой слева сверху,
 * свеча подсвечивает тень. Портреты хранятся на сервере: поменять свет — новые снимки
 * будут отличаться от прежних.
 */
export const SHELF_LIGHTS: Lights = {
  hemi: 0.55,
  sky: [1, 1, 1],
  ground: [0.22, 0.16, 0.12],
  sun: 0.9,
  sunColor: [1, 1, 1],
  candle: 0.3,
  candleColor: [1, 0.72, 0.42],
}
