/**
 * «Жидкая» поверхность для полых кубиков: тело задаётся полем расстояний (SDF) из
 * трубок, капель и дисков, слитых мягким минимумом, — стыки затекают, как у
 * расплавленного металла. Сетка — surface nets: вершина в каждой ячейке, через
 * которую проходит поверхность, затем вершина досаживается на поверхность по
 * градиенту поля, а нормаль берётся из градиента. Для зеркального хрома важнее
 * гладкие нормали, чем число треугольников.
 */

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const len = (a) => Math.hypot(a[0], a[1], a[2])

/* ---------- примитивы: f(p) — расстояние, bc/br — описанная сфера для отсечения ---------- */

/** Трубка от a к b с радиусом ra → rb (скруглённый конус, приближённо) */
export function capsule(a, b, ra, rb = ra) {
  const ba = sub(b, a)
  const bb = dot(ba, ba)
  const f = (p) => {
    const pa = sub(p, a)
    const t = Math.min(1, Math.max(0, dot(pa, ba) / bb))
    return len([pa[0] - ba[0] * t, pa[1] - ba[1] * t, pa[2] - ba[2] * t]) - (ra + (rb - ra) * t)
  }
  const bc = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
  return { f, bc, br: Math.sqrt(bb) / 2 + Math.max(ra, rb) }
}

export function sphere(c, r) {
  return { f: (p) => len(sub(p, c)) - r, bc: c, br: r }
}

/**
 * Диск-«подушка» с полностью скруглённым краем: центр c, нормаль n, радиус R,
 * полутолщина h; dome — выпуклость лицевой стороны к центру.
 */
export function disc(c, n, R, h, dome = 0) {
  const f = (p) => {
    const q = sub(p, c)
    const z = dot(q, n)
    const r = len([q[0] - n[0] * z, q[1] - n[1] * z, q[2] - n[2] * z])
    const t = Math.min(1, r / R)
    const zz = z > 0 ? z - dome * (1 - t * t) : z
    const dx = r - (R - h)
    return dx > 0 ? Math.hypot(dx, zz) - h : Math.abs(zz) - h
  }
  return { f, bc: c, br: R + dome }
}

/** Мягкий минимум (полиномиальный): k — ширина «натёка» на стыке */
const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}

/**
 * Поле: мягкое объединение примитивов. Примитивы разложены по грубой решётке:
 * в точке считаются только те, что рядом (дальше reach от ячейки — не влияют на
 * поверхность). Где рядом никого — «снаружи» на reach.
 */
export function field(prims, k, reach) {
  const lo = [Infinity, Infinity, Infinity]
  const hi = [-Infinity, -Infinity, -Infinity]
  for (const p of prims)
    for (let a = 0; a < 3; a++) {
      lo[a] = Math.min(lo[a], p.bc[a] - p.br - reach)
      hi[a] = Math.max(hi[a], p.bc[a] + p.br + reach)
    }
  const C = reach
  const dims = [0, 1, 2].map((a) => Math.max(1, Math.ceil((hi[a] - lo[a]) / C)))
  const cells = new Array(dims[0] * dims[1] * dims[2])
  const half = (C * Math.sqrt(3)) / 2
  for (let z = 0; z < dims[2]; z++)
    for (let y = 0; y < dims[1]; y++)
      for (let x = 0; x < dims[0]; x++) {
        const c = [lo[0] + (x + 0.5) * C, lo[1] + (y + 0.5) * C, lo[2] + (z + 0.5) * C]
        cells[(z * dims[1] + y) * dims[0] + x] = prims.filter((p) => len(sub(c, p.bc)) - p.br <= half + reach)
      }
  return (p) => {
    const x = Math.floor((p[0] - lo[0]) / C)
    const y = Math.floor((p[1] - lo[1]) / C)
    const z = Math.floor((p[2] - lo[2]) / C)
    if (x < 0 || y < 0 || z < 0 || x >= dims[0] || y >= dims[1] || z >= dims[2]) return reach
    const list = cells[(z * dims[1] + y) * dims[0] + x]
    let d = Infinity
    for (const pr of list) {
      const di = pr.f(p)
      d = d === Infinity ? di : smin(d, di, k)
    }
    return d === Infinity ? reach : d
  }
}

/** Градиент поля (центральные разности) */
function grad(f, p, step) {
  const e = step * 0.25
  return [
    f([p[0] + e, p[1], p[2]]) - f([p[0] - e, p[1], p[2]]),
    f([p[0], p[1] + e, p[2]]) - f([p[0], p[1] - e, p[2]]),
    f([p[0], p[1], p[2] + e]) - f([p[0], p[1], p[2] - e]),
  ].map((x) => x / (2 * e))
}

/** Нормаль поверхности в точке — по градиенту поля */
export function normalAt(f, p, step) {
  const g = grad(f, p, step)
  const l = len(g) || 1
  return [g[0] / l, g[1] / l, g[2] / l]
}

/** Досадить точку на поверхность f = 0 (шаги Ньютона, не дальше step за шаг) */
export function project(f, p, step) {
  let q = p
  for (let it = 0; it < 4; it++) {
    const d = f(q)
    const g = grad(f, q, step)
    const gg = dot(g, g) || 1
    let mv = [(g[0] * d) / gg, (g[1] * d) / gg, (g[2] * d) / gg]
    const ml = len(mv)
    if (ml > step * 0.7) mv = mv.map((x) => (x * step * 0.7) / ml)
    q = sub(q, mv)
  }
  return q
}

/**
 * Сетка поверхности f = 0 в кубе [-bound, bound]³ с шагом step.
 * Возвращает вершины, нормали (наружу) и треугольники; обход треугольников —
 * произвольный, его выравнивает вызывающий (по нормали).
 */
export function surfaceNets(f, bound, step) {
  const n = Math.ceil((2 * bound) / step) + 1
  const lo = -bound
  const node = (i) => lo + i * step
  const idx = (i, j, k) => (k * n + j) * n + i
  const vals = new Float32Array(n * n * n)
  for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) vals[idx(i, j, k)] = f([node(i), node(j), node(k)])

  const m = n - 1
  const cellOf = new Int32Array(m * m * m).fill(-1)
  const cidx = (i, j, k) => (k * m + j) * m + i
  const positions = []
  const CORNERS = [
    [0, 0, 0],
    [1, 0, 0],
    [0, 1, 0],
    [1, 1, 0],
    [0, 0, 1],
    [1, 0, 1],
    [0, 1, 1],
    [1, 1, 1],
  ]
  const EDGES = [
    [0, 1],
    [2, 3],
    [4, 5],
    [6, 7],
    [0, 2],
    [1, 3],
    [4, 6],
    [5, 7],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ]

  for (let k = 0; k < m; k++)
    for (let j = 0; j < m; j++)
      for (let i = 0; i < m; i++) {
        const v = CORNERS.map(([a, b, c]) => vals[idx(i + a, j + b, k + c)])
        let mask = 0
        for (let c = 0; c < 8; c++) if (v[c] < 0) mask |= 1 << c
        if (mask === 0 || mask === 255) continue
        let sx = 0
        let sy = 0
        let sz = 0
        let cnt = 0
        for (const [a, b] of EDGES) {
          if (v[a] < 0 === v[b] < 0) continue
          const t = v[a] / (v[a] - v[b])
          const A = CORNERS[a]
          const B = CORNERS[b]
          sx += i + A[0] + (B[0] - A[0]) * t
          sy += j + A[1] + (B[1] - A[1]) * t
          sz += k + A[2] + (B[2] - A[2]) * t
          cnt++
        }
        cellOf[cidx(i, j, k)] = positions.length
        positions.push([node(0) + (sx / cnt) * step, node(0) + (sy / cnt) * step, node(0) + (sz / cnt) * step])
      }

  // досадить вершины на поверхность и взять нормаль из градиента
  const normals = positions.map((p, vi) => {
    positions[vi] = project(f, p, step)
    return normalAt(f, positions[vi], step)
  })

  // четырёхугольник на каждое ребро решётки, которое пересекает поверхность
  const tris = []
  const quad = (a, b, c, d) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return
    // делим по короткой диагонали
    if (len(sub(positions[a], positions[c])) < len(sub(positions[b], positions[d]))) tris.push([a, b, c], [a, c, d])
    else tris.push([a, b, d], [b, c, d])
  }
  for (let k = 1; k < m; k++)
    for (let j = 1; j < m; j++)
      for (let i = 0; i < m; i++) {
        // ребро вдоль x между узлами (i,j,k) и (i+1,j,k)
        if (vals[idx(i, j, k)] < 0 !== vals[idx(i + 1, j, k)] < 0)
          quad(cellOf[cidx(i, j - 1, k - 1)], cellOf[cidx(i, j, k - 1)], cellOf[cidx(i, j, k)], cellOf[cidx(i, j - 1, k)])
      }
  for (let k = 1; k < m; k++)
    for (let j = 0; j < m; j++)
      for (let i = 1; i < m; i++) {
        if (vals[idx(i, j, k)] < 0 !== vals[idx(i, j + 1, k)] < 0)
          quad(cellOf[cidx(i - 1, j, k - 1)], cellOf[cidx(i, j, k - 1)], cellOf[cidx(i, j, k)], cellOf[cidx(i - 1, j, k)])
      }
  for (let k = 0; k < m; k++)
    for (let j = 1; j < m; j++)
      for (let i = 1; i < m; i++) {
        if (vals[idx(i, j, k)] < 0 !== vals[idx(i, j, k + 1)] < 0)
          quad(cellOf[cidx(i - 1, j - 1, k)], cellOf[cidx(i, j - 1, k)], cellOf[cidx(i, j, k)], cellOf[cidx(i - 1, j, k)])
      }
  return { positions, normals, tris }
}

/* ---------- прореживание ---------- */

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

/** Минимальная куча по cost */
class Heap {
  constructor() {
    this.a = []
  }
  push(x) {
    const a = this.a
    a.push(x)
    let i = a.length - 1
    while (i > 0) {
      const p = (i - 1) >> 1
      if (a[p].cost <= a[i].cost) break
      ;[a[p], a[i]] = [a[i], a[p]]
      i = p
    }
  }
  pop() {
    const a = this.a
    const top = a[0]
    const last = a.pop()
    if (a.length) {
      a[0] = last
      let i = 0
      for (;;) {
        const l = 2 * i + 1
        const r = l + 1
        let m = i
        if (l < a.length && a[l].cost < a[m].cost) m = l
        if (r < a.length && a[r].cost < a[m].cost) m = r
        if (m === i) break
        ;[a[m], a[i]] = [a[i], a[m]]
        i = m
      }
    }
    return top
  }
  get size() {
    return this.a.length
  }
}

/**
 * Прореживание стягиванием рёбер (квадрики Гарланда—Хекберта): новая вершина —
 * середина ребра, досаженная на поверхность поля, поэтому форма не «худеет».
 * Стягиваются только рёбра внутри одного класса (cls — номер грани или -1), так
 * граница текстуры медальона не плывёт. maxEdge не даёт трубкам стать гранёными.
 */
export function decimate(surf, f, step, cls, target, maxEdge) {
  const P = surf.positions.map((p) => [...p])
  const T = surf.tris.map((t) => [...t])
  const alive = new Uint8Array(T.length).fill(1)
  let aliveCount = T.length
  const removed = new Uint8Array(P.length)
  const stamp = new Int32Array(P.length)
  const vt = P.map(() => new Set())
  T.forEach((t, i) => t.forEach((v) => vt[v].add(i)))
  const Q = P.map(() => new Float64Array(10))
  const addPlane = (q, n, d, w) => {
    const [a, b, c] = n
    const v = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d]
    for (let i = 0; i < 10; i++) q[i] += v[i] * w
  }
  T.forEach((t) => {
    const [p, q, r] = t.map((v) => P[v])
    const c = cross(sub(q, p), sub(r, p))
    const area = len(c) / 2
    if (area <= 0) return
    const n = c.map((x) => x / (2 * area))
    const d = -dot(n, p)
    for (const v of t) addPlane(Q[v], n, d, area)
  })
  const qerr = (q, v) => {
    const [x, y, z] = v
    return (
      q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9]
    )
  }
  const heap = new Heap()
  const push = (a, b) => {
    if (cls[a] !== cls[b]) return
    if (len(sub(P[a], P[b])) > maxEdge) return
    const mid = [(P[a][0] + P[b][0]) / 2, (P[a][1] + P[b][1]) / 2, (P[a][2] + P[b][2]) / 2]
    const t = project(f, mid, step)
    const q = new Float64Array(10)
    for (let i = 0; i < 10; i++) q[i] = Q[a][i] + Q[b][i]
    heap.push({ cost: Math.max(0, qerr(q, t)), a, b, sa: stamp[a], sb: stamp[b], t })
  }
  const nbrs = (v) => {
    const out = new Set()
    for (const ti of vt[v]) for (const u of T[ti]) if (u !== v) out.add(u)
    return out
  }
  const seen = new Set()
  T.forEach((t) =>
    t.forEach((a, k) => {
      const b = t[(k + 1) % 3]
      const key = a < b ? a * 1e7 + b : b * 1e7 + a
      if (seen.has(key)) return
      seen.add(key)
      push(a, b)
    }),
  )
  const triNormal = (p, q, r) => cross(sub(q, p), sub(r, p))

  while (aliveCount > target && heap.size) {
    const e = heap.pop()
    const { a, b, t } = e
    if (removed[a] || removed[b] || stamp[a] !== e.sa || stamp[b] !== e.sb) continue
    // условие связи: у ребра ровно две общие соседки, иначе сетка порвётся
    const na = nbrs(a)
    const nb = nbrs(b)
    let common = 0
    for (const u of na) if (nb.has(u)) common++
    let shared = 0
    for (const ti of vt[a]) if (T[ti].includes(b)) shared++
    if (common !== 2 || shared !== 2) continue
    // треугольники вокруг не должны перевернуться и стать слишком длинными
    let ok = true
    for (const v of [a, b])
      for (const ti of vt[v]) {
        const tri = T[ti]
        if (tri.includes(a) && tri.includes(b)) continue
        const before = triNormal(...tri.map((u) => P[u]))
        const pts = tri.map((u) => (u === a || u === b ? t : P[u]))
        const after = triNormal(...pts)
        const la = len(after)
        if (la < 1e-14 || dot(before, after) < 0.35 * len(before) * la) ok = false
        else if (pts.some((p, i) => len(sub(p, pts[(i + 1) % 3])) > maxEdge)) ok = false
        if (!ok) break
      }
    if (!ok) continue
    // стянуть b в a
    P[a] = t
    for (let i = 0; i < 10; i++) Q[a][i] += Q[b][i]
    for (const ti of [...vt[b]]) {
      const tri = T[ti]
      if (tri.includes(a)) {
        alive[ti] = 0
        aliveCount--
        for (const u of tri) vt[u].delete(ti)
      } else {
        tri[tri.indexOf(b)] = a
        vt[a].add(ti)
      }
    }
    vt[b].clear()
    removed[b] = 1
    // старые записи рёбер a устарели по метке; рёбра соседей между собой не менялись
    stamp[a]++
    for (const u of nbrs(a)) push(a, u)
  }

  const remap = new Int32Array(P.length).fill(-1)
  const positions = []
  const outCls = []
  const tris = []
  T.forEach((t, ti) => {
    if (!alive[ti]) return
    tris.push(
      t.map((v) => {
        if (remap[v] < 0) {
          remap[v] = positions.length
          positions.push(P[v])
          outCls.push(cls[v])
        }
        return remap[v]
      }),
    )
  })
  return { positions, normals: positions.map((p) => normalAt(f, p, step)), tris, cls: outCls }
}
