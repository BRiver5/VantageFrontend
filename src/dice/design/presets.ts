/** Готовые наборы-заготовки: открываются на столе и правятся как свои */
import { DIE_KINDS, defaultDesign, defaultNumbers, solid, uid, type DiceDesign, type PatternId, type PatternLayer } from './types'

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

/** Вишнёвая баллада (бард): вишнёвый градиент, золотые ноты и нотный стан, софит на двадцатке */
function bard(): DiceDesign {
  const base = defaultDesign()
  const d: DiceDesign = {
    ...base,
    name: 'Вишнёвая баллада',
    body: {
      kind: 'radial',
      x: -0.15,
      y: 0.3,
      r: 1.6,
      stops: [
        { at: 0, color: '#d9365a' },
        { at: 0.5, color: '#8e0f2e' },
        { at: 1, color: '#33030f' },
      ],
    },
    edge: '#e2b65c',
    finish: 'gloss',
    numbers: { ...defaultNumbers(), font: 'playfair', paint: solid('#ffe3a6'), outline: { color: '#3a0512', width: 0.06 }, size: 1.04 },
    layers: [
      pattern('nouveau-vine', '#f7a7b8', { width: 0.025, density: 2, inset: 0.03, opacity: 0.35 }),
      // нотный стан золотом вьётся через все грани
      pattern('wrap-staff', '#f3cd78', { width: 0.05, density: 2, seed: 8 }),
    ],
  }
  // двадцатка — луч софита на сцене
  d.dice.d20 = { ...d.dice.d20, faces: { '20': [pattern('deco-sunburst', '#ffd98a', { width: 0.03, density: 2, opacity: 0.85 })] } }
  return d
}

/** Тень в переулке (плут): графит и чернёная сталь, кинжалы из углов, на двадцатке — скрещённые клинки */
function rogue(): DiceDesign {
  const base = defaultDesign()
  const d: DiceDesign = {
    ...base,
    name: 'Тень в переулке',
    body: {
      kind: 'linear',
      angle: 115,
      stops: [
        { at: 0, color: '#3a3f4b' },
        { at: 0.55, color: '#1a1d24' },
        { at: 1, color: '#07080b' },
      ],
    },
    edge: '#0d0e12',
    finish: 'satin',
    numbers: { ...defaultNumbers(), font: 'pirata', paint: solid('#d5dae2'), outline: { color: '#050608', width: 0.06 }, size: 1.08 },
    layers: [
      // струйки дыма тянутся с грани на грань
      pattern('wrap-smoke', '#aeb6c2', { width: 0.07, density: 3, seed: 6, opacity: 0.4 }),
      pattern('rogue-daggers', '#9aa3b0', { width: 0.035, density: 2, inset: 0.05, opacity: 0.9 }),
      // холодный блеск по полям: монеты в кармане
      pattern('stone-flecks', '#8d96a3', { width: 0.025, density: 1, seed: 5, opacity: 0.45 }),
    ],
  }
  d.dice.d4 = { ...d.dice.d4, shape: 'crystal' }
  d.dice.d20 = { ...d.dice.d20, faces: { '20': [pattern('blades-cross', '#aab3c0', { width: 0.04, density: 3 })] } }
  return d
}

/** Сакура (прежний набор монаха, отложен на будущее): рисовая бумага и тушь — ветка сакуры через грани, волны, красная печать */
function sakura(): DiceDesign {
  const base = defaultDesign()
  const d: DiceDesign = {
    ...base,
    name: 'Сакура',
    body: {
      kind: 'radial',
      x: 0,
      y: 0.15,
      r: 1.5,
      stops: [
        { at: 0, color: '#f8f1e0' },
        { at: 0.7, color: '#e9dcbc' },
        { at: 1, color: '#cdb487' },
      ],
    },
    edge: '#1c1813',
    finish: 'matte',
    numbers: { ...defaultNumbers(), font: 'cormorant', paint: solid('#15120e'), size: 1.04 },
    layers: [
      // волны — бледной тушью, под всем остальным
      pattern('monk-waves', '#8a7f6c', { width: 0.018, density: 2, opacity: 0.45 }),
      // ветка сакуры тушью — идёт через грани, по ней цветы
      pattern('wrap-sakura', '#2b211b', { width: 0.05, density: 2, seed: 17 }),
      pattern('wrap-sakura-bloom', '#f3a9bd', { width: 0.05, density: 2, seed: 17 }),
      pattern('monk-seal', '#b3261e', { width: 0.02, density: 2, seed: 4, opacity: 0.9 }),
    ],
  }
  // двадцатка — энсо киноварью, как подпись мастера
  d.dice.d20 = { ...d.dice.d20, faces: { '20': [pattern('monk-enso', '#b3261e', { width: 0.04, density: 2, seed: 9 })] } }
  return d
}

/** Щит и сталь (воин): тёмная сталь, на каждой грани алый щит с латунной каймой, мечи на двадцатке */
function fighter(): DiceDesign {
  const base = defaultDesign()
  const d: DiceDesign = {
    ...base,
    name: 'Щит и сталь',
    body: {
      kind: 'radial',
      x: -0.2,
      y: 0.35,
      r: 1.6,
      stops: [
        { at: 0, color: '#5b6470' },
        { at: 0.5, color: '#2a3038' },
        { at: 1, color: '#0d0f12' },
      ],
    },
    edge: '#b8913f',
    finish: 'satin',
    numbers: { ...defaultNumbers(), font: 'germania', paint: solid('#f3e6c4'), outline: { color: '#2a0607', width: 0.07 }, size: 1.0 },
    layers: [
      pattern('fighter-rivets', '#c9a14c', { width: 0.03, density: 2, inset: 0.02, opacity: 0.85 }),
      pattern('fighter-shield', '#8f141c', { width: 0.04, density: 1 }),
      pattern('fighter-shield', '#d9b25a', { width: 0.04, density: 2 }),
      // цепь опоясывает кубик поверх щитов
      pattern('wrap-chain', '#c49a45', { width: 0.1, density: 1, seed: 12 }),
    ],
  }
  // двадцатка — мечи крест-накрест поверх щита
  d.dice.d20 = { ...d.dice.d20, faces: { '20': [pattern('blades-cross', '#e7c870', { width: 0.045, density: 3 })] } }
  return d
}

type Stops = [string, string, string]
const radial = (c: Stops, x = -0.15, y = 0.3, r = 1.6): DiceDesign['body'] => ({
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

/** Сердце рощи (друид): лесная зелень, плющ вьётся через грани, корявые рукописные цифры */
function druid(): DiceDesign {
  const base = defaultDesign()
  const d: DiceDesign = {
    ...base,
    name: 'Сердце рощи',
    body: radial(['#6a9a43', '#2c4d22', '#0e1c0c']),
    edge: '#5a3d22',
    finish: 'satin',
    numbers: { ...defaultNumbers(), font: 'almendra', paint: solid('#f3ead0'), outline: { color: '#16200d', width: 0.07 }, size: 1.04 },
    layers: [
      pattern('stone-flecks', '#c9e38a', { width: 0.02, density: 1, seed: 9, opacity: 0.3 }),
      // плющ обвивает кубик: стебли и трёхлопастные листья
      pattern('wrap-ivy', '#a5d46a', { width: 0.05, density: 3, seed: 5 }),
    ],
  }
  // двадцатка — венок из листьев
  d.dice.d20 = { ...d.dice.d20, faces: { '20': [pattern('elf-leaves', '#d9eea0', { width: 0.04, density: 2 })] } }
  return d
}

/** Свет веры (жрец): слоновая кость и золото, божественные лучи расходятся через грани */
function cleric(): DiceDesign {
  const base = defaultDesign()
  const d: DiceDesign = {
    ...base,
    name: 'Свет веры',
    body: radial(['#fffbf2', '#f0e5c9', '#cdb88a'], 0, 0.2, 1.5),
    edge: '#c9a242',
    finish: 'gloss',
    numbers: { ...defaultNumbers(), font: 'cinzel', paint: solid('#8a6418'), outline: null, size: 1.0 },
    layers: [
      // солнца с лучами-клиньями: ореол виден на любой грани
      pattern('wrap-rays', '#e2bf5e', { width: 0.05, density: 3, seed: 3, opacity: 0.6 }),
    ],
  }
  d.dice.d20 = { ...d.dice.d20, faces: { '20': [pattern('deco-sunburst', '#d6ad45', { width: 0.03, density: 2, opacity: 0.9 })] } }
  return d
}

/** Клятва света (паладин): витраж собора — синие стёкла с редким золотом в свинцовых перемычках, через все грани */
function paladin(): DiceDesign {
  const base = defaultDesign()
  const glass = 31
  const d: DiceDesign = {
    ...base,
    name: 'Клятва света',
    body: radial(['#3c64b4', '#1f3b78', '#0c1736']),
    edge: '#d9b75e',
    finish: 'gloss',
    numbers: { ...defaultNumbers(), font: 'cinzel', paint: solid('#fff7e0'), outline: { color: '#0b1126', width: 0.09 }, size: 1.02 },
    layers: [
      // стёкла: два оттенка синего и редкое золото; полупрозрачные — сквозь них «светит» корпус
      pattern('wrap-glass', '#24448f', { density: 1, seed: glass, opacity: 0.55 }),
      pattern('wrap-glass', '#4f7fd0', { density: 2, seed: glass, opacity: 0.4 }),
      pattern('wrap-glass', '#b8872c', { density: 3, seed: glass, opacity: 0.8 }),
      pattern('wrap-glass-lead', '#0b1126', { width: 0.05, seed: glass, opacity: 0.85 }),
    ],
  }
  // двадцатка — золотые клинки поверх витража
  d.dice.d20 = { ...d.dice.d20, faces: { '20': [pattern('blades-cross', '#f1d27e', { width: 0.045, density: 3 })] } }
  return d
}

/** Тропа следопыта (следопыт): кожа и мох, горизонтали карты и цепочка волчьих следов через грани */
function ranger(): DiceDesign {
  const base = defaultDesign()
  const d: DiceDesign = {
    ...base,
    name: 'Тропа следопыта',
    body: radial(['#7d8a52', '#45502d', '#1e2414'], -0.1, 0.25, 1.6),
    edge: '#3a2a1a',
    finish: 'matte',
    numbers: { ...defaultNumbers(), font: 'im-fell', paint: solid('#f1e6c6'), outline: { color: '#1a1c10', width: 0.07 }, size: 1.04 },
    layers: [
      // топографическая карта: бледные линии уровня
      pattern('wrap-contours', '#d8c890', { width: 0.05, density: 2, seed: 11, opacity: 0.4 }),
      pattern('wrap-tracks', '#22170e', { width: 0.1, density: 2, seed: 2, opacity: 0.75 }),
    ],
  }
  // двадцатка — путеводные звёзды
  d.dice.d20 = { ...d.dice.d20, faces: { '20': [pattern('arcane-stars', '#f6e7b4', { width: 0.03, density: 2, seed: 4 })] } }
  return d
}

/** Дикая искра (чародей): огонь, переходящий в маджента, молнии с сиянием прорезают грани */
function sorcerer(): DiceDesign {
  const base = defaultDesign()
  const d: DiceDesign = {
    ...base,
    name: 'Дикая искра',
    body: radial(['#ff6a3d', '#a3124a', '#26031d']),
    edge: '#26031d',
    finish: 'gloss',
    numbers: { ...defaultNumbers(), font: 'metamorphous', paint: solid('#fff3cf'), outline: { color: '#3a0418', width: 0.07 }, size: 1.04 },
    layers: [
      pattern('stone-flecks', '#ffd27a', { width: 0.022, density: 2, seed: 15, opacity: 0.55 }),
      // молния: широкое бледное сияние и яркая сердцевина по тому же пути (тот же seed)
      pattern('wrap-lightning', '#ffc27a', { width: 0.28, density: 2, seed: 23, opacity: 0.3 }),
      pattern('wrap-lightning', '#fff4d6', { width: 0.08, density: 2, seed: 23 }),
    ],
  }
  d.dice.d20 = { ...d.dice.d20, faces: { '20': [pattern('arcane-circle', '#ffd98a', { width: 0.028, density: 2, inset: 0.02 })] } }
  return d
}

/** Механизм изобретателя (изобретатель/артефактор): патина и медь, дорожки схемы через грани, шестерня за числом */
function artificer(): DiceDesign {
  const base = defaultDesign()
  const d: DiceDesign = {
    ...base,
    name: 'Механизм изобретателя',
    body: radial(['#3f8a83', '#1d4c49', '#0a1f1f']),
    edge: '#c27b3e',
    finish: 'satin',
    numbers: { ...defaultNumbers(), font: 'roboto-slab', paint: solid('#f8dcae'), outline: { color: '#0a1f1f', width: 0.07 }, size: 0.98 },
    layers: [
      pattern('artificer-gear', '#0c2826', { width: 0.05, density: 2, opacity: 0.6 }),
      // медные дорожки с площадками
      pattern('wrap-circuit', '#d38e4c', { width: 0.08, density: 2, seed: 14, opacity: 0.9 }),
    ],
  }
  d.dice.d20 = { ...d.dice.d20, faces: { '20': [pattern('artificer-gear', '#d38e4c', { width: 0.05, density: 3 })] } }
  return d
}

/**
 * Око бездны (колдун): туман зелёного леса — от почти чёрного к бирюзе, — из глубины
 * расходятся чёрные щупальца с бледными присосками и гравюрной штриховкой, в центре — глаз
 */
function warlockEye(): DiceDesign {
  const base = defaultDesign()
  // глаз встаёт в центр старшей грани каждого кубика, щупальца от него — через весь кубик
  const kr = { width: 0.1, density: 1, seed: 228 }
  const d: DiceDesign = {
    ...base,
    name: 'Око бездны',
    body: radial(['#2c665a', '#13302a', '#020306'], -0.1, 0.3, 1.6),
    edge: '#020306',
    finish: 'satin',
    numbers: { ...defaultNumbers(), font: 'im-fell', paint: solid('#cfe6dc'), outline: { color: '#020306', width: 0.1 }, size: 1.06, blankTop: true },
    layers: [
      // туман: широкие бледные полосы и брызги туши, как на акварели
      pattern('wrap-smoke', '#448a7a', { width: 0.35, density: 3, seed: 9, opacity: 0.18 }),
      pattern('stone-flecks', '#020306', { width: 0.018, density: 2, seed: 19, opacity: 0.55 }),
      pattern('wrap-kraken', '#030605', { ...kr }),
      pattern('wrap-kraken-hatch', '#284c45', { ...kr, opacity: 0.9 }),
      pattern('wrap-kraken-eye', '#a9d8c6', { ...kr }),
    ],
  }
  return d
}

/**
 * Шафрановый храм (монах): шафран рясы и пояс со стены буддийского храма — красная лента
 * в чёрно-белых бусах, жёлтые солнца; на крите вместо числа золотое колесо дхармы
 */
function monk(): DiceDesign {
  const base = defaultDesign()
  const fr = { width: 0.07, seed: 3 }
  const d: DiceDesign = {
    ...base,
    name: 'Шафрановый храм',
    body: radial(['#ffa23a', '#ea6c0c', '#9c3a04'], -0.1, 0.3, 1.6),
    edge: '#e8b923',
    finish: 'satin',
    numbers: { ...defaultNumbers(), font: 'cinzel', paint: solid('#fff8ea'), outline: { color: '#5a0d0d', width: 0.08 }, size: 1.02, blankTop: true },
    layers: [
      // складки ткани: широкие тёмные струи, едва заметные
      pattern('wrap-smoke', '#b84a05', { width: 0.3, density: 2, seed: 12, opacity: 0.25 }),
      pattern('wrap-frieze', '#c8161d', { ...fr }),
      pattern('wrap-frieze-trim', '#14100e', { ...fr }),
      pattern('wrap-frieze-pearls', '#f6f2ea', { ...fr }),
      pattern('wrap-frieze-suns', '#f5c518', { ...fr }),
    ],
  }
  // крит: колесо дхармы золотом (числа там нет); у d4 крита-грани нет — число на углах
  const wheel = () => [pattern('monk-wheel', '#f5c518', { width: 0.05, density: 1 })]
  for (const [k, v] of [['d6', '6'], ['d8', '8'], ['d10', '10'], ['d12', '12'], ['d20', '20'], ['d100', '0']] as const)
    d.dice[k] = { ...d.dice[k], faces: { [v]: wheel() } }
  return d
}

/** Золотые цифры: металлические полосы бликов, как у литого золота */
const goldNumbers = (): DiceDesign['numbers']['paint'] => ({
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

/**
 * Феникс (тестовый): тёмно-алая «смола», из глубины каждой грани светится жар,
 * по всему кубику пламя языками к криту, золотые цифры; на крите вместо числа — золотой феникс
 */
function phoenix(): DiceDesign {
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
function crystalHeart(): DiceDesign {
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
function prism(): DiceDesign {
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
function dragonEye(): DiceDesign {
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

/** Жидкий хром: все кубики полые, зеркальный металл, числа — чёрная эмаль */
function liquidChrome(): DiceDesign {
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
function bloodHunter(): DiceDesign {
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
function alchemist(): DiceDesign {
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
function undyingSoul(): DiceDesign {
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

export const PRESETS: { id: string; title: string; make: () => DiceDesign; admin?: boolean; secret?: boolean }[] = [
  { id: 'barbarian', title: 'Ярость варвара', make: barbarian },
  { id: 'wizard', title: 'Аркана волшебника', make: wizard },
  { id: 'bard', title: 'Вишнёвая баллада', make: bard },
  { id: 'rogue', title: 'Тень в переулке', make: rogue },
  { id: 'monk', title: 'Шафрановый храм', make: monk },
  { id: 'warlock', title: 'Око бездны', make: warlockEye },
  { id: 'fighter', title: 'Щит и сталь', make: fighter },
  { id: 'druid', title: 'Сердце рощи', make: druid },
  { id: 'cleric', title: 'Свет веры', make: cleric },
  { id: 'paladin', title: 'Клятва света', make: paladin },
  { id: 'ranger', title: 'Тропа следопыта', make: ranger },
  { id: 'sorcerer', title: 'Дикая искра', make: sorcerer },
  { id: 'artificer', title: 'Механизм изобретателя', make: artificer },
  { id: 'blood-hunter', title: 'Клятва крови', make: bloodHunter },
  { id: 'alchemist', title: 'Ядовитая колба', make: alchemist },
  { id: 'undying-soul', title: 'Блуждающий огонёк', make: undyingSoul },
  { id: 'liquid-chrome', title: 'Жидкий хром', make: liquidChrome, admin: true },
  { id: 'sakura', title: 'Сакура', make: sakura, admin: true },
  // секретный: в редакторе не показывается никому, даже админу
  { id: 'phoenix', title: 'Феникс', make: phoenix, secret: true },
  { id: 'prism', title: 'Призма', make: prism, secret: true },
  { id: 'dragon-eye', title: 'Глаз дракона', make: dragonEye, secret: true },
  { id: 'crystal', title: 'Хрусталь', make: crystalHeart, admin: true },
]
