/**
 * Скругление рёбер. Модели (scripts/dice/build-dice-models.mjs) собраны с небольшим скосом:
 * грани отступают от рёбер, между ними — полоски скоса, на вершинах — уголки. Отступ линеен
 * по величине скоса: каждая вершина скоса лежит на отрезке от настоящей вершины многогранника,
 * поэтому её можно сдвинуть к ней (0 — острое ребро) или от неё (больше 1 — круглее).
 *
 * Настоящие вершины находятся как пересечения плоскостей граней (кубики выпуклые).
 * UV граней пересчитываются по аффинной развёртке грани, рисунок не плывёт.
 */
import type { MeshData } from './render'
import { BEVEL_DEFAULT } from './types'

type V3 = [number, number, number]

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (u: V3, v: V3): V3 => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
const len = (a: V3) => Math.hypot(a[0], a[1], a[2])

interface FaceMap {
  /** вершины грани с её развёрткой (у скосов UV — клетка рёбер, её не трогаем) */
  verts: number[]
  /** uv = a·(x, y, 1), где x, y — координаты в базисе грани */
  e1: V3
  e2: V3
  u: [number, number, number]
  v: [number, number, number]
}
interface Analysis {
  /** вершина модели → настоящая вершина многогранника (-1 — центр грани, не двигается) */
  corner: Int32Array
  corners: V3[]
  faces: FaceMap[]
  /** во сколько раз можно увеличить скос, пока грань не схлопнется */
  maxScale: number
}

const cache = new WeakMap<MeshData, Analysis | null>()

/** Решить 3×3 систему наименьших квадратов для аффинной развёртки */
function fitAffine(xs: [number, number][], ts: number[]): [number, number, number] {
  // нормальные уравнения: (AᵀA) c = Aᵀt, A = [x, y, 1]
  const m = [0, 0, 0, 0, 0, 0, 0, 0, 0]
  const r = [0, 0, 0]
  xs.forEach(([x, y], i) => {
    const row = [x, y, 1]
    for (let a = 0; a < 3; a++) {
      r[a] += row[a] * ts[i]
      for (let b = 0; b < 3; b++) m[a * 3 + b] += row[a] * row[b]
    }
  })
  const det = (q: number[]) => q[0] * (q[4] * q[8] - q[5] * q[7]) - q[1] * (q[3] * q[8] - q[5] * q[6]) + q[2] * (q[3] * q[7] - q[4] * q[6])
  const d = det(m)
  if (Math.abs(d) < 1e-18) return [0, 0, ts[0] ?? 0]
  const col = (k: number) => {
    const q = m.slice()
    for (let a = 0; a < 3; a++) q[a * 3 + k] = r[a]
    return det(q) / d
  }
  return [col(0), col(1), col(2)]
}

function analyse(mesh: MeshData): Analysis | null {
  const P = mesh.positions
  const N = mesh.normals
  const I = mesh.indices
  const n = P.length / 3
  const pos = (i: number): V3 => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]
  const nor = (i: number): V3 => [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]
  // плоские треугольники (у всех трёх вершин нормаль грани) — грани; группы по нормали
  const groups: { n: V3; d: number; tris: number[] }[] = []
  for (let t = 0; t < I.length; t += 3) {
    const a = nor(I[t])
    if (dot(a, nor(I[t + 1])) < 0.9995 || dot(a, nor(I[t + 2])) < 0.9995) continue
    let g = groups.find((x) => dot(x.n, a) > 0.9995)
    if (!g) groups.push((g = { n: a, d: dot(a, pos(I[t])), tris: [] }))
    g.tris.push(t)
  }
  if (groups.length < 4) return null
  let ext = 0
  for (let i = 0; i < n; i++) ext = Math.max(ext, len(pos(i)))
  // вершины многогранника: тройки плоскостей, точка внутри всех остальных
  const corners: V3[] = []
  for (let a = 0; a < groups.length; a++)
    for (let b = a + 1; b < groups.length; b++)
      for (let c = b + 1; c < groups.length; c++) {
        const [A, B, C] = [groups[a], groups[b], groups[c]]
        const bc = cross(B.n, C.n)
        const det = dot(A.n, bc)
        if (Math.abs(det) < 1e-6) continue
        const ca = cross(C.n, A.n)
        const ab = cross(A.n, B.n)
        const x: V3 = [0, 1, 2].map((k) => (A.d * bc[k] + B.d * ca[k] + C.d * ab[k]) / det) as V3
        if (groups.some((p) => dot(p.n, x) > p.d + ext * 1e-3)) continue
        // у d10 у полюса сходятся пять граней не точно в одной точке
        if (corners.some((v) => len(sub(v, x)) < ext * 0.02)) continue
        corners.push(x)
      }
  if (corners.length < 4) return null
  // центр каждой грани — общая вершина всех её треугольников (веер); он не двигается
  const centers = new Set<number>()
  for (const g of groups) {
    const count = new Map<number, number>()
    for (const t of g.tris) for (let k = 0; k < 3; k++) count.set(I[t + k], (count.get(I[t + k]) ?? 0) + 1)
    for (const [v, c] of count) if (c === g.tris.length && g.tris.length > 1) centers.add(v)
  }
  const corner = new Int32Array(n).fill(-1)
  for (let i = 0; i < n; i++) {
    if (centers.has(i)) continue
    const p = pos(i)
    let best = -1
    let bd = Infinity
    corners.forEach((v, k) => {
      const d = len(sub(v, p))
      if (d < bd) {
        bd = d
        best = k
      }
    })
    corner[i] = best
  }
  // развёртки граней и предел скругления: скос не должен дойти до центра грани
  let maxScale = Infinity
  const faces: FaceMap[] = groups.map((g) => {
    const vs = [...new Set(g.tris.flatMap((t) => [I[t], I[t + 1], I[t + 2]]))]
    const ref: V3 = Math.abs(g.n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]
    const e1 = cross(g.n, ref)
    const l1 = len(e1)
    const E1: V3 = [e1[0] / l1, e1[1] / l1, e1[2] / l1]
    const E2 = cross(g.n, E1)
    const xs = vs.map((i) => [dot(pos(i), E1), dot(pos(i), E2)] as [number, number])
    const centre = vs.find((i) => centers.has(i))
    if (centre !== undefined)
      for (const i of vs) {
        if (corner[i] < 0) continue
        const V = corners[corner[i]]
        const off = len(sub(pos(i), V))
        if (off > 1e-9) maxScale = Math.min(maxScale, (0.55 * len(sub(pos(centre), V))) / off)
      }
    return {
      verts: vs,
      e1: E1,
      e2: E2,
      u: fitAffine(xs, vs.map((i) => mesh.uvs[i * 2])),
      v: fitAffine(xs, vs.map((i) => mesh.uvs[i * 2 + 1])),
    }
  })
  return { corner, corners, faces, maxScale }
}

/**
 * Модель с другим скосом рёбер: scale — доля исходного (0 — острые рёбра, 1 — как есть).
 * Треугольников столько же и в том же порядке — щелчок по грани и раскладка не меняются.
 */
export function withEdges<T extends MeshData>(json: T, scale: number | undefined): T {
  const s = scale ?? BEVEL_DEFAULT
  if (Math.abs(s - 1) < 1e-3) return json
  let a = cache.get(json)
  if (a === undefined) cache.set(json, (a = analyse(json)))
  if (!a) return json
  const t = Math.max(0, Math.min(s, a.maxScale))
  const P = json.positions
  const positions = P.slice()
  for (let i = 0; i < a.corner.length; i++) {
    const k = a.corner[i]
    if (k < 0) continue
    const V = a.corners[k]
    for (let c = 0; c < 3; c++) positions[i * 3 + c] = V[c] + (P[i * 3 + c] - V[c]) * t
  }
  const uvs = json.uvs.slice()
  for (const f of a.faces)
    for (const i of f.verts) {
      if (a.corner[i] < 0) continue
      const p: V3 = [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]]
      const x = dot(p, f.e1)
      const y = dot(p, f.e2)
      uvs[i * 2] = f.u[0] * x + f.u[1] * y + f.u[2]
      uvs[i * 2 + 1] = f.v[0] * x + f.v[1] * y + f.v[2]
    }
  return { ...json, positions, uvs }
}
