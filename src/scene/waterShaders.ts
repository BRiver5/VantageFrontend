/**
 * Шейдеры воды (GLSL): вершинный и фрагментный — берег, глубина и цвет, течение и рябь, блики,
 * каустики, пена и прибой, водопады и пена у их подножия, круги у камней.
 */
import { glslNoise } from '../lib/gl/noise'

export const vertex = /* glsl */ `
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

export const fragment = /* glsl */ `
precision highp float;
in vec2 vWorld;
out vec4 finalColor;

uniform sampler2D uField;
uniform vec2 uFieldSize;
uniform float uRange;
uniform float uTime;
uniform vec3 uShallow;
uniform vec3 uDeep;
uniform float uFoam;
uniform float uClarity;
uniform float uWaves;
uniform vec2 uSun;
uniform float uLight;
uniform float uShore;
uniform float uBank;
uniform float uHatch;
uniform float uDeepAt;
uniform sampler2D uBankTex;
uniform sampler2D uRings;
uniform float uHasRings;
uniform float uRingR;
uniform vec4 uBox;
uniform sampler2D uFall;
uniform vec4 uFallBox;
uniform float uHasFall;
uniform float uFoamR;

// гладкий шум (квинтика): без квадратиков сетки
${glslNoise({ fade: 'quintic' })}
// поверх: премультиплицированное «над»
vec4 over(vec4 top, vec4 under) {
  return top + under * (1.0 - top.a);
}
const mat2 ROT = mat2(0.8, -0.6, 0.6, 0.8);
float fbm(vec2 p) {
  float v = vnoise(p) * 0.6;
  p = ROT * p * 2.03;
  v += vnoise(p) * 0.28;
  p = ROT * p * 2.01;
  v += vnoise(p) * 0.12;
  return v;
}

void main() {
  vec2 p = vWorld;
  float t = uTime;
  // карта водопадов (премультиплицирована): RG — куда течёт, B — падение (до 0.5) или пена (после)
  vec4 fl = uHasFall > 0.5 ? texture(uFall, (p - uFallBox.xy) / uFallBox.zw) : vec4(0.0);
  vec3 f3 = fl.rgb / max(fl.a, 1e-3);
  vec2 fn = length(f3.rg - 0.5) > 0.01 ? normalize(f3.rg * 2.0 - 1.0) : vec2(0.0, 1.0);
  if (fl.a > 0.5 && f3.b > 0.01 && f3.b <= 0.5) {
    // падающая струя: 0 — кромка наверху, 1 — подножие
    float u = clamp((f3.b - 0.02) / 0.48, 0.0, 1.0);
    vec2 tn = vec2(-fn.y, fn.x);
    float along = dot(p, fn);
    float across = dot(p, tn);
    // полотно: сверху светлое (вода разгоняется на кромке), к подножию — бирюза глубже
    vec3 c = mix(mix(uShallow, vec3(0.75, 0.93, 0.9), 0.45), mix(uShallow, uDeep, 0.35), smoothstep(0.1, 0.9, u));
    c *= 0.94 + 0.12 * vnoise(vec2(across / 14.0, 3.0));
    // тонкие полосы вдоль падения бегут вниз и ускоряются к подножию
    float s1 = vnoise(vec2(across / 2.6, along / 22.0 - t * (2.4 + 2.0 * u)));
    float s2 = vnoise(vec2(across / 6.5 + 11.0, along / 36.0 - t * 1.8));
    float streak = smoothstep(0.62, 0.82, s1 * 0.6 + s2 * 0.4);
    c = mix(c, vec3(0.86, 0.97, 0.96), streak * 0.5);
    // белая дуга, где вода переливается через край; внизу — бурлящая пена
    float lip = 1.0 - smoothstep(0.04, 0.14, u);
    float foot = smoothstep(0.78, 1.0, u) * smoothstep(0.3, 0.6, fbm(p / 6.0 + vec2(0.0, -t * 1.5)) + (u - 0.78) * 2.0);
    c = mix(c, vec3(0.95, 0.99, 0.98), max(lip, foot));
    // у берегов реки полотно сходит на нет пеной
    float sdF = (texture(uField, p / uFieldSize).r - 0.5) * 2.0 * uRange;
    float side = 1.0 - smoothstep(0.0, 8.0, sdF);
    c = mix(c, vec3(0.93, 0.97, 0.96), side * 0.7);
    float a = 0.96 * smoothstep(-1.0, 1.5, sdF);
    finalColor = vec4(c * a, a);
    return;
  }

  // берег рваный, как нарисованный: крупные заливы, мелкие зубцы, совсем мелкая дрожь
  float sd = (texture(uField, p / uFieldSize).r - 0.5) * 2.0 * uRange;
  sd += (fbm(p / 55.0) - 0.5) * 14.0 + (fbm(p / 13.0 + 4.0) - 0.5) * 8.0 + (vnoise(p / 3.5) - 0.5) * 2.5;
  float bankW = 32.0;
  if (sd < -bankW - 2.0) discard;

  // снаружи — земля у воды: лёгкая голубизна, тёмная кромка мокрой земли, штрихи откоса к воде
  if (sd < 0.0) {
    float dist = -sd;
    float tint = 1.0 - smoothstep(0.0, bankW, dist);
    float ta = (tint * tint * 0.32 + tint * 0.1) * uBank;
    vec4 c = vec4(vec3(0.14, 0.42, 0.52) * ta, ta);
    float rim = (1.0 - smoothstep(0.0, 4.0, dist)) * 0.2 * uBank;
    c = over(vec4(vec3(0.05, 0.15, 0.14) * rim, rim), c);
    if (uHatch > 0.0) {
      float line = texture(uBankTex, (p - uBox.xy) / uBox.zw).a * (1.0 - smoothstep(bankW - 8.0, bankW, dist));
      float ha = line * 0.5 * uHatch;
      c = over(vec4(vec3(0.06, 0.16, 0.1) * ha, ha), c);
    }
    // прибой (море): пена, выкатившаяся на песок
    if (uShore > 0.0) {
      float run = sin(sd * 0.32 + t * 1.3 + fbm(p / 40.0) * 7.0) * 0.5 + 0.5;
      float foam = uShore * smoothstep(-7.0, 0.0, sd) * smoothstep(0.6, 0.9, run) * 0.55;
      c = over(vec4(vec3(0.94, 0.96, 0.94) * foam, foam), c);
    }
    finalColor = c;
    return;
  }

  float depth = clamp(sd / uDeepAt, 0.0, 1.0);
  float d = pow(smoothstep(0.0, 1.0, depth), 0.8);
  vec3 col = mix(uShallow, uDeep, d);
  // крупные пятна цвета: глубина и ил неровные
  col *= 0.94 + 0.12 * fbm(p / 180.0 + t * 0.01);

  // течение волн: координата плывёт и гнётся шумом
  vec2 q = p + vec2(t * 9.0, t * 4.0) * uWaves;
  vec2 warp = vec2(fbm(q / 90.0), fbm(q / 90.0 + 7.3)) * 40.0;
  // рябь — короткие светлые штрихи поперёк ветра: тонкие гребни синусоиды, рваные шумом
  float ridge = sin((q.y + warp.y + 0.35 * (q.x + warp.x)) * 0.11);
  float dash = smoothstep(0.5, 0.75, fbm(q / 26.0 + 3.1));
  float stroke = smoothstep(0.86, 0.97, ridge) * dash * uWaves;
  // тень под гребнем — объём волны
  float under = smoothstep(0.55, 0.85, -ridge) * dash * uWaves;
  col *= 1.0 - 0.07 * under;
  col = mix(col, col + vec3(0.32, 0.36, 0.34) * uLight, stroke * (0.35 + 0.4 * d));

  // искры солнца: редкие точки мерцают
  vec2 cell = floor(p / 7.0);
  float h = hash(cell + floor(t * 0.5));
  float pin = 1.0 - smoothstep(0.6, 2.2, length(fract(p / 7.0) - 0.5) * 7.0);
  float spark = step(0.992, h) * pin * (0.5 + 0.5 * sin(t * 4.0 + h * 40.0)) * uLight * uWaves * smoothstep(0.1, 0.5, depth);
  col += vec3(1.0, 0.98, 0.9) * spark * 0.55;

  // каустики на мелководье: светлые жилки плывут
  float cz = abs(sin((fbm(p / 30.0 + t * 0.04) - fbm(p / 21.0 - t * 0.035)) * 14.0));
  col += vec3(0.7, 0.88, 0.82) * (1.0 - smoothstep(0.0, 0.3, cz)) * (1.0 - d) * 0.1 * uClarity * uLight;

  // пена у берега: полосы бегут к суше, рвутся шумом; белая кромка у самого края
  float band = sin(sd * 0.28 - t * 1.3 + fbm(p / 40.0) * 7.0) * 0.5 + 0.5;
  float near = 1.0 - smoothstep(0.0, 28.0, sd);
  float foam = uShore * near * smoothstep(0.62, 0.88, band) * (0.55 + 0.45 * fbm(p / 10.0 + t * 0.15));
  foam += uShore * (1.0 - smoothstep(0.0, 3.5, sd)) * 0.6;
  foam = clamp(foam, 0.0, 1.0);
  col = mix(col, vec3(0.93, 0.96, 0.95), foam);

  // у подножия водопада: вода светлее и взбита, пенные дуги расходятся по течению
  float fallFoam = 0.0;
  if (fl.a > 0.5 && f3.b > 0.5) {
    float v = clamp((f3.b - 0.5) / 0.5, 0.0, 1.0);
    float dist = v * uFoamR;
    // дуги идут от подножия по течению и гаснут; рвутся шумом
    float ring = sin(dist * 0.17 - t * 2.2 + fbm(p / 40.0) * 2.0) * 0.5 + 0.5;
    float arcs = smoothstep(0.86, 0.97, ring) * sqrt(1.0 - v) * smoothstep(0.22, 0.45, fbm(p / 18.0 + t * 0.12));
    float froth = (1.0 - smoothstep(0.0, 0.35, v)) * smoothstep(0.52, 0.68, fbm(p / 4.0 + fn * t * 0.9) + (0.3 - v) * 0.5);
    fallFoam = clamp(max(arcs, froth), 0.0, 1.0);
    // взбитая вода у подножия светлее
    col = mix(col, mix(uShallow, vec3(0.8, 0.94, 0.92), 0.4), (1.0 - smoothstep(0.0, 0.7, v)) * 0.55);
    col = mix(col, vec3(0.95, 0.98, 0.98), fallFoam);
  }

  // круги на воде вокруг камней: два-три тонких кольца медленно расходятся, у самого камня — светлая кромка
  float ringMark = 0.0;
  if (uHasRings > 0.5) {
    vec2 rg = texture(uRings, (p - uBox.xy) / uBox.zw).rg;
    float pr = rg.r;
    if (pr > 0.001 && rg.g < 0.5) {
      float dd = (1.0 - pr) * uRingR;
      float ring = sin(dd * 0.42 - t * 1.6) * 0.5 + 0.5;
      float rings = smoothstep(0.87, 0.98, ring) * smoothstep(2.0, 5.0, dd) * (1.0 - smoothstep(uRingR * 0.3, uRingR * 0.75, dd));
      rings *= smoothstep(0.25, 0.5, fbm(p / 14.0 + t * 0.08) + 0.15);
      float hug = 1.0 - smoothstep(0.5, 2.5, dd);
      ringMark = max(rings * 0.85, hug * 0.8);
      col = mix(col, vec3(0.9, 0.97, 0.97), ringMark);
    }
  }

  // кромка берега — тёмная линия, как обводка на рисованной карте
  float edge = (1.0 - smoothstep(0.7, 2.0, sd)) * (1.0 - uShore * 0.7);
  col = mix(col, uDeep * 0.5, edge * 0.85);

  // вода плотная (голубая у берега, а не трава сквозь неё); мутнее — плотнее
  float a = mix(0.9 - 0.12 * uClarity, 0.97, smoothstep(0.0, 0.4, depth));
  a = max(a, max(edge * 0.9, ringMark));
  a = max(a, max(foam, fallFoam));
  // у подножия водопада вода взбита — непрозрачная
  if (fl.a > 0.5 && f3.b > 0.5) a = mix(a, 0.95, (1.0 - smoothstep(0.2, 1.0, (f3.b - 0.5) / 0.5)) * smoothstep(0.0, 6.0, sd));
  a *= smoothstep(-1.0, 1.5, sd);
  finalColor = vec4(col * a, a);
}
`
