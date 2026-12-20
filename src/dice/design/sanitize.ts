/**
 * Проверка дизайна, пришедшего извне: файл .dce, чужой набор с сервера.
 * Всё, что не по схеме, отбрасывается или заменяется значением по умолчанию:
 * цвета — только #rrggbb (они попадают в CSS), перечисления — только известные,
 * числа — конечные и в разумных пределах, массивы — ограниченной длины.
 */
import {
  BEVEL_DEFAULT,
  LABEL_MAX,
  type Material,
  BEVEL_MAX,
  BLEND_MODES,
  CLARITY_DEFAULT,
  CORE_FACINGS,
  DIE_KINDS,
  FINISHES,
  NUMBER_SYSTEMS,
  PATTERN_IDS,
  SHAPES,
  SHARD_PALETTES,
  type ShardPalette,
  defaultDesign,
  defaultNumbers,
  emptyDie,
  shapeAllowed,
  uid,
  type CoreFacing,
  type DiceDesign,
  type DieDesign,
  type Finish,
  type GradientStop,
  type Layer,
  type NumberStyle,
  type Paint,
  type StrokeLayer,
} from './types'

const MAX_LAYERS = 200
const MAX_POINTS = 5000
const MAX_FACES = 120
const MAX_GLYPHS = 120

type Raw = Record<string, unknown>
const obj = (v: unknown): Raw | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : null)
const num = (v: unknown, min: number, max: number, def: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def)
const oneOf = <T extends string>(v: unknown, list: readonly T[], def: T): T =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : def
const str = (v: unknown, max: number, def = '') => (typeof v === 'string' ? v.slice(0, max) : def)
const id = (v: unknown) => (typeof v === 'string' && /^[a-z0-9]{1,20}$/i.test(v) ? v : uid())

export const color = (v: unknown, def: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : def)

function paint(v: unknown, def: Paint): Paint {
  const p = obj(v)
  if (!p) return def
  if (p.kind === 'solid') return { kind: 'solid', color: color(p.color, def.kind === 'solid' ? def.color : '#888888') }
  const stops: GradientStop[] = (Array.isArray(p.stops) ? p.stops : [])
    .slice(0, 4)
    .map((s) => obj(s))
    .filter((s): s is Raw => !!s)
    .map((s) => ({ at: num(s.at, 0, 1, 0), color: color(s.color, '#888888') }))
  if (stops.length < 2) return stops.length ? { kind: 'solid', color: stops[0].color } : def
  if (p.kind === 'linear') return { kind: 'linear', angle: num(p.angle, -3600, 3600, 90), stops }
  if (p.kind === 'radial') return { kind: 'radial', x: num(p.x, -10, 10, 0), y: num(p.y, -10, 10, 0), r: num(p.r, 0.01, 20, 1), stops }
  return def
}

const GOLD: Paint = { kind: 'solid', color: '#d8b25a' }

function base(l: Raw) {
  return {
    id: id(l.id),
    mode: oneOf(l.mode, ['paint', 'engrave'] as const, 'paint'),
    blend: oneOf(l.blend, BLEND_MODES, 'source-over'),
    opacity: num(l.opacity, 0, 1, 1),
    ...(l.hidden === true ? { hidden: true } : {}),
    ...(l.material === 'metal' || l.material === 'glow' ? { material: l.material as Material } : {}),
  }
}

function stroke(l: Raw): StrokeLayer | null {
  const b = obj(l.brush)
  if (!b || !Array.isArray(l.pts)) return null
  const pts = l.pts
    .slice(0, MAX_POINTS)
    .filter((p): p is unknown[] => Array.isArray(p) && p.length >= 2)
    .map((p) => [num(p[0], -20, 20, 0), num(p[1], -20, 20, 0), num(p[2], 0, 1, 1)] as [number, number, number])
  if (!pts.length) return null
  return {
    ...base(l),
    t: 'stroke',
    brush: {
      size: num(b.size, 0.001, 5, 0.1),
      noise: num(b.noise, 0, 1, 0),
      softness: num(b.softness, 0, 1, 0),
      paint: paint(b.paint, GOLD),
      mix: b.mix == null ? null : color(b.mix, '#000000'),
      seed: num(b.seed, 0, 2 ** 32, 1),
    },
    ...(l.erase === true ? { erase: true } : {}),
    pts,
  }
}

function layer(v: unknown): Layer | null {
  const l = obj(v)
  if (!l) return null
  if (l.t === 'stroke') return stroke(l)
  if (l.t === 'shape') {
    const s = obj(l.stroke)
    return {
      ...base(l),
      t: 'shape',
      shape: oneOf(l.shape, SHAPES, 'circle'),
      x: num(l.x, -20, 20, 0),
      y: num(l.y, -20, 20, 0),
      w: num(l.w, 0, 40, 1),
      h: num(l.h, 0, 40, 1),
      rot: num(l.rot, -3600, 3600, 0),
      ...(typeof l.param === 'number' ? { param: num(l.param, -1000, 1000, 0) } : {}),
      fill: l.fill == null ? null : paint(l.fill, GOLD),
      stroke: s ? { paint: paint(s.paint, GOLD), width: num(s.width, 0, 5, 0.06) } : null,
    }
  }
  if (l.t === 'pattern') {
    if (!(PATTERN_IDS as readonly unknown[]).includes(l.pattern)) return null
    return {
      ...base(l),
      t: 'pattern',
      pattern: l.pattern as (typeof PATTERN_IDS)[number],
      paint: paint(l.paint, GOLD),
      width: num(l.width, 0.001, 2, 0.05),
      density: num(l.density, 1, 12, 2),
      inset: num(l.inset, 0, 5, 0),
      rot: num(l.rot, -3600, 3600, 0),
      seed: num(l.seed, 0, 2 ** 32, 1),
    }
  }
  return null
}

const layers = (v: unknown): Layer[] =>
  (Array.isArray(v) ? v : [])
    .slice(0, MAX_LAYERS)
    .map(layer)
    .filter((l): l is Layer => !!l)

function numbers(v: unknown): NumberStyle {
  const def = defaultNumbers()
  const n = obj(v)
  if (!n) return def
  const out = obj(n.outline)
  const custom: Record<string, StrokeLayer[]> = {}
  for (const [k, list] of Object.entries(obj(n.custom) ?? {}).slice(0, MAX_GLYPHS)) {
    if (!/^[0-9]{1,3}$/.test(k)) continue
    const strokes = layers(list).filter((l): l is StrokeLayer => l.t === 'stroke')
    if (strokes.length) custom[k] = strokes
  }
  return {
    system: oneOf(n.system, NUMBER_SYSTEMS, def.system),
    font: typeof n.font === 'string' && /^[a-z0-9-]{1,40}$/.test(n.font) ? n.font : def.font,
    paint: paint(n.paint, def.paint),
    outline: out ? { color: color(out.color, '#1a1410'), width: num(out.width, 0, 1, 0.06) } : null,
    size: num(n.size, 0.2, 3, 1),
    engrave: n.engrave === true,
    mark69: n.mark69 !== false,
    ...(n.blankTop === true ? { blankTop: true } : {}),
    ...(n.material === 'metal' || n.material === 'glow' ? { material: n.material as Material } : {}),
    custom,
  }
}

function die(v: unknown, kind: (typeof DIE_KINDS)[number]): DieDesign {
  const d = obj(v)
  if (!d) return emptyDie()
  const faces: Record<string, Layer[]> = {}
  for (const [k, list] of Object.entries(obj(d.faces) ?? {}).slice(0, MAX_FACES)) {
    if (!/^[0-9]{1,3}$/.test(k)) continue
    const l = layers(list)
    if (l.length) faces[k] = l
  }
  const labels: Record<string, string> = {}
  for (const [k, t] of Object.entries(obj(d.labels) ?? {}).slice(0, MAX_FACES)) {
    if (!/^[0-9]{1,3}$/.test(k) || typeof t !== 'string') continue
    // без управляющих символов; пустое слово — число как обычно
    const text = [...t]
      .filter((ch) => ch >= ' ' && ch !== '\u007f')
      .join('')
      .trim()
    const word = [...text].slice(0, LABEL_MAX).join('')
    if (word) labels[k] = word
  }
  return {
    shape: shapeAllowed(kind, d.shape) ? d.shape : 'solid',
    numbers: d.numbers ? numbers(d.numbers) : null,
    body: d.body ? paint(d.body, defaultDesign().body) : null,
    layers: layers(d.layers),
    faces,
    ...(Object.keys(labels).length ? { labels } : {}),
  }
}

/** Привести что угодно к корректному дизайну */
export function sanitizeDesign(raw: unknown): DiceDesign {
  const def = defaultDesign()
  const d = obj(raw)
  if (!d) return def
  const dice = obj(d.dice) ?? {}
  return {
    v: 1,
    name: str(d.name, 80, def.name).trim() || def.name,
    body: paint(d.body, def.body),
    edge: color(d.edge, def.edge),
    finish: oneOf<Finish>(d.finish, FINISHES, def.finish),
    numbers: numbers(d.numbers),
    layers: layers(d.layers),
    dice: Object.fromEntries(DIE_KINDS.map((k) => [k, die(dice[k], k)])) as DiceDesign['dice'],
    core: core(d.core),
    bevel: num(d.bevel, 0, BEVEL_MAX, BEVEL_DEFAULT),
    clarity: num(d.clarity, 0, 1, CLARITY_DEFAULT),
    shards: shards(d.shards),
    ...(d.tint ? { tint: color(d.tint, '#ffffff') } : {}),
  }
}

/** Переливы внутри хрусталя */
function shards(v: unknown): DiceDesign['shards'] {
  const s = obj(v)
  if (!s) return null
  const count = Math.round(num(s.count, 0, 400, 0))
  if (!count) return null
  const palette = oneOf<ShardPalette>(s.palette, SHARD_PALETTES, 'holo')
  return { count, size: num(s.size, 0.05, 0.8, 0.3), seed: Math.round(num(s.seed, 0, 2 ** 31, 1)), ...(palette !== 'holo' ? { palette } : {}) }
}

/** Картинка внутри хрусталя */
function core(v: unknown): DiceDesign['core'] {
  const c = obj(v)
  if (!c) return null
  const list = layers(c.layers)
  if (!list.length && !c.glow) return null
  return {
    layers: list,
    size: num(c.size, 0.2, 1.2, 0.8),
    glow: c.glow ? color(c.glow, '#ffb347') : null,
    facing: oneOf<CoreFacing>(c.facing, CORE_FACINGS, 'top'),
  }
}
