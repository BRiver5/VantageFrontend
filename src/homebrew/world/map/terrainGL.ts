/**
 * Рельеф карты мира на WebGL2: из масок кистей и шума строит берег, мелководье с волнами,
 * цвета биомов и светотень гор. Два стиля: рисованная карта и пергамент.
 * Когда готовы высоты в метрах (height.ts, считаются в воркере после мазка), светотень, глубина моря,
 * снег выше снеговой линии и горизонтали берутся из них; до того — из шума по маскам, как раньше.
 */
import { MASK_SCALE, type MaskSet, type Rect } from './masks'
import { glslNoise } from '../../../lib/gl/noise'
import { SNOW_AUTO } from './relief'
import { clampedTexture, linkProgram, uniformLocations, vertexAttribute } from '../../../lib/gl/webgl'

export type MapStyle = 'painted' | 'parchment'

const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uA;
uniform sampler2D uB;
uniform vec2 uSize;
uniform float uSeed;
uniform float uRough;
uniform int uStyle;
// высоты в метрах (R16F, размер маски); uHasH = 0 — высот ещё нет
uniform sampler2D uH;
uniform float uHasH;
uniform float uSnowLine;
// шаг горизонталей, м; 0 — не рисовать
uniform float uContour;
// 0 — картинка; 1 — суша, горы, лес; 2 — пустыня, снег, болото (для расстановки значков)
uniform int uMode;
out vec4 outColor;

${glslNoise({ hash: 'hoskins' })}
float fbm(vec2 p, int oct) {
  float s = 0.0, a = 0.5, n = 0.0;
  for (int i = 0; i < 7; i++) {
    if (i >= oct) break;
    s += a * vnoise(p);
    n += a;
    p = p * 2.03 + vec2(17.1, 9.2);
    a *= 0.5;
  }
  return s / n;
}
float aaStep(float edge, float v) {
  float w = fwidth(v) * 0.75 + 1e-5;
  return smoothstep(edge - w, edge + w, v);
}
float aaLine(float v, float width) {
  float w = fwidth(v) + 1e-5;
  return 1.0 - smoothstep(width * w, (width + 1.0) * w, abs(v));
}

// высота для светотени: суша чуть приподнята, горы — гребни из шума
float heightAt(vec2 p, vec2 off) {
  vec2 uv = p / uSize;
  vec4 A = texture(uA, uv);
  vec2 q = p / 180.0 + off;
  float land = smoothstep(0.4, 0.6, A.r);
  float m = smoothstep(0.3, 0.7, A.g + (fbm(q * 3.7 + 5.3, 4) - 0.5) * 1.1) * land;
  float r = 1.0 - abs(2.0 * fbm(q * 2.2 + 11.0, 4) - 1.0);
  return land * (0.1 + 0.05 * fbm(q * 6.0, 3)) + m * (0.25 + 0.4 * r);
}

float hAt(vec2 p) { return texture(uH, p / uSize).r; }

void main() {
  vec2 px = vUv * uSize;
  vec2 off = vec2(mod(uSeed, 997.0) * 1.37, mod(uSeed * 0.37, 991.0) * 1.71);
  vec2 np = px / 180.0 + off;
  float n1 = fbm(np, 6);
  float n2 = fbm(np * 3.7 + 5.3, 5);

  vec4 A = texture(uA, vUv);
  vec4 B = texture(uB, vUv);
  vec4 Ab = textureLod(uA, vUv, 3.5);

  // берег: маска суши плюс шум — изрезанность от uRough
  float landF = A.r + (n1 - 0.5) * (0.25 + uRough * 0.9) + (n2 - 0.5) * uRough * 0.3;
  float land = aaStep(0.5, landF);

  // биомы с рваным краем
  float rough2 = (n2 - 0.5) * 1.1 + (n1 - 0.5) * 0.4;
  float mountain = smoothstep(0.32, 0.62, A.g + rough2) * land;
  float forest = smoothstep(0.38, 0.6, A.b + rough2) * land;
  float desert = smoothstep(0.38, 0.6, B.r + rough2) * land;
  float snow = smoothstep(0.38, 0.6, B.g + rough2) * land;
  float swamp = smoothstep(0.38, 0.6, B.b + rough2) * land;
  float hm = uHasH > 0.5 ? hAt(px) : 0.0;
  // снег по высоте: выше снеговой линии, край рваный
  snow = max(snow, uHasH * land * smoothstep(uSnowLine, uSnowLine + 350.0, hm + (n2 - 0.5) * 500.0));
  if (uMode == 1) { outColor = vec4(land, mountain, forest, 1.0); return; }
  if (uMode == 2) { outColor = vec4(desert, snow, swamp, 1.0); return; }

  // светотень: честные разности высоты по соседям (dFdx даёт ступеньки 2×2)
  float e = 2.0;
  vec2 grad = vec2(heightAt(px + vec2(e, 0.0), off) - heightAt(px - vec2(e, 0.0), off), heightAt(px + vec2(0.0, e), off) - heightAt(px - vec2(0.0, e), off)) * (40.0 / e);
  if (uHasH > 0.5) {
    // наклон по высотам (м на пиксель карты), мелкие гребни гор — из шума поверх
    float eh = 3.0;
    vec2 gH = vec2(hAt(px + vec2(eh, 0.0)) - hAt(px - vec2(eh, 0.0)), hAt(px + vec2(0.0, eh)) - hAt(px - vec2(0.0, eh))) / (2.0 * eh);
    grad = gH * (0.022 + 0.012 * mountain) * land + grad * (0.3 + 0.4 * mountain);
  }
  vec3 nrm = normalize(vec3(-grad, 1.0));
  float shade = clamp(dot(nrm, normalize(vec3(-0.6, -0.7, 0.55))), 0.0, 1.0);
  if (uHasH > 0.5) {
    // отмывка с трёх сторон: склоны в тени не проваливаются в черноту
    float s2 = dot(nrm, normalize(vec3(-0.9, 0.15, 0.6)));
    float s3 = dot(nrm, normalize(vec3(0.15, -0.9, 0.6)));
    shade = clamp(shade * 0.6 + s2 * 0.2 + s3 * 0.2, 0.0, 1.0);
  }

  // горизонтали: каждая пятая жирнее; нулевую не рисуем — это берег
  float contour = 0.0;
  if (uHasH > 0.5 && uContour > 0.0) {
    float v = hm / uContour;
    float idx = floor(v + 0.5);
    float major = 1.0 - step(0.5, mod(idx, 5.0));
    float dd = abs(fract(v - 0.5) - 0.5) / (fwidth(v) + 1e-5);
    contour = (1.0 - smoothstep(0.4 + major * 0.5, 1.4 + major * 0.5, dd)) * step(0.5, abs(idx)) * (0.55 + 0.45 * major);
  }
  // глубина моря по высотам
  float depth = uHasH * (1.0 - land) * smoothstep(20.0, 3000.0, -hm);

  // мелководье и волны вдоль берега — по размытой маске суши
  float coastFar = Ab.r + (n1 - 0.5) * 0.35;
  float shallow = smoothstep(0.05, 0.45, coastFar);
  float ripples = 0.0;
  for (int k = 1; k <= 3; k++) {
    float lvl = 0.42 - float(k) * 0.1;
    ripples += aaLine(coastFar - lvl, 0.6) * (1.0 - float(k) * 0.22);
  }
  ripples *= (1.0 - land);
  float coast = aaLine(landF - 0.5, uStyle == 1 ? 1.1 : 0.7);
  float beach = land * (1.0 - smoothstep(0.5, 0.56, landF)) * (1.0 - swamp) * (1.0 - snow);

  float grain = fbm(px / 9.0 + off, 3);
  float paper = fbm(px / 70.0 + off * 1.3, 5);
  vec3 col;

  if (uStyle == 0) {
    vec3 deep = vec3(0.12, 0.29, 0.40);
    vec3 shal = vec3(0.30, 0.55, 0.63);
    float sh = uHasH > 0.5 ? max(shallow * 0.6, 1.0 - depth) : shallow;
    vec3 water = mix(deep * (1.0 - 0.25 * depth), shal, sh) * (0.94 + 0.1 * n1);
    water = mix(water, vec3(0.62, 0.80, 0.83), ripples * 0.45);

    vec3 grass = mix(vec3(0.55, 0.63, 0.36), vec3(0.67, 0.70, 0.42), smoothstep(0.35, 0.7, n2));
    vec3 g = grass;
    g = mix(g, vec3(0.36, 0.48, 0.25), forest * 0.85);
    g = mix(g, vec3(0.85, 0.74, 0.50), desert);
    g = mix(g, vec3(0.42, 0.46, 0.33), swamp * 0.9);
    g = mix(g, vec3(0.93, 0.94, 0.95), snow);
    // горы — рельефом, без значков: бурый камень у подножий, выше светлее и серее, тени глубже
    float alt = uHasH > 0.5 ? smoothstep(900.0, 3800.0, hm) : mountain;
    vec3 rock = mix(vec3(0.53, 0.41, 0.28), vec3(0.67, 0.60, 0.50), alt);
    rock = mix(rock, rock * vec3(1.08, 1.04, 0.98), n2 * 0.6);
    rock = mix(rock, vec3(0.92, 0.93, 0.95), snow * 0.8);
    g = mix(g, rock, mountain * 0.9);
    g = mix(g, vec3(0.88, 0.80, 0.60), beach * 0.75);
    g *= mix(0.62 + 0.62 * shade, 0.34 + 1.0 * shade, mountain);
    g *= 0.93 + 0.12 * grain;
    col = mix(water, g, land);
    col = mix(col, mix(vec3(0.72, 0.86, 0.90), vec3(0.32, 0.23, 0.14), land), contour * mix(0.3, 0.5, land));
    col = mix(col, vec3(0.16, 0.15, 0.12), coast * 0.85);
    col *= 0.9 + 0.12 * paper;
  } else {
    vec3 ink = vec3(0.23, 0.17, 0.11);
    vec3 pap = mix(vec3(0.86, 0.79, 0.62), vec3(0.93, 0.88, 0.74), paper);
    pap *= 0.96 + 0.06 * grain;
    float sh = uHasH > 0.5 ? max(shallow * 0.6, 1.0 - depth) : shallow;
    vec3 water = pap * mix(vec3(0.80, 0.83, 0.82), vec3(0.90, 0.90, 0.86), sh);
    water = mix(water, ink, ripples * 0.35);
    vec3 g = pap;
    g = mix(g, g * vec3(0.86, 0.88, 0.74), forest * 0.7);
    g = mix(g, g * vec3(1.03, 0.97, 0.84), desert * 0.8);
    g = mix(g, g * vec3(0.82, 0.84, 0.76), swamp * 0.7);
    g = mix(g, vec3(0.97, 0.96, 0.93), snow * 0.6);
    // горы — штриховкой: светотень в тоне чернил
    float hatch = aaLine(fract((px.x + px.y) / 5.0) - 0.5, 0.9);
    g = mix(g, g * vec3(0.9, 0.82, 0.7), mountain * 0.55);
    g = mix(g, ink, (1.0 - shade) * mountain * (0.16 + 0.3 * hatch));
    g = mix(g, ink * 1.6, (1.0 - smoothstep(0.2, 0.6, shade)) * land * 0.08);
    col = mix(water, g, land);
    col = mix(col, ink, contour * mix(0.18, 0.4, land));
    col = mix(col, ink, coast);
    vec2 q = vUv - 0.5;
    col *= 1.0 - smoothstep(0.4, 0.9, dot(q, q) * 2.2) * 0.22;
  }
  outColor = vec4(col, 1.0);
}`

export class TerrainGL {
  readonly gl: WebGL2RenderingContext
  private prog: WebGLProgram
  private tex: [WebGLTexture, WebGLTexture]
  private u: Record<string, WebGLUniformLocation | null>
  private masks: MaskSet
  private fbo: { fb: WebGLFramebuffer; t: WebGLTexture } | null = null
  private hTex: WebGLTexture
  private hasH = false
  private look = { snowLine: SNOW_AUTO, contour: 0 }

  constructor(canvas: HTMLCanvasElement, masks: MaskSet) {
    const gl = canvas.getContext('webgl2', {
      preserveDrawingBuffer: true,
      antialias: false,
      premultipliedAlpha: false,
    })
    if (!gl) throw new Error('Браузер не поддерживает WebGL2 — редактор карты не запустится')
    this.gl = gl
    this.masks = masks
    this.prog = linkProgram(gl, VERT, FRAG)
    // четырёхугольник полосой: по нему шейдер считает биомы для значков — геометрию не менять
    vertexAttribute(gl, this.prog, 'aPos', new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]))
    this.tex = [this.makeTex(), this.makeTex()]
    this.u = uniformLocations(gl, this.prog, ['uA', 'uB', 'uSize', 'uSeed', 'uRough', 'uStyle', 'uMode', 'uH', 'uHasH', 'uSnowLine', 'uContour'])
    this.hTex = clampedTexture(gl, gl.LINEAR)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, 1, 1, 0, gl.RED, gl.FLOAT, new Float32Array(1))
    this.upload()
  }

  /** Высоты в метрах размера маски (строки сверху вниз); null — рисовать по шуму, как без высот */
  setHeights(z: Float32Array | null) {
    const { gl, masks } = this
    this.hasH = !!z && z.length === masks.w * masks.h
    if (!this.hasH) return
    gl.bindTexture(gl.TEXTURE_2D, this.hTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, masks.w, masks.h, 0, gl.RED, gl.FLOAT, z)
  }

  get hasHeights() {
    return this.hasH
  }

  /** Снеговая линия (м) и шаг горизонталей (м, 0 — нет) */
  setLook(look: { snowLine: number; contour: number }) {
    this.look = look
  }

  private makeTex(): WebGLTexture {
    const { gl, masks } = this
    const t = clampedTexture(gl, gl.LINEAR_MIPMAP_LINEAR)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, masks.w, masks.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    return t
  }

  /** Залить маски в текстуры: целиком или только изменённую область */
  upload(r?: Rect) {
    const { gl, masks } = this
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, masks.w)
    for (let k = 0; k < 2; k++) {
      gl.bindTexture(gl.TEXTURE_2D, this.tex[k])
      const x0 = r ? Math.max(0, r.x0) : 0
      const y0 = r ? Math.max(0, r.y0) : 0
      const x1 = r ? Math.min(masks.w, r.x1) : masks.w
      const y1 = r ? Math.min(masks.h, r.y1) : masks.h
      if (x1 <= x0 || y1 <= y0) continue
      gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0)
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y0)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, x1 - x0, y1 - y0, gl.RGBA, gl.UNSIGNED_BYTE, masks.data[k])
      gl.generateMipmap(gl.TEXTURE_2D)
    }
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0)
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0)
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0)
  }

  private draw(style: MapStyle, seed: number, roughness: number, mode: number, vw: number, vh: number) {
    const { gl } = this
    const c = gl.canvas as HTMLCanvasElement
    gl.viewport(0, 0, vw, vh)
    gl.useProgram(this.prog)
    for (let k = 0; k < 2; k++) {
      gl.activeTexture(gl.TEXTURE0 + k)
      gl.bindTexture(gl.TEXTURE_2D, this.tex[k])
    }
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D, this.hTex)
    gl.uniform1i(this.u.uA, 0)
    gl.uniform1i(this.u.uB, 1)
    gl.uniform1i(this.u.uH, 2)
    gl.uniform1f(this.u.uHasH, this.hasH ? 1 : 0)
    gl.uniform1f(this.u.uSnowLine, this.look.snowLine)
    gl.uniform1f(this.u.uContour, this.look.contour)
    // шум считается в пикселях карты, так что классификация в половинном размере совпадает с картинкой
    gl.uniform2f(this.u.uSize, c.width, c.height)
    gl.uniform1f(this.u.uSeed, seed % 100000)
    gl.uniform1f(this.u.uRough, roughness)
    gl.uniform1i(this.u.uStyle, style === 'parchment' ? 1 : 0)
    gl.uniform1i(this.u.uMode, mode)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  render(style: MapStyle, seed: number, roughness: number) {
    const { gl } = this
    const c = gl.canvas as HTMLCanvasElement
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    this.draw(style, seed, roughness, 0, c.width, c.height)
  }

  /**
   * Биомы такими, какими их рисует шейдер (с шумом берега): по ним ставятся значки гор и деревьев,
   * чтобы лес не вылезал в море. Размер — как у масок.
   */
  classify(seed: number, roughness: number): Biomes {
    const { gl, masks } = this
    if (!this.fbo) {
      const t = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, masks.w, masks.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
      const fb = gl.createFramebuffer()!
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
      this.fbo = { fb, t }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo.fb)
    const out: [Uint8Array, Uint8Array] = [new Uint8Array(masks.w * masks.h * 4), new Uint8Array(masks.w * masks.h * 4)]
    for (let k = 0; k < 2; k++) {
      this.draw('painted', seed, roughness, k + 1, masks.w, masks.h)
      gl.readPixels(0, 0, masks.w, masks.h, gl.RGBA, gl.UNSIGNED_BYTE, out[k])
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return new Biomes(masks.w, masks.h, out)
  }

  dispose() {
    const { gl } = this
    gl.deleteTexture(this.tex[0])
    gl.deleteTexture(this.tex[1])
    gl.deleteTexture(this.hTex)
    gl.deleteProgram(this.prog)
    if (this.fbo) {
      gl.deleteFramebuffer(this.fbo.fb)
      gl.deleteTexture(this.fbo.t)
    }
  }
}

export type Biome = 'land' | 'mountain' | 'forest' | 'desert' | 'snow' | 'swamp'
const BIOME: Record<Biome, [0 | 1, number]> = {
  land: [0, 0],
  mountain: [0, 1],
  forest: [0, 2],
  desert: [1, 0],
  snow: [1, 1],
  swamp: [1, 2],
}

/** Прочитанные из шейдера биомы: 0…1 в точке карты */
export class Biomes {
  readonly w: number
  readonly h: number
  private readonly px: [Uint8Array, Uint8Array]

  constructor(w: number, h: number, px: [Uint8Array, Uint8Array]) {
    this.w = w
    this.h = h
    this.px = px
  }

  at(b: Biome, mx: number, my: number): number {
    const [k, c] = BIOME[b]
    const x = Math.min(this.w - 1, Math.max(0, Math.floor(mx / MASK_SCALE)))
    // readPixels отдаёт строки снизу вверх
    const y = this.h - 1 - Math.min(this.h - 1, Math.max(0, Math.floor(my / MASK_SCALE)))
    return this.px[k][(y * this.w + x) * 4 + c] / 255
  }
}
