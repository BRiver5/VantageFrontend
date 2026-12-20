/**
 * Переливы внутри хрусталя: осколки голографической фольги, застывшие в смоле. Каждый осколок —
 * маленький треугольник или четырёхугольник со своим наклоном, разбросанные по всему объёму кубика
 * (вершины не ближе отступа к плоскостям граней — наружу ничего не выходит).
 *
 * Цвет рисует шейдер (theme.ts → ENAMEL_SHADER): у вершин осколков u сдвинут на 6 (пометка),
 * дробная часть u — координата поперёк осколка, v — своё случайное число осколка; оттенок радуги зависит от угла взгляда и этого числа,
 * поэтому при повороте кубика осколки переливаются и вспыхивают по-разному.
 *
 * Только для особых наборов: в редакторе настройки нет (см. SPECIAL_PATTERNS — тот же принцип).
 */
import { rng } from './geom'
import type { MeshData } from './core'
import type { DiceShards } from './types'

type V3 = [number, number, number]
interface Plane {
  n: V3
  d: number
}

/** Пометка вершин осколков для шейдера: u ≥ 6; u ≥ 8 — рубиновая палитра (розовые и лиловые блёстки) */
export const SHARD_MARK = 6
export const SHARD_MARK_RUBY = 8

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (u: V3, v: V3): V3 => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

/**
 * Геометрия осколков: позиции, нормали, UV, треугольники (индексы от 0).
 * planes — плоскости граней кубика (нормаль наружу, d = n·точка грани), inner — вписанный радиус,
 * bound — описанный (дальше от центра модели нет).
 */
export function shardGeometry(planes: Plane[], inner: number, bound: number, opts: DiceShards, frontSign: number) {
  const rand = rng(opts.seed)
  const R = bound
  const margin = inner * 0.03
  const inside = (p: V3) => planes.every((pl) => dot(pl.n, p) <= pl.d - margin)
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const mark = opts.palette === 'ruby' ? SHARD_MARK_RUBY : SHARD_MARK
  let placed = 0
  for (let tries = 0; placed < opts.count && tries < opts.count * 60; tries++) {
    // точка в объёме (равномерно по шару, лишнее отсеивает inside)
    const c: V3 = [(rand() * 2 - 1) * R, (rand() * 2 - 1) * R, (rand() * 2 - 1) * R]
    if (!inside(c)) continue
    // наклон: случайная нормаль и базис в её плоскости
    const z = rand() * 2 - 1
    const phi = rand() * Math.PI * 2
    const n: V3 = [Math.sqrt(1 - z * z) * Math.cos(phi), Math.sqrt(1 - z * z) * Math.sin(phi), z]
    const a = norm(cross(n, Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]))
    const b = cross(n, a)
    // рваный многоугольник: 3–4 вершины на неровном радиусе
    // много мелких блёсток, немного крупных хлопьев
    const size = inner * opts.size * (0.3 + rand() * rand() * 1.5)
    const sides = rand() < 0.4 ? 4 : 3
    const start = rand() * Math.PI * 2
    const pts: V3[] = []
    for (let k = 0; k < sides; k++) {
      const t = start + (k / sides) * Math.PI * 2 + (rand() - 0.5) * 0.9
      const r = size * (0.55 + rand() * 0.6)
      const x = Math.cos(t) * r
      // бывают и тонкие щепки
      const y = Math.sin(t) * r * (0.2 + rand() * 0.8)
      pts.push([c[0] + a[0] * x + b[0] * y, c[1] + a[1] * x + b[1] * y, c[2] + a[2] * x + b[2] * y])
    }
    if (!pts.every(inside)) continue
    const seed = 0.02 + rand() * 0.96
    const base = positions.length / 3
    // дробная часть u — координата вдоль случайного направления по осколку (0.1…0.9): по ней шейдер
    // кладёт радужные полосы поперёк осколка, как у плёнки; v — число осколка
    const ga = rand() * Math.PI * 2
    const gd: V3 = [a[0] * Math.cos(ga) + b[0] * Math.sin(ga), a[1] * Math.cos(ga) + b[1] * Math.sin(ga), a[2] * Math.cos(ga) + b[2] * Math.sin(ga)]
    const proj = pts.map((p) => dot(p, gd))
    const lo = Math.min(...proj)
    const span = Math.max(...proj) - lo || 1
    pts.forEach((p, k) => {
      positions.push(...p)
      normals.push(...n)
      uvs.push(mark + 0.1 + (0.8 * (proj[k] - lo)) / span, seed)
    })
    // обход — как у граней модели относительно нормали
    const s = Math.sign(dot(cross([pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]], [pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]]), n)) || 1
    for (let k = 1; k < sides - 1; k++) indices.push(...(s === frontSign ? [base, base + k, base + k + 1] : [base, base + k + 1, base + k]))
    placed++
  }
  return { positions, normals, uvs, indices }
}

/** Добавить осколки в начало модели (как пластинку картинки: внутреннее рисуется раньше граней) */
export function prependShards<T extends MeshData>(json: T, planes: Plane[], inner: number, opts: DiceShards): { mesh: T; tris: number } {
  const P = json.positions
  const [i0, i1, i2] = json.indices
  const v = (i: number): V3 => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]
  const e1: V3 = [v(i1)[0] - v(i0)[0], v(i1)[1] - v(i0)[1], v(i1)[2] - v(i0)[2]]
  const e2: V3 = [v(i2)[0] - v(i0)[0], v(i2)[1] - v(i0)[1], v(i2)[2] - v(i0)[2]]
  const nModel: V3 = [json.normals[i0 * 3], json.normals[i0 * 3 + 1], json.normals[i0 * 3 + 2]]
  const front = Math.sign(dot(cross(e1, e2), nModel)) || 1
  let bound = 0
  for (let k = 0; k < P.length; k += 3) bound = Math.max(bound, Math.hypot(P[k], P[k + 1], P[k + 2]))
  const g = shardGeometry(planes, inner, bound, opts, front)
  const count = g.positions.length / 3
  return {
    mesh: {
      ...json,
      positions: [...g.positions, ...json.positions],
      normals: [...g.normals, ...json.normals],
      uvs: [...g.uvs, ...json.uvs],
      indices: [...g.indices, ...json.indices.map((i) => i + count)],
    },
    tris: g.indices.length / 3,
  }
}
