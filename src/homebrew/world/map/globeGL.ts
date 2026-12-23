/** Глобус: шар одним прямоугольником на весь холст, карта — текстурой на своём куске широт и долгот. */
import { clampedTexture, linkProgram, uniformLocations, vertexAttribute } from '../../../lib/gl/webgl'
import { halfLon, type Span, type View } from './globe'

const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform float uR;
uniform float uSpin;
uniform float uTilt;
uniform vec4 uMap; // широта верха и низа, полуширина по долготе
uniform sampler2D uTex;
out vec4 o;
const float PI = 3.14159265;
float line(float v, float step_) {
  float d = abs(fract(v / step_ + 0.5) - 0.5) * step_;
  return 1.0 - smoothstep(0.0, 1.5, d / max(1e-5, min(fwidth(v), 0.06)));
}
void main() {
  vec2 p = (gl_FragCoord.xy - uSize * 0.5) / uR;
  float r = length(p);
  float edge = 1.5 / uR;
  if (r > 1.0 + edge) {
    float glow = exp(-(r - 1.0) * 22.0) * 0.28;
    o = vec4(vec3(0.45, 0.68, 0.82) * glow, glow);
    return;
  }
  vec2 q = r > 0.9999 ? p / r * 0.9999 : p;
  float z = sqrt(1.0 - dot(q, q));
  vec3 n = vec3(q, z);
  float ct = cos(uTilt), st = sin(uTilt);
  float lat = asin(clamp(q.y * ct + z * st, -1.0, 1.0));
  float lon = atan(q.x, z * ct - q.y * st) - uSpin;
  lon = atan(sin(lon), cos(lon));
  // остальная планета: море, к полюсам — лёд
  float ice = smoothstep(1.12, 1.4, abs(lat));
  vec3 c = mix(vec3(0.085, 0.19, 0.26), vec3(0.56, 0.64, 0.68), ice * 0.7);
  float g = max(line(lat, PI / 6.0), line(lon, PI / 6.0) * step(abs(lat), 1.4)) * 0.1;
  float eq = 1.0 - smoothstep(0.0, 1.8, abs(lat) / max(1e-5, fwidth(lat)));
  c += g + vec3(0.8, 0.65, 0.35) * eq * 0.45;
  vec2 uv = vec2(0.5 + lon / (2.0 * uMap.z), (uMap.x - lat) / (uMap.x - uMap.y));
  vec3 m = textureLod(uTex, clamp(uv, 0.0, 1.0), 0.0).rgb;
  if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) c = m * 1.12;
  float light = 0.42 + 0.68 * max(0.0, dot(n, normalize(vec3(-0.35, 0.45, 0.82))));
  c = c * light + vec3(0.25, 0.42, 0.52) * pow(1.0 - z, 3.0) * 0.45;
  float a = 1.0 - smoothstep(1.0 - edge, 1.0 + edge, r);
  o = vec4(c * a, a);
}`

export class GlobeGL {
  private gl: WebGL2RenderingContext
  private prog: WebGLProgram
  private tex: WebGLTexture
  private u: Record<'uSize' | 'uR' | 'uSpin' | 'uTilt' | 'uMap' | 'uTex', WebGLUniformLocation | null>

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: false })
    if (!gl) throw new Error('WebGL2 недоступен')
    this.gl = gl
    this.prog = linkProgram(gl, VERT, FRAG)
    vertexAttribute(gl, this.prog, 'aPos', new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]))
    this.u = uniformLocations(gl, this.prog, ['uSize', 'uR', 'uSpin', 'uTilt', 'uMap', 'uTex'])
    this.tex = clampedTexture(gl)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([43, 88, 110, 255]))
  }

  setMap(picture: HTMLCanvasElement) {
    const { gl } = this
    gl.bindTexture(gl.TEXTURE_2D, this.tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
  }

  /** radius — в пикселях холста */
  draw(s: Span, v: View, aspect: number, radius: number) {
    const { gl, u } = this
    const { width, height } = gl.canvas
    gl.viewport(0, 0, width, height)
    gl.useProgram(this.prog)
    gl.uniform2f(u.uSize, width, height)
    gl.uniform1f(u.uR, radius)
    gl.uniform1f(u.uSpin, v.spin)
    gl.uniform1f(u.uTilt, v.tilt)
    gl.uniform4f(u.uMap, ((s.center + s.share) * Math.PI) / 2, ((s.center - s.share) * Math.PI) / 2, halfLon(s.share, aspect), 0)
    gl.uniform1i(u.uTex, 0)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  /** Контекстов у страницы мало — отдаём сразу, не дожидаясь сборщика мусора */
  dispose() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
