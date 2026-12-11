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

/** Аркана волшебника: лазурит с золотыми вкраплениями пирита, золотой круг заклинателя, звёзды на двадцатке */
function wizard(): DiceDesign {
  const base = defaultDesign()
  const gold: DiceDesign['body'] = {
    kind: 'linear',
    angle: 100,
    stops: [
      { at: 0, color: '#fff3c4' },
      { at: 0.45, color: '#f0c95a' },
      { at: 1, color: '#b8862a' },
    ],
  }
  const d: DiceDesign = {
    ...base,
    name: 'Аркана волшебника',
    body: {
      kind: 'radial',
      x: -0.2,
      y: 0.25,
      r: 1.6,
      stops: [
        { at: 0, color: '#3d6fe0' },
        { at: 0.5, color: '#1e45a8' },
        { at: 1, color: '#0a1a52' },
      ],
    },
    edge: '#d9ac45',
    finish: 'gloss',
    numbers: { ...defaultNumbers(), font: 'cinzel', paint: gold, outline: { color: '#081440', width: 0.06 }, size: 1.02 },
    layers: [
      // прожилки кальцита: бледные, редкие
      pattern('stone-flecks', '#a9bdf0', { width: 0.03, density: 1, seed: 3, opacity: 0.35 }),
      pattern('stone-flecks', '#f2cf63', { width: 0.035, density: 2, seed: 11, opacity: 0.9 }),
      pattern('arcane-circle', '#ecc65a', { width: 0.028, density: 2, inset: 0.02 }),
    ],
  }
  // двадцатка — звёздное небо вокруг числа
  d.dice.d20 = { ...d.dice.d20, faces: { '20': [pattern('arcane-stars', '#fff1bd', { width: 0.03, density: 2, seed: 5 })] } }
  return d
}

export const PRESETS: { id: string; title: string; make: () => DiceDesign }[] = [
  { id: 'barbarian', title: 'Ярость варвара', make: barbarian },
  { id: 'wizard', title: 'Аркана волшебника', make: wizard },
]
