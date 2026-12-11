/** Готовые наборы-заготовки: открываются на столе и правятся как свои */
import { defaultDesign, defaultNumbers, solid, uid, type DiceDesign, type PatternId, type PatternLayer } from './types'

const pattern = (p: PatternId, color: string, part: Partial<PatternLayer> = {}): PatternLayer => ({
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

/** Ярость варвара: кровавый красный, чёрные шипы, клыки по краю, рваные костяные цифры */
function barbarian(): DiceDesign {
  const base = defaultDesign()
  const d: DiceDesign = {
    ...base,
    name: 'Ярость варвара',
    body: {
      kind: 'radial',
      x: 0,
      y: 0,
      r: 1.5,
      stops: [
        { at: 0, color: '#ff2b1c' },
        { at: 0.55, color: '#cf0f0c' },
        { at: 1, color: '#560203' },
      ],
    },
    edge: '#120303',
    finish: 'gloss',
    numbers: { ...defaultNumbers(), font: 'metal-mania', paint: solid('#f4ebd9'), outline: { color: '#0b0101', width: 0.07 }, size: 1.12 },
    layers: [
      pattern('barb-tribal', '#140202', { width: 0.05, density: 2, inset: 0.04 }),
      pattern('barb-fangs', '#1c0303', { width: 0.045, density: 3, mode: 'engrave' }),
    ],
  }
  d.dice.d4 = { ...d.dice.d4, shape: 'crystal' }
  d.dice.d8 = { ...d.dice.d8, shape: 'crystal' }
  // на двадцатке — следы когтей поверх числа: крит
  d.dice.d20 = { ...d.dice.d20, faces: { '20': [pattern('barb-claws', '#0d0101', { width: 0.07, density: 1, mode: 'engrave', opacity: 0.9 })] } }
  return d
}

export const PRESETS: { id: string; title: string; make: () => DiceDesign }[] = [{ id: 'barbarian', title: 'Ярость варвара', make: barbarian }]
