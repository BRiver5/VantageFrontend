/**
 * Шум для шейдеров: функции hash(vec2) и vnoise(vec2) текстом GLSL, вставляются в код
 * шейдера через ${glslNoise(...)}. Один источник для земли, рельефа и воды сцены,
 * погоды и карты мира. Каждый берёт свой вариант — менять вариант значит менять картинку.
 */

interface NoiseOptions {
  /**
   * 'fract' — дешёвый хеш из дробных частей (сцена, погода);
   * 'hoskins' — hash12 Дэйва Хоскинса, ровнее на больших координатах (карта мира в пикселях)
   */
  hash?: 'fract' | 'hoskins'
  /** сглаживание между узлами: 'cubic' — 3t²−2t³, 'quintic' — без видимой сетки (вода) */
  fade?: 'cubic' | 'quintic'
  /** true — vnoise в −1..1, иначе 0..1 */
  signed?: boolean
}

const HASH = {
  fract: `float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}`,
  hoskins: `float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}`,
}

const FADE = {
  cubic: 'f * f * (3.0 - 2.0 * f)',
  quintic: 'f * f * f * (f * (f * 6.0 - 15.0) + 10.0)',
}

/** GLSL: float hash(vec2) и float vnoise(vec2) — шум значений по целочисленной сетке */
export function glslNoise({ hash = 'fract', fade = 'cubic', signed = false }: NoiseOptions = {}): string {
  return `${HASH[hash]}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = ${FADE[fade]};
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y)${signed ? ' * 2.0 - 1.0' : ''};
}`
}
