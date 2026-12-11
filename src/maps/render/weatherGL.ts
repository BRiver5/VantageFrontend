/**
 * Погода шейдером: один полноэкранный проход видеокарты на своём WebGL2-холсте, затем
 * готовая картинка кладётся на 2D-кадр (над сценой, под темнотой). Ни частиц, ни массивов:
 * всё — из времени и координат пикселя на карте, поэтому нагрузка не зависит от силы погоды.
 *
 * Дождь — слои косых штрихов (ближние крупнее и быстрее), брызги-колечки на земле и тёмная
 * пелена неба. Снег, пепел, искры, листья — слои «частиц из сетки» с покачиванием. Туман —
 * плывущий шум. Всё привязано к карте (едет с камерой), ветер сносит и наклоняет.
 * Под крышами и в зонах «без погоды» — маска-текстура (строится при смене крыш и зон).
 */
import { gridSize } from '../hex'
import type { BattleMap, WeatherKind } from '../types'
import { isWeatherOn } from '../weather'
import { buildWeatherMasks, isMasked } from '../weatherMask'
import type { View } from './types'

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

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  return vnoise(p) * 0.5 + vnoise(p * 2.03 + 7.1) * 0.3 + vnoise(p * 4.07 - 3.3) * 0.2;
}

// Слой дождя: u — клетки карты. Штрих вдоль скорости капли (вниз + снос ветром).
float rainLayer(vec2 u, float scale, float speed, float seed, float dens, float width) {
  vec2 vel = normalize(vec2(uWind.x * 0.7, 1.0 + uWind.y * 0.3));
  // поворот: ось y — вдоль падения
  vec2 q = vec2(u.x * vel.y - u.y * vel.x, u.x * vel.x + u.y * vel.y) * scale;
  q.y -= uTime * speed * scale;
  const float PERIOD = 6.0;
  vec2 cell = vec2(floor(q.x), floor(q.y / PERIOD));
  float on = step(hash(cell + seed), dens);
  float cx = 0.15 + 0.7 * hash(cell + seed + 3.1);
  float len = 1.4 + 1.2 * hash(cell + seed + 5.3);
  float y0 = hash(cell + seed + 7.7) * (PERIOD - len);
  float fy = q.y - cell.y * PERIOD;
  float along = step(y0, fy) * step(fy, y0 + len) * (0.25 + 0.75 * smoothstep(y0, y0 + len, fy));
  float aa = fwidth(q.x);
  float across = 1.0 - smoothstep(width, width + aa, abs(fract(q.x) - cx));
  return on * along * across;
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
  float k = uInt;
  vec3 col = vec3(0.0);
  float a = 0.0;

  if (uKind == 1) {
    // пелена: под дождём темнее и холоднее
    float veil = 0.24 * k;
    float dens = 0.18 + 0.7 * k;
    float r = rainLayer(u, 9.0, 11.0, 1.0, dens, 0.05) * 0.45
            + rainLayer(u, 6.0, 13.0, 7.0, dens, 0.06) * 0.7
            + rainLayer(u, 3.6, 16.0, 13.0, dens * 0.8, 0.07);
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
    float dens = 0.15 + 0.55 * k;
    float f = flakes(u, 6.0, 0.8, 0.25, 1.0, dens, 0.08, 0.14, 0.0, 0.5) * 0.6
            + flakes(u, 3.8, 1.1, 0.3, 5.0, dens, 0.09, 0.16, 0.0, 0.5) * 0.85
            + flakes(u, 2.2, 1.5, 0.35, 9.0, dens * 0.6, 0.1, 0.18, 0.0, 0.6);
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

type Locs = Record<
  'uRes' | 'uScale' | 'uView' | 'uCell' | 'uMapRect' | 'uTime' | 'uKind' | 'uInt' | 'uWind' | 'uMask' | 'uMaskRect' | 'uHasMask',
  WebGLUniformLocation | null
>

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
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
      return s
    }
    try {
      const prog = gl.createProgram()!
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, vertex))
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fragment))
      gl.linkProgram(prog)
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'link')
      gl.useProgram(prog)
      // один треугольник на весь экран
      const buf = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
      const loc = gl.getAttribLocation(prog, 'aPos')
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
      const names = ['uRes', 'uScale', 'uView', 'uCell', 'uMapRect', 'uTime', 'uKind', 'uInt', 'uWind', 'uMask', 'uMaskRect', 'uHasMask'] as const
      this.locs = Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(prog, n)])) as Locs
      this.maskTex = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, this.maskTex)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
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
