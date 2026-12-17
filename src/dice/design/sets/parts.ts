/** Детали заготовок кубиков: слой узора, радиальная заливка тела, золотые цифры */
import { solid, uid, type DiceDesign, type PatternId, type PatternLayer } from '../types'

export const pattern = (p: PatternId, color: string, part: Partial<PatternLayer> = {}): PatternLayer => ({
  id: uid(),
  t: 'pattern',
  pattern: p,
  paint: solid(color),
  width: 0.05,
  density: 2,
  inset: 0,
  rot: 0,
  seed: 7,
  mode: 'paint',
  blend: 'source-over',
  opacity: 1,
  ...part,
})

type Stops = [string, string, string]
export const radial = (c: Stops, x = -0.15, y = 0.3, r = 1.6): DiceDesign['body'] => ({
  kind: 'radial',
  x,
  y,
  r,
  stops: [
    { at: 0, color: c[0] },
    { at: 0.5, color: c[1] },
    { at: 1, color: c[2] },
  ],
})

/** Золотые цифры: металлические полосы бликов, как у литого золота */
export const goldNumbers = (): DiceDesign['numbers']['paint'] => ({
  kind: 'linear',
  angle: 90,
  stops: [
    { at: 0, color: '#7a4c0e' },
    { at: 0.28, color: '#d9a237' },
    { at: 0.5, color: '#fff1b8' },
    { at: 0.62, color: '#f0c357' },
    { at: 0.85, color: '#a8701a' },
    { at: 1, color: '#e8bd5a' },
  ],
})
