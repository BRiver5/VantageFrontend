/**
 * Вода сцены: мазки кисти (scene.water.strokes) → поле расстояний до берега → шейдер с волнами.
 *
 * - Мазки по порядку на сетке texel px: вода или суша (erase).
 * - Расстояние до берега со знаком (внутри +, снаружи −) — двухпроходная фаска (chamfer), в px.
 *   В текстуру кладётся 0.5 + sd/(2·range): линейная выборка даёт гладкий берег без лесенки.
 * - Шейдер: цвет — по расстоянию от берега (у берега голубая, к середине тёмная), берег рваный,
 *   обведён тёмной кромкой; волны — два слоя шума, бегущие в разные стороны. Снаружи на земле —
 *   лёгкая голубизна и тёмные штрихи откоса поперёк берега. Пена прибоя — только у моря.
 * - Водопады: где вода лежит на уступе рельефа — падающая струя (полосы бегут вниз по склону, светлая
 *   кромка сверху, пена внизу), у подножия — пенные дуги, расходящиеся по течению. Где они, считает
 *   рельеф раз за правку (relief.ts fallMesh) в текстуру uFall; здесь только анимация.
 * - Камни в воде (waterRocks — раскладываются сами, плотность scene.water.rocks) рисуются векторно
 *   поверх воды; вокруг них и вокруг объектов, стоящих в воде, — круги на воде (uRings).
 * - Время (uTime) двигает волны каждый кадр: SceneRenderer.render обновляет одну форму.
 */
import { GlProgram, Graphics, Mesh, MeshGeometry, Shader, Texture } from 'pixi.js'
import type { Pt } from '../maps/types'
import type { SceneWater, WaterStroke, WaterStyle } from './types'
import { canvas2d } from '../lib/canvas'
import { fragment, vertex } from './waterShaders'

/** на сколько px от берега вглубь вода темнеет до глубокой */
export const WATER_RANGE = 160

export interface WaterField {
  /** расстояние до берега со знаком, px (внутри +) */
  sd: Float32Array
  gw: number
  gh: number
  texel: number
  /** рамка воды в мире (с запасом на пену и кромку) или null — воды нет */
  box: { x0: number; y0: number; x1: number; y1: number } | null
}

export const waterTexel = (w: number, h: number) => Math.max(4, Math.ceil(Math.max(w, h) / 1024))

function distSeg(px: number, py: number, a: Pt, b: Pt): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const l2 = dx * dx + dy * dy
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / l2)) : 0
  return Math.hypot(px - a.x - dx * t, py - a.y - dy * t)
}

/** Расстояние (в ячейках) до ближайшей ячейки, где src = 0: фаска 3-4 в два прохода */
function chamfer(src: Uint8Array, gw: number, gh: number): Float32Array {
  const INF = 1e9
  const d = new Float32Array(gw * gh)
  for (let i = 0; i < d.length; i++) d[i] = src[i] ? INF : 0
  const a = 1
  const b = Math.SQRT2
  for (let y = 0; y < gh; y++)
    for (let x = 0; x < gw; x++) {
      const i = y * gw + x
      if (!d[i]) continue
      let v = d[i]
      if (x > 0) v = Math.min(v, d[i - 1] + a)
      if (y > 0) {
        v = Math.min(v, d[i - gw] + a)
        if (x > 0) v = Math.min(v, d[i - gw - 1] + b)
        if (x < gw - 1) v = Math.min(v, d[i - gw + 1] + b)
      }
      d[i] = v
    }
  for (let y = gh - 1; y >= 0; y--)
    for (let x = gw - 1; x >= 0; x--) {
      const i = y * gw + x
      if (!d[i]) continue
      let v = d[i]
      if (x < gw - 1) v = Math.min(v, d[i + 1] + a)
      if (y < gh - 1) {
        v = Math.min(v, d[i + gw] + a)
        if (x < gw - 1) v = Math.min(v, d[i + gw + 1] + b)
        if (x > 0) v = Math.min(v, d[i + gw - 1] + b)
      }
      d[i] = v
    }
  return d
}

/** Поле воды из мазков по порядку (вода / суша), расстояние до берега со знаком */
export function waterField(strokes: readonly WaterStroke[], w: number, h: number, texel = waterTexel(w, h)): WaterField {
  const gw = Math.max(1, Math.ceil(w / texel))
  const gh = Math.max(1, Math.ceil(h / texel))
  const wet = new Uint8Array(gw * gh)
  for (const s of strokes) {
    if (!s.points.length || s.radius <= 0) continue
    const r = s.radius
    const v = s.erase ? 0 : 1
    const segs: [Pt, Pt][] = s.points.length === 1 ? [[s.points[0], s.points[0]]] : s.points.slice(1).map((b, i) => [s.points[i], b])
    for (const [a, b] of segs) {
      const x0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - r) / texel))
      const x1 = Math.min(gw - 1, Math.ceil((Math.max(a.x, b.x) + r) / texel))
      const y0 = Math.max(0, Math.floor((Math.min(a.y, b.y) - r) / texel))
      const y1 = Math.min(gh - 1, Math.ceil((Math.max(a.y, b.y) + r) / texel))
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (distSeg((x + 0.5) * texel, (y + 0.5) * texel, a, b) <= r) wet[y * gw + x] = v
    }
  }
  const inside = chamfer(wet, gw, gh)
  const dry = new Uint8Array(wet.length)
  let any = false
  let x0 = gw
  let y0 = gh
  let x1 = -1
  let y1 = -1
  for (let i = 0; i < wet.length; i++) {
    dry[i] = wet[i] ? 0 : 1
    if (wet[i]) {
      any = true
      const x = i % gw
      const y = (i - x) / gw
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
  }
  const outside = any ? chamfer(dry, gw, gh) : new Float32Array(wet.length)
  const sd = new Float32Array(wet.length)
  // берег — посередине между мокрой и сухой ячейкой
  for (let i = 0; i < sd.length; i++) sd[i] = (wet[i] ? inside[i] - 0.5 : -(outside[i] - 0.5)) * texel
  const pad = 48
  const box = any
    ? { x0: Math.max(0, x0 * texel - pad), y0: Math.max(0, y0 * texel - pad), x1: Math.min(w, (x1 + 1) * texel + pad), y1: Math.min(h, (y1 + 1) * texel + pad) }
    : null
  return { sd, gw, gh, texel, box }
}

/** Вода в точке мира (для курсора и игры) */
export function isWater(f: WaterField, p: Pt): boolean {
  const x = Math.floor(p.x / f.texel)
  const y = Math.floor(p.y / f.texel)
  return x >= 0 && y >= 0 && x < f.gw && y < f.gh && f.sd[y * f.gw + x] > 0
}

/** Поле в холст: R = 0.5 + sd/(2·range), непрозрачно (premultiplied не портит) */
export function waterCanvas(f: WaterField, range = WATER_RANGE): HTMLCanvasElement {
  const [c, x] = canvas2d(f.gw, f.gh)
  const img = x.createImageData(f.gw, f.gh)
  for (let i = 0; i < f.sd.length; i++) {
    const v = Math.max(0, Math.min(255, Math.round((0.5 + f.sd[i] / (2 * range)) * 255)))
    img.data[i * 4] = v
    img.data[i * 4 + 1] = v
    img.data[i * 4 + 2] = v
    img.data[i * 4 + 3] = 255
  }
  x.putImageData(img, 0, 0)
  return c
}

/**
 * Штрихи откоса на берегу (как на рисованных картах): короткие прямые чёрточки поперёк берега,
 * от воды наружу, разной длины и с пропусками. Рисуются раз в холст размером с рамку воды
 * (не больше 2048 px по стороне); маска — в альфе. Начинаются чуть внутри воды: берег в шейдере
 * гуляет шумом, а под водой штрих не виден — так он всегда начинается от самой кромки.
 */
export function bankCanvas(f: WaterField): HTMLCanvasElement | null {
  const b = f.box
  if (!b) return null
  const bw = b.x1 - b.x0
  const bh = b.y1 - b.y0
  const scale = Math.min(1, 2048 / Math.max(bw, bh))
  const [c, x] = canvas2d(Math.max(1, Math.ceil(bw * scale)), Math.max(1, Math.ceil(bh * scale)))
  x.scale(scale, scale)
  x.translate(-b.x0, -b.y0)
  x.strokeStyle = '#fff'
  x.lineWidth = 1.4
  x.lineCap = 'round'
  x.beginPath()
  for (const [px, py, nx, ny, len] of bankHatches(f)) {
    x.moveTo(px + nx * 12, py + ny * 12)
    x.lineTo(px - nx * len, py - ny * len)
  }
  x.stroke()
  return c
}

/** Расстояние до берега в точке мира, px (внутри +): билинейно по полю */
export function sdAt(f: WaterField, wx: number, wy: number): number {
  const { gw, gh, texel, sd } = f
  const gx = Math.max(0, Math.min(gw - 1.001, wx / texel - 0.5))
  const gy = Math.max(0, Math.min(gh - 1.001, wy / texel - 0.5))
  const i = Math.floor(gx)
  const j = Math.floor(gy)
  const fx = gx - i
  const fy = gy - j
  const i1 = Math.min(gw - 1, i + 1)
  const j1 = Math.min(gh - 1, j + 1)
  const a = sd[j * gw + i] + (sd[j * gw + i1] - sd[j * gw + i]) * fx
  const c = sd[j1 * gw + i] + (sd[j1 * gw + i1] - sd[j1 * gw + i]) * fx
  return a + (c - a) * fy
}

/** плотность камней в воде по умолчанию (scene.water.rocks) */
export const DEFAULT_ROCKS = 0.5
/** докуда от края камня расходятся круги, px */
export const RING_PX = 48

export type WaterRock = { x: number; y: number; r: number; seed: number }

/**
 * Камни в воде: сетка с шагом ~1.1 клетки, точка сдвинута хэшем; камень остаётся с вероятностью по
 * плотности (у берега чаще, на глубине реже), целиком или почти целиком в воде. avoid — где камней
 * не надо (край рельефа: там водопад). Раскладка детерминирована: та же вода — те же камни.
 */
export function waterRocks(f: WaterField, density: number, cell: number, avoid?: (x: number, y: number) => boolean): WaterRock[] {
  const b = f.box
  if (!b || density <= 0) return []
  const step = Math.max(24, cell * 1.1)
  const out: WaterRock[] = []
  for (let gy = Math.floor(b.y0 / step); gy * step < b.y1; gy++)
    for (let gx = Math.floor(b.x0 / step); gx * step < b.x1; gx++) {
      const h = hash2(gx * 1.3 + 0.17, gy * 0.7 + 3.1)
      const x = (gx + 0.15 + 0.7 * hash2(gx, gy + 9.4)) * step
      const y = (gy + 0.15 + 0.7 * hash2(gx + 4.2, gy)) * step
      const r = cell * (0.11 + 0.12 * hash2(gy, gx + 1.9))
      const d = sdAt(f, x, y)
      if (d < r * 0.4) continue
      const keep = density * (d < r * 3 ? 0.55 : 0.22)
      if (h > keep) continue
      if (avoid?.(x, y)) continue
      out.push({ x, y, r, seed: hash2(gx + 7.7, gy - 2.3) })
    }
  return out
}

/**
 * Близость к камням для кругов на воде: R = 1 у края камня → 0 в RING_PX от него (максимум по камням), G = 1 внутри;
 * холст по рамке воды не больше 1024 px по стороне.
 */
export function ringCanvas(f: WaterField, sources: readonly { x: number; y: number; r: number }[]): HTMLCanvasElement | null {
  const b = f.box
  if (!b || !sources.length) return null
  const bw = b.x1 - b.x0
  const bh = b.y1 - b.y0
  const scale = Math.min(1, 1024 / Math.max(bw, bh))
  const [c, x] = canvas2d(Math.max(1, Math.ceil(bw * scale)), Math.max(1, Math.ceil(bh * scale)))
  x.fillStyle = '#000'
  x.fillRect(0, 0, c.width, c.height)
  x.scale(scale, scale)
  x.translate(-b.x0, -b.y0)
  x.globalCompositeOperation = 'lighten'
  for (const q of sources) {
    const R = q.r + RING_PX
    const g = x.createRadialGradient(q.x, q.y, 0, q.x, q.y, R)
    g.addColorStop(0, '#f00')
    g.addColorStop(q.r / R, '#f00')
    g.addColorStop(1, '#000')
    x.fillStyle = g
    x.beginPath()
    x.arc(q.x, q.y, R, 0, Math.PI * 2)
    x.fill()
  }
  // G — внутри камня или объекта: там ни колец, ни светлой кромки (lighten по каналам R не трогает)
  x.fillStyle = '#00ff00'
  for (const q of sources) {
    x.beginPath()
    x.arc(q.x, q.y, Math.max(1, q.r - 1.5), 0, Math.PI * 2)
    x.fill()
  }
  return c
}

/** Камни векторно: тень по солнцу, тёмный низ, светлый верх, блик, обводка тушью */
export function rockGraphics(rocks: readonly WaterRock[], sun: Pt): Graphics {
  const g = new Graphics()
  for (const k of rocks) {
    const n = 9
    const pts: number[] = []
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k.seed * 6.28
      const rr = k.r * (0.82 + 0.28 * hash2(k.seed * 31 + i, i * 1.7))
      // чуть сплюснуты — галька, а не шар
      pts.push(k.x + Math.cos(a) * rr * 1.12, k.y + Math.sin(a) * rr * 0.9)
    }
    const shift = (dx: number, dy: number, sc: number) => pts.map((v, i) => (i % 2 ? k.y + (v - k.y) * sc + dy : k.x + (v - k.x) * sc + dx))
    g.poly(shift(sun.x * k.r * 0.4, sun.y * k.r * 0.4, 1.02), true).fill({ color: 0x0b2a33, alpha: 0.35 })
    g.poly(pts, true).fill({ color: 0x6f6a5e })
    g.poly(shift(-k.r * 0.12, -k.r * 0.16, 0.78), true).fill({ color: 0x9c9686 })
    g.poly(shift(-k.r * 0.3, -k.r * 0.32, 0.32), true).fill({ color: 0xc4bfb0, alpha: 0.8 })
    g.poly(pts, true).stroke({ width: Math.max(1.2, k.r * 0.13), color: 0x2a1d14, join: 'round' })
  }
  return g
}

const hash2 = (a: number, b: number) => {
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453
  return v - Math.floor(v)
}

/** Штрихи: точка на берегу, направление к воде (единичное), длина наружу; шаг ~7 px вдоль берега */
export function bankHatches(f: WaterField, step = 7): [number, number, number, number, number][] {
  const { gw, gh, texel, sd } = f
  const at = (wx: number, wy: number) => sdAt(f, wx, wy)
  const out: [number, number, number, number, number][] = []
  let carry = 0
  for (let y = 0; y < gh - 1; y++)
    for (let xx = 0; xx < gw - 1; xx++) {
      const v = [sd[y * gw + xx], sd[y * gw + xx + 1], sd[(y + 1) * gw + xx + 1], sd[(y + 1) * gw + xx]]
      const pos = v.filter((q) => q > 0).length
      if (pos === 0 || pos === 4) continue
      // точки пересечения нуля на рёбрах клетки (между центрами ячеек)
      const corners: [number, number][] = [
        [xx, y],
        [xx + 1, y],
        [xx + 1, y + 1],
        [xx, y + 1],
      ]
      const pts: [number, number][] = []
      for (let k = 0; k < 4; k++) {
        const a = v[k]
        const b2 = v[(k + 1) % 4]
        if (a > 0 === b2 > 0) continue
        const t = a / (a - b2)
        const [ax, ay] = corners[k]
        const [bx, by] = corners[(k + 1) % 4]
        pts.push([(ax + (bx - ax) * t + 0.5) * texel, (ay + (by - ay) * t + 0.5) * texel])
      }
      if (pts.length < 2) continue
      const [[x0, y0], [x1, y1]] = pts
      const L = Math.hypot(x1 - x0, y1 - y0)
      carry += L
      while (carry >= step) {
        carry -= step
        const t = Math.min(1, Math.max(0, 1 - carry / Math.max(L, 1e-6)))
        const qx = x0 + (x1 - x0) * t
        const qy = y0 + (y1 - y0) * t
        const r = hash2(Math.round(qx), Math.round(qy))
        if (r < 0.25) continue
        // к воде — туда, где расстояние растёт; шаг в 2 клетки сглаживает лесенку поля
        const e = texel * 2
        let nx = at(qx + e, qy) - at(qx - e, qy)
        let ny = at(qx, qy + e) - at(qx, qy - e)
        const nl = Math.hypot(nx, ny)
        if (nl < 1e-6) continue
        // лёгкий разброс угла — рука, а не линейка
        const ang = (hash2(qy, qx) - 0.5) * 0.35
        nx /= nl
        ny /= nl
        const cs = Math.cos(ang)
        const sn = Math.sin(ang)
        out.push([qx, qy, nx * cs - ny * sn, nx * sn + ny * cs, 5 + 11 * hash2(qx * 0.37, qy * 1.7)])
      }
    }
  return out
}

/** Цвета и характер воды по стилю */
export interface WaterLook {
  /** у берега и на глубине */
  shallow: [number, number, number]
  deep: [number, number, number]
  /** пена у подножия водопадов */
  foam: number
  clarity: number
  waves: number
  /** пена прибоя по берегу (только море) */
  shore: number
  /** голубизна земли вокруг */
  bank: number
  /** штрихи откоса на берегу */
  hatch: number
  /** на сколько px от берега вода темнеет до глубокой */
  deepAt: number
}

export const WATER_LOOKS: Record<WaterStyle, WaterLook> = {
  lake: { shallow: [0.33, 0.68, 0.8], deep: [0.05, 0.27, 0.38], foam: 0.75, clarity: 0.55, waves: 0.45, shore: 0, bank: 1, hatch: 1, deepAt: 70 },
  river: { shallow: [0.3, 0.69, 0.8], deep: [0.04, 0.29, 0.38], foam: 0.9, clarity: 0.6, waves: 0.4, shore: 0, bank: 1, hatch: 1, deepAt: 46 },
  sea: { shallow: [0.3, 0.63, 0.68], deep: [0.05, 0.18, 0.34], foam: 1.0, clarity: 0.45, waves: 1.0, shore: 1, bank: 0.5, hatch: 0.3, deepAt: 160 },
  swamp: { shallow: [0.36, 0.4, 0.22], deep: [0.16, 0.2, 0.12], foam: 0.25, clarity: 0.25, waves: 0.25, shore: 0, bank: 0.6, hatch: 0.6, deepAt: 90 },
}

export const WATER_STYLES: { id: WaterStyle; label: string }[] = [
  { id: 'lake', label: 'Озеро' },
  { id: 'river', label: 'Река' },
  { id: 'sea', label: 'Море' },
  { id: 'swamp', label: 'Болото' },
]

let program: GlProgram | null = null

export interface WaterParams {
  field: WaterField
  look: WaterLook
  /** множитель силы волн сцены (scene.water.waves) */
  waves: number
  /** куда падают тени (единичный): блики с другой стороны */
  sun: Pt
  /** яркость дня 0..1: ночью без бликов */
  light: number
  /** штрихи откоса (bankCanvas) по рамке воды */
  bank?: Texture | null
  /** близость к камням для кругов на воде (ringCanvas) */
  rings?: Texture | null
  /** карта водопадов (relief.ts fallMesh) и её рамка в мире; нет рельефа — null */
  fall?: { tex: Texture; box: { x0: number; y0: number; x1: number; y1: number }; foam: number } | null
}

/** Меш воды (рамка воды с запасом): шейдер с формой uTime — двигать каждый кадр */
export function waterMesh(fieldTex: Texture, p: WaterParams): Mesh<MeshGeometry, Shader> | null {
  const b = p.field.box
  if (!b) return null
  program ??= GlProgram.from({ vertex, fragment, name: 'vantage-water' })
  const geometry = new MeshGeometry({
    positions: new Float32Array([b.x0, b.y0, b.x1, b.y0, b.x1, b.y1, b.x0, b.y1]),
    uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
  })
  const fb = p.fall?.box
  const shader = new Shader({
    glProgram: program,
    resources: {
      uField: fieldTex.source,
      uFall: (p.fall?.tex ?? Texture.EMPTY).source,
      uBankTex: (p.bank ?? Texture.EMPTY).source,
      uRings: (p.rings ?? Texture.EMPTY).source,
      waterUniforms: {
        uFieldSize: { value: [p.field.gw * p.field.texel, p.field.gh * p.field.texel], type: 'vec2<f32>' },
        uRange: { value: WATER_RANGE, type: 'f32' },
        uTime: { value: 0, type: 'f32' },
        uShallow: { value: p.look.shallow, type: 'vec3<f32>' },
        uDeep: { value: p.look.deep, type: 'vec3<f32>' },
        uFoam: { value: p.look.foam, type: 'f32' },
        uShore: { value: p.look.shore, type: 'f32' },
        uBank: { value: p.look.bank, type: 'f32' },
        uHatch: { value: p.bank ? p.look.hatch : 0, type: 'f32' },
        uDeepAt: { value: p.look.deepAt, type: 'f32' },
        uBox: { value: [b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0], type: 'vec4<f32>' },
        uHasRings: { value: p.rings ? 1 : 0, type: 'f32' },
        uRingR: { value: RING_PX, type: 'f32' },
        uClarity: { value: p.look.clarity, type: 'f32' },
        uWaves: { value: p.look.waves * p.waves, type: 'f32' },
        uSun: { value: [p.sun.x, p.sun.y], type: 'vec2<f32>' },
        uLight: { value: p.light, type: 'f32' },
        uFallBox: { value: fb ? [fb.x0, fb.y0, fb.x1 - fb.x0, fb.y1 - fb.y0] : [0, 0, 1, 1], type: 'vec4<f32>' },
        uHasFall: { value: p.fall ? 1 : 0, type: 'f32' },
        uFoamR: { value: p.fall?.foam ?? 1, type: 'f32' },
      },
    },
  })
  return new Mesh({ geometry, shader })
}

/** Поменять время у меша воды (секунды) */
export function setWaterTime(mesh: Mesh<MeshGeometry, Shader>, seconds: number) {
  const u = (mesh.shader?.resources as { waterUniforms?: { uniforms: { uTime: number } } } | undefined)?.waterUniforms
  if (u) u.uniforms.uTime = seconds
}

export const sceneWater = (w: SceneWater | null | undefined): SceneWater | null => (w && Array.isArray(w.strokes) && w.strokes.length ? w : null)
