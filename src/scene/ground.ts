/**
 * Слоёная земля (как в Nimblehold / RPG Map Maker): трава, пятна тёмной травы, грунт путей —
 * одним шейдером на видеокарте.
 *
 * Как получается край пути «по травинкам» (height blend):
 *  - путь — мягкая кисть: поле F (1 в середине, 0,5 на номинальном краю, 0 снаружи), размытая линия
 *    на маленьком холсте; край слегка гуляет крупным шумом;
 *  - у травы есть «высота» — её мелкие штрихи: яркость минус размытая яркость (high-pass);
 *  - трава остаётся там, где её высота выше F: длинные травинки перекрывают грунт, край рвётся по ним.
 * Вдоль путей трава светлее и желтее (вытоптана), тёмные пятна детали — только вдали от них.
 */
import { GlProgram, Mesh, MeshGeometry, Shader, Texture } from 'pixi.js'
import type { Pt } from '../maps/types'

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
in vec2 vWorld;
out vec4 finalColor;

uniform sampler2D uGrass;
uniform sampler2D uDetail;
uniform sampler2D uDirt;
uniform sampler2D uHeight;
uniform sampler2D uField;
uniform sampler2D uNear;

uniform vec2 uMapSize;
uniform vec2 uFieldOrigin;
uniform vec2 uFieldSize;
uniform float uTileGrass;
uniform float uTileDetail;
uniform float uTileDirt;
uniform vec3 uGrassUnder;
uniform vec3 uDirtUnder;
uniform vec3 uTint;
uniform float uHasDetail;
uniform float uHasDirt;
uniform float uSharp;
uniform float uWobble;
uniform float uLight;
uniform float uDark;
uniform float uShade;
uniform float uGrain;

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
// текстуры Pixi загружены с premultiplied alpha: цвет уже умножен на прозрачность
vec3 layer(sampler2D t, vec2 uv, vec3 under) {
  vec4 c = texture(t, uv);
  return c.rgb + under * (1.0 - c.a);
}

void main() {
  vec2 w = vWorld;
  // трава: светлая база, вдали — тёмные пятна детали
  vec3 grass = layer(uGrass, w / uTileGrass, uGrassUnder);
  vec2 fuv = (w - uFieldOrigin) / uFieldSize;
  float near = texture(uNear, fuv).r;
  if (uHasDetail > 0.5) {
    vec3 det = layer(uDetail, w / uTileDetail, uGrassUnder);
    float patches = smoothstep(-0.05, 0.35, fbm(w / 300.0 + 7.0));
    float far = 1.0 - smoothstep(0.02, 0.3, near);
    grass = mix(grass, det, patches * far * uDark);
  }
  // у путей трава светлее и желтее — неровной полосой: граница гуляет, сила меняется пятнами
  float nearN = near + fbm(w / 160.0 + 31.0) * 0.22 + fbm(w / 45.0 + 5.0) * 0.1;
  float band = smoothstep(0.1, 0.6, nearN) * (0.35 + 0.65 * smoothstep(-0.35, 0.45, fbm(w / 110.0 + 11.0)));
  grass *= mix(vec3(1.0), vec3(1.10, 1.06, 0.88), band * uLight);
  // трава чуть блеклее: часть насыщенности долой, тона приподнять — как на рисованных картах
  grass = mix(vec3(dot(grass, vec3(0.3, 0.55, 0.15))), grass, 0.8) * 1.03 + 0.012;

  vec3 col = grass;
  if (uHasDirt > 0.5) {
    float F = texture(uField, fuv).r;
    F = F * F * (3.0 - 2.0 * F);
    // край пути гуляет шумом двух масштабов: крупные заливы и мелкие выступы
    float wob = fbm(w / 150.0 - 3.0) + fbm(w / 40.0 + 9.0) * 0.55;
    F = clamp(F + wob * uWobble * smoothstep(0.0, 0.25, F) * (1.0 - smoothstep(0.75, 1.0, F)), 0.0, 1.0);
    // высота: травинки текстуры + мелкое зерно (на гладкой траве край тоже рвётся)
    float h = texture(uHeight, w / uTileGrass).r * 0.92 + 0.04;
    h = clamp(h + (fbm(w / 18.0 + 2.0) * 0.6 + vnoise(w / 7.0) * 0.4) * uGrain, 0.0, 1.0);
    float g = smoothstep(F - uSharp, F + uSharp, h);
    vec3 dirt = layer(uDirt, w / uTileDirt, uDirtUnder);
    // лёгкая тень травы на грунте у края
    float shade = 1.0 - smoothstep(0.0, 0.3, F - h);
    dirt *= 1.0 - shade * uShade;
    col = mix(dirt, grass, g);
  }
  finalColor = vec4(col * uTint, 1.0);
}
`

export type GroundTextures = {
  grass: Texture
  detail: Texture | null
  dirt: Texture | null
  height: Texture
  field: Texture
  near: Texture
}

export type GroundParams = {
  mapW: number
  mapH: number
  tileGrass: number
  tileDetail: number
  tileDirt: number
  grassUnder: number
  dirtUnder: number
  tint: number
  fieldOrigin: Pt
  fieldSize: Pt
  /** ширина перехода порога: меньше — чётче травинки */
  sharp?: number
  /** насколько край пути гуляет крупным шумом */
  wobble?: number
  /** осветление травы у путей, 0..1 */
  light?: number
  /** сила тёмных пятен вдали, 0..1 */
  dark?: number
  /** тень травы на грунте у края, 0..1 */
  shade?: number
  /** мелкое зерно края поверх травинок, 0..0,3 */
  grain?: number
}

const rgb = (c: number): [number, number, number] => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]

let program: GlProgram | null = null

/** Прямоугольник земли с шейдером слоёв. */
export function groundMesh(t: GroundTextures, p: GroundParams): Mesh<MeshGeometry, Shader> {
  program ??= GlProgram.from({ vertex, fragment, name: 'vantage-ground' })
  const { mapW: w, mapH: h } = p
  const geometry = new MeshGeometry({
    positions: new Float32Array([0, 0, w, 0, w, h, 0, h]),
    uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
  })
  const shader = new Shader({
    glProgram: program,
    resources: {
      uGrass: t.grass.source,
      uDetail: (t.detail ?? Texture.WHITE).source,
      uDirt: (t.dirt ?? Texture.WHITE).source,
      uHeight: t.height.source,
      uField: t.field.source,
      uNear: t.near.source,
      groundUniforms: {
        uMapSize: { value: [w, h], type: 'vec2<f32>' },
        uFieldOrigin: { value: [p.fieldOrigin.x, p.fieldOrigin.y], type: 'vec2<f32>' },
        uFieldSize: { value: [p.fieldSize.x, p.fieldSize.y], type: 'vec2<f32>' },
        uTileGrass: { value: p.tileGrass, type: 'f32' },
        uTileDetail: { value: p.tileDetail, type: 'f32' },
        uTileDirt: { value: p.tileDirt, type: 'f32' },
        uGrassUnder: { value: rgb(p.grassUnder), type: 'vec3<f32>' },
        uDirtUnder: { value: rgb(p.dirtUnder), type: 'vec3<f32>' },
        uTint: { value: rgb(p.tint), type: 'vec3<f32>' },
        uHasDetail: { value: t.detail ? 1 : 0, type: 'f32' },
        uHasDirt: { value: t.dirt ? 1 : 0, type: 'f32' },
        uSharp: { value: p.sharp ?? 0.03, type: 'f32' },
        uWobble: { value: p.wobble ?? 0.5, type: 'f32' },
        uLight: { value: p.light ?? 1, type: 'f32' },
        uDark: { value: p.dark ?? 0.85, type: 'f32' },
        uShade: { value: p.shade ?? 0.1, type: 'f32' },
        uGrain: { value: p.grain ?? 0.12, type: 'f32' },
      },
    },
  })
  return new Mesh({ geometry, shader })
}

/** Ширины трёх боксов, которые вместе дают гауссово размытие σ (Kovesi). */
function boxesFor(sigma: number): number[] {
  const n = 3
  const ideal = Math.sqrt((12 * sigma * sigma) / n + 1)
  let wl = Math.floor(ideal)
  if (wl % 2 === 0) wl--
  const wu = wl + 2
  const m = Math.round((12 * sigma * sigma - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4))
  return [0, 1, 2].map((i) => (i < m ? wl : wu))
}

function boxPass(src: Float32Array, dst: Float32Array, w: number, h: number, r: number, horiz: boolean, wrap: boolean) {
  const len = horiz ? w : h
  const lines = horiz ? h : w
  const at = (line: number, i: number) => (horiz ? line * w + i : i * w + line)
  const pick = (line: number, i: number) => {
    const j = wrap ? ((i % len) + len) % len : Math.min(len - 1, Math.max(0, i))
    return src[at(line, j)]
  }
  const k = 1 / (2 * r + 1)
  for (let line = 0; line < lines; line++) {
    let acc = 0
    for (let i = -r; i <= r; i++) acc += pick(line, i)
    for (let i = 0; i < len; i++) {
      dst[at(line, i)] = acc * k
      acc += pick(line, i + r + 1) - pick(line, i - r)
    }
  }
}

/**
 * Гауссово размытие одноканального поля (три бокса по каждой оси).
 * Своё, а не ctx.filter: Safari размытие на canvas не поддерживает. wrap — для бесшовных плиток.
 */
export function blurField(src: Float32Array, w: number, h: number, sigma: number, wrap = false): Float32Array {
  if (sigma < 0.3 || w < 2 || h < 2) return src.slice()
  const a = src.slice()
  const b = new Float32Array(a.length)
  for (const box of boxesFor(sigma)) {
    const r = Math.max(0, (box - 1) / 2)
    if (!r) continue
    boxPass(a, b, w, h, r, true, wrap)
    boxPass(b, a, w, h, r, false, wrap)
  }
  return a
}

/** Серое поле 0..1 → холст (значение во всех каналах). */
function fieldToCanvas(v: Float32Array, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(w, h)
  for (let i = 0, o = 0; i < v.length; i++, o += 4) {
    const g = Math.round(Math.max(0, Math.min(1, v[i])) * 255)
    img.data[o] = img.data[o + 1] = img.data[o + 2] = g
    img.data[o + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  return c
}

/**
 * «Высота» травы для смешивания: штрихи травинок = яркость − размытая яркость (high-pass), 0,5 — ровно.
 * Размытие по кругу (плитка бесшовная). Результат — в красном канале.
 */
export function heightCanvas(src: CanvasImageSource, srcW: number, srcH: number, size = 512, blurPx = 6, gain = 8): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || srcW <= 0 || srcH <= 0) return null
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.drawImage(src, 0, 0, srcW, srcH, 0, 0, size, size)
  const d = ctx.getImageData(0, 0, size, size).data
  const lum = new Float32Array(size * size)
  for (let i = 0, o = 0; i < lum.length; i++, o += 4) lum[i] = (d[o] + d[o + 1] + d[o + 2]) / 765
  const soft = blurField(lum, size, size, blurPx, true)
  const out = new Float32Array(lum.length)
  for (let i = 0; i < lum.length; i++) out[i] = 0.5 + (lum[i] - soft[i]) * gain
  return fieldToCanvas(out, size, size)
}

export type FieldStroke = { poly: Pt[]; closed: boolean; width: number; soft: number }

/** Гладкий одномерный шум −1..1 (вдоль пути) */
function noise1(x: number, seed: number): number {
  const h = (n: number) => {
    const v = Math.sin((n + seed * 57.31) * 127.1) * 43758.5453
    return (v - Math.floor(v)) * 2 - 1
  }
  const i = Math.floor(x)
  const f = x - i
  const u = f * f * (3 - 2 * f)
  return h(i) + (h(i + 1) - h(i)) * u
}

/** Ломаная с шагом не больше step (ширина пути меняется и на длинных прямых) */
export function resample(poly: readonly Pt[], step: number): Pt[] {
  const out: Pt[] = poly.length ? [poly[0]] : []
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1]
    const b = poly[i]
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step))
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n })
  }
  return out
}

/**
 * Полуширина пути в каждой точке: тропа живая — ширина плавно гуляет (±12 %),
 * открытые концы сужаются и сходят на нет, а не обрываются круглой кляксой.
 */
export function halfWidths(pts: readonly Pt[], closed: boolean, width: number, open: { start: boolean; end: boolean } = { start: true, end: true }): number[] {
  const acc = [0]
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y))
  const L = acc[acc.length - 1]
  const seed = pts.length ? (pts[0].x * 0.0131 + pts[0].y * 0.0071) % 97 : 0
  const taper = Math.max(1, Math.min(width * 0.9, L / 3))
  return acc.map((d) => {
    let h = (width / 2) * (1 + 0.12 * noise1(d / (width * 2.5 + 1), seed) + 0.05 * noise1(d / (width * 0.7 + 1), seed + 3.7))
    if (!closed) {
      // конец, уходящий за край карты, не сужается: его обрезает край
      const e = Math.min(1, Math.min(open.start ? d : Infinity, open.end ? L - d : Infinity) / taper)
      h *= 0.55 + 0.45 * Math.sqrt(e)
    }
    return h
  })
}

/**
 * Поле кисти путей на сетке W×H (scale — клеток сетки на пиксель карты):
 * 1 ближе (полуширина − мягкость) к оси, 0 дальше (полуширина + мягкость), линейно между,
 * 0,5 — номинальный край. Считается по расстоянию до оси — без ступеней и размытия.
 */
export function pathField(strokes: readonly FieldStroke[], W: number, H: number, scale: number): Float32Array {
  const out = new Float32Array(W * H)
  for (const s of strokes) {
    if (s.poly.length < 2) continue
    const mapW = W / scale
    const mapH = H / scale
    const atEdge = (p: Pt) => Math.min(p.x, p.y, mapW - p.x, mapH - p.y) <= s.width
    let base = s.closed ? [...s.poly, s.poly[0]] : s.poly
    const ends = { start: true, end: true }
    if (!s.closed) {
      // концы у края карты — продолжаем за край по касательной, чтобы не было скруглённой кляксы
      const reach = s.width * 1.5 + s.soft
      const out = (p: Pt, q: Pt): Pt => {
        const l = Math.hypot(p.x - q.x, p.y - q.y) || 1
        return { x: p.x + ((p.x - q.x) / l) * reach, y: p.y + ((p.y - q.y) / l) * reach }
      }
      if (atEdge(base[0])) {
        ends.start = false
        base = [out(base[0], base[1]), ...base]
      }
      if (atEdge(base[base.length - 1])) {
        ends.end = false
        base = [...base, out(base[base.length - 1], base[base.length - 2])]
      }
    }
    const pts = resample(base, Math.max(4, s.width * 0.35))
    const hw = halfWidths(pts, s.closed, s.width, ends)
    const soft = Math.max(1, s.soft)
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]
      const b = pts[i]
      const ha = hw[i - 1]
      const hb = hw[i]
      const reach = Math.max(ha, hb) + soft
      const tx0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - reach) * scale))
      const tx1 = Math.min(W - 1, Math.ceil((Math.max(a.x, b.x) + reach) * scale))
      const ty0 = Math.max(0, Math.floor((Math.min(a.y, b.y) - reach) * scale))
      const ty1 = Math.min(H - 1, Math.ceil((Math.max(a.y, b.y) + reach) * scale))
      const dx = b.x - a.x
      const dy = b.y - a.y
      const l2 = dx * dx + dy * dy
      for (let ty = ty0; ty <= ty1; ty++) {
        const py = (ty + 0.5) / scale
        for (let tx = tx0; tx <= tx1; tx++) {
          const px = (tx + 0.5) / scale
          const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / l2)) : 0
          const d = Math.hypot(px - a.x - dx * t, py - a.y - dy * t)
          const v = 0.5 - (d - (ha + (hb - ha) * t)) / (2 * soft)
          const j = ty * W + tx
          if (v > out[j]) out[j] = v > 1 ? 1 : v
        }
      }
    }
  }
  return out
}

/**
 * Поля путей на маленьком холсте: field — мягкая кисть (0,5 на номинальном краю),
 * near — широкое размытие для осветления травы и отсутствия тёмных пятен у дорог.
 * scale — пикселей холста на пиксель карты.
 */
export function fieldCanvases(strokes: FieldStroke[], mapW: number, mapH: number): { field: HTMLCanvasElement; near: HTMLCanvasElement; scale: number } | null {
  if (typeof document === 'undefined') return null
  const scale = Math.min(0.25, 1024 / Math.max(mapW, mapH, 1))
  const W = Math.max(1, Math.ceil(mapW * scale))
  const H = Math.max(1, Math.ceil(mapH * scale))
  const live = strokes.filter((s) => s.poly.length >= 2)
  const field = pathField(live, W, H, scale)
  // near: у каждого пути своё широкое размытие, вместе — максимум
  const near = new Float32Array(W * H)
  for (const s of live) {
    const b = blurField(pathField([{ ...s, soft: Math.max(1, s.soft * 0.5) }], W, H, scale), W, H, (60 + s.width * 0.35) * scale)
    for (let i = 0; i < near.length; i++) if (b[i] > near[i]) near[i] = b[i]
  }
  return { field: fieldToCanvas(field, W, H), near: fieldToCanvas(near, W, H), scale }
}
