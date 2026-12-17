/**
 * Рельеф сцены: возвышенности из мазков кисти высот — вид строго сверху, как на рисованных картах.
 *
 * - Мазки → поле высот в футах на сетке texel px (растр на CPU, раз за правку).
 * - Шейдер: край — «билинейно, затем к ближайшему уровню»: контур гладкий, уровни ровные;
 *   координата плавно гуляет (шум заранее в текстуре) — край органичный.
 * - Для каждой точки возвышенности ищется расстояние до края (кольца + деление пополам):
 *   от него — бугристая кромка тушью, у края 1–3 ряда каменных «подушек» уступа
 *   (у южных краёв шире: взгляд чуть с юга), выше — каменная площадка, к середине
 *   переходящая в булыжник и траву.
 * - Падающая тень — луч к солнцу по полю, мягкая полутень; у подножия земля темнее.
 * - Считается один раз в текстуру (SceneRenderer), а не каждый кадр.
 */
import { GlProgram, Mesh, MeshGeometry, Shader, Texture } from 'pixi.js'
import type { Pt } from '../maps/types'
import type { ReliefStroke } from './types'
import { canvas2d } from '../lib/canvas'
import { KeyedMemo } from '../lib/memo'
import { canvasTexture } from './textures'
import { OFFSET, SCALE, fallFragment, fragment, vertex } from './reliefShaders'

/**
 * Палитры камня (ключ scene.relief.cliff `ink:<id>`): rock/dark — светлая и тёмная сторона уступа,
 * top — площадка поверху, rim — насколько площадку покрывает камень (0 — только уступ).
 */
export type InkCliff = { id: string; label: string; rock: string; dark: string; top: string; rim: number }
export const INK_CLIFFS: InkCliff[] = [
  { id: 'ink:stone', label: 'Серый камень', rock: '#b8b29a', dark: '#77725f', top: '#a7a38b', rim: 0.92 },
  { id: 'ink:earth', label: 'Бурый камень', rock: '#ab9374', dark: '#6c5843', top: '#9b8669', rim: 0.92 },
  { id: 'ink:sandstone', label: 'Песчаник', rock: '#d58a52', dark: '#97502d', top: '#cf9562', rim: 0.85 },
  { id: 'ink:granite', label: 'Гранит', rock: '#a6a8a9', dark: '#5f6268', top: '#999b9b', rim: 0.9 },
  { id: 'ink:basalt', label: 'Базальт', rock: '#6f6c74', dark: '#3a3840', top: '#67646c', rim: 0.9 },
  { id: 'ink:grass', label: 'Травяной склон', rock: '#9c8f6c', dark: '#5f553e', top: '#8a8a5c', rim: 0 },
]
/** по умолчанию — серый камень; ключи старых библиотечных полос тоже рисуются им */
export const DEFAULT_CLIFF = 'ink:stone'
export const inkCliff = (key: string | null | undefined): InkCliff => INK_CLIFFS.find((c) => c.id === key) ?? INK_CLIFFS[0]
/** цвет туши контуров */
export const INK = '#2a1d14'
const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}
/** ширина уступа: доля px на фут (ppf) на фут перепада; 0.5 — уступ 10 футов ≈ четверть клетки */
export const DEFAULT_FACE = 0.5
const LEDGE_K = 0.25
/** ширина уступа, px: перепад · face · ppf · 0.25; у южного края (south 0…1) шире */
export const ledgePx = (drop: number, facePx: number, south: number) =>
  Math.min(90, Math.max(6, drop * facePx * LEDGE_K)) * (0.75 + 0.5 * Math.max(0, Math.min(1, south)))

export interface ReliefField {
  /** высоты, футы, построчно */
  h: Float32Array
  /** размер сетки */
  gw: number
  gh: number
  /** px мира на ячейку */
  texel: number
  /** наибольший перепад: на сколько искать стенку и тень */
  maxDrop: number
  /** самый низкий уровень, футы: ниже него ободка не бывает */
  minH: number
}

/** Ячейка сетки: не мельче 4 px и не больше 1024 ячеек по стороне */
export const texelFor = (w: number, h: number) => Math.max(4, Math.ceil(Math.max(w, h) / 1024))

function distSeg(px: number, py: number, a: Pt, b: Pt): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const l2 = dx * dx + dy * dy
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / l2)) : 0
  return Math.hypot(px - a.x - dx * t, py - a.y - dy * t)
}

/** Поле высот из мазков по порядку: set — равно, raise — не ниже, lower — не выше, add — ярус поверх. */
export function reliefField(strokes: readonly ReliefStroke[], w: number, h: number, texel = texelFor(w, h)): ReliefField {
  const gw = Math.max(1, Math.ceil(w / texel))
  const gh = Math.max(1, Math.ceil(h / texel))
  const H = new Float32Array(gw * gh)
  const mark = new Uint8Array(gw * gh)
  for (const s of strokes) {
    const pts = s.points.length ? s.points : []
    if (!pts.length || s.radius <= 0) continue
    mark.fill(0)
    const r = s.radius
    // ячейки мазка: центр ячейки в радиусе от ломаной
    const segs: [Pt, Pt][] = pts.length === 1 ? [[pts[0], pts[0]]] : pts.slice(1).map((b, i) => [pts[i], b])
    for (const [a, b] of segs) {
      const x0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - r) / texel))
      const x1 = Math.min(gw - 1, Math.ceil((Math.max(a.x, b.x) + r) / texel))
      const y0 = Math.max(0, Math.floor((Math.min(a.y, b.y) - r) / texel))
      const y1 = Math.min(gh - 1, Math.ceil((Math.max(a.y, b.y) + r) / texel))
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const i = y * gw + x
          if (mark[i]) continue
          if (distSeg((x + 0.5) * texel, (y + 0.5) * texel, a, b) <= r) mark[i] = 1
        }
    }
    const v = s.height_ft
    for (let i = 0; i < H.length; i++) {
      if (!mark[i]) continue
      H[i] = s.mode === 'raise' ? Math.max(H[i], v) : s.mode === 'lower' ? Math.min(H[i], v) : s.mode === 'add' ? H[i] + v : v
    }
  }
  let lo = 0
  let hi = 0
  for (let i = 0; i < H.length; i++) {
    if (H[i] < lo) lo = H[i]
    if (H[i] > hi) hi = H[i]
  }
  return { h: H, gw, gh, texel, maxDrop: hi - lo, minH: lo }
}

/** Высота в точке мира, футы (для игры и курсора); вне поля — 0 */
export function heightAt(f: ReliefField, p: Pt): number {
  const x = Math.floor(p.x / f.texel)
  const y = Math.floor(p.y / f.texel)
  if (x < 0 || y < 0 || x >= f.gw || y >= f.gh) return 0
  return f.h[y * f.gw + x]
}

/** Размытие поля (два прохода окна 3×3 ≈ гаусс в клетку): по нему считается контур — без «лесенки» клеток */
export function smoothField(f: ReliefField): Float32Array {
  const { gw, gh } = f
  let src = f.h
  for (let pass = 0; pass < 2; pass++) {
    const tmp = new Float32Array(gw * gh)
    const dst = new Float32Array(gw * gh)
    for (let y = 0; y < gh; y++)
      for (let x = 0; x < gw; x++) {
        const i = y * gw + x
        tmp[i] = (src[y * gw + Math.max(0, x - 1)] + src[i] + src[y * gw + Math.min(gw - 1, x + 1)]) / 3
      }
    for (let y = 0; y < gh; y++)
      for (let x = 0; x < gw; x++) dst[y * gw + x] = (tmp[Math.max(0, y - 1) * gw + x] + tmp[y * gw + x] + tmp[Math.min(gh - 1, y + 1) * gw + x]) / 3
    src = dst
  }
  return src
}

/**
 * Поле в холст шириной 2·gw: слева — высоты как есть, справа — размытые (smoothField).
 * Высота 16 битами в R и G (непрозрачно — premultiplied не портит).
 */
export function fieldCanvas(f: ReliefField): HTMLCanvasElement {
  const [c, x] = canvas2d(f.gw * 2, f.gh)
  const img = x.createImageData(f.gw * 2, f.gh)
  const sm = smoothField(f)
  const put = (o: number, ft: number) => {
    const v = Math.max(0, Math.min(65535, Math.round((ft + OFFSET) * SCALE)))
    img.data[o] = v >> 8
    img.data[o + 1] = v & 255
    img.data[o + 2] = 0
    img.data[o + 3] = 255
  }
  for (let y = 0; y < f.gh; y++)
    for (let i = 0; i < f.gw; i++) {
      put((y * f.gw * 2 + i) * 4, f.h[y * f.gw + i])
      put((y * f.gw * 2 + f.gw + i) * 4, sm[y * f.gw + i])
    }
  x.putImageData(img, 0, 0)
  return c
}

let program: GlProgram | null = null

export interface ReliefParams {
  mapW: number
  mapH: number
  field: ReliefField
  /** px мира на фут */
  ppf: number
  /** ширина уступа на фут, доля ppf (см. ledgePx) */
  face: number
  /** палитра камня: ключ `ink:*` (неизвестный — серый камень) */
  style?: string | null
  /** направление, куда падают тени (единичный) */
  sun: Pt
  /** длина тени на фут высоты, px (0 — солнца нет) */
  shadowK: number
  /** непрозрачность тени */
  shadowA: number
  /** насколько гуляет край, px */
  warp?: number
  /** вода сцены: под ней рельеф не рисуется (кроме тени), а на уступах под водой — водопады */
  water?: ReliefWater | null
}

/** поле воды для рельефа: текстура water.ts (R = 0.5 + sd/(2·range)) и её размер в мире */
export interface ReliefWater {
  tex: Texture
  w: number
  h: number
  range: number
}

/** до куда от подножия водопада расходится пена, px */
export const FALL_FOAM_PX = 64

// плавный шум для изгиба края: сетка через 16 px, считается раз на размер карты
const hashJs = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}
function noiseJs(x: number, y: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const a = hashJs(ix, iy)
  const b = hashJs(ix + 1, iy)
  const c = hashJs(ix, iy + 1)
  const d = hashJs(ix + 1, iy + 1)
  return (a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy) * 2 - 1
}
/** насколько гуляет край, px: шейдер сдвигает точку на warpAt · WARP_PX */
export const WARP_PX = 9
/** плавный сдвиг края в точке мира, −1…1 по осям (то же, что в текстуре шейдера) */
export function warpAt(px: number, py: number): [number, number] {
  const wx = noiseJs(px / 110, py / 110) * 0.6 + noiseJs(px / 46 + 9.1, py / 46) * 0.4
  const wy = noiseJs(px / 110 + 13.7, py / 110 + 5.2) * 0.6 + noiseJs(px / 46, py / 46 + 3.3) * 0.4
  return [Math.max(-1, Math.min(1, wx)), Math.max(-1, Math.min(1, wy))]
}
const warpMemo = new KeyedMemo<Texture>((t) => t.destroy(true))
function warpTexture(w: number, h: number): Texture {
  return warpMemo.get([w, h], () => buildWarp(w, h))
}
function buildWarp(w: number, h: number): Texture {
  const step = 16
  const cw = Math.max(2, Math.ceil(w / step))
  const ch = Math.max(2, Math.ceil(h / step))
  const [c, x] = canvas2d(cw, ch)
  const img = x.createImageData(cw, ch)
  for (let j = 0; j < ch; j++)
    for (let i = 0; i < cw; i++) {
      const px = (i + 0.5) * step
      const py = (j + 0.5) * step
      const [wx, wy] = warpAt(px, py)
      const o = (j * cw + i) * 4
      img.data[o] = Math.round((wx * 0.5 + 0.5) * 255)
      img.data[o + 1] = Math.round((wy * 0.5 + 0.5) * 255)
      img.data[o + 2] = 0
      img.data[o + 3] = 255
    }
  x.putImageData(img, 0, 0)
  return canvasTexture(c)
}

/** Ресурсы шейдера рельефа (общие у картинки рельефа и карты водопадов) */
function reliefResources(fieldTex: Texture, p: ReliefParams, reach: number) {
  const { mapW: w, mapH: h } = p
  const facePx = p.face * p.ppf
  const pal = inkCliff(p.style)
  const rimW = Math.max(30, p.ppf * 6)
  const shadow = p.shadowK > 0 ? Math.min(4000, p.field.maxDrop * p.shadowK + 4) : 0
  const wt = p.water ?? null
  return {
    uField: fieldTex.source,
    uWarpTex: warpTexture(w, h).source,
    uWater: (wt?.tex ?? Texture.WHITE).source,
    reliefUniforms: {
      uGrid: { value: [p.field.gw, p.field.gh], type: 'vec2<f32>' },
      uTexel: { value: p.field.texel, type: 'f32' },
      uMapSize: { value: [w, h], type: 'vec2<f32>' },
      uWarp: { value: p.warp ?? WARP_PX, type: 'f32' },
      uLedge: { value: facePx * LEDGE_K, type: 'f32' },
      uReach: { value: reach, type: 'f32' },
      uSun: { value: [p.sun.x, p.sun.y], type: 'vec2<f32>' },
      uShadowK: { value: p.shadowK, type: 'f32' },
      uMaxShadow: { value: shadow, type: 'f32' },
      uShadowA: { value: p.shadowA, type: 'f32' },
      uRock: { value: rgb(pal.rock), type: 'vec3<f32>' },
      uRockDark: { value: rgb(pal.dark), type: 'vec3<f32>' },
      uTop: { value: rgb(pal.top), type: 'vec3<f32>' },
      uInk: { value: rgb(INK), type: 'vec3<f32>' },
      // контур — около 1/25 клетки, не тоньше 2 px
      uLine: { value: Math.max(2, p.ppf * 0.2), type: 'f32' },
      uRim: { value: pal.rim, type: 'f32' },
      uRimW: { value: rimW, type: 'f32' },
      uMinH: { value: p.field.minH, type: 'f32' },
      uBase: { value: Math.max(0, p.field.minH), type: 'f32' },
      uWaterSize: { value: [wt?.w ?? 1, wt?.h ?? 1], type: 'vec2<f32>' },
      uWaterRange: { value: wt?.range ?? 1, type: 'f32' },
      uHasWater: { value: wt ? 1 : 0, type: 'f32' },
      uFoamR: { value: FALL_FOAM_PX, type: 'f32' },
    },
  }
}

const rect = (x0: number, y0: number, x1: number, y1: number) =>
  new MeshGeometry({
    positions: new Float32Array([x0, y0, x1, y0, x1, y1, x0, y1]),
    uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
  })

/** Прямоугольник рельефа: уступы, площадки, контуры, тени — поверх земли и путей. */
export function reliefMesh(fieldTex: Texture, p: ReliefParams): Mesh<MeshGeometry, Shader> {
  program ??= GlProgram.from({ vertex, fragment, name: 'vantage-relief' })
  const pal = inkCliff(p.style)
  const maxLedge = ledgePx(p.field.maxDrop, p.face * p.ppf, 1)
  // искать край: уступ + выступы + площадка (без площадки — только уступ)
  const reach = maxLedge * 1.5 + (pal.rim > 0 ? Math.max(30, p.ppf * 6) : 0) + 4
  const shader = new Shader({ glProgram: program, resources: reliefResources(fieldTex, p, reach) })
  return new Mesh({ geometry: rect(0, 0, p.mapW, p.mapH), shader })
}

let fallProgram: GlProgram | null = null

/**
 * Карта водопадов в рамке воды box (мир): рисовать в текстуру размером с рамку со сдвигом −box.x0, −box.y0.
 * Пусто (прозрачно) там, где нет ни падения, ни пены. Читает водный шейдер.
 */
export function fallMesh(fieldTex: Texture, p: ReliefParams, box: { x0: number; y0: number; x1: number; y1: number }): Mesh<MeshGeometry, Shader> {
  fallProgram ??= GlProgram.from({ vertex, fragment: fallFragment, name: 'vantage-falls' })
  const reach = ledgePx(p.field.maxDrop, p.face * p.ppf, 1) + 4
  const shader = new Shader({ glProgram: fallProgram, resources: reliefResources(fieldTex, p, reach) })
  const mesh = new Mesh({ geometry: rect(box.x0, box.y0, box.x1, box.y1), shader })
  mesh.position.set(-box.x0, -box.y0)
  return mesh
}
