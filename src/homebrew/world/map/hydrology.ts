/**
 * Гидрология карты мира. Заливка впадин от моря вверх (priority-flood): каждая клетка суши узнаёт,
 * куда течёт вода, глубокие впадины становятся озёрами. Сток копится вниз по течению с учётом дождя;
 * где его много — река. Реки — ломаные от истока к устью: главная река идёт до моря, притоки — до слияния.
 */

export interface River {
  /** точки в долях карты, от истока к устью */
  points: [number, number][]
  /** толщина линии (как у кисти «Река») */
  width: number
}

export interface Hydro {
  /** уровень воды после заливки впадин, м */
  filled: Float32Array
  /** глубина озера, м (0 — не озеро) */
  depth: Float32Array
  lake: Uint8Array
  /** реки и озёра — для влажности берегов */
  water: Uint8Array
  rivers: River[]
}

/** Мини-куча по высоте: индексы клеток */
class Heap {
  private k: Float32Array
  private v: Int32Array
  size = 0
  constructor(cap: number) {
    this.k = new Float32Array(cap)
    this.v = new Int32Array(cap)
  }
  push(key: number, val: number) {
    let i = this.size++
    const { k, v } = this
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
    const lk = k[--this.size]
    const lv = v[this.size]
    let i = 0
    for (;;) {
      let c = 2 * i + 1
      if (c >= this.size) break
      if (c + 1 < this.size && k[c + 1] < k[c]) c++
      if (k[c] >= lk) break
      k[i] = k[c]
      v[i] = v[c]
      i = c
    }
    k[i] = lk
    v[i] = lv
    return top
  }
}

const NB = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const

/**
 * Заливка впадин от моря вверх (priority-flood): уровень воды filled, куда течёт каждая клетка (recv,
 * −1 — море или край) и порядок заливки (order[0…on) — от устьев к верховьям).
 */
export function flood(z: Float32Array, w: number, h: number) {
  const n = w * h
  const filled = new Float32Array(z)
  const recv = new Int32Array(n).fill(-1)
  const closed = new Uint8Array(n)
  const order = new Int32Array(n)
  let on = 0
  const heap = new Heap(n)
  // исходные точки: море у берега (уровень 0) и край карты (вода уходит за край)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (z[i] <= 0) {
        closed[i] = 1
        let coast = false
        for (const [ox, oy] of NB) {
          const xx = x + ox
          const yy = y + oy
          if (xx >= 0 && yy >= 0 && xx < w && yy < h && z[yy * w + xx] > 0) coast = true
        }
        if (coast) heap.push(0, i)
      } else if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
        closed[i] = 1
        heap.push(z[i], i)
        order[on++] = i
      }
    }
  }
  while (heap.size) {
    const c = heap.pop()
    const cx = c % w
    const cy = (c - cx) / w
    const e = filled[c]
    for (const [ox, oy] of NB) {
      const x = cx + ox
      const y = cy + oy
      if (x < 0 || y < 0 || x >= w || y >= h) continue
      const j = y * w + x
      if (closed[j]) continue
      closed[j] = 1
      // вода из j течёт в c; во впадине уровень поднимается до края (+ чуть-чуть, чтобы был уклон)
      filled[j] = Math.max(z[j], e + 0.001)
      recv[j] = c
      order[on++] = j
      heap.push(filled[j], j)
    }
  }

  return { filled, recv, order, on }
}

export function hydrology(
  z: Float32Array,
  w: number,
  h: number,
  opts: { rain?: Float32Array; minArea?: number; lakeDepth?: number; maxRivers?: number } = {},
): Hydro {
  const n = w * h
  const minArea = opts.minArea ?? 0.0028
  const lakeDepth = opts.lakeDepth ?? 12
  const maxRivers = opts.maxRivers ?? 90
  const { filled, recv, order, on } = flood(z, w, h)

  // озёра: глубокие залитые впадины, мелкие лужи не в счёт
  const depth = new Float32Array(n)
  const lake = new Uint8Array(n)
  for (let i = 0; i < n; i++) if (z[i] > 0 && filled[i] - z[i] > lakeDepth) lake[i] = 1
  const minLake = Math.max(4, Math.round(n * 0.00004))
  const seen = new Uint8Array(n)
  const stack: number[] = []
  const comp: number[] = []
  for (let i = 0; i < n; i++) {
    if (!lake[i] || seen[i]) continue
    comp.length = 0
    stack.push(i)
    seen[i] = 1
    while (stack.length) {
      const c = stack.pop()!
      comp.push(c)
      const cx = c % w
      const cy = (c - cx) / w
      for (let k = 0; k < 4; k++) {
        const x = cx + NB[k][0]
        const y = cy + NB[k][1]
        if (x < 0 || y < 0 || x >= w || y >= h) continue
        const j = y * w + x
        if (lake[j] && !seen[j]) {
          seen[j] = 1
          stack.push(j)
        }
      }
    }
    if (comp.length < minLake) for (const c of comp) lake[c] = 0
    else for (const c of comp) depth[c] = filled[c] - z[c]
  }

  // сток: от верховьев вниз, в порядке, обратном заливке
  const acc = new Float32Array(n)
  for (let k = on - 1; k >= 0; k--) {
    const c = order[k]
    acc[c] += opts.rain ? 0.25 + opts.rain[c] * 1.5 : 1
    const r = recv[c]
    if (r >= 0 && z[r] > 0) acc[r] += acc[c]
  }
  const thr = n * minArea
  const isRiver = (i: number) => i >= 0 && z[i] > 0 && !lake[i] && acc[i] >= thr

  // дети каждой речной клетки — для обхода от устья вверх
  const kids = new Map<number, number[]>()
  for (let i = 0; i < n; i++) {
    if (!isRiver(i)) continue
    const r = recv[i]
    if (isRiver(r)) {
      const a = kids.get(r)
      if (a) a.push(i)
      else kids.set(r, [i])
    }
  }
  const raw: { cells: number[]; acc: number }[] = []
  for (let i = 0; i < n; i++) {
    if (!isRiver(i) || isRiver(recv[i])) continue
    // устье: дальше море, озеро или край карты
    const work: [number, number | null][] = [[i, null]]
    while (work.length) {
      const [start, junction] = work.pop()!
      const cells: number[] = []
      if (recv[start] >= 0 && junction === null) cells.push(recv[start])
      if (junction !== null) cells.push(junction)
      let cur = start
      for (;;) {
        cells.push(cur)
        const ks = kids.get(cur)
        if (!ks?.length) break
        let main = ks[0]
        for (const k of ks) if (acc[k] > acc[main]) main = k
        for (const k of ks) if (k !== main) work.push([k, cur])
        cur = main
      }
      if (cells.length >= 5) raw.push({ cells: cells.reverse(), acc: acc[start] })
    }
  }
  raw.sort((a, b) => b.acc - a.acc)
  const water = new Uint8Array(n)
  for (let i = 0; i < n; i++) if (lake[i]) water[i] = 1
  const rivers: River[] = []
  for (const r of raw.slice(0, maxRivers)) {
    for (const c of r.cells) water[c] = 1
    const pts = simplify(
      r.cells.map((c): [number, number] => [(c % w) + 0.5, Math.floor(c / w) + 0.5]),
      0.7,
    )
    rivers.push({
      points: pts.map(([x, y]) => [Math.round((x / w) * 10000) / 10000, Math.round((y / h) * 10000) / 10000]),
      width: Math.round(Math.min(3.2, Math.max(0.45, 0.45 + 0.45 * Math.log2(r.acc / thr))) * 100) / 100,
    })
  }
  return { filled, depth, lake, water, rivers }
}

/** Упростить ломаную (Дуглас — Пекер) */
export function simplify(pts: [number, number][], tol: number): [number, number][] {
  if (pts.length < 3) return pts
  const keep = new Uint8Array(pts.length)
  keep[0] = keep[pts.length - 1] = 1
  const stack: [number, number][] = [[0, pts.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()!
    const [ax, ay] = pts[a]
    const [bx, by] = pts[b]
    const L = Math.hypot(bx - ax, by - ay) || 1e-9
    let best = -1
    let bi = -1
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / L
      if (d > best) {
        best = d
        bi = i
      }
    }
    if (best > tol) {
      keep[bi] = 1
      stack.push([a, bi], [bi, b])
    }
  }
  return pts.filter((_, i) => keep[i])
}

/**
 * Река от истока: вода идёт вниз по залитому рельефу, пока не дойдёт до моря, озера или края карты.
 * x, y — клетка высот. null и причина, если реки не выйдет.
 */
export function traceRiver(z: Float32Array, w: number, h: number, x: number, y: number, lakeDepth = 12): { points: [number, number][] } | { error: string } {
  const cx = Math.min(w - 1, Math.max(0, Math.floor(x)))
  const cy = Math.min(h - 1, Math.max(0, Math.floor(y)))
  let c = cy * w + cx
  if (z[c] <= 0) return { error: 'Исток должен быть на суше' }
  const { filled, recv } = flood(z, w, h)
  const cells = [c]
  // исток в озере — сначала выходим из него, дальше река
  for (let guard = 0; guard < w * h; guard++) {
    const r = recv[c]
    if (r < 0) break
    cells.push(r)
    if (z[r] <= 0) break
    if (filled[r] - z[r] > lakeDepth && filled[c] - z[c] <= lakeDepth) break
    c = r
  }
  if (cells.length < 4) return { error: 'Воде здесь некуда течь — попробуйте выше по склону' }
  const pts = simplify(
    cells.map((i): [number, number] => [(i % w) + 0.5, Math.floor(i / w) + 0.5]),
    0.7,
  )
  return { points: pts.map(([px, py]) => [Math.round((px / w) * 10000) / 10000, Math.round((py / h) * 10000) / 10000]) }
}
