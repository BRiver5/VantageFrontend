/**
 * Рельеф сцены: утёсы из мазков кисти высот (как в RPG Map Maker).
 *
 * - Мазки → поле высот в футах на сетке texel px (растр на CPU, раз за правку).
 * - Шейдер: край — «билинейно, затем к ближайшему уровню»: контур гладкий,
 *   а уровни ровные; координата чуть гуляет шумом — край органичный.
 * - Вид сверху под углом: обрыв высотой ΔH свисает к югу полосой длиной
 *   ΔH·face·ppf — стенка утёса (полоса из библиотеки: сверху кромка, снизу тень).
 *   Северные и боковые края — только контур.
 * - Тень обрыва — луч к солнцу по полю: выше, чем позволяет угол солнца, — тень.
 *   Стенка к солнцу светлее, от солнца темнее.
 * - Считается один раз в текстуру (SceneRenderer), а не каждый кадр.
 */
import { GlProgram, Mesh, MeshGeometry, Shader, Texture } from 'pixi.js'
import type { Pt } from '../maps/types'
import type { ReliefStroke } from './types'

/** стенка утёса по умолчанию: «Гранит утёс средний» из библиотеки */
export const DEFAULT_CLIFF = '2e8cf262-826d-491e-b3d9-254c1accc0fc'
/** длина стенки на фут высоты, в px на фут (ppf): 0.5 — стенка 10 футов = 1 клетка */
export const DEFAULT_FACE = 0.5
/** запись высоты в 16 бит: (ft + OFFSET) · SCALE */
const OFFSET = 256
const SCALE = 64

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
  return { h: H, gw, gh, texel, maxDrop: hi - lo }
}

/** Высота в точке мира, футы (для игры и курсора); вне поля — 0 */
export function heightAt(f: ReliefField, p: Pt): number {
  const x = Math.floor(p.x / f.texel)
  const y = Math.floor(p.y / f.texel)
  if (x < 0 || y < 0 || x >= f.gw || y >= f.gh) return 0
  return f.h[y * f.gw + x]
}

/** Поле в холст: высота 16 битами в R и G (непрозрачно — premultiplied не портит) */
export function fieldCanvas(f: ReliefField): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = f.gw
  c.height = f.gh
  const x = c.getContext('2d')!
  const img = x.createImageData(f.gw, f.gh)
  for (let i = 0; i < f.h.length; i++) {
    const v = Math.max(0, Math.min(65535, Math.round((f.h[i] + OFFSET) * SCALE)))
    img.data[i * 4] = v >> 8
    img.data[i * 4 + 1] = v & 255
    img.data[i * 4 + 2] = 0
    img.data[i * 4 + 3] = 255
  }
  x.putImageData(img, 0, 0)
  return c
}

const vertex = /* glsl */ `
in vec2 aPosition;
in vec2 aUV;
out vec2 vWorld;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vWorld = aPosition;
}
`

const fragment = /* glsl */ `
precision highp float;
in vec2 vWorld;
out vec4 finalColor;

uniform sampler2D uField;
uniform sampler2D uCliff;
uniform vec2 uGrid;
uniform float uTexel;
uniform float uFace;
uniform float uMaxFace;
uniform float uCliffTile;
uniform float uHasCliff;
uniform vec2 uSun;
uniform float uShadowK;
uniform float uMaxShadow;
uniform float uShadowA;
uniform float uWarp;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 2.0 - 1.0;
}
float fbm(vec2 p) {
  return vnoise(p) * 0.55 + vnoise(p * 2.03 + 17.1) * 0.3 + vnoise(p * 4.11 - 9.3) * 0.15;
}

float cellH(vec2 c) {
  c = clamp(c, vec2(0.0), uGrid - 1.0);
  vec4 t = texture(uField, (c + 0.5) / uGrid);
  return (floor(t.r * 255.0 + 0.5) * 256.0 + floor(t.g * 255.0 + 0.5)) / ${SCALE.toFixed(1)} - ${OFFSET.toFixed(1)};
}

// высота: билинейно по 4 ячейкам, затем к ближайшему из их уровней — гладкий контур, ровные уступы
float H(vec2 w) {
  w += vec2(fbm(w / 95.0), fbm(w / 95.0 + 13.7)) * uWarp + vec2(vnoise(w / 22.0), vnoise(w / 22.0 + 5.3)) * uWarp * 0.3;
  vec2 g = w / uTexel - 0.5;
  vec2 i = floor(g);
  vec2 f = fract(g);
  float a = cellH(i);
  float b = cellH(i + vec2(1.0, 0.0));
  float c = cellH(i + vec2(0.0, 1.0));
  float d = cellH(i + vec2(1.0, 1.0));
  float v = mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  float best = a;
  if (abs(b - v) < abs(best - v)) best = b;
  if (abs(c - v) < abs(best - v)) best = c;
  if (abs(d - v) < abs(best - v)) best = d;
  return best;
}

void main() {
  vec2 p = vWorld;
  float h0 = H(p);
  vec4 col = vec4(0.0);

  // стенка: ближайший выше по экрану край, если до него меньше длины стенки
  float step = max(1.5, uTexel * 0.5);
  float t1 = -1.0;
  float top = h0;
  for (int i = 1; i < 200; i++) {
    float t = float(i) * step;
    if (t > uMaxFace) break;
    float hq = H(p - vec2(0.0, t));
    if (hq > h0 + 0.01) {
      // уточнить край делением пополам
      float lo = t - step;
      float hi = t;
      for (int k = 0; k < 5; k++) {
        float m = (lo + hi) * 0.5;
        if (H(p - vec2(0.0, m)) > h0 + 0.01) hi = m; else lo = m;
      }
      t1 = hi;
      top = hq;
      break;
    }
  }
  float faceLen = (top - h0) * uFace;
  bool face = t1 > 0.0 && t1 <= faceLen;
  if (face) {
    float v = clamp(t1 / faceLen, 0.0, 1.0);
    vec4 c;
    if (uHasCliff > 0.5) {
      c = texture(uCliff, vec2(p.x / uCliffTile, v));
    } else {
      float s = fbm(vec2(p.x / 40.0, v * 6.0)) * 0.5 + 0.5;
      vec3 rock = mix(vec3(0.36, 0.31, 0.26), vec3(0.55, 0.48, 0.40), s);
      rock *= 1.0 - 0.35 * smoothstep(0.7, 1.0, v);
      c = vec4(rock, 1.0);
    }
    // стенка к солнцу светлее (нормаль стенки — к зрителю, вниз по экрану)
    float lit = uShadowK > 0.0 ? 0.68 + 0.42 * clamp(dot(vec2(0.0, 1.0), -uSun) * 0.5 + 0.5, 0.0, 1.0) : 0.85;
    col = vec4(c.rgb * lit, c.a);
  }

  // тень: луч к солнцу; рельеф выше луча — тень (мягко на запасе в полфута)
  if (uShadowK > 0.0 && col.a < 0.99) {
    float occ = 0.0;
    float sstep = max(2.0, uTexel * 0.75);
    for (int i = 1; i < 160; i++) {
      float s = float(i) * sstep;
      if (s > uMaxShadow) break;
      float hq = H(p - uSun * s);
      occ = max(occ, smoothstep(0.0, 0.6, hq - h0 - s / uShadowK));
      if (occ > 0.99) break;
    }
    float a = occ * uShadowA;
    col = vec4(col.rgb, col.a) + vec4(0.0, 0.0, 0.0, a) * (1.0 - col.a);
  }

  // контур кромки: соседи ниже — тёмная линия по верхнему краю
  if (!face) {
    float e = 0.0;
    float o = 1.6;
    if (H(p + vec2(o, 0.0)) < h0 - 0.01) e = 1.0;
    if (H(p - vec2(o, 0.0)) < h0 - 0.01) e = 1.0;
    if (H(p + vec2(0.0, o)) < h0 - 0.01) e = 1.0;
    if (H(p - vec2(0.0, o)) < h0 - 0.01) e = 1.0;
    float a = e * 0.85;
    col = vec4(vec3(0.12, 0.09, 0.07) * a, a) + col * (1.0 - a);
  }
  finalColor = col;
}
`

let program: GlProgram | null = null

export interface ReliefParams {
  mapW: number
  mapH: number
  field: ReliefField
  /** px мира на фут */
  ppf: number
  /** длина стенки на фут, доля ppf */
  face: number
  /** полоса утёса или null (тогда — камень шумом) */
  cliff: Texture | null
  /** направление, куда падают тени (единичный) */
  sun: Pt
  /** длина тени на фут высоты, px (0 — солнца нет) */
  shadowK: number
  /** непрозрачность тени */
  shadowA: number
  /** насколько гуляет край, px */
  warp?: number
}

/** Прямоугольник рельефа: стенки, контуры, тени — поверх земли и путей. */
export function reliefMesh(fieldTex: Texture, p: ReliefParams): Mesh<MeshGeometry, Shader> {
  program ??= GlProgram.from({ vertex, fragment, name: 'vantage-relief' })
  const { mapW: w, mapH: h } = p
  const geometry = new MeshGeometry({
    positions: new Float32Array([0, 0, w, 0, w, h, 0, h]),
    uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
  })
  const facePx = p.face * p.ppf
  const cliff = p.cliff
  // полоса утёса: её высота — стенка 10 футов, длина — по пропорции картинки
  const tile = cliff ? (cliff.width / Math.max(1, cliff.height)) * 10 * facePx : 1
  const shadow = p.shadowK > 0 ? Math.min(4000, p.field.maxDrop * p.shadowK + 4) : 0
  const shader = new Shader({
    glProgram: program,
    resources: {
      uField: fieldTex.source,
      uCliff: (cliff ?? Texture.WHITE).source,
      reliefUniforms: {
        uGrid: { value: [p.field.gw, p.field.gh], type: 'vec2<f32>' },
        uTexel: { value: p.field.texel, type: 'f32' },
        uFace: { value: facePx, type: 'f32' },
        uMaxFace: { value: Math.min(1200, p.field.maxDrop * facePx + 2), type: 'f32' },
        uCliffTile: { value: tile, type: 'f32' },
        uHasCliff: { value: cliff ? 1 : 0, type: 'f32' },
        uSun: { value: [p.sun.x, p.sun.y], type: 'vec2<f32>' },
        uShadowK: { value: p.shadowK, type: 'f32' },
        uMaxShadow: { value: shadow, type: 'f32' },
        uShadowA: { value: p.shadowA, type: 'f32' },
        uWarp: { value: p.warp ?? 10, type: 'f32' },
      },
    },
  })
  return new Mesh({ geometry, shader })
}
