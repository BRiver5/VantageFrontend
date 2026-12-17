/**
 * Геометрия заданной грани: векторы и кватернионы, нормаль грани по коллайдеру dice-box
 * и поворот модели, который ставит нужное значение на место выпавшего.
 */
import { FORCEABLE_SIDES, forcedValueOf } from './forcedIds'

export type Vec = [number, number, number]
export type Quat = [number, number, number, number]

const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const norm = (a: Vec): Vec => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

/** Поворот на кратчайшем пути от вектора `from` к `to` (оба единичные) */
export function shortestArc(from: Vec, to: Vec): Quat {
  const d = dot(from, to)
  if (d < -0.999999) {
    // противоположные направления: поворот на 180° вокруг любой перпендикулярной оси
    const axis = norm(Math.abs(from[0]) < 0.9 ? cross(from, [1, 0, 0]) : cross(from, [0, 1, 0]))
    return [axis[0], axis[1], axis[2], 0]
  }
  const c = cross(from, to)
  const q: Quat = [c[0], c[1], c[2], 1 + d]
  const l = Math.hypot(q[0], q[1], q[2], q[3])
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]
}

/** Произведение кватернионов: сначала `b`, затем `a` */
export const mul = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
]

export function slerp(a: Quat, b: Quat, t: number): Quat {
  let cos = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]
  let bb = b
  if (cos < 0) {
    cos = -cos
    bb = [-b[0], -b[1], -b[2], -b[3]]
  }
  if (cos > 0.9995) {
    const q: Quat = [a[0] + (bb[0] - a[0]) * t, a[1] + (bb[1] - a[1]) * t, a[2] + (bb[2] - a[2]) * t, a[3] + (bb[3] - a[3]) * t]
    const l = Math.hypot(...q)
    return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]
  }
  const theta = Math.acos(cos)
  const s = Math.sin(theta)
  const wa = Math.sin((1 - t) * theta) / s
  const wb = Math.sin(t * theta) / s
  return [a[0] * wa + bb[0] * wb, a[1] * wa + bb[1] * wb, a[2] * wa + bb[2] * wb, a[3] * wa + bb[3] * wb]
}

/* ---------- минимальное описание нужных частей dice-box ---------- */

interface MeshLike {
  getVerticesData(kind: string): ArrayLike<number> | null
  getIndices(): ArrayLike<number> | null
}
export interface DieLike {
  id?: number
  config?: { rollId?: string | number; dieType?: string; sides?: number | string; parentMesh?: string; meshName?: string }
  mesh?: {
    position: { set(x: number, y: number, z: number): unknown }
    rotationQuaternion: { x: number; y: number; z: number; w: number; set(x: number, y: number, z: number, w: number): unknown }
    isDisposed?: () => boolean
    getScene?: () => SceneLike
  }
  d10Instance?: unknown
  dieParent?: unknown
}
export interface SceneLike {
  themeData: Record<string, { colliderFaceMap: Record<string, Record<string | number, number>>; d4FaceDown?: boolean }>
  getMeshByName(name: string): MeshLike | null
}

/** Внешняя нормаль первой грани коллайдера с нужным значением (в локальных осях кубика) */
export function faceNormal(collider: MeshLike, faceMap: Record<string | number, number>, want: number): Vec | null {
  const pos = collider.getVerticesData('position')
  const idx = collider.getIndices()
  if (!pos || !idx) return null
  const ids = Object.keys(faceMap).filter((k) => faceMap[k] === want)
  if (ids.length === 0) return null

  const p = (i: number): Vec => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]
  // центр модели — среднее вершин; нормаль грани должна смотреть от него
  let cx = 0
  let cy = 0
  let cz = 0
  const n = pos.length / 3
  for (let i = 0; i < n; i++) {
    cx += pos[i * 3]
    cy += pos[i * 3 + 1]
    cz += pos[i * 3 + 2]
  }
  const center: Vec = [cx / n, cy / n, cz / n]

  const f = Number(ids[0])
  const a = p(idx[f * 3])
  const b = p(idx[f * 3 + 1])
  const c = p(idx[f * 3 + 2])
  let nrm = norm(cross(sub(b, a), sub(c, a)))
  const mid: Vec = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]
  if (dot(nrm, sub(mid, center)) < 0) nrm = [-nrm[0], -nrm[1], -nrm[2]]
  return nrm
}

/** Все грани коллайдера: нормаль и значение; нужна, чтобы узнать, какой гранью кубик лёг */
function faceList(collider: MeshLike, faceMap: Record<string | number, number>): Vec[] {
  const pos = collider.getVerticesData('position')
  const idx = collider.getIndices()
  if (!pos || !idx) return []
  const p = (i: number): Vec => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]
  let cx = 0
  let cy = 0
  let cz = 0
  const n = pos.length / 3
  for (let i = 0; i < n; i++) {
    cx += pos[i * 3]
    cy += pos[i * 3 + 1]
    cz += pos[i * 3 + 2]
  }
  const center: Vec = [cx / n, cy / n, cz / n]
  const out: Vec[] = []
  for (const key of Object.keys(faceMap)) {
    const f = Number(key)
    const a = p(idx[f * 3])
    const b = p(idx[f * 3 + 1])
    const c = p(idx[f * 3 + 2])
    let nrm = norm(cross(sub(b, a), sub(c, a)))
    const mid: Vec = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]
    if (dot(nrm, sub(mid, center)) < 0) nrm = [-nrm[0], -nrm[1], -nrm[2]]
    out.push(nrm)
  }
  return out
}

const rotate = (q: Quat, v: Vec): Vec => {
  const u: Vec = [q[0], q[1], q[2]]
  const t: Vec = [2 * (u[1] * v[2] - u[2] * v[1]), 2 * (u[2] * v[0] - u[0] * v[2]), 2 * (u[0] * v[1] - u[1] * v[0])]
  const c = cross(u, t)
  return [v[0] + q[3] * t[0] + c[0], v[1] + q[3] * t[1] + c[1], v[2] + q[3] * t[2] + c[2]]
}

/**
 * Поворот модели в её собственных осях: нужное значение встаёт туда, где у
 * выпавшей грани. Грани кубика одинаковы, поэтому снаружи форма не меняется,
 * меняются только цифры. null — кубик без заданного значения.
 */
export function faceOffset(die: DieLike, scene: SceneLike, finalQ: Quat): Quat | null {
  const want = forcedValueOf(die.config?.rollId)
  if (want === null || die.d10Instance || die.dieParent) return null
  const dieType = die.config?.dieType
  const sides = Number(String(dieType ?? '').replace(/\D/g, ''))
  if (!dieType || !FORCEABLE_SIDES.has(sides)) return null
  const theme = die.config?.parentMesh || die.config?.meshName
  if (!theme) return null
  const data = scene.themeData?.[theme]
  const faceMap = data?.colliderFaceMap?.[dieType]
  const collider = scene.getMeshByName(`${theme}_${dieType}_collider`)
  if (!faceMap || !collider) return null
  const wanted = faceNormal(collider, faceMap, want) ?? (dieType === 'd10' && want === 10 ? faceNormal(collider, faceMap, 0) : null)
  if (!wanted) return null
  // какая грань оказалась сверху (у d4 — снизу)
  const target: Vec = dieType === 'd4' && data.d4FaceDown !== false ? [0, -1, 0] : [0, 1, 0]
  let best: Vec | null = null
  let bestDot = -2
  for (const n of faceList(collider, faceMap)) {
    const d = dot(rotate(finalQ, n), target)
    if (d > bestDot) {
      bestDot = d
      best = n
    }
  }
  return best ? shortestArc(wanted, best) : null
}
