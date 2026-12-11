/**
 * Деревья на ветру: спрайт кроны рисуется квадом с запасом по краям, а фрагментный шейдер искажает
 * выборку текстуры по «каркасу» вокруг центра (вид сверху: центр — макушка, ствол под ней):
 * - наклон и раскачка по ветру: макушка уходит дальше, край кроны чуть меньше — крона гнётся, а не едет;
 * - спираль: кольца кроны поворачиваются на разный угол (тем больше, чем дальше от центра, с запаздыванием
 *   по радиусу) — ветви закручиваются и раскручиваются;
 * - дрожь листвы по краю кроны (у сухих деревьев слабее);
 * - порывы идут по карте волной вдоль ветра: соседние деревья качаются не в такт, а с задержкой.
 * Направление и сила ветра — scene.world.wind_angle / wind_strength. Время общее для всех деревьев
 * (одна группа uniform на кадр).
 */
import { GlProgram, Mesh, MeshGeometry, Shader, Texture, UniformGroup } from 'pixi.js'
import type { Pt } from '../maps/types'

/** запас квада по краям (доля размера): крона, отклоняясь, не обрезается */
const PAD = 0.14
/** длина волны порыва по карте, px */
const GUST_PX = 320
/** куда дует ветер по умолчанию, градусы (как shadow_angle: 0 — вправо, 90 — вниз) */
export const DEFAULT_WIND_ANGLE = 30

const vertex = /* glsl */ `
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vUV = aUV;
}
`

const fragment = /* glsl */ `
precision highp float;
in vec2 vUV;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform vec4 uColor;
uniform float uTime;
uniform vec4 uFrame;
uniform vec2 uSize;
uniform vec2 uWind;
uniform vec2 uPhase;
uniform float uLeaf;
uniform float uPad;

void main() {
  // q — пиксели от центра спрайта (в его осях), r — доля радиуса кроны
  vec2 q = (vUV - 0.5) * (1.0 + 2.0 * uPad) * uSize;
  float R = 0.5 * min(uSize.x, uSize.y);
  float r = length(q) / R;
  float s = length(uWind);
  vec2 wd = s > 1e-4 ? uWind / s : vec2(1.0, 0.0);
  vec2 wn = vec2(-wd.y, wd.x);
  float sw = sqrt(s);
  float t = uTime;

  // порыв: волна по карте вдоль ветра (uPhase.x) и медленное дыхание
  float gust = 0.5 + 0.5 * sin(t * 0.85 - uPhase.x);
  gust *= 0.75 + 0.25 * sin(t * 0.31 + uPhase.y * 6.2832);
  float osc = sin(t * 1.9 + uPhase.y * 6.2832 - uPhase.x * 0.6);

  // наклон по ветру: макушка дальше, край кроны на треть меньше
  float body = 1.0 - 0.35 * smoothstep(0.0, 1.1, r);
  vec2 bend = wd * R * sw * (0.025 + 0.065 * gust * (0.55 + 0.45 * osc)) * body;
  bend += wn * R * sw * 0.012 * sin(t * 1.2 + uPhase.y * 9.0) * body;

  // спиральный каркас: угол поворота растёт с радиусом и запаздывает по нему
  float tw = sw * (0.035 + 0.065 * gust) * sin(t * 1.4 + uPhase.y * 4.0 - r * 2.4) * smoothstep(0.08, 1.0, r);
  float c = cos(tw);
  float sn = sin(tw);
  vec2 qr = vec2(c * q.x + sn * q.y, -sn * q.x + c * q.y);

  // дрожь листвы по краю
  float edge = smoothstep(0.35, 1.0, r) * uLeaf;
  vec2 fl = vec2(sin(q.y * 0.11 + t * 5.3 + uPhase.y * 20.0), cos(q.x * 0.13 - t * 4.7 + uPhase.y * 11.0));
  fl *= R * 0.016 * sw * (0.4 + 0.6 * gust) * edge;

  vec2 uv = (qr - bend - fl) / uSize + 0.5;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) {
    finalColor = vec4(0.0);
    return;
  }
  finalColor = texture(uTexture, uFrame.xy + uv * uFrame.zw) * uColor;
}
`

let program: GlProgram | null = null
/** время ветра — одна группа на все деревья */
let clock: UniformGroup<{ uTime: { value: number; type: 'f32' } }> | null = null
const swayClock = () => (clock ??= new UniformGroup({ uTime: { value: 0, type: 'f32' } }))

export function setSwayTime(seconds: number) {
  if (clock) clock.uniforms.uTime = seconds
}

export type SwayParams = {
  /** размер спрайта на карте, px */
  w: number
  h: number
  /** центр на карте — фаза порыва */
  x: number
  y: number
  /** поворот объекта, радианы, и отражение по x — ветер переводится в оси спрайта */
  rotation: number
  flip: boolean
  /** куда дует ветер (единичный вектор на карте) и сила 0..2 */
  wind: Pt
  strength: number
  /** листва: 1 — живое дерево, меньше — сухое */
  leaf: number
}

/** Ветер в осях спрайта: поворот обратно на rotation, затем отражение по x */
export function localWind(wind: Pt, rotation: number, flip: boolean): Pt {
  const c = Math.cos(-rotation)
  const s = Math.sin(-rotation)
  const x = wind.x * c - wind.y * s
  const y = wind.x * s + wind.y * c
  return { x: flip ? -x : x, y }
}

/** Меш кроны на ветру; позицию, поворот, отражение, оттенок и прозрачность ставит вызывающий */
export function swayMesh(tex: Texture, p: SwayParams): Mesh<MeshGeometry, Shader> {
  program ??= GlProgram.from({ vertex, fragment, name: 'vantage-sway' })
  const hw = (p.w / 2) * (1 + 2 * PAD)
  const hh = (p.h / 2) * (1 + 2 * PAD)
  const geometry = new MeshGeometry({
    positions: new Float32Array([-hw, -hh, hw, -hh, hw, hh, -hw, hh]),
    uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
  })
  const src = tex.source
  const f = tex.frame
  const lw = localWind(p.wind, p.rotation, p.flip)
  const seed = (Math.sin(p.x * 12.9898 + p.y * 78.233) * 43758.5453) % 1
  const shader = new Shader({
    glProgram: program,
    resources: {
      uTexture: src,
      swayClock: swayClock(),
      swayUniforms: {
        uFrame: { value: [f.x / src.width, f.y / src.height, f.width / src.width, f.height / src.height], type: 'vec4<f32>' },
        uSize: { value: [Math.abs(p.w), Math.abs(p.h)], type: 'vec2<f32>' },
        uWind: { value: [lw.x * p.strength, lw.y * p.strength], type: 'vec2<f32>' },
        uPhase: { value: [((p.x * p.wind.x + p.y * p.wind.y) / GUST_PX) * Math.PI * 2, Math.abs(seed)], type: 'vec2<f32>' },
        uLeaf: { value: p.leaf, type: 'f32' },
        uPad: { value: PAD, type: 'f32' },
      },
    },
  })
  return new Mesh({ geometry, shader })
}

/** Сухое дерево — листвы нет: качается только ствол, листья не дрожат */
export const leaflessTree = (name: string) => /dead|сух|мёртв|мертв|snag/i.test(name)

/** что точно не растение, даже если в названии есть «дерев…», «дуб…», «ель» (деревянный стол, дубовая бочка, мебель) */
const NOT_PLANT =
  /стол|стул|бочк|бочон|ящик|сундук|скам|лавк|полк|прилав|стойк|кроват|двер|окн|телег|доск|деревян|дубов|соснов|кленов|березов|мебел|забор|оград|мост|лодк|бревн|пень|пня|пни|корыт|\b(tables?|chairs?|barrels?|crates?|chests?|bench(es)?|shel(f|ves)|stools?|counters?|beds?|doors?|windows?|carts?|wagons?|planks?|wooden|furniture|fences?|bridges?|boats?|logs?|stumps?|bars?)\b/i
const PLANT_RU =
  /(^|[^а-яё])(дерев(о|а|ья|це|ца|ьев)|куст|пальм|ив[аыу]\b|ель|ели\b|елк|ёлк|сосн|берез|берёз|клён|клен|дуб|папоротн|трав[аыу]|камыш|тростн|цвет(ок|ы|ов|ик|ник)|лиан|плющ|растени|крон[аыу]|листв|осин|рябин|ольх|лип[аыу])/i
const PLANT_EN =
  /\b(trees?|bush(es)?|shrubs?|palms?|willows?|oaks?|pines?|spruces?|firs?|birch(es)?|maples?|ferns?|reeds?|plants?|vines?|ivy|foliage|hedges?|grass|flowers?|leaves|canopy|bamboo|cactus|aspens?|elms?|cedars?|cypress)\b/i

/** Растение (дерево, куст, папоротник, трава…) — только оно качается на ветру; text — название, ключ биома, категория */
export function isPlant(text: string): boolean {
  const t = text
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[_/\-.]+/g, ' ')
  if (NOT_PLANT.test(t)) return false
  return PLANT_RU.test(t) || PLANT_EN.test(t)
}
