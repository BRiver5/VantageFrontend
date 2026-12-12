/** Повернуть кубик гранью к зрителю: нормаль грани — на камеру, верх числа — вверх экрана */
import { Matrix, Quaternion, type Mesh } from './babylon'
import type { FaceLayout } from '../design/render'

export type V = [number, number, number]
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: V): V => {
  const l = Math.hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

/** Направление на камеру ArcRotateCamera: radius·(cos α sin β, cos β, sin α sin β) */
export const viewDir = (alpha: number, beta: number): V => unit([Math.cos(alpha) * Math.sin(beta), Math.cos(beta), Math.sin(alpha) * Math.sin(beta)])

/** Поворот, переводящий базис (n, up) кубика в (на камеру toCam, вверх экрана) */
export function faceToView(n: V, up: V, toCam: V): Quaternion {
  const screenUp = unit(cross(cross(toCam, [0, 1, 0]), toCam))
  const n1 = unit(n)
  const u1 = unit(cross(cross(n1, up), n1))
  const S = [cross(u1, n1), u1, n1]
  const T = [cross(screenUp, toCam), screenUp, toCam]
  // строки-векторы (как в Babylon): v' = v · Sᵀ · T
  const m: number[] = []
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) m.push(S[0][i] * T[0][j] + S[1][i] * T[1][j] + S[2][i] * T[2][j])
    m.push(0)
  }
  m.push(0, 0, 0, 1)
  return Quaternion.FromRotationMatrix(Matrix.FromValues(...m))
}

/**
 * Нормаль грани (по мешу: первый её треугольник) и верх её числа (по рамке грани).
 * ranges — сколько треугольников у каждой грани: в генераторе грани идут первыми, по порядку.
 */
export function faceBasis(mesh: Mesh, faces: FaceLayout[], ranges: number[], face: number, offset = 0): [V, V] | null {
  const f = faces[face]
  if (!f) return null
  // offset — треугольники перед гранями (пластинка внутри хрусталя)
  const start = offset + ranges.slice(0, face).reduce((x, y) => x + y, 0)
  const idx = mesh.getIndices()
  const nrm = mesh.getVerticesData('normal')
  if (!idx || !nrm) return null
  const v = idx[start * 3]
  const n: V = [nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]]
  let up: V = Math.abs(n[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0]
  if (f.frame) {
    // верх числа — ось «вверх» рамки, повёрнутая на угол знака (у d4 знаков три — тогда сама ось)
    const { r, u } = f.frame
    const a = f.labels.length === 1 ? f.labels[0].a : 0
    up = [r[0] * Math.sin(a) + u[0] * Math.cos(a), r[1] * Math.sin(a) + u[1] * Math.cos(a), r[2] * Math.sin(a) + u[2] * Math.cos(a)]
  }
  if (Math.abs(dot(unit(n), unit(up))) > 0.99) return null
  return [n, up]
}
