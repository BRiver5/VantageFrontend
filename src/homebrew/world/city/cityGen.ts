/**
 * Генератор плана города. Город хранится рецептом (зерно, размер, стены, берег, река, культура) и правками
 * мастера; план каждый раз строится заново и всегда одинаково для того же рецепта и версии генератора.
 *
 * Как строится: точки по спирали → ячейки Вороного (кварталы) → внутренние кварталы обнесены стеной,
 * в стене ворота, от ворот к площади — главные улицы, за стеной поля и слободы. Кварталы режутся на дома
 * рекурсивно, поперёк длинной стороны, с переулками.
 */
import type { CityCoast, CityEdit, CitySize, CityTrade } from '../../../api/worldCities'

export type Pt = [number, number]

/** 2 — занятия города (trades) меняют доли кварталов; у городов версии 1 план прежний */
export const CITY_GEN_VERSION = 2
/** сторона плана в условных метрах (≈ 1 единица = 1 м) */
export const CITY_SIZE = 1000

export type WardKind =
  'market' | 'temple' | 'castle' | 'merchant' | 'craft' | 'residential' | 'slum' | 'park' | 'harbour' | 'fishing' | 'farm' | 'suburb' | 'wild' | 'water'

export const WARD_LABEL: Record<WardKind, string> = {
  market: 'Рыночная площадь',
  temple: 'Храмовый квартал',
  castle: 'Цитадель',
  merchant: 'Купеческий квартал',
  craft: 'Ремесленный квартал',
  residential: 'Жилой квартал',
  slum: 'Трущобы',
  park: 'Сад',
  harbour: 'Порт',
  fishing: 'Рыбацкая слобода',
  farm: 'Поля',
  suburb: 'Слобода',
  wild: 'Пустошь',
  water: 'Вода',
}

/** какие виды мастер может выбрать квартала (вода — только от берега) */
export const WARD_CHOICES: WardKind[] = ['market', 'temple', 'castle', 'merchant', 'craft', 'residential', 'slum', 'park', 'harbour', 'suburb', 'farm', 'wild']

export interface Building {
  id: string
  poly: Pt[]
  /** снесён правкой мастера — рисуется призраком в редакторе */
  removed?: boolean
  /** главное здание квартала: храм, донжон */
  big?: boolean
}

export interface Ward {
  id: string
  kind: WardKind
  poly: Pt[]
  center: Pt
  /** внутри стен */
  inner: boolean
  name?: string
  buildings: Building[]
  /** поля: полосы пашни */
  fields?: Pt[][]
}

export interface CityPlan {
  size: number
  wards: Ward[]
  /** стена: ломаные (у берега стена не замкнута) */
  walls: Pt[][]
  towers: Pt[]
  gates: Pt[]
  /** главные улицы: от ворот к площади и дальше дорогами за город */
  streets: Pt[][]
  /** море или озеро — многоугольник */
  water: Pt[] | null
  river: Pt[] | null
  bridges: { at: Pt; dir: Pt }[]
}

export interface CityRecipe {
  seed: number
  size: CitySize
  walls?: boolean | null
  citadel?: boolean | null
  coast: CityCoast
  river?: boolean | null
  culture?: string | null
  /** версия генератора (CityData.gen); нет — 1 */
  gen?: number
  /** чем живёт город — с версии 2 больше рынков, мастерских, пристаней, полей */
  trades?: CityTrade[] | null
}

// ---------- случайность ----------

export function rng(seed: number): () => number {
  let a = seed >>> 0 || 0x9e3779b9
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---------- геометрия ----------

export function area(p: Pt[]): number {
  let s = 0
  for (let i = 0; i < p.length; i++) {
    const [x0, y0] = p[i]
    const [x1, y1] = p[(i + 1) % p.length]
    s += x0 * y1 - x1 * y0
  }
  return s / 2
}

export function centroid(p: Pt[]): Pt {
  const a = area(p)
  if (Math.abs(a) < 1e-9) {
    const n = p.length || 1
    return [p.reduce((s, q) => s + q[0], 0) / n, p.reduce((s, q) => s + q[1], 0) / n]
  }
  let cx = 0
  let cy = 0
  for (let i = 0; i < p.length; i++) {
    const [x0, y0] = p[i]
    const [x1, y1] = p[(i + 1) % p.length]
    const f = x0 * y1 - x1 * y0
    cx += (x0 + x1) * f
    cy += (y0 + y1) * f
  }
  return [cx / (6 * a), cy / (6 * a)]
}

export function inside([x, y]: Pt, poly: Pt[]): boolean {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}

/** Отрезать от выпуклого многоугольника часть, где (p − o)·n > 0 */
function clip(poly: Pt[], o: Pt, n: Pt): Pt[] {
  const out: Pt[] = []
  const side = (p: Pt) => (p[0] - o[0]) * n[0] + (p[1] - o[1]) * n[1]
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const sa = side(a)
    const sb = side(b)
    if (sa <= 0) out.push(a)
    if ((sa < 0 && sb > 0) || (sa > 0 && sb < 0)) {
      const t = sa / (sa - sb)
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
    }
  }
  return out
}

/** Выпуклый многоугольник, сжатый внутрь на d (каждая сторона сдвигается) */
export function inset(poly: Pt[], d: number): Pt[] {
  if (area(poly) < 0) poly = [...poly].reverse()
  let out = poly
  for (let i = 0; i < poly.length && out.length >= 3; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (len < 1e-6) continue
    // против часовой стрелки внутренность слева; нормаль наружу — вправо
    const n: Pt = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len]
    out = clip(out, [a[0] - n[0] * d, a[1] - n[1] * d], n)
  }
  return out.length >= 3 ? out : []
}

function voronoi(points: Pt[], S: number): Pt[][] {
  const box: Pt[] = [
    [0, 0],
    [S, 0],
    [S, S],
    [0, S],
  ]
  return points.map((p, i) => {
    let cell = box
    for (let j = 0; j < points.length && cell.length; j++) {
      if (j === i) continue
      const q = points[j]
      const dx = q[0] - p[0]
      const dy = q[1] - p[1]
      // грубый отсев: дальняя точка не режет ячейку
      if (dx * dx + dy * dy > 4 * reach(cell, p)) continue
      cell = clip(cell, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], [dx, dy])
    }
    return cell
  })
}

function reach(cell: Pt[], p: Pt): number {
  let m = 0
  for (const q of cell) m = Math.max(m, (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2)
  return m
}

/** Общие вершины соседних ячеек — один и тот же узел (для стен и улиц) */
class Nodes {
  pts: Pt[] = []
  private grid = new Map<string, number[]>()
  private eps = 0.5
  id(p: Pt): number {
    const gx = Math.floor(p[0] / this.eps)
    const gy = Math.floor(p[1] / this.eps)
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (const k of this.grid.get(`${gx + dx},${gy + dy}`) ?? []) if (Math.hypot(this.pts[k][0] - p[0], this.pts[k][1] - p[1]) <= this.eps) return k
    const k = this.pts.length
    this.pts.push(p)
    const key = `${gx},${gy}`
    this.grid.set(key, [...(this.grid.get(key) ?? []), k])
    return k
  }
}

const edgeKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`)

/** Рёбра, которые есть ровно у одного многоугольника набора, — сцеплены в ломаные */
function outline(cells: number[][], keep: (a: number, b: number) => boolean): number[][] {
  const count = new Map<string, [number, number, number]>()
  for (const c of cells)
    for (let i = 0; i < c.length; i++) {
      const a = c[i]
      const b = c[(i + 1) % c.length]
      if (a === b) continue
      const k = edgeKey(a, b)
      const e = count.get(k)
      count.set(k, e ? [e[0], e[1], e[2] + 1] : [a, b, 1])
    }
  const adj = new Map<number, number[]>()
  for (const [a, b, n] of count.values()) {
    if (n !== 1 || !keep(a, b)) continue
    adj.set(a, [...(adj.get(a) ?? []), b])
    adj.set(b, [...(adj.get(b) ?? []), a])
  }
  const used = new Set<string>()
  const chains: number[][] = []
  const walk = (start: number) => {
    const chain = [start]
    let cur = start
    for (;;) {
      const next = (adj.get(cur) ?? []).find((n) => !used.has(edgeKey(cur, n)))
      if (next === undefined) break
      used.add(edgeKey(cur, next))
      chain.push(next)
      cur = next
    }
    if (chain.length > 1) chains.push(chain)
  }
  // сначала концы незамкнутых ломаных, потом кольца
  for (const [n, list] of adj) if (list.length === 1) walk(n)
  for (const n of adj.keys()) walk(n)
  return chains.sort((a, b) => b.length - a.length)
}

/** Кратчайший путь по узлам (Дейкстра на маленьком графе) */
function path(adj: Map<number, number[]>, pts: Pt[], from: number, to: number, cost: (a: number, b: number) => number): number[] {
  const dist = new Map<number, number>([[from, 0]])
  const prev = new Map<number, number>()
  const open = new Set([from])
  while (open.size) {
    let cur = -1
    let best = Infinity
    for (const n of open) {
      const d = dist.get(n) ?? Infinity
      if (d < best) {
        best = d
        cur = n
      }
    }
    open.delete(cur)
    if (cur === to) break
    for (const n of adj.get(cur) ?? []) {
      const d = best + Math.hypot(pts[n][0] - pts[cur][0], pts[n][1] - pts[cur][1]) * cost(cur, n)
      if (d < (dist.get(n) ?? Infinity)) {
        dist.set(n, d)
        prev.set(n, cur)
        open.add(n)
      }
    }
  }
  if (!prev.has(to) && from !== to) return []
  const out = [to]
  while (out[out.length - 1] !== from) out.push(prev.get(out[out.length - 1])!)
  return out.reverse()
}

// ---------- культура ----------

/** Как культура меняет город: сады, плотность, кривизна улиц */
export interface CultureTraits {
  parks: number
  /** множитель размера домов */
  house: number
  /** доля пустырей */
  gaps: number
  /** доля трущоб у стены */
  slums: number
  craft: number
}

const TRAITS: Record<string, Partial<CultureTraits>> = {
  'settlements-elf': { parks: 0.35, house: 1.4, gaps: 0.18 },
  'settlements-elf-markov': { parks: 0.35, house: 1.4, gaps: 0.18 },
  'settlements-dwarf': { parks: 0, house: 1.1, craft: 0.45, gaps: 0.02 },
  'settlements-orc': { parks: 0, house: 0.8, gaps: 0.2, slums: 0.5 },
  'settlements-nordic': { parks: 0.02, house: 1.25, gaps: 0.12 },
  'settlements-eastern': { parks: 0.08, house: 0.85, gaps: 0.03 },
  'settlements-mediterranean': { parks: 0.06, house: 0.9, gaps: 0.04 },
  'settlements-antique': { parks: 0.08, house: 0.95, gaps: 0.04, craft: 0.3 },
  'settlements-far-east': { parks: 0.15, house: 1, gaps: 0.06 },
  'settlements-steppe': { parks: 0, house: 1.3, gaps: 0.2, slums: 0.3 },
}

export function traitsOf(culture: string | null | undefined): CultureTraits {
  return { parks: 0.05, house: 1, gaps: 0.06, slums: 0.25, craft: 0.25, ...(TRAITS[culture ?? ''] ?? {}) }
}

// ---------- город ----------

const INNER: Record<CitySize, number> = { village: 7, town: 15, city: 26, capital: 40 }
const SPACING = 36

/** Стены по умолчанию: у деревни нет, у остальных есть */
export const wallsOf = (r: Pick<CityRecipe, 'size' | 'walls'>) => r.walls ?? r.size !== 'village'
export const citadelOf = (r: Pick<CityRecipe, 'size' | 'citadel'>) => r.citadel ?? (r.size === 'capital' || r.size === 'city')

export function generateCity(recipe: CityRecipe, edits: CityEdit[] = []): CityPlan {
  const S = CITY_SIZE
  const C: Pt = [S / 2, S / 2]
  const rnd = rng(recipe.seed * 7919 + 17)
  // занятия меняют только пороги, не число бросков: тот же сид даёт тот же каркас
  const has = (t: CityTrade) => (recipe.gen ?? 1) >= 2 && !!recipe.trades?.includes(t)
  const tr0 = traitsOf(recipe.culture)
  const tr = {
    ...tr0,
    craft: tr0.craft + (has('crafts') ? 0.15 : 0) + (has('mining') ? 0.15 : 0),
    parks: tr0.parks + (has('court') ? 0.05 : 0),
  }
  const merchantUpTo = has('trade') || has('harbor') || has('court') ? 0.75 : 0.55
  const nIn = INNER[recipe.size]
  const walled = wallsOf(recipe)
  const citadel = (recipe.citadel ?? (citadelOf(recipe) || has('garrison') || has('court'))) && walled

  // 1. точки по спирали: плотно в городе, реже за стеной
  const pts: Pt[] = [C]
  const a0 = rnd() * Math.PI * 2
  for (let i = 1; ; i++) {
    const grow = i > nIn * 1.4 ? 1 + (i - nIn * 1.4) / 26 : 1
    const r = SPACING * Math.sqrt(i) * grow * (0.9 + rnd() * 0.2)
    if (r > S * 0.75) break
    const a = a0 + Math.sqrt(i) * 5 + rnd() * 0.4
    pts.push([C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r])
  }
  // 2. ячейки Вороного, дважды выровненные (Ллойд) — кварталы ровнее
  let cells = voronoi(pts, S)
  for (let it = 0; it < 2; it++) {
    for (let i = 1; i < pts.length; i++) if (cells[i].length >= 3 && i < nIn * 2) pts[i] = centroid(cells[i])
    cells = voronoi(pts, S)
  }
  const order = pts.map((_, i) => i).sort((a, b) => Math.hypot(pts[a][0] - C[0], pts[a][1] - C[1]) - Math.hypot(pts[b][0] - C[0], pts[b][1] - C[1]))

  // 3. вода: берег по стороне света; центр города всегда на суше
  const rIn = SPACING * Math.sqrt(nIn)
  let water: Pt[] | null = null
  if (recipe.coast !== 'none' && recipe.coast !== 'auto') {
    const dir: Pt = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[recipe.coast] as Pt
    const off = rIn * (0.75 + rnd() * 0.25)
    const shore: Pt[] = []
    const side: Pt = [-dir[1], dir[0]]
    const n = 24
    const ph = rnd() * 10
    for (let k = 0; k <= n; k++) {
      const t = (k / n - 0.5) * S * 1.6
      const wob = Math.sin(t / 90 + ph) * 22 + Math.sin(t / 37 + ph * 2) * 8
      shore.push([C[0] + dir[0] * (off + wob) + side[0] * t, C[1] + dir[1] * (off + wob) + side[1] * t])
    }
    const far = S * 1.5
    water = [...shore, [shore[n][0] + dir[0] * far, shore[n][1] + dir[1] * far], [shore[0][0] + dir[0] * far, shore[0][1] + dir[1] * far]]
  }
  const wet = (p: Pt) => !!water && inside(p, water)

  // 4. виды кварталов
  const nodes = new Nodes()
  const ids = cells.map((c) => c.map((p) => nodes.id(p)))
  const kind: WardKind[] = pts.map(() => 'wild')
  const innerSet = new Set<number>()
  for (const i of order) {
    if (cells[i].length < 3) continue
    if (wet(pts[i])) {
      kind[i] = 'water'
      continue
    }
    if (innerSet.size < nIn) innerSet.add(i)
  }
  const dist = (i: number) => Math.hypot(pts[i][0] - C[0], pts[i][1] - C[1])
  const innerList = [...innerSet]
  const touches = (i: number, k: WardKind) => {
    const mine = new Set(ids[i])
    return pts.some((_, j) => j !== i && kind[j] === k && ids[j].filter((n) => mine.has(n)).length >= 2)
  }
  for (const i of innerList) {
    const t = dist(i) / (rIn || 1)
    const r = rnd()
    kind[i] = t > 0.8 && r < tr.slums ? 'slum' : r < tr.parks ? 'park' : r < tr.parks + tr.craft ? 'craft' : t < merchantUpTo ? 'merchant' : 'residential'
  }
  kind[innerList[0]] = 'market'
  const temples = { village: 1, town: 1, city: 2, capital: 3 }[recipe.size] + (has('faith') ? 1 : 0)
  for (let k = 0, tries = 0; k < temples && tries < 40; tries++) {
    const i = innerList[1 + Math.floor(rnd() * (innerList.length - 1))]
    if (i !== undefined && kind[i] !== 'market' && kind[i] !== 'temple') {
      kind[i] = 'temple'
      k++
    }
  }
  for (const i of innerList)
    if (water && kind[i] !== 'market' && touches(i, 'water') && rnd() < (has('harbor') || has('fishing') ? 0.95 : 0.7)) kind[i] = 'harbour'
  if (citadel) {
    const edge = innerList.slice(Math.floor(innerList.length * 0.6)).filter((i) => kind[i] !== 'harbour')
    const i = edge[Math.floor(rnd() * edge.length)]
    if (i !== undefined) kind[i] = 'castle'
  }
  // за стеной: слободы у ворот, дальше поля, ещё дальше — пустошь
  for (const i of order) {
    if (innerSet.has(i) || kind[i] === 'water' || cells[i].length < 3) continue
    const t = dist(i) / (rIn || 1)
    kind[i] = t < 1.35 ? (rnd() < (has('farming') ? 0.3 : 0.55) ? 'suburb' : 'farm') : t < 2.6 ? (rnd() < 0.85 ? 'farm' : 'wild') : 'wild'
  }
  if (!walled) for (const i of innerList) if (kind[i] === 'slum') kind[i] = 'residential'

  // 5. правки мастера: вид и имя квартала
  const wardId = (i: number) => `w${order.indexOf(i)}`
  const byId = new Map(pts.map((_, i) => [wardId(i), i]))
  const names = new Map<string, string>()
  for (const e of edits) {
    const i = byId.get(e.target)
    if (i === undefined) continue
    if (e.op === 'ward' && (WARD_CHOICES as string[]).includes(e.value) && kind[i] !== 'water') {
      kind[i] = e.value as WardKind
      if (['market', 'temple', 'castle', 'merchant', 'craft', 'residential', 'slum', 'park', 'harbour'].includes(e.value)) innerSet.add(i)
      else innerSet.delete(i)
    }
    if (e.op === 'name') names.set(e.target, e.value)
  }

  // 6. стена по краю внутренних кварталов (у воды стены нет)
  const walls: Pt[][] = []
  const towers: Pt[] = []
  const gates: Pt[] = []
  const wetNode = (n: number) => wet(nodes.pts[n])
  const innerCells = [...innerSet].map((i) => ids[i])
  const shore = new Set<string>()
  pts.forEach((_, j) => {
    if (kind[j] === 'water') for (let k = 0; k < ids[j].length; k++) shore.add(edgeKey(ids[j][k], ids[j][(k + 1) % ids[j].length]))
  })
  const ring = outline(innerCells, (a, b) => !shore.has(edgeKey(a, b)))
  const gateNodes: number[] = []
  if (walled) {
    for (const chain of ring) {
      walls.push(chain.map((n) => nodes.pts[n]))
      for (const n of chain) towers.push(nodes.pts[n])
    }
    // ворота: узлы стены, ближе всего к равным углам
    const nGates = { village: 2, town: 3, city: 4, capital: 4 }[recipe.size]
    const onWall = [...new Set(ring.flat())]
    const g0 = rnd() * Math.PI * 2
    for (let k = 0; k < nGates && onWall.length; k++) {
      const want = g0 + (k * 2 * Math.PI) / nGates
      let best = -1
      let bd = Infinity
      for (const n of onWall) {
        const [x, y] = nodes.pts[n]
        const a = Math.atan2(y - C[1], x - C[0])
        const d = Math.abs(Math.atan2(Math.sin(a - want), Math.cos(a - want)))
        if (d < bd && !gateNodes.includes(n)) {
          bd = d
          best = n
        }
      }
      // ворота не в воду: в этом направлении берег
      if (best >= 0 && bd < Math.PI / nGates && !wetNode(best)) gateNodes.push(best)
    }
    for (const n of gateNodes) gates.push(nodes.pts[n])
  }

  // 7. главные улицы: по рёбрам кварталов от ворот к площади, от ворот — дорога наружу
  const adj = new Map<number, number[]>()
  for (const c of ids)
    for (let k = 0; k < c.length; k++) {
      const a = c[k]
      const b = c[(k + 1) % c.length]
      if (a === b) continue
      if (!(adj.get(a) ?? []).includes(b)) adj.set(a, [...(adj.get(a) ?? []), b])
      if (!(adj.get(b) ?? []).includes(a)) adj.set(b, [...(adj.get(b) ?? []), a])
    }
  const market = ids[innerList[0]]
  const plaza = market.reduce(
    (b, n) => (Math.hypot(nodes.pts[n][0] - C[0], nodes.pts[n][1] - C[1]) < Math.hypot(nodes.pts[b][0] - C[0], nodes.pts[b][1] - C[1]) ? n : b),
    market[0],
  )
  const wallEdge = new Set<string>()
  for (const ch of ring) for (let k = 1; k < ch.length; k++) wallEdge.add(edgeKey(ch[k - 1], ch[k]))
  const cost = (a: number, b: number) => (wetNode(a) || wetNode(b) ? 50 : wallEdge.has(edgeKey(a, b)) ? 8 : 1)
  const streets: Pt[][] = []
  const starts = gateNodes.length
    ? gateNodes
    : (() => {
        // без стен — дороги расходятся от площади к краю обитаемого
        const out: number[] = []
        const g0 = rnd() * Math.PI * 2
        const k = recipe.size === 'village' ? 2 : 3
        for (let j = 0; j < k; j++) {
          const want = g0 + (j * 2 * Math.PI) / k
          const p: Pt = [C[0] + Math.cos(want) * rIn * 1.1, C[1] + Math.sin(want) * rIn * 1.1]
          if (wet(p)) continue
          out.push(nodes.id(p))
        }
        return out
      })()
  for (const g of starts) {
    if (!adj.has(g)) {
      // вспомогательная точка без рёбер — привязать к ближайшему узлу
      let best = -1
      let bd = Infinity
      for (const n of adj.keys()) {
        const d = Math.hypot(nodes.pts[n][0] - nodes.pts[g][0], nodes.pts[n][1] - nodes.pts[g][1])
        if (d < bd) {
          bd = d
          best = n
        }
      }
      if (best >= 0) adj.set(g, [best])
    }
    const p = path(adj, nodes.pts, g, plaza, cost)
    if (p.length > 1) streets.push(p.map((n) => nodes.pts[n]))
    // дорога за город — прямо от центра через ворота, с изгибом, до края плана
    const [gx, gy] = nodes.pts[g]
    const d0 = Math.hypot(gx - C[0], gy - C[1]) || 1
    const ux = (gx - C[0]) / d0
    const uy = (gy - C[1]) / d0
    const road: Pt[] = [[gx, gy]]
    const bend = (rnd() - 0.5) * 0.5
    for (let k = 1; k <= 8; k++) {
      const t = k * 70
      const a = Math.atan2(uy, ux) + bend * (k / 8)
      const q: Pt = [gx + Math.cos(a) * t, gy + Math.sin(a) * t]
      if (wet(q)) break
      road.push(q)
      if (q[0] < 0 || q[1] < 0 || q[0] > S || q[1] > S) break
    }
    if (road.length > 1) streets.push(road)
  }

  // 8. река: через город, поперёк берега (к морю)
  let river: Pt[] | null = null
  const bridges: { at: Pt; dir: Pt }[] = []
  if (recipe.river) {
    const toSea: Pt = water ? ({ n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[recipe.coast as 'n'] as Pt) : [Math.cos(rnd() * 6.28), Math.sin(rnd() * 6.28)]
    const side: Pt = [-toSea[1], toSea[0]]
    const off = (rnd() - 0.5) * rIn * 0.6
    river = []
    const ph = rnd() * 10
    for (let k = -14; k <= 14; k++) {
      const t = k * 45
      const w = Math.sin(t / 110 + ph) * 30
      river.push([C[0] + toSea[0] * t + side[0] * (off + w), C[1] + toSea[1] * t + side[1] * (off + w)])
    }
    // мосты: где главные улицы пересекают реку
    for (const st of streets)
      for (let a = 1; a < st.length; a++)
        for (let b = 1; b < river.length; b++) {
          const hit = cross(st[a - 1], st[a], river[b - 1], river[b])
          if (hit && !wet(hit)) {
            const len = Math.hypot(st[a][0] - st[a - 1][0], st[a][1] - st[a - 1][1]) || 1
            bridges.push({ at: hit, dir: [(st[a][0] - st[a - 1][0]) / len, (st[a][1] - st[a - 1][1]) / len] })
          }
        }
  }
  const nearRiver = (p: Pt, d: number) => !!river && river.some((q, k) => k > 0 && segDist(p, river![k - 1], q) < d)
  const nearStreet = (p: Pt, d: number) => streets.some((st) => st.some((q, k) => k > 0 && segDist(p, st[k - 1], q) < d))

  // 9. дома: квартал режется на участки
  const removed = new Set(edits.filter((e) => e.op === 'remove').map((e) => e.target))
  const wards: Ward[] = []
  for (const i of order) {
    const poly = cells[i]
    if (poly.length < 3) continue
    const id = wardId(i)
    const k = kind[i]
    const w: Ward = { id, kind: k, poly, center: centroid(poly), inner: innerSet.has(i), buildings: [] }
    const nm = names.get(id)
    if (nm) w.name = nm
    wards.push(w)
    if (k === 'water' || k === 'wild') continue
    const wr = rng(recipe.seed * 131 + order.indexOf(i) * 977 + 5)
    const lots: Pt[][] = []
    const block = inset(poly, k === 'farm' ? 3 : 4.5)
    if (k === 'farm') {
      w.fields = []
      cut(block, 2600, 0.4, wr, w.fields, 0)
      // хутор на одном из полей
      if (wr() < 0.5 && w.fields.length) lots.push(...shrinkLot(w.fields[0], 0.25))
    } else if (k === 'market') {
      // площадь: по краю ряд лавок
      const ringIn = inset(block, 16)
      if (ringIn.length) cut(block, 140 * tr.house, 0.3, wr, lots, 0, ringIn)
    } else if (k === 'park') {
      cut(block, 900, 0.4, wr, lots, 0)
      lots.splice(0, lots.length, ...lots.filter(() => wr() < 0.15))
    } else if (k === 'temple' || k === 'castle') {
      const core = inset(block, k === 'castle' ? 10 : 14)
      if (core.length && !wet(centroid(core)) && !nearRiver(centroid(core), 30))
        w.buildings.push({ id: `${id}-0`, poly: core.map((p) => lerp(centroid(core), p, k === 'castle' ? 0.55 : 0.6)), big: true })
      cut(block, (k === 'castle' ? 260 : 160) * tr.house, 0.3, wr, lots, 0, core.length ? core : undefined)
    } else {
      const size = { merchant: 190, craft: 150, residential: 120, slum: 70, harbour: 230, suburb: 130 }[k as 'merchant'] ?? 130
      cut(block, size * tr.house, 0.35, wr, lots, 0)
    }
    const gaps = k === 'suburb' ? 0.35 + tr.gaps : tr.gaps
    let n = w.buildings.length
    for (const lot of lots) {
      const b = inset(lot, 0.9)
      if (b.length < 3 || Math.abs(area(b)) < 12) continue
      const c = centroid(b)
      if (wet(c) || nearRiver(c, 16)) continue
      // слобода — только вдоль дорог
      if (k === 'suburb' && !nearStreet(c, 45)) continue
      // дорога за стеной идёт прямо через поля — дома на ней не стоят
      if (!w.inner && nearStreet(c, 10)) continue
      if (wr() < gaps) continue
      const bid = `${id}-${n++}`
      w.buildings.push({ id: bid, poly: b, ...(removed.has(bid) ? { removed: true } : {}) })
    }
    if (w.buildings[0]?.big && removed.has(w.buildings[0].id)) w.buildings[0].removed = true
  }
  return { size: S, wards, walls, towers, gates, streets, water, river, bridges }
}

function lerp(a: Pt, b: Pt, t: number): Pt {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
}

function shrinkLot(p: Pt[], t: number): Pt[][] {
  const c = centroid(p)
  return [p.map((q) => lerp(c, q, t))]
}

/** Резать выпуклый участок поперёк длинной стороны, пока не станет меньше minArea; hole — не застраивать */
function cut(poly: Pt[], minArea: number, jitter: number, r: () => number, out: Pt[][], depth: number, hole?: Pt[]): void {
  if (poly.length < 3) return
  const a = Math.abs(area(poly))
  if (a < minArea * (0.6 + r() * 0.8) || depth > 9) {
    if (!hole || !inside(centroid(poly), hole)) out.push(poly)
    return
  }
  let li = 0
  let ll = 0
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]
    const q = poly[(i + 1) % poly.length]
    const l = Math.hypot(q[0] - p[0], q[1] - p[1])
    if (l > ll) {
      ll = l
      li = i
    }
  }
  const p = poly[li]
  const q = poly[(li + 1) % poly.length]
  const t = 0.5 + (r() - 0.5) * jitter
  const m: Pt = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
  const d: Pt = [(q[0] - p[0]) / ll, (q[1] - p[1]) / ll]
  // небольшой перекос разреза — кварталы живее
  const sk = (r() - 0.5) * 0.25
  const n: Pt = [d[0] + -d[1] * sk, d[1] + d[0] * sk]
  cut(clip(poly, m, n), minArea, jitter, r, out, depth + 1, hole)
  cut(clip(poly, m, [-n[0], -n[1]]), minArea, jitter, r, out, depth + 1, hole)
}

export function segDist([px, py]: Pt, [ax, ay]: Pt, [bx, by]: Pt): number {
  const dx = bx - ax
  const dy = by - ay
  const l = dx * dx + dy * dy
  const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0
  return Math.hypot(px - ax - t * dx, py - ay - t * dy)
}

function cross(p: Pt, q: Pt, u: Pt, v: Pt): Pt | null {
  const rx = q[0] - p[0]
  const ry = q[1] - p[1]
  const sx = v[0] - u[0]
  const sy = v[1] - u[1]
  const den = rx * sy - ry * sx
  if (Math.abs(den) < 1e-9) return null
  const t = ((u[0] - p[0]) * sy - (u[1] - p[1]) * sx) / den
  const s = ((u[0] - p[0]) * ry - (u[1] - p[1]) * rx) / den
  return t >= 0 && t <= 1 && s >= 0 && s <= 1 ? [p[0] + t * rx, p[1] + t * ry] : null
}

/** Что под точкой: дом, иначе квартал */
export function cityHit(plan: CityPlan, p: Pt): { ward: Ward; building: Building | null } | null {
  for (const w of plan.wards) {
    if (!inside(p, w.poly)) continue
    for (const b of w.buildings) if (inside(p, b.poly)) return { ward: w, building: b }
    return { ward: w, building: null }
  }
  return null
}
