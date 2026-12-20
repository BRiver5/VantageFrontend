/**
 * Хрусталь: прозрачность корпуса и рёбер, картинка внутри (paintCore, coreDisc) и меш кубика
 * с пластинкой картинки, рёбрами и осколками (withCore, dieMesh).
 */
import type { P2 } from './geom'
import { withEdges } from './edges'
import { prependShards } from './shards'
import { isGlassy, type DiceDesign, type DieKind } from './types'
import { type Models, layoutOf } from './models'
import type { Ctx } from './brush'
import { drawLayer } from './face'
import { type Rect, coreCell } from './pack'

const rgba = (hex: string, a: number) => {
  const m = /^#?([0-9a-f]{6})/i.exec(hex)
  const n = m ? parseInt(m[1], 16) : 0xffb347
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

/** Квадрат картинки внутри: рисунок занимает ±1, клетка атласа — ±CORE_EXTENT */
const CORE_SQUARE: P2[] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
]
export const CORE_EXTENT = 1.1

/**
 * Картинка внутри: свечение и слои (координаты как у грани, контекст уже в них).
 * Ластик вырезает до прозрачности. Рисует и атлас, и холст редактора.
 */
export function paintCore(g: Ctx, design: DiceDesign) {
  const core = design.core
  if (!core) return
  if (core.glow) {
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, 1.08)
    glow.addColorStop(0, rgba(core.glow, 0.75))
    glow.addColorStop(0.45, rgba(core.glow, 0.32))
    glow.addColorStop(1, rgba(core.glow, 0))
    g.fillStyle = glow
    g.fillRect(-CORE_EXTENT, -CORE_EXTENT, CORE_EXTENT * 2, CORE_EXTENT * 2)
  }
  for (const layer of core.layers) drawLayer(g, layer, CORE_SQUARE, 'color', design.body, undefined, true)
}

/** Картинка внутри в клетке атласа */
export function drawCore(g: Ctx, design: DiceDesign, [x, y, w, h]: Rect) {
  if (!design.core) return
  g.save()
  g.beginPath()
  g.rect(x, y, w, h)
  g.clip()
  g.clearRect(x, y, w, h)
  g.translate(x + w / 2, y + h / 2)
  const k = w / 2 / CORE_EXTENT
  g.scale(k, -k)
  paintCore(g, design)
  g.restore()
}

/**
 * Пластинка картинки у кубика: половина клетки рисунка (±CORE_EXTENT) в единицах модели и радиус
 * круга. Круг вписан в шар внутри кубика — ни под каким углом не выступает из граней.
 */
export function coreDisc(models: Models, design: DiceDesign, die: DieKind) {
  const faces = layoutOf(models, die, design.dice[die].shape).faces
  const top = faces.find((f) => f.top) ?? faces.reduce((a, b) => (b.value > a.value ? b : a), faces[0])
  const fr = top?.frame
  if (!fr || !design.core) return null
  const half = design.core.size * Math.hypot(...fr.o) * 0.95
  // вписанный шар: ближайшая к центру плоскость грани (скругление рёбер его не меняет)
  const inner = Math.min(
    ...faces.map((f) => (f.frame ? Math.abs(f.frame.n[0] * f.frame.o[0] + f.frame.n[1] * f.frame.o[1] + f.frame.n[2] * f.frame.o[2]) : Infinity)),
  )
  return { top, half, radius: Math.min(half, inner * 0.94) }
}

export interface MeshData {
  positions: number[]
  normals: number[]
  uvs: number[]
  indices: number[]
}

/** Сколько сторон у круглой пластинки картинки */
const CORE_SIDES = 32

/**
 * Модель хрустального кубика с картинкой внутри: в центре — круглая двусторонняя пластинка.
 * Круг вписан в шар внутри кубика, поэтому ни под каким углом не выступает из граней.
 * facing 'top' — пластинка параллельна старшей грани, верх картинки — как у числа этой грани;
 * 'camera' — в модели только смещения вершин, к зрителю её поворачивает шейдер (theme.ts → CORE_VERTEX).
 * Вершины пластинки помечены сдвигом u на 2 ('top') или 4 ('camera'): по нему шейдер берёт её
 * прозрачность только из рисунка. Текстура — coreCell атласа.
 * Пластинка идёт в модели первой: дальние грани рисуются в отдельном проходе раньше неё,
 * ближние — после, и картинка оказывается между ними. coreTris — сколько треугольников добавлено
 * (грани кубика сдвигаются на столько же — это нужно знать щелчку по грани).
 */
export function withCore<T extends MeshData>(json: T, models: Models, design: DiceDesign, die: DieKind): { mesh: T; coreTris: number } {
  if (!isGlassy(design.finish) || !design.core) return { mesh: json, coreTris: 0 }
  const disc = coreDisc(models, design, die)
  const fr = disc?.top.frame
  if (!disc || !fr) return { mesh: json, coreTris: 0 }
  const { top, half, radius } = disc
  const camera = design.core.facing === 'camera'
  const a = top.labels.length === 1 ? top.labels[0].a : 0
  const R = camera ? [1, 0, 0] : fr.r.map((v, i) => v * Math.cos(a) - fr.u[i] * Math.sin(a))
  const U = camera ? [0, 1, 0] : fr.r.map((v, i) => v * Math.sin(a) + fr.u[i] * Math.cos(a))
  const N = camera ? [0, 0, -1] : fr.n
  const [cx, cy, cw, ch] = coreCell(models, design)
  const size = models.solid.vantageLayout.atlas.size
  const mark = camera ? 4 : 2
  // текстура перевёрнута по высоте (invertY): v = 1 − y / размер
  const vert = (sx: number, sy: number) => ({
    p: [0, 1, 2].map((i) => R[i] * sx + U[i] * sy),
    uv: [(cx + (0.5 + sx / half / 2) * cw) / size + mark, 1 - (cy + (0.5 - sy / half / 2) * ch) / size],
  })
  const q = [vert(0, 0)]
  for (let k = 0; k < CORE_SIDES; k++) {
    // полшага: вершина ровно на оси u (угол 0) теряла у пластинки треугольник-клин
    const t = ((k + 0.5) / CORE_SIDES) * Math.PI * 2
    q.push(vert(Math.cos(t) * radius, Math.sin(t) * radius))
  }
  // обход треугольников — как у граней самой модели (лицевая сторона смотрит наружу)
  const P = json.positions
  const [i0, i1, i2] = json.indices
  const sub = (j: number, k: number) => [0, 1, 2].map((t) => P[j * 3 + t] - P[k * 3 + t])
  const cr = (u: number[], v: number[]) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
  const dot = (u: number[], v: number[]) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2]
  const nModel = [json.normals[i0 * 3], json.normals[i0 * 3 + 1], json.normals[i0 * 3 + 2]]
  const sModel = Math.sign(dot(cr(sub(i1, i0), sub(i2, i0)), nModel)) || 1
  const qv = (j: number) => [0, 1, 2].map((t) => q[j].p[t] - q[0].p[t])
  const sQuad = Math.sign(dot(cr(qv(1), qv(2)), N)) || 1
  const tris: number[] = []
  for (let k = 1; k <= CORE_SIDES; k++) {
    const n = (k % CORE_SIDES) + 1
    tris.push(...(sQuad === sModel ? [0, k, n] : [0, n, k]))
  }
  const count = q.length
  const mesh = {
    ...json,
    positions: [...q.flatMap((c) => c.p), ...json.positions],
    normals: [...q.flatMap(() => [N[0], N[1], N[2]]), ...json.normals],
    uvs: [...q.flatMap((c) => c.uv), ...json.uvs],
    indices: [...tris, ...json.indices.map((i) => i + count)],
  }
  return { mesh, coreTris: CORE_SIDES }
}

/**
 * Модель кубика по дизайну: скругление рёбер (у полых форм его нет) и картинка внутри хрусталя.
 * Треугольники граней сдвинуты на coreTris (пластинка идёт первой).
 */
export function dieMesh<T extends MeshData>(json: T, models: Models, design: DiceDesign, die: DieKind): { mesh: T; coreTris: number } {
  const hollow = design.dice[die].shape === 'hollow'
  const shaped = hollow ? json : withEdges(json, design.bevel)
  const core = withCore(shaped, models, design, die)
  if (hollow || !isGlassy(design.finish) || !design.shards?.count) return core
  // осколки — перед пластинкой картинки: обе вещи внутри, грани рисуются после них
  const faces = layoutOf(models, die, design.dice[die].shape).faces
  const planes = faces.flatMap((f) =>
    f.frame ? [{ n: f.frame.n, d: f.frame.n[0] * f.frame.o[0] + f.frame.n[1] * f.frame.o[1] + f.frame.n[2] * f.frame.o[2] }] : [],
  )
  const inner = Math.min(...planes.map((p) => Math.abs(p.d)))
  const sh = prependShards(core.mesh, planes, inner, design.shards)
  return { mesh: sh.mesh, coreTris: core.coreTris + sh.tris }
}
