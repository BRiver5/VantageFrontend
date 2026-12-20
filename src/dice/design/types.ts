/**
 * Дизайн набора кубиков — данные, а не картинки: слои, заливки, система чисел.
 * Текстуры по ним рисует браузер (render.ts), поэтому дизайн весит килобайты,
 * хранится на сервере и одинаково выглядит у всех игроков.
 *
 * Координаты слоя — координаты грани: единица = вписанный радиус грани, y вверх,
 * (0, 0) — центр вписанной окружности (там стоит число). Поэтому слой «на все
 * грани» одинаково ложится на каждую грань кубика, а слой «на весь набор» —
 * на грани всех кубиков.
 */

export const DIE_KINDS = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100'] as const
export type DieKind = (typeof DIE_KINDS)[number]
/** у этих кубиков есть кристаллическая форма */
export const CRYSTAL_KINDS: readonly DieKind[] = ['d4', 'd6', 'd8', 'd10', 'd12']
/** solid — обычная форма, crystal — осколок, hollow — полый «жидкий»: трубки рёбер и медальоны с числами */
export const DIE_SHAPES = ['solid', 'crystal', 'hollow'] as const
export type DieShape = (typeof DIE_SHAPES)[number]
/** Есть ли у кубика такая форма (кристаллы — не у всех) */
export const shapeAllowed = (die: DieKind, shape: unknown): shape is DieShape =>
  shape === 'solid' || shape === 'hollow' || (shape === 'crystal' && CRYSTAL_KINDS.includes(die))
/** Нужны ли дизайну модели полых кубиков */
export const usesHollow = (d: Pick<DiceDesign, 'dice'>) => DIE_KINDS.some((k) => d.dice[k]?.shape === 'hollow')

export interface GradientStop {
  at: number
  color: string
}
/** Заливка: цвет или градиент (угол в градусах; координаты — грани) */
export type Paint =
  | { kind: 'solid'; color: string }
  | { kind: 'linear'; angle: number; stops: GradientStop[] }
  | { kind: 'radial'; x: number; y: number; r: number; stops: GradientStop[] }

/** Режим слоя: краска или гравировка (углубление в грани, по желанию с заливкой-инкрустацией) */
export type LayerMode = 'paint' | 'engrave'
export const BLEND_MODES = [
  'source-over',
  'multiply',
  'screen',
  'overlay',
  'soft-light',
  'color-dodge',
  'color-burn',
  'hard-light',
  'difference',
  'lighter',
] as const
export type BlendMode = (typeof BLEND_MODES)[number]

/**
 * Материал слоя или чисел: краска (как корпус), металл (блестит и отражает, тонируется краской
 * слоя — золотой градиент даёт золото), свечение (светится краской слоя, видно и в темноте)
 */
export const MATERIALS = ['paint', 'metal', 'glow'] as const
export type Material = (typeof MATERIALS)[number]

interface LayerBase {
  id: string
  mode: LayerMode
  blend: BlendMode
  opacity: number
  /** по умолчанию — краска */
  material?: Material
  /** скрыт в редакторе */
  hidden?: boolean
}

export const SHAPES = ['circle', 'ring', 'triangle', 'square', 'diamond', 'pentagon', 'hexagon', 'star', 'cross', 'crescent', 'line', 'arc', 'rect'] as const
export type ShapeKind = (typeof SHAPES)[number]

export interface ShapeLayer extends LayerBase {
  t: 'shape'
  shape: ShapeKind
  x: number
  y: number
  w: number
  h: number
  rot: number
  /** лучи звезды, глубина полумесяца, угол дуги — в зависимости от фигуры */
  param?: number
  fill: Paint | null
  stroke: { paint: Paint; width: number } | null
}

export interface Brush {
  size: number
  /** 0 — гладкая линия, 1 — рваная «сухая» кисть */
  noise: number
  /** мягкость края: 0 — жёсткий, 1 — размытый */
  softness: number
  paint: Paint
  /** второй цвет: кисть плавно переходит в него вдоль мазка */
  mix?: string | null
  seed: number
}

export interface StrokeLayer extends LayerBase {
  t: 'stroke'
  brush: Brush
  /** ластик: возвращает корпус и поверхность (стирает краску и гравировку под собой) */
  erase?: boolean
  /** точки [x, y, нажим 0..1] */
  pts: [number, number, number][]
}

export const PATTERN_IDS = [
  'deco-sunburst',
  'deco-fan',
  'deco-steps',
  'deco-chevron',
  'deco-lattice',
  'nouveau-whiplash',
  'nouveau-vine',
  'nouveau-lily',
  'dwarf-knot',
  'dwarf-hexes',
  'dwarf-runeband',
  'elf-filigree',
  'elf-leaves',
  'elf-moon',
  'barb-fangs',
  'barb-claws',
  'barb-tribal',
  'arcane-circle',
  'arcane-stars',
  'stone-flecks',
  'bard-notes',
  'rogue-daggers',
  'monk-enso',
  'warlock-eyes',
  'fighter-rivets',
  'blades-cross',
  'fighter-shield',
  'monk-waves',
  'monk-seal',
  'wrap-sakura',
  'wrap-sakura-bloom',
  'wrap-staff',
  'wrap-smoke',
  'wrap-tentacles',
  'wrap-chain',
  'wrap-ivy',
  'wrap-rays',
  'wrap-laurel',
  'wrap-tracks',
  'wrap-contours',
  'wrap-lightning',
  'wrap-circuit',
  'artificer-gear',
  'wrap-glass',
  'wrap-glass-lead',
  'wrap-kraken',
  'wrap-kraken-hatch',
  'wrap-kraken-eye',
  'wrap-frieze',
  'wrap-frieze-trim',
  'wrap-frieze-pearls',
  'wrap-frieze-suns',
  'monk-wheel',
  'wrap-flames',
  'wrap-feathers',
  'wrap-marble',
  'phoenix-crest',
  'dragon-eye',
  'wrap-blood',
  'wrap-bubbles',
  'wrap-wisps',
  'hunter-moon',
  'alch-sigil',
  'soul-flames',
  'ruby-orb',
  'ruby-moon',
  'bark-frame',
  'bark-pool',
  'bark-grain',
  'bark-knots',
  'bark-rings',
] as const
export type PatternId = (typeof PATTERN_IDS)[number]

export interface PatternLayer extends LayerBase {
  t: 'pattern'
  pattern: PatternId
  paint: Paint
  /** толщина линий (в единицах грани) */
  width: number
  /** плотность / число повторов */
  density: number
  /** отступ от края грани */
  inset: number
  rot: number
  seed: number
}

export type Layer = ShapeLayer | StrokeLayer | PatternLayer

export const NUMBER_SYSTEMS = ['arabic', 'roman', 'pips', 'latin', 'cyrillic', 'greek', 'runes', 'script', 'custom'] as const
export type NumberSystem = (typeof NUMBER_SYSTEMS)[number]

export interface NumberStyle {
  system: NumberSystem
  /** id шрифта из fonts.ts (для систем, которые пишутся шрифтом) */
  font: string
  paint: Paint
  outline: { color: string; width: number } | null
  /** множитель размера */
  size: number
  /** числа выгравированы (углубление) */
  engrave: boolean
  /** 6 и 9 подчёркиваются */
  mark69: boolean
  /** на старшей грани (крит) числа нет — там рисунок, например глаз «ока бездны»; у d4 число остаётся */
  blankTop?: boolean
  /** нарисованные от руки знаки: значение → мазки */
  custom: Record<string, StrokeLayer[]>
  /** по умолчанию — краска */
  material?: Material
}

export const FINISHES = ['matte', 'satin', 'gloss', 'metal', 'chrome', 'glass', 'pearl', 'glitter', 'frost'] as const
/**
 * pearl — перламутр: к краям граней переливается пастельной радугой.
 * glitter — блёстки в смоле: мелкие искры вспыхивают при повороте.
 * frost — матовое стекло: полупрозрачное, мягкое, как лёд (картинка внутри видна смутно).
 * chrome — зеркало: корпус отражает всё вокруг (цвет корпуса тонирует отражение), числа и слои — эмаль.
 * glass — хрусталь: корпус прозрачный (видно дальние грани и картинку внутри — core), числа и слои плотные.
 */
export type Finish = (typeof FINISHES)[number]

export interface DieDesign {
  shape: DieShape
  /** свои настройки чисел; иначе — общие для набора */
  numbers?: NumberStyle | null
  /** своя заливка корпуса; иначе — общая */
  body?: Paint | null
  /** слои на все грани этого кубика */
  layers: Layer[]
  /** слои на одну грань: значение грани → слои */
  faces: Record<string, Layer[]>
  /** свои слова вместо числа: значение грани → текст (например «КРИТ» на 20) */
  labels?: Record<string, string>
}

/** Сколько знаков в своём слове на грани */
export const LABEL_MAX = 12
/**
 * Отделки не для всех: хром — витрина, хрусталь и матовое стекло будут наградой за достижения.
 * Пока их выбирает только администратор; в чужом наборе или файле .dce у остальных они
 * сменяются глянцем (lockFinish).
 */
export const LOCKED_FINISHES: readonly Finish[] = ['chrome', 'glass', 'frost']
export const isLockedFinish = (f: Finish) => LOCKED_FINISHES.includes(f)

/** Прозрачные отделки: корпус пропускает свет, внутри видно картинку и осколки */
export const isGlassy = (f: Finish) => f === 'glass' || f === 'frost'

/**
 * Картинка внутри хрустального кубика: пластинка в центре, параллельная старшей грани
 * (выпал крит — картинка видна сквозь верхнюю грань). Рисуется слоями, как грань: квадрат ±1.
 */
export interface DiceCore {
  layers: Layer[]
  /** размер относительно вписанного радиуса кубика */
  size: number
  /** свечение вокруг картинки; null — без него */
  glow: string | null
  /** top — параллельно старшей грани (по умолчанию), camera — всегда лицом к зрителю */
  facing?: CoreFacing
}
/**
 * Переливы внутри хрусталя (осколки голографической фольги) — только у особых наборов,
 * в редакторе настройки нет. count — сколько осколков, size — их размер относительно
 * вписанного радиуса кубика, seed — их раскладка, palette — цвета: holo (по умолчанию) —
 * изумруд, бирюза и золото, ruby — розовые, малиновые и лиловые блёстки.
 */
export interface DiceShards {
  count: number
  size: number
  seed: number
  palette?: ShardPalette
}
export const SHARD_PALETTES = ['holo', 'ruby'] as const
export type ShardPalette = (typeof SHARD_PALETTES)[number]
export const CORE_FACINGS = ['top', 'camera'] as const
export type CoreFacing = (typeof CORE_FACINGS)[number]

export interface DiceDesign {
  v: 1
  name: string
  /** заливка граней */
  body: Paint
  /** цвет рёбер и острых концов кристаллов */
  edge: string
  finish: Finish
  numbers: NumberStyle
  /** слои на все грани всех кубиков */
  layers: Layer[]
  dice: Record<DieKind, DieDesign>
  /** картинка внутри (видна только у хрусталя) */
  core?: DiceCore | null
  /** скругление рёбер: 0 — острые, 1 — как у моделей (по умолчанию), до 3 — мягкие */
  bevel?: number
  /** прозрачность хрусталя: 0 — дымчатый, 1 — чистый, как вода */
  clarity?: number
  /** переливающиеся осколки внутри хрусталя (особые наборы) */
  shards?: DiceShards | null
  /**
   * оттенок отражений хрусталя (особые наборы, в редакторе нет): без него стекло отражает белую
   * «студию», и дальние грани сквозь корпус высветляют цвет — рубин выходит розовым
   */
  tint?: string | null
}

/** Скругление рёбер: по умолчанию — как собраны модели */
export const BEVEL_DEFAULT = 1
export const BEVEL_MAX = 3
/** Прозрачность хрусталя по умолчанию */
export const CLARITY_DEFAULT = 0.75

export const uid = () => Math.random().toString(36).slice(2, 10)

export const solid = (color: string): Paint => ({ kind: 'solid', color })

export function defaultNumbers(): NumberStyle {
  return { system: 'arabic', font: 'merriweather', paint: solid('#f1e3bd'), outline: null, size: 1, engrave: false, mark69: true, custom: {} }
}

export function emptyDie(shape: DieShape = 'solid'): DieDesign {
  return { shape, layers: [], faces: {} }
}

export function defaultDesign(): DiceDesign {
  return {
    v: 1,
    name: 'Новый набор',
    body: {
      kind: 'linear',
      angle: 120,
      stops: [
        { at: 0, color: '#3b2f4a' },
        { at: 1, color: '#171320' },
      ],
    },
    edge: '#2a2232',
    finish: 'gloss',
    numbers: defaultNumbers(),
    layers: [],
    dice: Object.fromEntries(DIE_KINDS.map((d) => [d, emptyDie()])) as Record<DieKind, DieDesign>,
  }
}

/** Привести пришедшие данные к полной форме (старые и чужие дизайны) */
export function normalizeDesign(raw: unknown): DiceDesign {
  const base = defaultDesign()
  if (!raw || typeof raw !== 'object') return base
  const d = raw as Partial<DiceDesign>
  const dice = { ...base.dice }
  for (const k of DIE_KINDS) {
    const x = d.dice?.[k]
    if (x)
      dice[k] = {
        ...emptyDie(),
        ...x,
        shape: shapeAllowed(k, x.shape) ? x.shape : 'solid',
        layers: x.layers ?? [],
        faces: x.faces ?? {},
      }
  }
  return {
    ...base,
    ...d,
    v: 1,
    numbers: { ...defaultNumbers(), ...(d.numbers ?? {}) },
    layers: d.layers ?? [],
    dice,
  }
}

/** Числа кубика: свои или общие */
export const numbersOf = (design: DiceDesign, die: DieKind): NumberStyle => design.dice[die].numbers ?? design.numbers
export const bodyOf = (design: DiceDesign, die: DieKind): Paint => design.dice[die].body ?? design.body
