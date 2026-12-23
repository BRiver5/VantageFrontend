/**
 * Заселить мир: города там, где жить удобно (вода, ровно, не высоко, не пустыня и не болото), столицы —
 * в лучших местах и подальше друг от друга, остальные — выборкой с расстоянием (как Пуассон). Дороги —
 * остовное дерево между городами плюс короткие связи, каждая проложена A* по местности; уже построенная
 * дорога дешевле, поэтому пути сливаются в тракты. Подписи — хребтам вдоль оси гор, морям и озёрам —
 * в самой дальней от берега точке, лесам и пустыням — в глубине, королевствам — посреди земель столицы.
 * Всё на уменьшенной сетке (до 320 клеток в ширину): сотни миллисекунд, а не секунды.
 */
import { rng } from './noise'
import { simplify } from './hydrology'
import { expand, realmKinds, type KindFields, type RealmKind } from './cultures'
import { pickMeaning, type MeaningFields, type PlaceMeaning } from './placeMeaning'

export type PlaceKind = 'capital' | 'city' | 'town' | 'port' | 'castle' | 'ruin'
export type LabelWhat = 'range' | 'sea' | 'lake' | 'forest' | 'desert' | 'swamp' | 'kingdom'

export interface Place {
  /** доли карты */
  x: number
  y: number
  kind: PlaceKind
  /** номер столицы, к землям которой относится (−1 — ничьи) */
  realm: number
  /** смысл говорящего названия (placeMeaning.ts); нет — обычное звучание культуры */
  meaning?: PlaceMeaning
}

export interface AutoLabel {
  x: number
  y: number
  what: LabelWhat
  /** наклон, градусы */
  angle: number
  /** изгиб дугой (как у подписи): хребет-подкова — подпись по его кривой */
  curve?: number
  size: number
  realm: number
  /** ширина земель королевства, доля ширины карты: название должно в них поместиться */
  span?: number
}

export interface Settled {
  places: Place[]
  roads: [number, number][][]
  /** границы королевств (и с ничьей землёй): линии в долях карты */
  borders: [number, number][][]
  labels: AutoLabel[]
  /** тип народа королевства k (по месту столицы) */
  kinds: RealmKind[]
  /** королевство k: его столица — opts.existing[heads[k]] или новая (−1) */
  heads: number[]
}

export interface SettleOpts {
  seed: number
  towns?: boolean
  roads?: boolean
  labels?: boolean
  /** реки карты: точки в долях */
  rivers?: [number, number][][]
  /** метки, что уже стоят: новые города их сторонятся, дороги их связывают */
  existing?: { x: number; y: number; kind: PlaceKind }[]
  /** густота поселений: 1 — обычно, 0.3 — редкие, 2.5 — плотно */
  density?: number
  /** сколько королевств; 0 или нет — по размеру суши */
  realms?: number
  /** какие места ставить (по умолчанию все) */
  kinds?: Partial<Record<SettleKind, boolean>>
  /** где заселять: маска размера w×h, 1 — здесь; нет или пустая — по всей карте */
  area?: Uint8Array | null
}

export type SettleKind = 'capital' | 'town' | 'castle' | 'ruin'

/** Область заселения на сетке: клетка в области, если в ней закрашен центр; null — область не задана */
export function areaGrid(area: Uint8Array | null | undefined, w: number, h: number, gw: number, gh: number): Uint8Array | null {
  if (!area || area.length !== w * h) return null
  const out = new Uint8Array(gw * gh)
  let any = false
  for (let y = 0; y < gh; y++) {
    const my = Math.min(h - 1, Math.floor(((y + 0.5) * h) / gh))
    for (let x = 0; x < gw; x++) {
      const mx = Math.min(w - 1, Math.floor(((x + 0.5) * w) / gw))
      if (area[my * w + mx]) {
        out[y * gw + x] = 1
        any = true
      }
    }
  }
  return any ? out : null
}

const smooth = (e0: number, e1: number, v: number) => {
  const k = Math.min(1, Math.max(0, (v - e0) / (e1 - e0)))
  return k * k * (3 - 2 * k)
}

const N4 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const
const N8 = [...N4, [1, 1], [1, -1], [-1, 1], [-1, -1]] as const

/** Сетка: высоты и маски средним по клеткам */
export interface Grid {
  w: number
  h: number
  z: Float32Array
  mountain: Float32Array
  forest: Float32Array
  desert: Float32Array
  snow: Float32Array
  swamp: Float32Array
  /** середина суши внутри клетки, в пикселях исходной карты (чтобы город у берега не встал в воду) */
  lx: Float32Array
  ly: Float32Array
  lc: Float32Array
}

export const SETTLE_MAX_W = 320

export function grid(z: Float32Array, A: Uint8ClampedArray, B: Uint8ClampedArray, w: number, h: number): Grid {
  const gw = Math.min(w, SETTLE_MAX_W)
  const gh = Math.max(1, Math.round((h * gw) / w))
  const n = gw * gh
  const g: Grid = {
    w: gw,
    h: gh,
    z: new Float32Array(n),
    mountain: new Float32Array(n),
    forest: new Float32Array(n),
    desert: new Float32Array(n),
    snow: new Float32Array(n),
    swamp: new Float32Array(n),
    lx: new Float32Array(n),
    ly: new Float32Array(n),
    lc: new Float32Array(n),
  }
  const cnt = new Float32Array(n)
  for (let y = 0; y < h; y++) {
    const gy = Math.min(gh - 1, Math.floor((y * gh) / h))
    for (let x = 0; x < w; x++) {
      const gx = Math.min(gw - 1, Math.floor((x * gw) / w))
      const j = gy * gw + gx
      const i = y * w + x
      g.z[j] += z[i]
      g.mountain[j] += A[i * 4 + 1]
      g.forest[j] += A[i * 4 + 2]
      g.desert[j] += B[i * 4]
      g.snow[j] += B[i * 4 + 1]
      g.swamp[j] += B[i * 4 + 2]
      cnt[j]++
      if (z[i] > 0) {
        g.lx[j] += x + 0.5
        g.ly[j] += y + 0.5
        g.lc[j]++
      }
    }
  }
  for (let j = 0; j < n; j++) {
    const c = cnt[j] || 1
    g.z[j] /= c
    g.mountain[j] /= c * 255
    g.forest[j] /= c * 255
    g.desert[j] /= c * 255
    g.snow[j] /= c * 255
    g.swamp[j] /= c * 255
  }
  return g
}

/** Вода сетки: озеро — связная вода, что не касается края карты и меньше 3% карты; остальное — море */
function water(g: Grid): { lake: Uint8Array } {
  const n = g.w * g.h
  const wc = components(g.w, g.h, (i) => g.z[i] <= 0)
  const edge = new Set<number>()
  for (let x = 0; x < g.w; x++) {
    edge.add(wc.id[x])
    edge.add(wc.id[(g.h - 1) * g.w + x])
  }
  for (let y = 0; y < g.h; y++) {
    edge.add(wc.id[y * g.w])
    edge.add(wc.id[y * g.w + g.w - 1])
  }
  const lake = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    const k = wc.id[i]
    if (k >= 0 && !edge.has(k) && wc.sizes[k] < n * 0.03) lake[i] = 1
  }
  return { lake }
}

/** Расстояние (в клетках, по 4 соседям) до отмеченных клеток внутри allowed */
function bfs(w: number, h: number, seeds: (i: number) => boolean, allowed: (i: number) => boolean = () => true): Float32Array {
  const n = w * h
  const d = new Float32Array(n).fill(Infinity)
  const q = new Int32Array(n)
  let qh = 0
  let qt = 0
  for (let i = 0; i < n; i++)
    if (seeds(i)) {
      d[i] = 0
      q[qt++] = i
    }
  while (qh < qt) {
    const c = q[qh++]
    const cx = c % w
    const cy = (c - cx) / w
    for (const [ox, oy] of N4) {
      const x = cx + ox
      const y = cy + oy
      if (x < 0 || y < 0 || x >= w || y >= h) continue
      const j = y * w + x
      if (d[j] !== Infinity || !allowed(j)) continue
      d[j] = d[c] + 1
      q[qt++] = j
    }
  }
  return d
}

/** Связные области (4 соседа) клеток, где mask истинна: номер области или −1 */
function components(w: number, h: number, mask: (i: number) => boolean): { id: Int32Array; sizes: number[] } {
  const n = w * h
  const id = new Int32Array(n).fill(-1)
  const sizes: number[] = []
  const stack: number[] = []
  for (let i = 0; i < n; i++) {
    if (id[i] >= 0 || !mask(i)) continue
    const k = sizes.length
    let size = 0
    id[i] = k
    stack.push(i)
    while (stack.length) {
      const c = stack.pop()!
      size++
      const cx = c % w
      const cy = (c - cx) / w
      for (const [ox, oy] of N4) {
        const x = cx + ox
        const y = cy + oy
        if (x < 0 || y < 0 || x >= w || y >= h) continue
        const j = y * w + x
        if (id[j] < 0 && mask(j)) {
          id[j] = k
          stack.push(j)
        }
      }
    }
    sizes.push(size)
  }
  return { id, sizes }
}

/** Клетки рек (и любых ломаных в долях) — растром на сетку */
export function rasterRivers(rivers: [number, number][][], w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h)
  for (const r of rivers) {
    for (let k = 1; k < r.length; k++) {
      const [ax, ay] = [r[k - 1][0] * w, r[k - 1][1] * h]
      const [bx, by] = [r[k][0] * w, r[k][1] * h]
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 2))
      for (let s = 0; s <= steps; s++) {
        const x = Math.floor(ax + ((bx - ax) * s) / steps)
        const y = Math.floor(ay + ((by - ay) * s) / steps)
        if (x >= 0 && y >= 0 && x < w && y < h) out[y * w + x] = 1
      }
    }
  }
  return out
}

/** Мини-куча для A* */
class MinHeap {
  k: number[] = []
  v: number[] = []
  get size() {
    return this.k.length
  }
  push(key: number, val: number) {
    const { k, v } = this
    let i = k.length
    k.push(key)
    v.push(val)
    while (i > 0) {
      const p = (i - 1) >> 1
      if (k[p] <= key) break
      k[i] = k[p]
      v[i] = v[p]
      i = p
    }
    k[i] = key
    v[i] = val
  }
  pop(): number {
    const { k, v } = this
    const top = v[0]
    const lk = k.pop()!
    const lv = v.pop()!
    if (k.length) {
      let i = 0
      for (;;) {
        let c = 2 * i + 1
        if (c >= k.length) break
        if (c + 1 < k.length && k[c + 1] < k[c]) c++
        if (k[c] >= lk) break
        k[i] = k[c]
        v[i] = v[c]
        i = c
      }
      k[i] = lk
      v[i] = lv
    }
    return top
  }
}

/** Путь A* по 8 соседям: cost — цена входа в клетку (Infinity — нельзя), minCost — для оценки */
export function astar(w: number, h: number, cost: (i: number) => number, from: number, to: number, minCost: number): number[] | null {
  const n = w * h
  const g = new Float32Array(n).fill(Infinity)
  const prev = new Int32Array(n).fill(-1)
  const done = new Uint8Array(n)
  const tx = to % w
  const ty = (to - tx) / w
  const heur = (i: number) => {
    const x = i % w
    const y = (i - x) / w
    const dx = Math.abs(x - tx)
    const dy = Math.abs(y - ty)
    return (Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy)) * minCost
  }
  const open = new MinHeap()
  g[from] = 0
  open.push(heur(from), from)
  while (open.size) {
    const c = open.pop()
    if (c === to) break
    if (done[c]) continue
    done[c] = 1
    const cx = c % w
    const cy = (c - cx) / w
    for (const [ox, oy] of N8) {
      const x = cx + ox
      const y = cy + oy
      if (x < 0 || y < 0 || x >= w || y >= h) continue
      const j = y * w + x
      if (done[j]) continue
      const cj = cost(j)
      if (cj === Infinity) continue
      const ng = g[c] + cj * (ox && oy ? Math.SQRT2 : 1)
      if (ng < g[j]) {
        g[j] = ng
        prev[j] = c
        open.push(ng + heur(j), j)
      }
    }
  }
  if (g[to] === Infinity) return null
  const path: number[] = []
  for (let c = to; c !== -1; c = prev[c]) path.push(c)
  return path.reverse()
}

/**
 * Изгиб подписи хребта: в системе его оси (u — вдоль, v — поперёк, вниз по подписи) подгоняем параболу
 * v = a·u²; концы ниже середины (a > 0) — подпись дугой вверх, как и у ручки изгиба. Почти прямой хребет — 0.
 */
export function rangeCurve(id: Int32Array | number[], k: number, w: number, n: number, cx: number, cy: number, angDeg: number, len: number): number {
  const t = (angDeg * Math.PI) / 180
  const ux = Math.cos(t)
  const uy = Math.sin(t)
  let m = 0
  let su2 = 0
  for (let i = 0; i < n; i++) {
    if (id[i] !== k) continue
    const du = ((i % w) - cx) * ux + (Math.floor(i / w) - cy) * uy
    su2 += du * du
    m++
  }
  if (m < 3) return 0
  const mu2 = su2 / m
  let num = 0
  let den = 0
  for (let i = 0; i < n; i++) {
    if (id[i] !== k) continue
    const dx = (i % w) - cx
    const dy = Math.floor(i / w) - cy
    const du = dx * ux + dy * uy
    const dv = -dx * uy + dy * ux
    const q = du * du - mu2
    num += q * dv
    den += q * q
  }
  if (den <= 0) return 0
  // дуга с хордой c и кривизной 2a: угол дуги ≈ 2a·c; ручка изгиба: угол = |curve|·1.8
  const curve = Math.max(-0.6, Math.min(0.6, (2 * (num / den) * len * 0.8) / 1.8))
  return Math.abs(curve) < 0.06 ? 0 : Math.round(curve * 100) / 100
}

export function settle(z: Float32Array, A: Uint8ClampedArray, B: Uint8ClampedArray, w: number, h: number, opts: SettleOpts): Settled {
  const g = grid(z, A, B, w, h)
  const { w: gw, h: gh } = g
  const n = gw * gh
  const r = rng(opts.seed * 7 + 11)
  const land = (i: number) => g.z[i] > 0
  const { id: island, sizes: islandSize } = components(gw, gh, land)
  const allowed = areaGrid(opts.area, w, h, gw, gh)
  const inArea = (i: number) => !allowed || allowed[i] === 1
  const cellAt = (x: number, y: number) => Math.min(gh - 1, Math.max(0, Math.floor(y * gh))) * gw + Math.min(gw - 1, Math.max(0, Math.floor(x * gw)))
  let L = 0
  for (let i = 0; i < n; i++) if (land(i) && inArea(i)) L++
  const out: Settled = { places: [], roads: [], borders: [], labels: [], heads: [], kinds: [] }
  if (!L) return out
  const density = Math.min(3, Math.max(0.2, opts.density ?? 1))
  const want = { capital: true, town: true, castle: true, ruin: true, ...opts.kinds }
  const river = rasterRivers(opts.rivers ?? [], gw, gh)
  const dRiver = bfs(gw, gh, (i) => !!river[i])
  const dSea = bfs(gw, gh, (i) => g.z[i] <= 0)

  // удобство жизни
  const suit = new Float32Array(n)
  for (let y = 1; y < gh - 1; y++) {
    for (let x = 1; x < gw - 1; x++) {
      const i = y * gw + x
      if (!land(i)) continue
      let slope = 0
      for (const [ox, oy] of N4) slope = Math.max(slope, Math.abs(g.z[i] - g.z[i + oy * gw + ox]))
      const water = 1 + 1.3 * Math.exp(-dRiver[i] / 2) + 0.9 * Math.exp(-dSea[i] / 1.5)
      const nearWater = dRiver[i] <= 2 || dSea[i] <= 2
      const desert = g.desert[i] * (nearWater ? 0.3 : 0.8)
      suit[i] =
        water *
        Math.exp(-slope / 220) *
        (1 - 0.9 * smooth(600, 2000, g.z[i])) *
        (1 - desert) *
        (1 - 0.9 * g.snow[i]) *
        (1 - 0.7 * g.swamp[i]) *
        (1 - 0.35 * g.forest[i]) *
        (1 - 0.8 * g.mountain[i]) *
        (0.7 + 0.6 * r())
    }
  }
  const order = Array.from({ length: n }, (_, i) => i)
    .filter((i) => suit[i] > 0.05 && inArea(i))
    .sort((a, b) => suit[b] - suit[a])
  const frac = L / n
  const nCap = opts.realms && opts.realms > 0 ? Math.min(8, Math.round(opts.realms)) : Math.max(1, Math.min(6, Math.round(frac * 10)))
  const nTown = Math.max(1, Math.round(Math.max(4, Math.min(26, frac * 55)) * density))
  const dCap = 0.55 * Math.sqrt(L / nCap)
  const dTown = 0.42 * Math.sqrt(L / (nTown + nCap))
  const cells: { i: number; kind: PlaceKind; realm: number; old?: boolean; e?: number }[] = []
  ;(opts.existing ?? []).forEach((e, k) => {
    const i = cellAt(e.x, e.y)
    if (land(i) && inArea(i)) cells.push({ i, kind: e.kind, realm: -1, old: true, e: k })
  })
  const far = (i: number, d: number, list = cells) => list.every((c) => Math.hypot((c.i % gw) - (i % gw), Math.floor(c.i / gw) - Math.floor(i / gw)) >= d)

  // стоящие столицы — королевства 0…; новые столицы — следом (и без «Города», чтобы подписи королевств знали своё)
  const caps: typeof cells = cells.filter((c) => c.kind === 'capital')
  caps.forEach((c, k) => (c.realm = k))
  if (opts.towns !== false) {
    for (const i of want.capital ? order : []) {
      if (caps.length >= nCap) break
      if (islandSize[island[i]] < L * 0.03) continue
      if (far(i, dCap, caps) && far(i, dTown)) {
        const c = { i, kind: 'capital' as const, realm: caps.length }
        caps.push(c)
        cells.push(c)
      }
    }
    let towns = 0
    for (const i of want.town ? order : []) {
      if (towns >= nTown) break
      if (!far(i, dTown)) continue
      cells.push({ i, kind: dSea[i] <= 3 ? 'port' : 'town', realm: -1 })
      towns++
    }
    // крупнейшие из городков — города
    const ts = cells.filter((c) => c.kind === 'town' && !c.old).sort((a, b) => suit[b.i] - suit[a.i])
    for (const c of ts.slice(0, Math.ceil(ts.length / 3))) c.kind = 'city'
    // крепости — в предгорьях, руины — где жить уже неудобно
    const castleAt = order.filter((i) => g.z[i] > 350 && g.z[i] < 1700 && g.mountain[i] < 0.5 && g.mountain[i] + (g.z[i] > 900 ? 0.3 : 0) > 0.15)
    let castles = 0
    for (const i of want.castle ? castleAt : []) {
      if (castles >= Math.round((nCap + 1) * Math.sqrt(density))) break
      if (!far(i, dTown * 0.8)) continue
      cells.push({ i, kind: 'castle', realm: -1 })
      castles++
    }
    const poor = Array.from({ length: n }, (_, i) => i).filter((i) => land(i) && inArea(i) && suit[i] > 0 && suit[i] < 0.5)
    const nRuin = want.ruin ? Math.round(2 * density) : 0
    for (let k = 0, tries = 0; k < nRuin && tries < 60 && poor.length; tries++) {
      const i = poor[Math.floor(r() * poor.length)]
      if (!far(i, dTown * 0.8)) continue
      cells.push({ i, kind: 'ruin', realm: -1 })
      k++
    }
  }

  // народы: тип по месту столицы, земли — расширением с ценой по местности (cultures.ts)
  const seaMask = water(g)
  const kf: KindFields = { g, dSea, dRiver, lake: seaMask.lake }
  let own: Int16Array | null = null
  if (caps.length) {
    // сперва земли без народов — по ним тип народа; потом земли заново, уже с его привычками
    // чем меньше, тем скромнее королевства: между ними остаются ничьи земли
    const reach = 1.8 * Math.sqrt(L / caps.length)
    const first = expand(
      kf,
      caps.map((c) => ({ i: c.i, kind: 'generic' as const })),
      reach,
    )
    out.kinds = realmKinds(kf, first, caps.length)
    own = expand(
      kf,
      caps.map((c, k) => ({ i: c.i, kind: out.kinds[k] })),
      reach,
    )
  }
  for (const c of cells) if (c.kind !== 'capital') c.realm = own && own[c.i] >= 0 ? caps[own[c.i]].realm : -1
  out.heads = caps.map((c) => (c.old ? (c.e ?? -1) : -1))
  if (opts.towns !== false && own) out.borders = borders(g, own, inArea)
  if (opts.roads !== false && cells.length > 1) out.roads = roads(g, cells, island, river)
  if (opts.towns !== false) {
    // смыслы названий — своим потоком случая: расстановка от них не зависит
    const mf: MeaningFields = { g, river, dRiver, dSea, lake: seaMask.lake, roads: out.roads.map((p) => p.map(([x, y]) => [x * gw, y * gh])) }
    const mr = rng(opts.seed * 13 + 5)
    out.places = cells
      .filter((c) => !c.old)
      .map((c) => {
        const k = c.i
        const x = g.lc[k] ? g.lx[k] / g.lc[k] / w : ((k % gw) + 0.5) / gw
        const y = g.lc[k] ? g.ly[k] / g.lc[k] / h : (Math.floor(k / gw) + 0.5) / gh
        const meaning = pickMeaning(mf, c.i, c.kind, mr)
        return { x: Math.round(x * 10000) / 10000, y: Math.round(y * 10000) / 10000, kind: c.kind, realm: c.realm, ...(meaning ? { meaning } : {}) }
      })
  }
  if (opts.labels !== false) out.labels = labels(g, island, cells, r, inArea, own).filter((l) => l.what === 'kingdom' || inArea(cellAt(l.x, l.y)))
  return out
}

/** Дороги между городами (не к руинам): остовное дерево и короткие связи, A* по местности, слияние в тракты */
/**
 * Границы по землям королевств: рёбра клеток суши с разными хозяевами (ничья земля — тоже хозяин),
 * сшитые в линии от развилки до развилки и сглаженные. По берегу границ нет.
 */
export function borders(g: Grid, own: Int16Array, inArea: (i: number) => boolean = () => true): [number, number][][] {
  const { w, h } = g
  const W1 = w + 1
  const ok = (i: number) => g.z[i] > 0 && inArea(i)
  const adj = new Map<number, number[]>()
  const link = (a: number, b: number) => {
    adj.set(a, [...(adj.get(a) ?? []), b])
    adj.set(b, [...(adj.get(b) ?? []), a])
  }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (!ok(i)) continue
      const a = own[i]
      if (x + 1 < w && ok(i + 1) && own[i + 1] !== a && (a >= 0 || own[i + 1] >= 0)) link(y * W1 + x + 1, (y + 1) * W1 + x + 1)
      if (y + 1 < h && ok(i + w) && own[i + w] !== a && (a >= 0 || own[i + w] >= 0)) link((y + 1) * W1 + x, (y + 1) * W1 + x + 1)
    }
  const used = new Set<string>()
  const key = (a: number, b: number) => (a < b ? `${a}:${b}` : `${b}:${a}`)
  const walk = (start: number, next: number): number[] => {
    const path = [start]
    let prev = start
    let cur = next
    used.add(key(start, next))
    for (;;) {
      path.push(cur)
      const nb = adj.get(cur)!
      if (nb.length !== 2 || cur === start) break
      const nx = nb[0] === prev ? nb[1] : nb[0]
      if (used.has(key(cur, nx))) break
      used.add(key(cur, nx))
      prev = cur
      cur = nx
    }
    return path
  }
  const chains: number[][] = []
  // сперва от развилок и концов, потом замкнутые кольца
  for (const pass of [true, false])
    for (const [c, nb] of adj) {
      if (pass && nb.length === 2) continue
      for (const n of nb) if (!used.has(key(c, n))) chains.push(walk(c, n))
    }
  const out: [number, number][][] = []
  for (const ch of chains) {
    if (ch.length < 7) continue
    let pts = simplify(
      ch.map((c): [number, number] => [c % W1, Math.floor(c / W1)]),
      0.7,
    )
    pts = chaikin(chaikin(pts))
    out.push(pts.map(([x, y]) => [Math.round((x / w) * 10000) / 10000, Math.round((y / h) * 10000) / 10000]))
  }
  return out
}

/** Сглаживание ломаной срезом углов; концы на месте (там граница сходится с другими) */
function chaikin(p: [number, number][]): [number, number][] {
  if (p.length < 3) return p
  const closed = p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1]
  const out: [number, number][] = closed ? [] : [p[0]]
  for (let i = 0; i + 1 < p.length; i++) {
    const [ax, ay] = p[i]
    const [bx, by] = p[i + 1]
    out.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75])
  }
  if (closed) out.push(out[0])
  else out.push(p[p.length - 1])
  return out
}

function roads(g: Grid, cells: { i: number; kind: PlaceKind }[], island: Int32Array, river: Uint8Array): [number, number][][] {
  const { w, h } = g
  const nodes = cells.filter((c) => c.kind !== 'ruin')
  const xy = (i: number) => [i % w, Math.floor(i / w)] as const
  const dist = (a: number, b: number) => {
    const [ax, ay] = xy(a)
    const [bx, by] = xy(b)
    return Math.hypot(ax - bx, ay - by)
  }
  // рёбра: дерево Краскала по прямым расстояниям внутри острова + до двух ближайших соседей
  const all: [number, number, number][] = []
  for (let a = 0; a < nodes.length; a++)
    for (let b = a + 1; b < nodes.length; b++) if (island[nodes[a].i] === island[nodes[b].i]) all.push([dist(nodes[a].i, nodes[b].i), a, b])
  all.sort((p, q) => p[0] - q[0])
  const parent = nodes.map((_, i) => i)
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])))
  const edges = new Map<string, [number, number, number]>()
  for (const e of all) {
    const ra = find(e[1])
    const rb = find(e[2])
    if (ra !== rb) {
      parent[ra] = rb
      edges.set(`${e[1]}-${e[2]}`, e)
    }
  }
  const mst = [...edges.values()]
  const avg = mst.length ? mst.reduce((s, e) => s + e[0], 0) / mst.length : 0
  for (let a = 0; a < nodes.length; a++) {
    const near = all.filter((e) => e[1] === a || e[2] === a).slice(0, 2)
    for (const e of near) if (e[0] < avg * 1.6) edges.set(`${e[1]}-${e[2]}`, e)
  }
  const road = new Uint8Array(w * h)
  const base = (i: number) => {
    if (g.z[i] <= 0) return Infinity
    let slope = 0
    const x = i % w
    const y = (i - x) / w
    for (const [ox, oy] of N4) {
      const xx = x + ox
      const yy = y + oy
      if (xx >= 0 && yy >= 0 && xx < w && yy < h) slope = Math.max(slope, Math.abs(g.z[i] - g.z[yy * w + xx]))
    }
    return 1 + slope / 80 + 4 * g.mountain[i] + 1.2 * g.forest[i] + 3 * g.swamp[i] + g.desert[i] + 4 * g.snow[i] + (river[i] ? 6 : 0)
  }
  const costs = new Float32Array(w * h)
  for (let i = 0; i < costs.length; i++) costs[i] = base(i)
  const cost = (i: number) => (road[i] ? costs[i] * 0.3 : costs[i])
  const out: [number, number][][] = []
  for (const [, a, b] of [...edges.values()].sort((p, q) => p[0] - q[0])) {
    const path = astar(w, h, cost, nodes[a].i, nodes[b].i, 0.3)
    if (!path || path.length < 2) continue
    // где путь выходит на готовую дорогу, рисуем только съезды: начало до развилки и конец от развилки
    let first = -1
    let last = -1
    for (let k = 1; k < path.length - 1; k++)
      if (road[path[k]]) {
        if (first < 0) first = k
        last = k
      }
    const parts = first < 0 ? [path] : [path.slice(0, first + 1), path.slice(last)]
    for (const p of path) road[p] = 1
    for (const part of parts) {
      if (part.length < 2) continue
      const pts = simplify(
        part.map((c): [number, number] => [(c % w) + 0.5, Math.floor(c / w) + 0.5]),
        0.6,
      )
      out.push(pts.map(([x, y]) => [Math.round((x / w) * 10000) / 10000, Math.round((y / h) * 10000) / 10000]))
    }
  }
  return out
}

/** Подписи: хребты, моря и озёра, леса, пустыни, болота, королевства */
function labels(
  g: Grid,
  island: Int32Array,
  cells: { i: number; kind: PlaceKind; realm: number }[],
  r: () => number,
  inArea: (i: number) => boolean = () => true,
  own: Int16Array | null = null,
): AutoLabel[] {
  const { w, h } = g
  const n = w * h
  const out: AutoLabel[] = []
  const at = (i: number) => ({ x: ((i % w) + 0.5) / w, y: (Math.floor(i / w) + 0.5) / h })
  let L = 0
  for (let i = 0; i < n; i++) if (g.z[i] > 0) L++

  // хребты: связные горы, подпись вдоль главной оси
  const mt = components(w, h, (i) => g.mountain[i] > 0.5 && g.z[i] > 0)
  const ranges = mt.sizes
    .map((s, k) => ({ s, k }))
    .filter((c) => c.s >= Math.max(10, L * 0.008))
    .sort((a, b) => b.s - a.s)
    .slice(0, 5)
  for (const { k } of ranges) {
    let sx = 0
    let sy = 0
    let m = 0
    for (let i = 0; i < n; i++)
      if (mt.id[i] === k) {
        sx += i % w
        sy += Math.floor(i / w)
        m++
      }
    const cx = sx / m
    const cy = sy / m
    let xx = 0
    let yy = 0
    let xy = 0
    let best = -1
    let bd = Infinity
    for (let i = 0; i < n; i++) {
      if (mt.id[i] !== k) continue
      const dx = (i % w) - cx
      const dy = Math.floor(i / w) - cy
      xx += dx * dx
      yy += dy * dy
      xy += dx * dy
      const d = dx * dx + dy * dy
      if (d < bd) {
        bd = d
        best = i
      }
    }
    let ang = (0.5 * Math.atan2(2 * xy, xx - yy) * 180) / Math.PI
    if (ang > 90) ang -= 180
    if (ang < -90) ang += 180
    const len = 4 * Math.sqrt(Math.max(xx, yy) / m)
    out.push({
      ...at(best),
      what: 'range',
      angle: Math.round(Math.max(-50, Math.min(50, ang))),
      curve: rangeCurve(mt.id, k, w, n, cx, cy, ang, len),
      size: Math.min(1.4, Math.max(0.7, len / (w * 0.35))),
      realm: -1,
    })
  }

  // вода: моря касаются края карты, озёра — нет; подпись в самой дальней от суши точке
  const water = components(w, h, (i) => g.z[i] <= 0)
  const dLand = bfs(w, h, (i) => g.z[i] > 0)
  const edge = new Set<number>()
  for (let x = 0; x < w; x++) {
    edge.add(water.id[x])
    edge.add(water.id[(h - 1) * w + x])
  }
  for (let y = 0; y < h; y++) {
    edge.add(water.id[y * w])
    edge.add(water.id[y * w + w - 1])
  }
  const seaSpots: number[] = []
  // подальше и от суши, и от края карты — иначе подпись уедет за край
  const room = (i: number) => Math.min(dLand[i], (i % w) * 0.6, (w - 1 - (i % w)) * 0.6, Math.floor(i / w), h - 1 - Math.floor(i / w))
  const byDist = Array.from({ length: n }, (_, i) => i)
    .filter((i) => water.id[i] >= 0)
    .sort((a, b) => room(b) - room(a))
  for (const i of byDist) {
    if (seaSpots.length >= 3 || room(i) < 4) break
    if (!edge.has(water.id[i]) || dLand[i] === Infinity) continue
    if (seaSpots.every((j) => Math.hypot((j % w) - (i % w), Math.floor(j / w) - Math.floor(i / w)) > w * 0.3)) seaSpots.push(i)
  }
  for (const i of seaSpots) out.push({ ...at(i), what: 'sea', angle: 0, size: 1.2, realm: -1 })
  const lakes = water.sizes
    .map((s, k) => ({ s, k }))
    .filter((c) => !edge.has(c.k) && c.s >= Math.max(12, n * 0.0008))
    .sort((a, b) => b.s - a.s)
    .slice(0, 3)
  for (const { k } of lakes) {
    let best = -1
    for (let i = 0; i < n; i++) if (water.id[i] === k && (best < 0 || dLand[i] > dLand[best])) best = i
    out.push({ ...at(best), what: 'lake', angle: 0, size: 0.7, realm: -1 })
  }

  // леса, пустыни, болота: крупные пятна, подпись в глубине пятна
  const patch = (field: Float32Array, what: LabelWhat, minFrac: number, max: number, size: number) => {
    const c = components(w, h, (i) => field[i] > 0.5 && g.z[i] > 0)
    const big = c.sizes
      .map((s, k) => ({ s, k }))
      .filter((p) => p.s >= Math.max(10, L * minFrac))
      .sort((a, b) => b.s - a.s)
      .slice(0, max)
    for (const { k } of big) {
      const inside = bfs(
        w,
        h,
        (i) => c.id[i] !== k,
        (i) => c.id[i] === k,
      )
      let best = -1
      for (let i = 0; i < n; i++) if (c.id[i] === k && (best < 0 || inside[i] > inside[best])) best = i
      out.push({ ...at(best), what, angle: Math.round((r() - 0.5) * 16), size, realm: -1 })
    }
  }
  patch(g.forest, 'forest', 0.03, 4, 0.8)
  patch(g.desert, 'desert', 0.03, 2, 0.9)
  patch(g.swamp, 'swamp', 0.012, 2, 0.75)

  // королевства: посреди земель каждой столицы
  const caps = cells.filter((c) => c.kind === 'capital')
  if (caps.length) {
    const sum = caps.map(() => ({ x: 0, y: 0, xx: 0, m: 0 }))
    for (let i = 0; i < n; i++) {
      if (g.z[i] <= 0 || !inArea(i)) continue
      let best = own ? own[i] : -1
      let bd = own ? -1 : Infinity
      for (let k = 0; k < caps.length && bd >= 0; k++) {
        if (island[caps[k].i] !== island[i]) continue
        const d = Math.hypot((caps[k].i % w) - (i % w), Math.floor(caps[k].i / w) - Math.floor(i / w))
        if (d < bd) {
          bd = d
          best = k
        }
      }
      if (best < 0) continue
      sum[best].x += i % w
      sum[best].xx += (i % w) ** 2
      sum[best].y += Math.floor(i / w)
      sum[best].m++
    }
    caps.forEach((c, k) => {
      const s = sum[k]
      if (!s.m) return
      // не на столицу: чуть в сторону, если центр совпал с ней
      const x = s.x / s.m
      let y = s.y / s.m
      if (Math.hypot(x - (c.i % w), y - Math.floor(c.i / w)) < 3) y += 4
      // ширина земель: разброс клеток по горизонтали (у ровной полосы шириной L он L/√12)
      const span = Math.sqrt(12 * Math.max(0, s.xx / s.m - x * x)) / w
      out.push({ x: (x + 0.5) / w, y: Math.min(0.97, (y + 0.5) / h), what: 'kingdom', angle: 0, size: 0.65, span, realm: c.realm })
    })
  }
  return out
}
