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
        uWobble: { value: p.wobble ?? 0.65, type: 'f32' },
        uLight: { value: p.light ?? 1, type: 'f32' },
        uDark: { value: p.dark ?? 0.85, type: 'f32' },
        uShade: { value: p.shade ?? 0.1, type: 'f32' },
        uGrain: { value: p.grain ?? 0.16, type: 'f32' },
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

/** Красный канал холста → поле 0..1. */
function canvasToField(ctx: CanvasRenderingContext2D, w: number, h: number): Float32Array {
  const d = ctx.getImageData(0, 0, w, h).data
  const v = new Float32Array(w * h)
  for (let i = 0, o = 0; i < v.length; i++, o += 4) v[i] = d[o] / 255
  return v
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
  const canvas = () => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const ctx = c.getContext('2d', { willReadFrequently: true })!
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, W, H)
    ctx.globalCompositeOperation = 'lighten'
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    return ctx
  }
  const line = (ctx: CanvasRenderingContext2D, s: FieldStroke) => {
    ctx.beginPath()
    s.poly.forEach((p, i) => (i ? ctx.lineTo(p.x * scale, p.y * scale) : ctx.moveTo(p.x * scale, p.y * scale)))
    if (s.closed) ctx.closePath()
    ctx.stroke()
  }
  const live = strokes.filter((s) => s.poly.length >= 2)
  // поле кисти — профиль по расстоянию до оси: 1 ближе (ширина/2 − мягкость), 0 дальше (ширина/2 + мягкость),
  // линейно между ними. Ступени — линии убывающей ширины всё ярче, лёгкое размытие сглаживает ступени.
  const STEPS = 24
  const f = canvas()
  let stepBlur = 0.5
  for (const s of live) {
    const soft = Math.max(1, s.soft)
    stepBlur = Math.max(stepBlur, ((soft * 2) / STEPS) * scale)
    for (let i = 1; i <= STEPS; i++) {
      const v = i / STEPS
      const lw = s.width + 2 * soft - 4 * soft * v
      if (lw <= 0) break
      const g = Math.round(v * 255)
      f.strokeStyle = `rgb(${g},${g},${g})`
      f.lineWidth = Math.max(1, lw * scale)
      line(f, s)
    }
    // узкий путь при большой мягкости: середина всё равно 1
    if (s.width <= 2 * soft) {
      f.strokeStyle = '#fff'
      f.lineWidth = Math.max(1, s.width * 0.25 * scale)
      line(f, s)
    }
  }
  const field = blurField(canvasToField(f, W, H), W, H, stepBlur)
  // near: у каждого пути своё широкое размытие, вместе — максимум
  const near = new Float32Array(W * H)
  for (const s of live) {
    const n = canvas()
    n.strokeStyle = '#fff'
    n.lineWidth = Math.max(1, (s.width + s.soft) * scale)
    line(n, s)
    const b = blurField(canvasToField(n, W, H), W, H, (60 + s.width * 0.35) * scale)
    for (let i = 0; i < near.length; i++) if (b[i] > near[i]) near[i] = b[i]
  }
  return { field: fieldToCanvas(field, W, H), near: fieldToCanvas(near, W, H), scale }
}
