/**
 * Погода шейдером: один полноэкранный проход видеокарты на своём WebGL2-холсте, затем
 * готовая картинка кладётся на 2D-кадр (над сценой, под темнотой). Ни частиц, ни массивов:
 * всё — из времени и координат пикселя на карте, поэтому нагрузка не зависит от силы погоды.
 *
 * Дождь, снег и пепел падают от зрителя к земле: карту видно сверху, поэтому капля рождается у глаз
 * (крупная, у края экрана) и уходит вглубь, к точке схода. Без ветра точка схода — центр экрана, ветер
 * уносит её по своему направлению, и весь дождь ложится косо. Слои — это высоты: у каждого своя фаза падения.
 * У дождя ещё брызги-колечки на земле и тёмная пелена неба. Искры и листья — слои «частиц из сетки» с
 * покачиванием. Туман — плывущий шум. Всё привязано к карте (едет с камерой).
 * Под крышами и в зонах «без погоды» — маска-текстура (строится при смене крыш и зон).
 */
import { gridSize } from '../hex'
import type { BattleMap, WeatherKind } from '../types'
import { isWeatherOn } from '../weather'
import { buildWeatherMasks, isMasked } from '../weatherMask'
import type { View } from './types'
import { glslNoise } from '../../lib/gl/noise'
import { clampedTexture, linkProgram, uniformLocations, vertexAttribute } from '../../lib/gl/webgl'

const KIND: Record<Exclude<WeatherKind, 'none'>, number> = { rain: 1, snow: 2, fog: 3, ash: 4, embers: 5, leaves: 6 }

const vertex = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`

const fragment = `#version 300 es
precision highp float;
out vec4 outColor;

uniform vec2 uRes;      // холст, px устройства
uniform float uScale;   // px устройства на CSS-px
uniform vec3 uView;     // камера: x, y, k
uniform float uCell;    // px карты в клетке
uniform vec4 uMapRect;  // x0, y0, x1, y1 карты
uniform float uTime;
uniform int uKind;
uniform float uInt;
uniform vec2 uWind;     // направление × сила, 0..1
uniform sampler2D uMask;
uniform vec4 uMaskRect; // x, y, w, h на карте
uniform float uHasMask;

${glslNoise()}
float fbm(vec2 p) {
  return vnoise(p) * 0.5 + vnoise(p * 2.03 + 7.1) * 0.3 + vnoise(p * 4.07 - 3.3) * 0.2;
}

// Падение вглубь. Меры — доли экрана: полудиагональ = SPAN, так что вид одинаков при любом масштабе карты.
const float SPAN = 10.0;
const float TOP = 0.8;    // высота рождения, доля высоты глаза
const float DRIFT = 7.0;  // снос ураганом с высоты глаза до земли

// Куда на земле упадёт то, что видно в точке e (от центра экрана) на высоте f
vec2 landing(vec2 e, float f) { return e * (1.0 - f) + uWind * DRIFT * f; }

// Дождь: в каждом слое капли на одной высоте; штрих — путь капли за миг, то есть отрезок к точке схода
float rainFall(vec2 e, vec2 at, float dens) {
  const int N = 7;
  float sum = 0.0;
  for (int i = 0; i < N; i++) {
    float ph = uTime * 1.15 + float(i) / float(N) + hash(vec2(float(i), 3.0)) * 0.06;
    float a = fract(ph);
    float f = TOP * (1.0 - a);
    float seed = floor(ph) * 7.13 + float(i) * 31.7;
    float grid = 1.7;
    vec2 g0 = (landing(e, f) + at) * grid;
    vec2 g1 = (landing(e, f + 0.032) + at) * grid;
    vec2 dir = g1 - g0;
    float l2 = max(dot(dir, dir), 1e-6);
    float w = 0.012 * grid;
    float px = SPAN * grid * (1.0 - f) / (length(uRes) * 0.5);  // пиксель экрана в клетках слоя
    float best = 0.0;
    for (int k = 0; k < 3; k++) {
      vec2 cell = floor(mix(g0, g1, float(k) * 0.5));
      if (hash(cell + seed) > dens) continue;
      vec2 c = cell + vec2(hash(cell + seed + 1.7), hash(cell + seed + 4.3)) * 0.8 + 0.1;
      float t = clamp(dot(c - g0, dir) / l2, 0.0, 1.0);
      float d = length(c - g0 - dir * t);
      // хвост тает: ярче у самой капли
      best = max(best, (1.0 - smoothstep(w * 0.4, w + px, d)) * (0.35 + 0.65 * (1.0 - t)));
    }
    sum += best * smoothstep(0.0, 0.15, a) * mix(0.55, 0.95, a);
  }
  return sum;
}

// Снег и пепел: хлопья медленно уходят вглубь и покачиваются; ближние крупные и размытые
float snowFall(vec2 e, vec2 at, float dens) {
  const int N = 10;
  float sum = 0.0;
  for (int i = 0; i < N; i++) {
    float ph = uTime * 0.13 + float(i) / float(N) + hash(vec2(float(i), 9.0)) * 0.05;
    float a = fract(ph);
    float f = TOP * (1.0 - a);
    float seed = floor(ph) * 5.71 + float(i) * 23.9;
    float grid = 2.0;
    vec2 g = (landing(e, f) + at) * grid;
    g += vec2(sin(uTime * 0.9 + g.y * 1.3 + seed), cos(uTime * 0.7 + g.x * 1.1 + seed)) * 0.12;
    vec2 cell = floor(g);
    if (hash(cell + seed) > dens) continue;
    vec2 c = vec2(hash(cell + seed + 1.3), hash(cell + seed + 2.9)) * 0.7 + 0.15;
    float r = mix(0.024, 0.062, hash(cell + seed + 4.1)) * grid * 0.75;
    float px = SPAN * grid * (1.0 - f) / (length(uRes) * 0.5);
    float soft = mix(0.35, 0.95, f / TOP);
    float d = length(fract(g) - c);
    sum += (1.0 - smoothstep(r * (1.0 - soft), r + px, d)) * smoothstep(0.0, 0.1, a) * (1.0 - smoothstep(0.93, 1.0, a)) * mix(0.95, 0.7, f / TOP);
  }
  return sum;
}

// Брызги: колечко расходится и гаснет, в каждой ячейке — своё место и фаза.
float splashes(vec2 u, float dens) {
  vec2 q = u * 2.2;
  vec2 cell = floor(q);
  float ph = fract(uTime * 1.6 + hash(cell + 11.0));
  float cyc = floor(uTime * 1.6 + hash(cell + 11.0));
  vec2 c = vec2(hash(cell + cyc * 0.37), hash(cell + cyc * 0.71 + 5.0)) * 0.8 + 0.1;
  float on = step(hash(cell + cyc * 1.13 + 2.0), dens);
  float d = length(fract(q) - c);
  float r = 0.03 + 0.16 * ph;
  float aa = fwidth(q.x) * 1.2;
  float ring = 1.0 - smoothstep(0.0, 0.018 + aa, abs(d - r));
  return on * ring * (1.0 - ph);
}

// Частицы из сетки: снег, пепел, искры, листья. Возвращает покрытие; rot — для листьев.
float flakes(vec2 u, float scale, float speed, float sway, float seed, float dens, float rmin, float rmax, float leaf, float soft) {
  vec2 q = u * scale;
  q -= uWind * uTime * scale * 1.6;
  q.y -= uTime * speed * scale;
  q.x += sin(q.y * 0.9 + uTime * 1.3 + seed) * sway;
  vec2 cell = floor(q);
  float on = step(hash(cell + seed), dens);
  vec2 c = vec2(hash(cell + seed + 1.3), hash(cell + seed + 2.9)) * 0.6 + 0.2;
  float r = mix(rmin, rmax, hash(cell + seed + 4.1));
  vec2 d = fract(q) - c;
  if (leaf > 0.5) {
    float a = uTime * (hash(cell + 8.0) - 0.5) * 3.0 + hash(cell + 9.0) * 6.28;
    d = mat2(cos(a), -sin(a), sin(a), cos(a)) * d;
    d.y *= 2.2;
  }
  float aa = fwidth(q.x);
  return on * (1.0 - smoothstep(r * (1.0 - soft) - aa, r + aa, length(d)));
}

void main() {
  vec2 css = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uScale;
  vec2 p = (css - uView.xy) / uView.z;  // точка карты
  if (p.x < uMapRect.x || p.y < uMapRect.y || p.x > uMapRect.z || p.y > uMapRect.w) { outColor = vec4(0.0); return; }
  float keep = 1.0;
  if (uHasMask > 0.5) keep = 1.0 - texture(uMask, (p - uMaskRect.xy) / uMaskRect.zw).r;
  if (keep <= 0.0) { outColor = vec4(0.0); return; }
  vec2 u = p / uCell;
  // от центра экрана и сам центр на карте — в долях экрана
  float toSpan = SPAN / (length(uRes) * 0.5 / uScale);
  vec2 e = (css - uRes * 0.5 / uScale) * toSpan;
  vec2 at = (uRes * 0.5 / uScale - uView.xy) * toSpan;
  float k = uInt;
  vec3 col = vec3(0.0);
  float a = 0.0;

  if (uKind == 1) {
    // пелена: под дождём темнее и холоднее
    float veil = 0.24 * k;
    float dens = 0.18 + 0.7 * k;
    float r = rainFall(e, at, dens);
    float s = splashes(u, 0.12 + 0.45 * k) * 0.6;
    float drops = clamp(r * (0.55 + 0.45 * k) + s, 0.0, 1.0);
    // пелена под каплями, капли поверх (premultiplied)
    col = vec3(0.11, 0.16, 0.26) * veil;
    a = veil;
    vec3 dc = vec3(0.86, 0.92, 1.0);
    col = dc * drops + col * (1.0 - drops);
    a = drops + a * (1.0 - drops);
  } else if (uKind == 2 || uKind == 4) {
    bool ash = uKind == 4;
    float dens = 0.12 + 0.6 * k;
    float f = snowFall(e, at, dens);
    f = clamp(f, 0.0, 1.0);
    vec3 fc = ash ? vec3(0.42, 0.4, 0.38) : vec3(1.0);
    float veil = (ash ? 0.18 : 0.1) * k;
    vec3 vc = ash ? vec3(0.24, 0.2, 0.18) : vec3(0.9, 0.94, 1.0);
    col = vc * veil;
    a = veil;
    col = fc * f + col * (1.0 - f);
    a = f + a * (1.0 - f);
  } else if (uKind == 3) {
    vec2 drift = uWind * uTime * 0.25 + vec2(uTime * 0.03, uTime * 0.01);
    float n = fbm(u * 0.35 + drift) * 0.65 + fbm(u * 0.9 - drift * 1.7 + 3.0) * 0.35;
    float f = smoothstep(0.3, 0.85, n) * (0.25 + 0.4 * k) + 0.08 * k;
    col = vec3(0.86, 0.88, 0.92) * f;
    a = f;
  } else if (uKind == 5) {
    float dens = 0.06 + 0.25 * k;
    float f = flakes(u, 3.4, -0.9, 0.4, 3.0, dens, 0.05, 0.09, 0.0, 0.3)
            + flakes(u, 2.2, -1.2, 0.5, 8.0, dens, 0.06, 0.11, 0.0, 0.3)
            + flakes(u, 3.4, -0.9, 0.4, 3.0, dens, 0.18, 0.26, 0.0, 1.0) * 0.35
            + flakes(u, 2.2, -1.2, 0.5, 8.0, dens, 0.2, 0.3, 0.0, 1.0) * 0.35;
    float flick = 0.6 + 0.4 * sin(uTime * 9.0 + u.x * 13.0 + u.y * 7.0);
    f = clamp(f * flick, 0.0, 1.0);
    col = vec3(1.0, 0.62, 0.24) * f;
    a = f * 0.9;
  } else if (uKind == 6) {
    float dens = 0.12 + 0.45 * k;
    vec2 v = u + vec2(0.0, 0.0);
    float f1 = flakes(v, 1.4, 0.5, 0.6, 2.0, dens, 0.1, 0.15, 1.0, 0.2);
    float f2 = flakes(v, 1.0, 0.7, 0.7, 6.0, dens, 0.11, 0.16, 1.0, 0.2);
    vec3 c1 = vec3(0.77, 0.47, 0.17);
    vec3 c2 = vec3(0.55, 0.36, 0.15);
    col = c1 * f1 + c2 * f2 * (1.0 - f1);
    a = clamp(f1 + f2 * (1.0 - f1), 0.0, 1.0) * 0.92;
    col *= 0.92;
  }
  outColor = vec4(col, a) * keep;
}
`

const UNIFORMS = ['uRes', 'uScale', 'uView', 'uCell', 'uMapRect', 'uTime', 'uKind', 'uInt', 'uWind', 'uMask', 'uMaskRect', 'uHasMask'] as const
type Locs = Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>

/** Маска «без погоды» на сетке w×h поверх прямоугольника карты: 255 — сухо. */
export function maskGrid(m: BattleMap, rect: { x: number; y: number; w: number; h: number }, w: number, h: number): Uint8Array | null {
  const masks = buildWeatherMasks(m)
  if (masks.empty) return null
  const out = new Uint8Array(w * h)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) if (isMasked(masks, rect.x + ((i + 0.5) / w) * rect.w, rect.y + ((j + 0.5) / h) * rect.h)) out[j * w + i] = 255
  return out
}

export class WeatherGL {
  private canvas: HTMLCanvasElement | null = null
  private gl: WebGL2RenderingContext | null = null
  private locs: Locs | null = null
  private maskTex: WebGLTexture | null = null
  private maskKey: unknown[] = []
  private mask: { rect: { x: number; y: number; w: number; h: number } } | null = null
  private failed = false
  private time = 0

  static active(m: BattleMap): boolean {
    return isWeatherOn(m.weather)
  }

  private init(): boolean {
    if (this.gl) return true
    if (this.failed || typeof document === 'undefined') return false
    const c = document.createElement('canvas')
    const gl = c.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: true })
    if (!gl) return (this.failed = true), false
    try {
      const prog = linkProgram(gl, vertex, fragment)
      gl.useProgram(prog)
      // один треугольник на весь экран
      vertexAttribute(gl, prog, 'aPos', new Float32Array([-1, -1, 3, -1, -1, 3]))
      this.locs = uniformLocations(gl, prog, UNIFORMS)
      this.maskTex = clampedTexture(gl)
      gl.uniform1i(this.locs.uMask, 0)
    } catch (e) {
      console.warn('погода: шейдер не собрался', e)
      this.failed = true
      return false
    }
    this.canvas = c
    this.gl = gl
    return true
  }

  /** маска — только когда поменялись крыши, зоны или сетка (не при каждом шаге жетона) */
  private syncMask(m: BattleMap, rect: { x: number; y: number; w: number; h: number }) {
    const key = [m.layers, m.zones, m.weather_masks, m.grid, m.scene?.interiors]
    if (this.mask && key.every((k, i) => k === this.maskKey[i])) return
    this.maskKey = key
    const gl = this.gl!
    const s = Math.min(1, 512 / Math.max(rect.w, rect.h, 1))
    const w = Math.max(1, Math.round(rect.w * s))
    const h = Math.max(1, Math.round(rect.h * s))
    const data = maskGrid(m, rect, w, h)
    if (!data) {
      this.mask = null
      return
    }
    gl.bindTexture(gl.TEXTURE_2D, this.maskTex)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, data)
    this.mask = { rect }
  }

  /**
   * Нарисовать погоду поверх кадра. ctx — 2D-кадр (любая трансформация, вернётся как была);
   * W, H — CSS-размер, dt — мс, calm — щадящий режим (медленнее).
   */
  draw(ctx: CanvasRenderingContext2D, m: BattleMap, v: View, W: number, H: number, dt: number, calm: boolean) {
    const w = m.weather
    if (!isWeatherOn(w) || W <= 0 || H <= 0) return
    if (!this.init()) return
    const gl = this.gl!
    const c = this.canvas!
    const L = this.locs!
    // погоде хватает 1–1,5 px устройства на CSS-px: на ретине дешевле, разница не видна
    const scale = Math.min(1.5, ctx.canvas.width / W)
    const pw = Math.max(1, Math.round(W * scale))
    const ph = Math.max(1, Math.round(H * scale))
    if (c.width !== pw || c.height !== ph) {
      c.width = pw
      c.height = ph
    }
    const hidden = typeof document !== 'undefined' && document.hidden
    if (!hidden) this.time += (Math.min(dt, 50) / 1000) * (calm ? 0.4 : 1)
    const g = m.grid
    const size = gridSize(g)
    const rect = { x: g.offset_x, y: g.offset_y, w: size.w, h: size.h }
    this.syncMask(m, rect)
    gl.viewport(0, 0, pw, ph)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    const a = ((w.wind_deg ?? 0) * Math.PI) / 180
    const wind = Math.max(0, Math.min(1, w.wind ?? 0))
    gl.uniform2f(L.uRes, pw, ph)
    gl.uniform1f(L.uScale, scale)
    gl.uniform3f(L.uView, v.x, v.y, v.k)
    gl.uniform1f(L.uCell, g.cell_px || 70)
    gl.uniform4f(L.uMapRect, rect.x, rect.y, rect.x + rect.w, rect.y + rect.h)
    gl.uniform1f(L.uTime, this.time)
    gl.uniform1i(L.uKind, KIND[w.kind as keyof typeof KIND] ?? 0)
    gl.uniform1f(L.uInt, Math.max(0, Math.min(1, w.intensity)))
    gl.uniform2f(L.uWind, Math.cos(a) * wind, Math.sin(a) * wind)
    gl.uniform1f(L.uHasMask, this.mask ? 1 : 0)
    if (this.mask) gl.uniform4f(L.uMaskRect, this.mask.rect.x, this.mask.rect.y, this.mask.rect.w, this.mask.rect.h)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.maskTex)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(c, 0, 0, ctx.canvas.width, ctx.canvas.height)
    ctx.restore()
  }
}
