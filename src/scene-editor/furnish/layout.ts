/**
 * Процедурная обстановка помещения (без сети, детерминированно от rnd).
 *
 * Помещение — контур (заливка между стенами) и проёмы на его стенах. Контур упрощается до стен
 * (длинных рёбер с внутренней нормалью), по ним — свободные участки без дверей и окон.
 * Дальше шаблон расставляет «роли» по правилам: у стены — спиной к стене, у стола — лицом к столу.
 * Занятость — сетка в четверть клетки: что поставлено, туда больше не встаёт; от дверей
 * к середине — проход, его не загораживают.
 *
 * Соглашение об ассетах (паки Dungeondraft): у пристенных вещей (камин, полка, шкаф, орган, знамя)
 * спинка нарисована сверху, у стульев — спинка сверху, сиденье смотрит вниз. Поэтому поворот
 * «спиной к стене с внутренней нормалью n» — угол n минус 90°.
 */
import type { Pt } from '../../maps/types'
import { pointInPolygon } from '../../scene/interiors'

export type Role =
  | 'bar'
  | 'barCorner'
  | 'shelf'
  | 'cabinet'
  | 'stool'
  | 'chair'
  | 'armchair'
  | 'bench'
  | 'brokenChair'
  | 'table'
  | 'tableRound'
  | 'barrel'
  | 'crate'
  | 'sack'
  | 'chest'
  | 'basket'
  | 'plant'
  | 'rug'
  | 'food'
  | 'plate'
  | 'drink'
  | 'bottle'
  | 'candle'
  | 'candelabra'
  | 'fireplace'
  | 'stage'
  | 'instrument'
  | 'banner'
  | 'wallLight'
  | 'wallDecor'
  | 'weaponRack'
  | 'board'
  | 'game'
  | 'debris'

/** ассет роли: размер на карте при масштабе 1, px; style — пак (вещи одного пака смотрятся вместе) */
export type KitItem = { id: string; w: number; h: number; title: string; style?: string }
export type Kit = Partial<Record<Role, KitItem[]>>

export type Opening = { a: Pt; b: Pt; kind: 'door' | 'window' | 'gap' }
/** blocked — то, что уже стоит в помещении (центр, размер, угол): туда не ставим */
export type RoomShape = { poly: Pt[]; openings: Opening[]; blocked?: { x: number; y: number; w: number; h: number; rot: number }[] }

export type Placed = {
  role: Role
  item: KitItem
  x: number
  y: number
  /** градусы */
  rotation: number
  scale: number
  flip: boolean
  z: number
  /** свет объекта: огонь (дрожит) и радиусы, фт */
  light?: { flame: boolean; bright: number; dim: number } | null
}

/** слои: ковёр и сцена — внизу, стулья под столами, на столах — посуда и свечи, на стенах и под потолком — выше всех */
export const Z: Record<Role, number> = {
  rug: 1,
  stage: 1,
  debris: 2,
  chair: 3,
  armchair: 3,
  stool: 3,
  bench: 3,
  brokenChair: 3,
  barrel: 4,
  crate: 4,
  sack: 4,
  chest: 4,
  basket: 4,
  plant: 4,
  shelf: 4,
  cabinet: 4,
  weaponRack: 4,
  fireplace: 4,
  instrument: 4,
  bar: 5,
  barCorner: 5,
  table: 5,
  tableRound: 5,
  plate: 7,
  food: 8,
  drink: 8,
  bottle: 8,
  game: 8,
  candle: 9,
  candelabra: 9,
  banner: 10,
  wallLight: 10,
  wallDecor: 10,
  board: 10,
}

// ---------------------------------------------------------------- случайность

/** детерминированный генератор 0..1 (mulberry32) */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const shuffle = <T>(xs: T[], rnd: () => number): T[] => {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// ---------------------------------------------------------------- геометрия

const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y })
const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y })
const mul = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k })
const dot = (a: Pt, b: Pt) => a.x * b.x + a.y * b.y
const len = (a: Pt) => Math.hypot(a.x, a.y)
const deg = (r: number) => (r * 180) / Math.PI

function segDist(p: Pt, a: Pt, b: Pt): number {
  const d = sub(b, a)
  const l2 = dot(d, d)
  const t = l2 > 0 ? Math.max(0, Math.min(1, dot(sub(p, a), d) / l2)) : 0
  return len(sub(p, add(a, mul(d, t))))
}

/** Дуглас — Пекер по ломаной (концы сохраняются) */
function dp(pts: Pt[], tol: number): Pt[] {
  if (pts.length < 3) return pts
  let best = -1
  let at = 0
  for (let i = 1; i < pts.length - 1; i++) {
    const d = segDist(pts[i], pts[0], pts[pts.length - 1])
    if (d > best) {
      best = d
      at = i
    }
  }
  if (best <= tol) return [pts[0], pts[pts.length - 1]]
  const l = dp(pts.slice(0, at + 1), tol)
  return [...l.slice(0, -1), ...dp(pts.slice(at), tol)]
}

/** упрощённый замкнутый контур: делим по самой дальней от первой точке, без повторов */
export function simplify(poly: readonly Pt[], tol: number): Pt[] {
  if (poly.length < 4) return [...poly]
  let far = 0
  let fd = -1
  for (let i = 1; i < poly.length; i++) {
    const d = len(sub(poly[i], poly[0]))
    if (d > fd) {
      fd = d
      far = i
    }
  }
  const a = dp(poly.slice(0, far + 1), tol)
  const b = dp([...poly.slice(far), poly[0]], tol)
  const out = [...a.slice(0, -1), ...b.slice(0, -1)]
  // почти прямые углы-ступеньки сливаем ещё раз
  return out.filter((p, i) => {
    const prev = out[(i + out.length - 1) % out.length]
    const next = out[(i + 1) % out.length]
    return segDist(p, prev, next) > tol * 0.5
  })
}

export type Edge = { a: Pt; b: Pt; len: number; u: Pt; n: Pt; i: number }

/** стены помещения: рёбра упрощённого контура с внутренней нормалью */
export function edgesOf(poly: readonly Pt[], cell: number): Edge[] {
  const s = simplify(poly, cell * 0.35)
  // сторона «внутрь» — по направлению обхода контура (пробная точка у кривого ребра может выпасть наружу)
  let area = 0
  for (let i = 0; i < s.length; i++) {
    const p = s[i]
    const q = s[(i + 1) % s.length]
    area += p.x * q.y - q.x * p.y
  }
  const sign = area >= 0 ? 1 : -1
  const out: Edge[] = []
  for (let i = 0; i < s.length; i++) {
    const a = s[i]
    const b = s[(i + 1) % s.length]
    const L = len(sub(b, a))
    if (L < 1) continue
    const u = mul(sub(b, a), 1 / L)
    const n = { x: -u.y * sign, y: u.x * sign }
    out.push({ a, b, len: L, u, n, i })
  }
  return out
}

/** свободные от проёмов участки стены [s0, s1] (px от a); у проёма — запас margin */
export function freeSpans(e: Edge, openings: readonly Opening[], margin: number, reach: number): [number, number][] {
  const cut: [number, number][] = []
  for (const o of openings) {
    // проём на этой стене: оба конца близко к линии ребра
    if (segDist(o.a, e.a, e.b) > reach || segDist(o.b, e.a, e.b) > reach) continue
    const s0 = dot(sub(o.a, e.a), e.u)
    const s1 = dot(sub(o.b, e.a), e.u)
    cut.push([Math.min(s0, s1) - margin, Math.max(s0, s1) + margin])
  }
  cut.sort((p, q) => p[0] - q[0])
  const out: [number, number][] = []
  let at = margin * 0.5
  for (const [c0, c1] of cut) {
    if (c0 > at) out.push([at, c0])
    at = Math.max(at, c1)
  }
  if (e.len - margin * 0.5 > at) out.push([at, e.len - margin * 0.5])
  return out
}

/** поворот «локальный +y вдоль n» (спиной к стене, лицом в комнату), градусы */
export const facing = (n: Pt) => deg(Math.atan2(n.y, n.x)) - 90

/** локальные координаты у стены: x — вдоль стены, y — от стены внутрь */
const wallFrame = (origin: Pt, n: Pt) => {
  const X = { x: n.y, y: -n.x }
  return (lx: number, ly: number): Pt => add(origin, add(mul(X, lx), mul(n, ly)))
}

// ---------------------------------------------------------------- занятость

type Box = { x: number; y: number; w: number; h: number; rot: number }

class Occupancy {
  readonly step: number
  private x0: number
  private y0: number
  private W: number
  private H: number
  private inside: Uint8Array
  private used: Uint8Array
  constructor(poly: readonly Pt[], step: number) {
    this.step = step
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    for (const p of poly) {
      x0 = Math.min(x0, p.x)
      y0 = Math.min(y0, p.y)
      x1 = Math.max(x1, p.x)
      y1 = Math.max(y1, p.y)
    }
    this.x0 = x0
    this.y0 = y0
    this.W = Math.max(1, Math.ceil((x1 - x0) / step))
    this.H = Math.max(1, Math.ceil((y1 - y0) / step))
    this.inside = new Uint8Array(this.W * this.H)
    this.used = new Uint8Array(this.W * this.H)
    for (let j = 0; j < this.H; j++)
      for (let i = 0; i < this.W; i++) this.inside[j * this.W + i] = pointInPolygon({ x: x0 + (i + 0.5) * step, y: y0 + (j + 0.5) * step }, poly) ? 1 : 0
  }
  private idx(p: Pt): number {
    const i = Math.floor((p.x - this.x0) / this.step)
    const j = Math.floor((p.y - this.y0) / this.step)
    return i < 0 || j < 0 || i >= this.W || j >= this.H ? -1 : j * this.W + i
  }
  /** точки рамки (с запасом pad) с шагом сетки */
  private *samples(b: Box, pad: number) {
    const a = (b.rot * Math.PI) / 180
    const c = Math.cos(a)
    const s = Math.sin(a)
    const hw = b.w / 2 + pad
    const hh = b.h / 2 + pad
    const nx = Math.max(1, Math.ceil((hw * 2) / this.step))
    const ny = Math.max(1, Math.ceil((hh * 2) / this.step))
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const lx = -hw + (i * 2 * hw) / nx
        const ly = -hh + (j * 2 * hh) / ny
        yield { x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c }
      }
  }
  /**
   * рамка целиком внутри помещения и не задевает занятое; inner — ужать края (картинки с полями);
   * overAisle — проходы не мешают (ковёр, сцена: по ним ходят)
   */
  fits(b: Box, pad = 0, inner = 0.8, overAisle = false): boolean {
    const k = { ...b, w: b.w * inner, h: b.h * inner }
    const block = overAisle ? 2 : 1
    for (const p of this.samples(k, pad)) {
      const i = this.idx(p)
      if (i < 0 || !this.inside[i] || this.used[i] >= block) return false
    }
    return true
  }
  /** вокруг рамки (с запасом pad) ничего не стоит; стены не в счёт; level 2 — проходы не в счёт */
  clear(b: Box, pad: number, level = 1): boolean {
    for (const p of this.samples(b, pad)) {
      const i = this.idx(p)
      if (i >= 0 && this.used[i] >= level) return false
    }
    return true
  }
  /** рамка внутри помещения (занятость не важна) */
  within(b: Box, inner = 0.8): boolean {
    for (const p of this.samples({ ...b, w: b.w * inner, h: b.h * inner }, 0)) {
      const i = this.idx(p)
      if (i < 0 || !this.inside[i]) return false
    }
    return true
  }
  /** свободная площадь, px² */
  freeArea(): number {
    let n = 0
    for (let i = 0; i < this.used.length; i++) if (this.inside[i] && !this.used[i]) n++
    return n * this.step * this.step
  }
  /** занять: 2 — вещь, 1 — проход (мебель не ставим, ковёр можно) */
  mark(b: Box, pad = 0, level = 2) {
    for (const p of this.samples(b, pad)) {
      const i = this.idx(p)
      if (i >= 0 && this.used[i] < level) this.used[i] = level
    }
  }
  /** проход шириной w по отрезку */
  markLine(a: Pt, b: Pt, w: number) {
    const L = len(sub(b, a))
    const n = Math.max(1, Math.ceil(L / this.step))
    for (let k = 0; k <= n; k++) {
      const p = add(a, mul(sub(b, a), k / n))
      this.mark({ x: p.x, y: p.y, w, h: w, rot: 0 }, 0, 1)
    }
  }
}

// ---------------------------------------------------------------- набор

/** дерево одной породы на всю комнату — мебель выглядит гарнитуром */
const WOODS = ['oak', 'pine', 'stained', 'cherry', 'walnut', 'ebony', 'mahogany']

/** мебель берём из одного пака; утварь и украшения — из любых (разнообразие важнее) */
const FURNITURE: Role[] = ['bar', 'barCorner', 'shelf', 'cabinet', 'stool', 'chair', 'armchair', 'bench', 'table', 'tableRound', 'barrel', 'crate', 'chest']

export class Picker {
  private kit: Kit
  private rnd: () => number
  private wood: string | null
  private style: string | null
  constructor(kit: Kit, rnd: () => number, wood: string | null, style: string | null = null) {
    this.kit = kit
    this.rnd = rnd
    this.wood = wood
    this.style = style
  }
  has(r: Role) {
    return !!this.kit[r]?.length
  }
  /** ассет роли: мебель — того же пака и породы; filter — дополнительный отбор (не нашлось — без него) */
  pick(r: Role, filter?: (it: KitItem) => boolean): KitItem | null {
    let list = this.kit[r] ?? []
    if (!list.length) return null
    if (filter) {
      const f = list.filter(filter)
      if (f.length) list = f
    }
    if (FURNITURE.includes(r)) {
      if (this.style) {
        const st = list.filter((it) => it.style === this.style)
        if (st.length) list = st
      }
      if (this.wood) {
        const w = list.filter((it) => it.title.includes(this.wood!))
        if (w.length) list = w
      }
    }
    return list[Math.floor(this.rnd() * list.length)]
  }
  /** одна из ролей, у которой есть ассеты (веса — сколько раз роль в списке) */
  any(roles: Role[]): Role | null {
    const have = roles.filter((r) => this.has(r))
    return have.length ? have[Math.floor(this.rnd() * have.length)] : null
  }
}

/** пак, в котором есть больше всего мебели для шаблона (ничья — случайный из лучших) */
export function chooseStyle(kit: Kit, rnd: () => number): string | null {
  const styles = new Map<string, Set<Role>>()
  for (const r of FURNITURE)
    for (const it of kit[r] ?? []) {
      if (!it.style) continue
      const set = styles.get(it.style) ?? new Set<Role>()
      set.add(r === 'tableRound' ? 'table' : r)
      styles.set(it.style, set)
    }
  if (!styles.size) return null
  const top = Math.max(...[...styles.values()].map((x) => x.size))
  const best = [...styles.entries()].filter(([, x]) => x.size === top).map(([k]) => k)
  return best[Math.floor(rnd() * best.length)]
}

/** порода, которой в наборе больше всего вариантов у столов и стульев (ничья — случайная из лучших) */
export function chooseWood(kit: Kit, rnd: () => number, style: string | null = null): string | null {
  const of = (r: Role) => (kit[r] ?? []).filter((it) => !style || it.style === style)
  const score = WOODS.map((w) => {
    const n = (r: Role) => of(r).filter((it) => it.title.includes(w)).length
    return { w, s: Math.min(n('table') + n('tableRound'), 3) + Math.min(n('chair'), 3) + Math.min(n('bar'), 1) * 2 }
  }).filter((x) => x.s > 0)
  if (!score.length) return null
  const top = Math.max(...score.map((x) => x.s))
  const best = score.filter((x) => x.s >= top - 1)
  return best[Math.floor(rnd() * best.length)].w
}

// ---------------------------------------------------------------- таверна

export type FurnishOpts = { rnd: () => number; cell: number }

/**
 * Таверна: одна стойка у длинной глухой стены, за ней полки и шкафы, у стойки табуреты;
 * камин на другой стене с ковром; сцена с инструментом и знамёнами; бочки по углам;
 * на свободном месте — столы со стульями (часть опрокинута), на столах свечи и еда;
 * по стенам — знамёна и факелы. Проходы от дверей к середине свободны.
 */
export function furnishTavern(room: RoomShape, kit: Kit, { rnd, cell }: FurnishOpts): Placed[] {
  const out: Placed[] = []
  const poly = room.poly
  if (poly.length < 3) return out
  const occ = new Occupancy(poly, cell / 4)
  for (const b of room.blocked ?? []) occ.mark({ ...b, w: b.w * 0.8, h: b.h * 0.8 })
  const style = chooseStyle(kit, rnd)
  const P = new Picker(kit, rnd, chooseWood(kit, rnd, style), style)
  const edges = edgesOf(poly, cell).filter((e) => e.len >= cell * 1.2)
  if (!edges.length) return out
  const reach = cell * 0.8
  const doors = room.openings.filter((o) => o.kind !== 'window')
  const spans = new Map(edges.map((e) => [e, freeSpans(e, room.openings, cell * 0.6, reach)]))
  const longest = (e: Edge) => Math.max(0, ...(spans.get(e) ?? []).map(([a, b]) => b - a))
  const hasDoor = (e: Edge) => doors.some((o) => segDist(o.a, e.a, e.b) < reach && segDist(o.b, e.a, e.b) < reach)
  const inSpan = (e: Edge, s0: number, s1: number) => (spans.get(e) ?? []).some(([a, b]) => s0 >= a && s1 <= b)

  // маленький зал — проходы уже и короче, иначе стойка и дорожка от двери съедают всё место под столы
  let area2 = 0
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    area2 += a.x * b.y - b.x * a.y
  }
  const roomy = Math.max(0.6, Math.min(1, Math.sqrt(Math.abs(area2) / 2) / (cell * 10)))

  // проходы: от каждой двери прямо внутрь — свободная полоса (дальше люди обходят столы)
  const c = centroid(poly)
  const mid = pointInPolygon(c, poly) ? c : poly[0]
  for (const o of doors) {
    const dm = mul(add(o.a, o.b), 0.5)
    const e = edges.find((x) => segDist(dm, x.a, x.b) < reach)
    const n = e ? e.n : mul(sub(mid, dm), 1 / (len(sub(mid, dm)) || 1))
    const inward = add(dm, mul(n, cell * roomy))
    occ.mark({ x: inward.x, y: inward.y, w: cell * 2 * roomy, h: cell * 2 * roomy, rot: 0 }, 0, 1)
    occ.markLine(dm, add(dm, mul(n, cell * 2.6 * roomy)), cell * 1.3 * roomy)
  }

  const put = (role: Role, item: KitItem, p: Pt, rotation: number, extra: Partial<Placed> = {}): Placed => {
    const o: Placed = { role, item, x: Math.round(p.x), y: Math.round(p.y), rotation: Math.round(rotation), scale: 1, flip: false, z: Z[role], ...extra }
    out.push(o)
    return o
  }
  const flame = { flame: true, bright: 5, dim: 15 }
  const box = (p: Pt, it: KitItem, rot: number, scale = 1): Box => ({ x: p.x, y: p.y, w: it.w * scale, h: it.h * scale, rot })
  const wallPt = (e: Edge, s: number, off: number) => add(add(e.a, mul(e.u, s)), mul(e.n, off))
  /** занятые куски стен: мебель у стены и навесное — раздельно (картина может висеть над лавкой) */
  const floorUsed = new Map<Edge, [number, number][]>()
  const hungUsed = new Map<Edge, [number, number][]>()
  const use = (m: Map<Edge, [number, number][]>, e: Edge, s0: number, s1: number) => m.set(e, [...(m.get(e) ?? []), [s0, s1]])
  const free = (m: Map<Edge, [number, number][]>, e: Edge, s0: number, s1: number) => !(m.get(e) ?? []).some(([a, b]) => s0 < b && a < s1)

  /** мебель спиной к стене: ребро e, точка s (px от a), отступ gap */
  const atWall = (role: Role, it: KitItem, e: Edge, s: number, opts: { gap?: number; pad?: number; scale?: number } = {}) => {
    const k = opts.scale ?? 1
    const half = (it.w * k) / 2
    if (!inSpan(e, s - half, s + half) || !free(floorUsed, e, s - half, s + half)) return null
    const p = wallPt(e, s, (opts.gap ?? 2) + (it.h * k) / 2)
    const rot = facing(e.n)
    const b = box(p, it, rot, k)
    if (!occ.fits(b, 0)) return null
    occ.mark(b, opts.pad ?? 0)
    use(floorUsed, e, s - half, s + half)
    return put(role, it, p, rot, { scale: k })
  }
  /** навесное (факел, знамя, картина): утоплено в стену наполовину — центр на линии стены */
  const hang = (role: Role, it: KitItem, e: Edge, s: number, scale = 1, light: Placed['light'] = null) => {
    // в комнату выступает не больше ~0,4 клетки (половина глубины), иначе длинное знамя ляжет на пол
    scale = Math.min(scale, (cell * 0.8) / it.h)
    const half = (it.w * scale) / 2
    if (!inSpan(e, s - half, s + half) || !free(hungUsed, e, s - half - cell * 0.25, s + half + cell * 0.25)) return null
    use(hungUsed, e, s - half, s + half)
    return put(role, it, wallPt(e, s, 0), facing(e.n), { scale, light })
  }
  const fitW = (it: KitItem, max: number) => Math.min(1, max / it.w)
  /** ковёр: аккуратный (не мятый, не рваный), длинной стороной вдоль u; scale — вписать в want×deep */
  const NEAT = (x: KitItem) => !/rumpled|damaged|lily|uneven|cloth|small/.test(x.title)
  const rugFor = (want: number, deep: number) => {
    const rug = P.pick('rug', (x) => NEAT(x) && Math.max(x.w, x.h) >= cell * 1.4) ?? P.pick('rug', NEAT)
    if (!rug) return null
    const turn = rug.h > rug.w // нарисован стоя — кладём боком
    const L = Math.max(rug.w, rug.h)
    const D = Math.min(rug.w, rug.h)
    const k = Math.max(0.5, Math.min(1.6, want / L, deep / D))
    return { rug, turn, k, L: L * k, D: D * k }
  }

  const ranked = [...edges].sort((a, b) => longest(b) - (hasDoor(b) ? cell * 2 : 0) - (longest(a) - (hasDoor(a) ? cell * 2 : 0)))

  // ---------- стойка: полки и бочки за ней, кружки и бутылки на ней, табуреты перед ней
  let barEdge: Edge | null = null
  const mid0 = P.pick('bar')
  if (mid0) {
    for (const e of ranked) {
      const span = [...(spans.get(e) ?? [])].sort((p, q) => q[1] - q[0] - (p[1] - p[0]))[0]
      if (!span || span[1] - span[0] < cell * 4) continue
      const corner = P.pick('barCorner')
      const cw = corner ? corner.w : 0
      const avail = span[1] - span[0] - cw * 2 - cell * 0.4
      const n = Math.max(2, Math.min(Math.floor(avail / mid0.w), Math.round((cell * 7) / mid0.w), Math.round((e.len * 0.65) / mid0.w)))
      if (n * mid0.w > avail) continue
      // проход за стойкой: полки и бармен; в тесном зале — уже
      const tight = roomy < 0.85
      const lane = cell * (tight ? 0.9 : 1.25)
      const total = n * mid0.w + cw * 2
      const slack = span[1] - span[0] - total
      const s0 = span[0] + slack * (0.25 + rnd() * 0.5)
      const at = wallFrame(wallPt(e, s0, 0), e.n)
      const X = { x: e.n.y, y: -e.n.x }
      // локальный x кадра идёт вдоль X; ребро — вдоль u: если направления разные — отражаем
      const sx = dot(X, e.u) >= 0 ? 1 : -1
      const lx = (s: number) => s * sx
      const rot = facing(e.n)
      const frontY = lane + mid0.h
      occ.mark({ ...at(lx(total / 2), frontY / 2), w: total, h: frontY, rot })
      use(floorUsed, e, s0, s0 + total)
      use(hungUsed, e, s0, s0 + total)
      barEdge = e
      for (let i = 0; i < n; i++) put('bar', mid0, at(lx(cw + mid0.w * (i + 0.5)), lane + mid0.h / 2), rot)
      if (corner) {
        put('barCorner', corner, at(lx(cw / 2), frontY - corner.h / 2), rot, { flip: sx < 0 })
        put('barCorner', corner, at(lx(total - cw / 2), frontY - corner.h / 2), rot, { flip: sx > 0 })
      }
      // за стойкой вдоль стены — полки и шкафы вплотную
      let s = cell * 0.1
      while (s < total - cell * 0.3) {
        const role: Role = P.has('shelf') && (rnd() < 0.6 || !P.has('cabinet')) ? 'shelf' : 'cabinet'
        const it = P.pick(role)
        if (!it || s + it.w > total + cell * 0.1) break
        put(role, it, at(lx(s + it.w / 2), 2 + it.h / 2), rot)
        s += it.w + cell * 0.04
      }
      // в проходе за стойкой — бочки на боку (краны) и ящик у краёв
      for (const end of [0, 1]) {
        const it = P.pick('barrel', (x) => /side|keg|tap/.test(x.title) && !/giant|large/.test(x.title)) ?? P.pick('crate')
        if (!it || lane < Math.min(it.w, it.h) * 1.15) continue
        const deep = lane < it.h * 1.15
        const w = deep ? it.h : it.w
        const t = end === 0 ? cw + w / 2 + cell * 0.05 : total - cw - w / 2 - cell * 0.05
        put(kit.barrel?.includes(it) ? 'barrel' : 'crate', it, at(lx(t), lane - (deep ? it.w : it.h) / 2 - 1), rot + (deep ? 90 : 0))
      }
      // на стойке — кружки, бутылки, кувшин: примерно по штуке на клетку
      const nOn = Math.round((n * mid0.w) / cell) + 1 + Math.floor(rnd() * 3)
      for (let i = 0; i < nOn; i++) {
        const role: Role = rnd() < 0.6 ? 'drink' : 'bottle'
        const it = P.pick(role) ?? P.pick('drink')
        if (!it) break
        const t = cw + mid0.w * (0.25 + rnd() * (n - 0.5))
        put(role, it, at(lx(t), lane + mid0.h * (0.25 + rnd() * 0.5)), rnd() * 360)
      }
      // табуреты у стойки, лицом к ней
      const seat = (P.has('stool') ? 'stool' : 'chair') as Role
      const stoolStep = cell * 0.95
      const nStools = Math.max(1, Math.floor((n * mid0.w) / stoolStep))
      const pad0 = cw + (n * mid0.w - nStools * stoolStep) / 2
      for (let i = 0; i < nStools; i++) {
        const it = P.pick(seat)
        if (!it) break
        const p = at(lx(pad0 + stoolStep * (i + 0.5) + (rnd() - 0.5) * cell * 0.15), frontY + it.h / 2 + cell * 0.12)
        const knocked = rnd() < 0.1
        const r = facing(mul(e.n, -1)) + (knocked ? (rnd() < 0.5 ? -1 : 1) * (70 + rnd() * 40) : (rnd() - 0.5) * 14)
        const b = box(p, it, r)
        if (!occ.within(b, 0.6)) continue
        occ.mark(b)
        put(seat, it, p, r)
      }
      // перед табуретами — проход; в тесном зале его нет: столы и так держатся от табуретов на шаг
      if (!tight) occ.mark({ ...at(lx(total / 2), frontY + cell * 0.6), w: total, h: cell * 1.0, rot }, 0, 1)
      break
    }
  }

  const opposite = (e: Edge) => (barEdge ? dot(e.n, barEdge.n) : 0)
  // камин и сцена: чаще напротив стойки и на длинных стенах, но не всегда на одних и тех же
  const key = new Map(edges.map((e) => [e, opposite(e) * 0.5 - longest(e) / (cell * 10) + rnd() * 1.4]))
  const others = ranked.filter((e) => e !== barEdge).sort((a, b) => key.get(a)! - key.get(b)!)

  /** свободный кусок стены длиной need: ребро и центр s */
  const findWall = (need: number, prefer: Edge[]): { e: Edge; s: number } | null => {
    for (const e of prefer) {
      for (const [a, b] of [...(spans.get(e) ?? [])].sort((p, q) => q[1] - q[0] - (p[1] - p[0]))) {
        if (b - a < need) continue
        for (let tries = 0; tries < 6; tries++) {
          const s = a + need / 2 + (b - a - need) * (tries === 0 ? 0.3 + rnd() * 0.4 : rnd())
          if (free(floorUsed, e, s - need / 2, s + need / 2)) return { e, s }
        }
      }
    }
    return null
  }

  // ---------- камин: ковёр, кресла к огню, корзина дров, светильники по бокам
  const fire = P.pick('fireplace', (x) => /\blit\b|lit$|burning|горящ|зажж/.test(x.title) && !/unlit/.test(x.title))
  if (fire) {
    const w = findWall(fire.w + cell * 1.4, others)
    const f = w && atWall('fireplace', fire, w.e, w.s, { gap: 1, pad: cell * 0.15 })
    if (w && f) {
      f.light = { flame: true, bright: 10, dim: 20 }
      use(floorUsed, w.e, w.s - fire.w / 2 - cell * 0.7, w.s + fire.w / 2 + cell * 0.7)
      use(hungUsed, w.e, w.s - fire.w / 2, w.s + fire.w / 2)
      // по бокам камина — настенные светильники
      const wl = P.pick('wallLight')
      if (wl) for (const side of [-1, 1]) hang('wallLight', wl, w.e, w.s + side * (fire.w / 2 + cell * 0.45), 1, flame)
      // корзина или ящик сбоку — дрова
      const wood = P.pick('basket') ?? P.pick('crate')
      if (wood) {
        const side = rnd() < 0.5 ? -1 : 1
        const p = wallPt(w.e, w.s + side * (fire.w / 2 + wood.w / 2 + cell * 0.1), 2 + wood.h / 2)
        const b = box(p, wood, facing(w.e.n) + (rnd() - 0.5) * 30)
        if (occ.fits(b, 0, 0.7)) {
          occ.mark(b)
          put(kit.basket?.includes(wood) ? 'basket' : 'crate', wood, p, b.rot)
        }
      }
      const rf = rugFor(fire.w + cell, cell * 1.8)
      const front = wallPt(w.e, w.s, fire.h + cell * 0.25)
      // ковёр с креслами не налезает на стойку и прочее: не влез — поменьше
      const fit = rf
        ? [1, 0.8, 0.65]
            .map((f) => ({ ...rf, k: rf.k * f, L: rf.L * f, D: rf.D * f }))
            .find((r) => {
              const b = box(add(front, mul(w.e.n, r.D / 2)), r.rug, facing(w.e.n) + (r.turn ? 90 : 0), r.k)
              return occ.within(b, 0.9) && occ.fits(b, 0, 0.9, true)
            })
        : null
      if (fit) {
        const rf = fit
        const { rug, k } = rf
        const p = add(front, mul(w.e.n, rf.D / 2))
        const rr = facing(w.e.n) + (rf.turn ? 90 : 0)
        const b = box(p, rug, rr, k)
        {
          put('rug', rug, p, rr, { scale: k })
          occ.mark(b, cell * 0.1)
          for (const side of [-1, 1]) {
            const role: Role = P.has('armchair') ? 'armchair' : 'chair'
            const ch = P.pick(role)
            if (!ch) break
            const X = { x: w.e.n.y, y: -w.e.n.x }
            const q = add(p, add(mul(X, side * (rf.L / 2 - ch.w * 0.3)), mul(w.e.n, cell * 0.1)))
            const look = sub(add(front, mul(w.e.n, -fire.h / 2)), q)
            put(role, ch, q, facing(mul(look, 1 / (len(look) || 1))) + (rnd() - 0.5) * 10)
          }
          // кружка или бутылка на полу у кресла
          const cup = P.pick('drink')
          if (cup && rnd() < 0.6) put('drink', cup, add(p, mul(w.e.n, rf.D / 3)), rnd() * 360)
        }
      }
    }
  }

  // ---------- сцена: помост, инструмент, свечи по краям, знамёна по бокам
  const stageW = cell * 4
  const stageD = cell * 2.2
  const sw = findWall(stageW + cell * 0.6, others)
  if (sw) {
    const e = sw.e
    const at = wallFrame(wallPt(e, sw.s, 0), e.n)
    const rot = facing(e.n)
    const area: Box = { ...at(0, stageD / 2 + 2), w: stageW, h: stageD, rot }
    if (occ.fits(area, 0, 0.95)) {
      const deck = P.pick('stage')
      if (deck) {
        const k = Math.min(3, Math.max(0.5, stageW / deck.w))
        put('stage', deck, at(0, 2 + (deck.h * k) / 2), rot, { scale: k })
      } else {
        // помоста в паках нет — сцену обозначает ковёр во всю её ширину
        const rf = rugFor(stageW, stageD)
        if (rf) put('rug', rf.rug, at(0, 2 + rf.D / 2), rot + (rf.turn ? 90 : 0), { scale: rf.k })
      }
      occ.mark(area, cell * 0.25)
      use(floorUsed, e, sw.s - stageW / 2, sw.s + stageW / 2)
      const ins = P.pick('instrument', (x) => /piano|пианино|рояль|organ|орган/.test(x.title))
      if (ins) {
        const k = Math.min(1, (stageW * 0.5) / ins.w)
        const off = (rnd() - 0.5) * (stageW - ins.w * k) * 0.6
        put('instrument', ins, at(off, 2 + (ins.h * k) / 2), rot, { scale: k })
        const st = P.pick('stool') ?? P.pick('chair')
        if (st) put(kit.stool?.includes(st) ? 'stool' : 'chair', st, at(off, 2 + ins.h * k + st.h / 2 + cell * 0.05), facing(mul(e.n, -1)))
        // второй инструмент (лютня, лира) — на краю сцены
        const small = P.pick('instrument', (x) => x !== ins && Math.max(x.w, x.h) < cell)
        if (small && small !== ins && rnd() < 0.7)
          put('instrument', small, at(-off * 0.3 + (stageW / 4) * (off > 0 ? -1 : 1), stageD * 0.6), rot + (rnd() - 0.5) * 60)
      }
      for (const side of [-1, 1]) {
        const cd = P.pick('candelabra') ?? P.pick('candle')
        if (!cd) break
        put(kit.candelabra?.includes(cd) ? 'candelabra' : 'candle', cd, at((side * (stageW - cell * 0.6)) / 2, stageD - cell * 0.35), 0, { light: flame })
      }
      const ban = P.pick('banner')
      if (ban) {
        const k = fitW(ban, cell * 1.4)
        for (const side of [-1, 1]) hang('banner', ban, e, sw.s + side * (stageW / 2 + (ban.w * k) / 2 + cell * 0.1), k)
        // над сценой — третье, по центру (висит над инструментом выше всех)
        const top = P.pick('banner', (x) => x !== ban) ?? ban
        hang('banner', top, e, sw.s, fitW(top, stageW * 0.5))
      }
    }
  }

  // ---------- углы: кучки бочек, ящиков и мешков
  const corners = convexCorners(poly, edges, cell)
  for (const cn of shuffle(corners, rnd)) {
    if (doors.some((o) => len(sub(mul(add(o.a, o.b), 0.5), cn.p)) < cell * 2.2)) continue
    const pile: Role[] = ['barrel', 'barrel', 'crate', 'sack', 'crate', 'barrel']
    // в тесном зале — без бочек-великанов: угол не должен съедать место под стол
    const pileMax = cell * (roomy < 0.85 ? 0.8 : 1.3)
    const pileOk = (x: KitItem) => !/side/.test(x.title) && Math.max(x.w, x.h) <= pileMax
    const first = P.pick(P.any(['barrel', 'crate']) ?? 'barrel', pileOk)
    if (!first) break
    const r = Math.max(first.w, first.h) / 2
    const p = add(cn.p, add(mul(cn.n1, r + 2), mul(cn.n2, r + 2)))
    const b = box(p, first, rnd() * 360)
    if (!occ.fits(b, 0, 0.7)) continue
    occ.mark(b, cell * 0.05)
    put(kit.barrel?.includes(first) ? 'barrel' : 'crate', first, p, b.rot)
    // ещё 2–4 вокруг, вдоль обеих стен и по диагонали
    const more = 2 + Math.floor(rnd() * 3)
    for (let i = 0; i < more; i++) {
      const role = pile[Math.floor(rnd() * pile.length)]
      const it = P.pick(role, pileOk) ?? P.pick('barrel', pileOk)
      if (!it) break
      const r2 = Math.max(it.w, it.h) / 2
      const along = i % 2 === 0 ? cn.n1 : cn.n2
      const across = i % 2 === 0 ? cn.n2 : cn.n1
      const step = Math.floor(i / 2) + 1
      const q = i === 3 ? add(p, mul(add(cn.n1, cn.n2), r + r2 * 0.7)) : add(add(cn.p, mul(along, r2 + 2)), mul(across, r * 2 * step + r2 + 2))
      const b2 = box(q, it, rnd() * 360)
      if (!occ.fits(b2, 0, 0.65)) continue
      occ.mark(b2, cell * 0.05)
      put(kit[role]?.includes(it) ? role : 'barrel', it, q, b2.rot)
    }
  }

  // ---------- ковёр посередине (столы встанут поверх), люстра над ним
  const big = rugFor(cell * 4, cell * 3)
  if (big) {
    const main = edges.reduce((a, b) => (b.len > a.len ? b : a))
    const rot = deg(Math.atan2(main.u.y, main.u.x)) + (big.turn ? 90 : 0)
    for (const f of [1, 0.8, 0.65]) {
      const b = box(mid, big.rug, rot, big.k * f)
      if (occ.within(b, 0.95) && occ.fits(b, 0, 0.6, true)) {
        put('rug', big.rug, mid, rot, { scale: big.k * f })
        break
      }
    }
  }

  // ---------- столы со стульями, на столах — свеча, еда, кружки у каждого места, кости и карты
  const main = edges.reduce((a, b) => (b.len > a.len ? b : a))
  const axis = deg(Math.atan2(main.u.y, main.u.x))
  const chairs = P.has('chair') ? 'chair' : P.has('stool') ? 'stool' : null
  const bb = bounds(poly)
  // зал: столы плотно, рядами вдоль главной стены — укладка точка за точкой,
  // поэтому ряды сами подстраиваются под стойку, сцену и камин, а не режутся ими
  const U = { x: Math.cos((axis * Math.PI) / 180), y: Math.sin((axis * Math.PI) / 180) }
  const V = { x: -U.y, y: U.x }
  const corners4 = [
    { x: bb.x0, y: bb.y0 },
    { x: bb.x1, y: bb.y0 },
    { x: bb.x1, y: bb.y1 },
    { x: bb.x0, y: bb.y1 },
  ]
  const us = corners4.map((q) => dot(q, U))
  const vs = corners4.map((q) => dot(q, V))
  const step = cell * 0.3
  const scan: { q: Pt; v: number; u: number }[] = []
  for (let v = Math.min(...vs) + step / 2; v < Math.max(...vs); v += step)
    for (let u = Math.min(...us) + step / 2; u < Math.max(...us); u += step) {
      const q = add(mul(U, u), mul(V, v))
      if (pointInPolygon(q, poly)) scan.push({ q, v: v + rnd() * step * 0.8, u: u + rnd() * step * 0.8 })
    }
  // от середины зала наружу: сначала средний ряд от центра к краям, потом соседние — середина
  // заполняется первой, а пристенные щели достаются бочкам и шкафам
  const um = dot(mid, U)
  const vm = dot(mid, V)
  const band = (x: { v: number }) => Math.round(Math.abs(x.v - vm) / step)
  scan.sort((a, b) => band(a) - band(b) || Math.abs(a.u - um) - Math.abs(b.u - um))
  // между краями столов — место под стулья с обеих сторон и проход
  const gapT = cell * 0.4
  let feast = rnd() < 0.6 ? 1 : 0
  const small = (x: KitItem) => Math.max(x.w, x.h) <= cell * 1.7
  for (const { q } of scan) {
    if (!P.has('table') && !P.has('tableRound')) break
    // на точке ряда пробуем обычный стол, не влез — маленький круглый
    let placed: { tb: KitItem; p: Pt; rot: number; round: boolean } | null = null
    for (const attempt of [0, 1, 2]) {
      const round = P.has('tableRound') && (attempt > 0 || rnd() < 0.35 || !P.has('table'))
      const long = !round && feast > 0 && attempt === 0 && rnd() < 0.4
      const tb = round
        ? P.pick('tableRound', attempt === 2 ? (x) => Math.max(x.w, x.h) <= cell * 1.1 : small)
        : P.pick('table', long ? (x) => !small(x) : small)
      if (!tb) continue
      const rot = axis + (rnd() < 0.2 ? 90 : 0) + (rnd() - 0.5) * 10
      const p = q
      const b = box(p, tb, rot)
      // сам стол — внутри (можно вплотную к стене, как в нише), вокруг — место под стулья от других вещей
      // от прохода — чуть меньше: стулья могут на него слегка заходить
      if (!occ.fits(b, cell * 0.2, 1) || !occ.clear(b, gapT, 2)) continue
      placed = { tb, p, rot, round }
      break
    }
    if (!placed) continue
    const { tb, p, rot, round } = placed
    occ.mark(box(p, tb, rot), gapT)
    put(round ? 'tableRound' : 'table', tb, p, rot)
    if (!small(tb)) feast--
    const seats: { at: Pt; face: number }[] = []
    const a = (rot * Math.PI) / 180
    const ux = { x: Math.cos(a), y: Math.sin(a) }
    const uy = { x: -Math.sin(a), y: Math.cos(a) }
    let benches = false
    if (round) {
      const n = 3 + Math.floor(rnd() * 2)
      const R = Math.max(tb.w, tb.h) / 2
      const a0 = rnd() * Math.PI * 2
      for (let i = 0; i < n; i++) {
        const t = a0 + (i * Math.PI * 2) / n
        seats.push({ at: add(p, { x: Math.cos(t) * (R + cell * 0.12), y: Math.sin(t) * (R + cell * 0.12) }), face: t + Math.PI })
      }
    } else {
      const lng = tb.w >= tb.h
      const L = lng ? tb.w : tb.h
      const D = lng ? tb.h : tb.w
      const along = lng ? ux : uy
      const across = lng ? uy : ux
      // длинный стол — лавки вдоль, если есть
      const bench = L >= cell * 1.8 && rnd() < 0.7 ? P.pick('bench', (x) => Math.max(x.w, x.h) <= L * 1.1) : null
      if (bench) {
        benches = true
        for (const side of [-1, 1]) {
          const at = add(p, mul(across, side * (D / 2 + Math.min(bench.w, bench.h) * 0.45)))
          const r = facing(mul(across, -side))
          put('bench', bench, at, bench.w >= bench.h ? r : r + 90)
        }
      }
      const per = Math.max(1, Math.floor(L / (cell * 0.75)))
      for (const side of [-1, 1])
        for (let i = 0; i < per; i++) {
          const t = (i + 0.5) / per - 0.5
          seats.push({ at: add(p, add(mul(along, t * L), mul(across, side * (D / 2 + cell * 0.12)))), face: Math.atan2(-across.y * side, -across.x * side) })
        }
      if (L < cell * 2.2)
        for (const side of [-1, 1])
          if (rnd() < 0.4) seats.push({ at: add(p, mul(along, side * (L / 2 + cell * 0.12))), face: Math.atan2(-along.y * side, -along.x * side) })
    }
    let knockedHere = false
    const used: { at: Pt; dir: Pt }[] = []
    for (const s of seats) {
      const dir = { x: Math.cos(s.face), y: Math.sin(s.face) }
      if (benches) {
        used.push({ at: s.at, dir })
        continue
      }
      if (!chairs || rnd() < 0.1) continue
      const broken = P.has('brokenChair') && rnd() < 0.05
      const knocked = !broken && rnd() < 0.14
      const role: Role = broken ? 'brokenChair' : chairs
      const it = P.pick(role)
      if (!it) continue
      let at = add(s.at, mul(dir, -it.h * 0.25))
      let r = facing(dir) + (rnd() - 0.5) * 16
      if (knocked || broken) {
        at = add(at, mul(dir, -cell * 0.35))
        r += (rnd() < 0.5 ? -1 : 1) * (70 + rnd() * 50)
        knockedHere = true
      }
      if (!occ.within(box(at, it, r), 0.6)) continue
      put(role, it, at, r)
      if (!knocked && !broken) used.push({ at: s.at, dir })
    }
    if (knockedHere && rnd() < 0.6) {
      const d = P.pick('debris') ?? P.pick('drink')
      if (d) put(kit.debris?.includes(d) ? 'debris' : 'drink', d, add(p, mul(ux, (rnd() - 0.5) * tb.w * 1.5)), rnd() * 360)
    }
    // у каждого занятого места — кружка или тарелка на краю стола
    for (const u of used) {
      if (rnd() < 0.3) continue
      const role: Role = rnd() < 0.55 ? 'drink' : 'plate'
      const it = P.pick(role)
      if (!it || Math.max(it.w, it.h) > Math.min(tb.w, tb.h) * 0.6) continue
      put(role, it, add(u.at, mul(u.dir, cell * 0.12 + Math.max(it.w, it.h) / 2)), rnd() * 360)
    }
    // посередине: свеча, еда, иногда карты или кости
    const inner = (f: number) => add(p, add(mul(ux, (rnd() - 0.5) * tb.w * f), mul(uy, (rnd() - 0.5) * tb.h * f)))
    const cd = rnd() < 0.85 ? P.pick('candle') : null
    if (cd) put('candle', cd, inner(0.15), rnd() * 360, { light: flame })
    // еда на каждом столе: 2–4 блюда (крупное — на большие столы), бутылка или кувшин
    const fitsOn = (x: KitItem) => Math.max(x.w, x.h) <= Math.min(tb.w, tb.h) * 0.85
    const nFood = 2 + Math.floor(rnd() * (round ? 2 : 3))
    for (let i = 0, got = 0; got < nFood && i < nFood * 4; i++) {
      const role: Role = got === 0 || rnd() < 0.75 ? 'food' : rnd() < 0.5 ? 'plate' : 'bottle'
      const it = P.pick(role, fitsOn) ?? P.pick('food', fitsOn)
      if (!it || !fitsOn(it)) continue
      put(kit[role]?.includes(it) ? role : 'food', it, inner(0.5), rnd() * 360)
      got++
    }
    if (rnd() < 0.25) {
      const g = P.pick('game', (x) => Math.max(x.w, x.h) <= Math.min(tb.w, tb.h) * 0.7)
      if (g) put('game', g, inner(0.3), rnd() * 360)
    }
  }

  // ---------- вдоль стен — мебель и запасы: ящики, бочки, мешки, сундуки, шкафы, лавки, растения
  const ALONG: Role[] = ['crate', 'crate', 'barrel', 'barrel', 'sack', 'sack', 'chest', 'cabinet', 'shelf', 'bench', 'plant', 'plant', 'weaponRack', 'basket']
  for (const e of shuffle(edges, rnd)) {
    for (const [a, b] of spans.get(e) ?? []) {
      let s = a + cell * (0.2 + rnd() * 0.6)
      while (s < b - cell * 0.4) {
        if (rnd() < 0.3) {
          s += cell * (0.6 + rnd() * 0.8) // просвет
          continue
        }
        const role = P.any(ALONG)
        if (!role) break
        const it = P.pick(role, role === 'barrel' ? (x) => !/side/.test(x.title) : undefined)
        if (!it) break
        const placed = atWall(role, it, e, s + it.w / 2, { gap: 2 })
        s += placed ? it.w + cell * (0.05 + rnd() * 0.35) : cell * 0.5
        // рядом с ящиком — ещё один сверху вразнобой, мешок у бочки
        if (placed && (role === 'crate' || role === 'barrel') && rnd() < 0.35) {
          const it2 = P.pick(role === 'crate' ? 'sack' : 'barrel', (x) => !/side/.test(x.title))
          if (it2) {
            const q = add({ x: placed.x, y: placed.y }, mul(e.n, (it.h + it2.h) / 2 + 2))
            const b2 = box(q, it2, rnd() * 360)
            if (occ.fits(b2, 0, 0.7)) {
              occ.mark(b2)
              put(kit.sack?.includes(it2) ? 'sack' : 'barrel', it2, q, b2.rot)
            }
          }
        }
      }
    }
  }

  // ---------- на стенах: факелы через равные промежутки, между ними знамёна, картины, щиты, трофеи
  // доска объявлений — у входа
  const bd = P.pick('board')
  if (bd)
    for (const o of doors) {
      const dm = mul(add(o.a, o.b), 0.5)
      const e = edges.find((x) => segDist(dm, x.a, x.b) < reach)
      if (!e) continue
      const s = dot(sub(dm, e.a), e.u)
      const k = fitW(bd, cell * 1.4)
      const w2 = (bd.w * k) / 2 + len(sub(o.b, o.a)) / 2 + cell * 0.7
      if (hang('board', bd, e, s + w2, k) || hang('board', bd, e, s - w2, k)) break
    }
  for (const e of edges) {
    for (const [a, b] of spans.get(e) ?? []) {
      // факелы: каждые ~3 клетки
      const L = b - a
      const nT = Math.max(L > cell * 2 ? 1 : 0, Math.round(L / (cell * 3.2)))
      const wl = P.pick('wallLight')
      if (wl) for (let i = 0; i < nT; i++) hang('wallLight', wl, e, a + ((i + 0.5) * L) / nT, 1, flame)
      // между факелами — украшения
      let s = a + cell * 0.6
      while (s < b - cell * 0.6) {
        const role: Role | null = P.any(['wallDecor', 'wallDecor', 'wallDecor', 'banner'])
        if (!role) break
        const it = P.pick(role)
        if (!it) break
        const k = fitW(it, role === 'banner' ? cell * 1.5 : cell * 1.3)
        const w = it.w * k
        if (hang(role, it, e, s + w / 2, k)) s += w + cell * (0.5 + rnd() * 0.9)
        else s += cell * 0.4
      }
    }
  }

  // ---------- на полу: черепки, корзины, кружка у стены — чтобы не было стерильно
  const nClutter = Math.round(occ.freeArea() / (cell * cell * 12)) + 2
  for (let i = 0, tries = 0; i < nClutter && tries < nClutter * 20; tries++) {
    const role = P.any(['debris', 'debris', 'basket', 'drink', 'sack'])
    if (!role) break
    const it = P.pick(role, (x) => Math.max(x.w, x.h) <= cell * 0.8)
    if (!it) break
    const q = { x: bb.x0 + rnd() * (bb.x1 - bb.x0), y: bb.y0 + rnd() * (bb.y1 - bb.y0) }
    const b = box(q, it, rnd() * 360)
    if (!occ.fits(b, cell * 0.1, 1)) continue
    occ.mark(b)
    put(role, it, q, b.rot)
    i++
  }
  return out
}

function centroid(poly: readonly Pt[]): Pt {
  let a = 0
  let cx = 0
  let cy = 0
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]
    const q = poly[(i + 1) % poly.length]
    const f = p.x * q.y - q.x * p.y
    a += f
    cx += (p.x + q.x) * f
    cy += (p.y + q.y) * f
  }
  if (Math.abs(a) < 1e-6) return poly[0]
  return { x: cx / (3 * a), y: cy / (3 * a) }
}

function bounds(poly: readonly Pt[]) {
  return {
    x0: Math.min(...poly.map((p) => p.x)),
    y0: Math.min(...poly.map((p) => p.y)),
    x1: Math.max(...poly.map((p) => p.x)),
    y1: Math.max(...poly.map((p) => p.y)),
  }
}

/** выпуклые углы: вершина между двумя стенами и их внутренние нормали */
function convexCorners(poly: readonly Pt[], edges: Edge[], cell: number): { p: Pt; n1: Pt; n2: Pt }[] {
  const out: { p: Pt; n1: Pt; n2: Pt }[] = []
  for (let i = 0; i < edges.length; i++) {
    const e1 = edges[i]
    const e2 = edges[(i + 1) % edges.length]
    if (len(sub(e1.b, e2.a)) > cell * 0.5) continue
    // выпуклый угол: следующая стена поворачивает внутрь помещения (во вогнутом углу Г-образной комнаты — наружу)
    if (dot(e2.u, e1.n) < 0.3) continue
    const p = e1.b
    const probe = add(p, mul(add(e1.n, e2.n), cell * 0.5))
    if (!pointInPolygon(probe, poly)) continue
    out.push({ p, n1: e1.n, n2: e2.n })
  }
  return out
}
