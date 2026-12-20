/** Особые заготовки: феникс, хрусталь, призма, глаз дракона, лунный рубин, корни древа, жидкий хром, кровавый охотник, алхимик, неупокоенная душа */
import { DIE_KINDS, defaultDesign, defaultNumbers, solid, type DiceDesign, type Paint, type PatternLayer } from '../types'
import { goldNumbers, pattern, radial } from './parts'

/**
 * Феникс (тестовый): тёмно-алая «смола», из глубины каждой грани светится жар,
 * по всему кубику пламя языками к криту, золотые цифры; на крите вместо числа — золотой феникс
 */
export function phoenix(): DiceDesign {
  const base = defaultDesign()
  const fire = { density: 2, seed: 29 }
  const d: DiceDesign = {
    ...base,
    name: 'Феникс',
    body: {
      kind: 'radial',
      x: 0,
      y: 0,
      r: 1.15,
      stops: [
        { at: 0, color: '#ffb23d' },
        { at: 0.22, color: '#f05a12' },
        { at: 0.5, color: '#a3100a' },
        { at: 0.78, color: '#4d0306' },
        { at: 1, color: '#240104' },
      ],
    },
    edge: '#5e0507',
    finish: 'gloss',
    numbers: { ...defaultNumbers(), font: 'cinzel', paint: goldNumbers(), outline: { color: '#1e0203', width: 0.1 }, size: 1.12, blankTop: true },
    layers: [
      // пламя слоями одного seed: тёмная кромка (самая длинная), алый, оранжевый, жёлтая сердцевина у основания
      pattern('wrap-flames', '#3a0204', { ...fire, width: 0.17, opacity: 0.55, blend: 'multiply' }),
      pattern('wrap-flames', '#e8260c', { ...fire, width: 0.12, opacity: 0.8 }),
      pattern('wrap-flames', '#ff7d12', { ...fire, width: 0.075, opacity: 0.9, blend: 'screen' }),
      pattern('wrap-flames', '#ffd65c', { ...fire, width: 0.035, blend: 'screen' }),
      // искры
      pattern('stone-flecks', '#ffe7a0', { width: 0.014, density: 2, seed: 33, opacity: 0.9, blend: 'screen' }),
    ],
  }
  const crit = () => [
    {
      ...pattern('phoenix-crest', '#d9a237', { width: 0.022, density: 1 }),
      paint: { kind: 'radial', x: 0, y: 0.3, r: 1.1, stops: [{ at: 0, color: '#fff3c4' }, { at: 0.45, color: '#efc055' }, { at: 1, color: '#9c6416' }] },
    } as PatternLayer,
  ]
  for (const [k, v] of [['d6', '6'], ['d8', '8'], ['d10', '10'], ['d12', '12'], ['d20', '20'], ['d100', '0']] as const)
    d.dice[k] = { ...d.dice[k], faces: { [v]: crit() } }
  return d
}

/**
 * Хрусталь (тестовый): прозрачный голубоватый корпус, видны дальние грани, белые цифры;
 * внутри — золотой феникс со свечением, параллельно критовой грани (на крите числа нет —
 * выпал крит, и феникс смотрит сквозь верхнюю грань)
 */
export function crystalHeart(): DiceDesign {
  const base = defaultDesign()
  return {
    ...base,
    name: 'Хрусталь',
    body: radial(['#f2f8ff', '#bcd6f5', '#7fa7dc'], -0.2, 0.35, 1.5),
    edge: '#d6e8ff',
    finish: 'glass',
    clarity: 0.8,
    bevel: 0.5,
    numbers: {
      ...defaultNumbers(),
      font: 'cinzel',
      paint: { kind: 'linear', angle: 90, stops: [{ at: 0, color: '#c9d8f0' }, { at: 0.55, color: '#ffffff' }, { at: 1, color: '#e4eeff' }] },
      outline: { color: '#16243d', width: 0.07 },
      size: 1.05,
      blankTop: true,
    },
    layers: [pattern('stone-flecks', '#ffffff', { width: 0.012, density: 2, seed: 11, opacity: 0.45 })],
    core: {
      size: 0.9,
      glow: '#ff9a3c',
      layers: [
        {
          ...pattern('phoenix-crest', '#d9a237', { width: 0.022, density: 1 }),
          paint: { kind: 'radial', x: 0, y: 0.3, r: 1.1, stops: [{ at: 0, color: '#fff3c4' }, { at: 0.45, color: '#efc055' }, { at: 1, color: '#9c6416' }] },
        } as PatternLayer,
      ],
    },
  }
}

/**
 * «Призма» — секретный легендарный набор (за сложное достижение): гранёный, как алмаз, хрусталь
 * с дымчато-оливковым отливом, внутри — сотни осколков голографической фольги (shards.ts), которые
 * переливаются изумрудом, бирюзой и золотом при каждом повороте. Рёбра острые, числа — медь.
 */
export function prism(): DiceDesign {
  const base = defaultDesign()
  return {
    ...base,
    name: 'Призма',
    body: radial(['#5d6a2c', '#2f3a1a', '#141a0c'], -0.1, 0.25, 1.6),
    edge: '#9fb26a',
    finish: 'glass',
    clarity: 0.62,
    bevel: 0.12,
    shards: { count: 520, size: 0.24, seed: 20261212 },
    numbers: {
      ...defaultNumbers(),
      font: 'cinzel',
      paint: {
        kind: 'linear',
        angle: 100,
        stops: [
          { at: 0, color: '#f3b383' },
          { at: 0.45, color: '#c87543' },
          { at: 1, color: '#7d3d1c' },
        ],
      },
      outline: { color: '#3b1a09', width: 0.035 },
      size: 1.08,
      engrave: false,
    },
    layers: [],
  }
}

/**
 * «Глаз дракона» — секретный: прозрачный фиолетовый хрусталь с острыми рёбрами, внутри —
 * глаз-шар с вертикальным зрачком, который всегда смотрит на зрителя (core.facing = 'camera');
 * числа — светло-голубые с перламутром.
 */
export function dragonEye(): DiceDesign {
  const base = defaultDesign()
  return {
    ...base,
    name: 'Глаз дракона',
    body: radial(['#b77cff', '#7a34d6', '#3d1590'], -0.1, 0.3, 1.5),
    edge: '#e2c4ff',
    finish: 'glass',
    clarity: 0.84,
    bevel: 0.12,
    numbers: {
      ...defaultNumbers(),
      font: 'cinzel',
      paint: {
        kind: 'linear',
        angle: 95,
        stops: [
          { at: 0, color: '#d6f4ff' },
          { at: 0.5, color: '#7cc8ff' },
          { at: 1, color: '#3a7fe6' },
        ],
      },
      outline: { color: '#14215a', width: 0.04 },
      size: 1.05,
    },
    layers: [],
    core: {
      size: 0.95,
      glow: null,
      facing: 'camera',
      layers: [pattern('dragon-eye', '#9a3fd6', { seed: 1717, density: 1 })],
    },
  }
}

/**
 * «Лунный рубин» — секретный: прозрачный алый хрусталь с острыми рёбрами, в глубине — розовая
 * звёздная сфера с лиловой дымкой (всегда к зрителю), вокруг неё в смоле — розово-лиловые блёстки
 * (осколки с рубиновой палитрой). Числа чёрные; на крите вместо числа — лунный серп.
 */
export function ruby(): DiceDesign {
  const base = defaultDesign()
  const d: DiceDesign = {
    ...base,
    name: 'Лунный рубин',
    body: radial(['#ff0a2e', '#a3001a', '#3d0008'], -0.1, 0.3, 1.5),
    edge: '#ff4d6a',
    finish: 'glass',
    clarity: 0.5,
    // отражения окрашены рубином: иначе белая «студия» в дальних гранях делает корпус розовым
    tint: '#ff1838',
    bevel: 0.12,
    shards: { count: 380, size: 0.09, seed: 20261220, palette: 'ruby' },
    numbers: {
      ...defaultNumbers(),
      font: 'cinzel',
      paint: solid('#0e0205'),
      outline: { color: '#ff9db4', width: 0.025 },
      size: 1.08,
      blankTop: true,
    },
    layers: [],
    core: {
      size: 0.72,
      glow: null,
      facing: 'camera',
      layers: [pattern('ruby-orb', '#f06aa8', { seed: 2012, density: 1 })],
    },
  }
  const moon = () => [pattern('ruby-moon', '#0e0205', { density: 1 })]
  for (const [k, v] of [['d6', '6'], ['d8', '8'], ['d10', '10'], ['d12', '12'], ['d20', '20'], ['d100', '0']] as const)
    d.dice[k] = { ...d.dice[k], faces: { [v]: moon() } }
  return d
}

/**
 * «Корни древа» — секретный: кубик в оправе из старой бронзы — по краям граней кора с волокнами
 * и сучками, на вершинах торцы бревна с годичными кольцами; в середине граней утоплена зелёная
 * эмаль с блёстками, числа — бронза. У d4 числа стоят в углах: торцов на вершинах нет, кора тоньше.
 */
export function grove(): DiceDesign {
  const base = defaultDesign()
  const bronze: Paint = {
    kind: 'linear',
    angle: 75,
    stops: [
      { at: 0, color: '#2a170b' },
      { at: 0.3, color: '#6e4426' },
      { at: 0.5, color: '#b5804f' },
      { at: 0.7, color: '#7a4a28' },
      { at: 1, color: '#2e1a0c' },
    ],
  }
  const enamel: Paint = radial(['#3fd65a', '#0e8a2c', '#03381a'], -0.1, 0.2, 1.3)
  const metal = (p: PatternLayer): PatternLayer => ({ ...p, paint: bronze, material: 'metal' })
  const frame = (band: number, knots: boolean) => [
    // середина утоплена: эмаль ниже оправы (впадина рисуется краской слоя — это сама эмаль)
    { ...pattern('bark-pool', '#22b23c', { width: band, mode: 'engrave' }), paint: enamel },
    metal(pattern('bark-frame', '#a8703f', { width: band })),
    pattern('bark-grain', '#1a0d05', { width: band, density: 3, seed: 31 }),
    ...(knots
      ? [metal(pattern('bark-knots', '#b07a48', { width: band })), pattern('bark-rings', '#2a170b', { width: band, opacity: 0.9 })]
      : []),
  ]
  const d: DiceDesign = {
    ...base,
    name: 'Корни древа',
    body: enamel,
    edge: '#5a3519',
    finish: 'glitter',
    numbers: {
      ...defaultNumbers(),
      font: 'almendra',
      paint: bronze,
      material: 'metal',
      outline: { color: '#1c0f06', width: 0.06 },
      size: 0.9,
    },
    layers: [],
  }
  for (const k of DIE_KINDS) d.dice[k] = { ...d.dice[k], layers: k === 'd4' ? frame(0.26, false) : frame(0.34, true) }
  return d
}

/** Жидкий хром: все кубики полые, зеркальный металл, числа — чёрная эмаль */
export function liquidChrome(): DiceDesign {
  const base = defaultDesign()
  const d: DiceDesign = {
    ...base,
    name: 'Жидкий хром',
    // цвет металла тонирует отражение: холодное серебро с лёгкой голубизной к краю
    body: {
      kind: 'radial',
      x: 0,
      y: 0.2,
      r: 1.4,
      stops: [
        { at: 0, color: '#ffffff' },
        { at: 1, color: '#c9d3e0' },
      ],
    },
    edge: '#e6eaf0',
    finish: 'chrome',
    numbers: { ...defaultNumbers(), font: 'merriweather', paint: solid('#0d0e12'), size: 1, mark69: true },
    layers: [],
  }
  for (const k of DIE_KINDS) d.dice[k] = { ...d.dice[k], shape: 'hollow' }
  return d
}

/** admin — заготовка только для администратора (в ней хром и полые кубики) */
/** Клятва крови (кровавый охотник): матовая запёкшаяся кровь, брызги и потёки через грани, кровавый полумесяц на двадцатке */
export function bloodHunter(): DiceDesign {
  const base = defaultDesign()
  const d: DiceDesign = {
    ...base,
    name: 'Клятва крови',
    body: radial(['#9a1a1f', '#560a0f', '#1a0305']),
    edge: '#1a0305',
    finish: 'matte',
    numbers: { ...defaultNumbers(), font: 'im-fell', paint: solid('#efe1c8'), outline: { color: '#1a0305', width: 0.08 }, size: 1.04 },
    layers: [
      // тёмная запёкшаяся кровь поверх корпуса
      pattern('wrap-blood', '#2a0407', { width: 0.06, density: 2, seed: 41, opacity: 0.85 }),
      pattern('wrap-blood', '#c3242a', { width: 0.035, density: 1, seed: 17, opacity: 0.9 }),
    ],
  }
  d.dice.d20 = { ...d.dice.d20, faces: { '20': [pattern('hunter-moon', '#d8323a', { width: 0.03, density: 3, seed: 5 })] } }
  return d
}

/** Ядовитая колба (алхимик): кислотная зелень, пузыри зелья поднимаются через грани, знаки стихий на двадцатке */
export function alchemist(): DiceDesign {
  const base = defaultDesign()
  const d: DiceDesign = {
    ...base,
    name: 'Ядовитая колба',
    body: radial(['#74c21f', '#2a6310', '#081a04']),
    edge: '#0d2606',
    finish: 'matte',
    numbers: { ...defaultNumbers(), font: 'metamorphous', paint: solid('#f3ffd6'), outline: { color: '#0b1d05', width: 0.08 }, size: 1.02 },
    layers: [
      pattern('wrap-bubbles', '#d4ff7a', { width: 0.09, density: 2, seed: 8, opacity: 0.8 }),
    ],
  }
  d.dice.d20 = { ...d.dice.d20, faces: { '20': [pattern('alch-sigil', '#e4ff9c', { width: 0.045, density: 2 })] } }
  return d
}

/** Блуждающий огонёк (неупокоенная душа): холодная голубизна в ночную синь, души-огоньки с хвостами, венец огоньков на двадцатке */
export function undyingSoul(): DiceDesign {
  const base = defaultDesign()
  const d: DiceDesign = {
    ...base,
    name: 'Блуждающий огонёк',
    body: radial(['#62c9ec', '#1f5a99', '#071233']),
    edge: '#071233',
    finish: 'matte',
    numbers: { ...defaultNumbers(), font: 'cormorant', paint: solid('#eefcff'), outline: { color: '#06112a', width: 0.08 }, size: 1.04 },
    layers: [
      pattern('wrap-smoke', '#9fe6ff', { width: 0.2, density: 2, seed: 12, opacity: 0.18 }),
      pattern('wrap-wisps', '#c9f4ff', { width: 0.05, density: 2, seed: 6, opacity: 0.85 }),
    ],
  }
  d.dice.d20 = { ...d.dice.d20, faces: { '20': [pattern('soul-flames', '#d8f7ff', { width: 0.03, density: 1 })] } }
  return d
}
