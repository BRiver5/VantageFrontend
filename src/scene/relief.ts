/**
 * Рельеф сцены: возвышенности из мазков кисти высот — вид строго сверху, как на рисованных картах.
 *
 * - Мазки → поле высот в футах на сетке texel px (растр на CPU, раз за правку).
 * - Шейдер: край — «билинейно, затем к ближайшему уровню»: контур гладкий, уровни ровные;
 *   координата плавно гуляет (шум заранее в текстуре) — край органичный.
 * - Для каждой точки возвышенности ищется расстояние до края (кольца + деление пополам):
 *   от него — бугристая кромка тушью, у края 1–3 ряда каменных «подушек» уступа
 *   (у южных краёв шире: взгляд чуть с юга), выше — каменная площадка, к середине
 *   переходящая в булыжник и траву.
 * - Падающая тень — луч к солнцу по полю, мягкая полутень; у подножия земля темнее.
 * - Считается один раз в текстуру (SceneRenderer), а не каждый кадр.
 */
import { GlProgram, Mesh, MeshGeometry, Shader, Texture } from 'pixi.js'
import type { Pt } from '../maps/types'
import type { ReliefStroke } from './types'

/**
 * Палитры камня (ключ scene.relief.cliff `ink:<id>`): rock/dark — светлая и тёмная сторона уступа,
 * top — площадка поверху, rim — насколько площадку покрывает камень (0 — только уступ).
 */
export type InkCliff = { id: string; label: string; rock: string; dark: string; top: string; rim: number }
export const INK_CLIFFS: InkCliff[] = [
  { id: 'ink:stone', label: 'Серый камень', rock: '#b8b29a', dark: '#77725f', top: '#a7a38b', rim: 0.92 },
  { id: 'ink:earth', label: 'Бурый камень', rock: '#ab9374', dark: '#6c5843', top: '#9b8669', rim: 0.92 },
  { id: 'ink:sandstone', label: 'Песчаник', rock: '#d58a52', dark: '#97502d', top: '#cf9562', rim: 0.85 },
  { id: 'ink:granite', label: 'Гранит', rock: '#a6a8a9', dark: '#5f6268', top: '#999b9b', rim: 0.9 },
  { id: 'ink:basalt', label: 'Базальт', rock: '#6f6c74', dark: '#3a3840', top: '#67646c', rim: 0.9 },
  { id: 'ink:grass', label: 'Травяной склон', rock: '#9c8f6c', dark: '#5f553e', top: '#8a8a5c', rim: 0 },
]
/** по умолчанию — серый камень; ключи старых библиотечных полос тоже рисуются им */
export const DEFAULT_CLIFF = 'ink:stone'
export const inkCliff = (key: string | null | undefined): InkCliff => INK_CLIFFS.find((c) => c.id === key) ?? INK_CLIFFS[0]
/** цвет туши контуров */
export const INK = '#2a1d14'
const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}
/** ширина уступа: доля px на фут (ppf) на фут перепада; 0.5 — уступ 10 футов ≈ четверть клетки */
export const DEFAULT_FACE = 0.5
const LEDGE_K = 0.25
/** ширина уступа, px: перепад · face · ppf · 0.25; у южного края (south 0…1) шире */
export const ledgePx = (drop: number, facePx: number, south: number) =>
  Math.min(90, Math.max(6, drop * facePx * LEDGE_K)) * (0.75 + 0.5 * Math.max(0, Math.min(1, south)))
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
  /** самый низкий уровень, футы: ниже него ободка не бывает */
  minH: number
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
  return { h: H, gw, gh, texel, maxDrop: hi - lo, minH: lo }
}

/** Высота в точке мира, футы (для игры и курсора); вне поля — 0 */
export function heightAt(f: ReliefField, p: Pt): number {
  const x = Math.floor(p.x / f.texel)
  const y = Math.floor(p.y / f.texel)
  if (x < 0 || y < 0 || x >= f.gw || y >= f.gh) return 0
  return f.h[y * f.gw + x]
}

/** Размытие поля (два прохода окна 3×3 ≈ гаусс в клетку): по нему считается контур — без «лесенки» клеток */
export function smoothField(f: ReliefField): Float32Array {
  const { gw, gh } = f
  let src = f.h
  for (let pass = 0; pass < 2; pass++) {
    const tmp = new Float32Array(gw * gh)
    const dst = new Float32Array(gw * gh)
    for (let y = 0; y < gh; y++)
      for (let x = 0; x < gw; x++) {
        const i = y * gw + x
        tmp[i] = (src[y * gw + Math.max(0, x - 1)] + src[i] + src[y * gw + Math.min(gw - 1, x + 1)]) / 3
      }
    for (let y = 0; y < gh; y++)
      for (let x = 0; x < gw; x++) dst[y * gw + x] = (tmp[Math.max(0, y - 1) * gw + x] + tmp[y * gw + x] + tmp[Math.min(gh - 1, y + 1) * gw + x]) / 3
    src = dst
  }
  return src
}

/**
 * Поле в холст шириной 2·gw: слева — высоты как есть, справа — размытые (smoothField).
 * Высота 16 битами в R и G (непрозрачно — premultiplied не портит).
 */
export function fieldCanvas(f: ReliefField): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = f.gw * 2
  c.height = f.gh
  const x = c.getContext('2d')!
  const img = x.createImageData(f.gw * 2, f.gh)
  const sm = smoothField(f)
  const put = (o: number, ft: number) => {
    const v = Math.max(0, Math.min(65535, Math.round((ft + OFFSET) * SCALE)))
    img.data[o] = v >> 8
    img.data[o + 1] = v & 255
    img.data[o + 2] = 0
    img.data[o + 3] = 255
  }
  for (let y = 0; y < f.gh; y++)
    for (let i = 0; i < f.gw; i++) {
      put((y * f.gw * 2 + i) * 4, f.h[y * f.gw + i])
      put((y * f.gw * 2 + f.gw + i) * 4, sm[y * f.gw + i])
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

const common = /* glsl */ `
precision highp float;
in vec2 vWorld;
out vec4 finalColor;

uniform sampler2D uField;
uniform sampler2D uWarpTex;
uniform vec2 uGrid;
uniform float uTexel;
uniform vec2 uMapSize;
uniform float uWarp;
uniform float uLedge;
uniform float uReach;
uniform vec2 uSun;
uniform float uShadowK;
uniform float uMaxShadow;
uniform float uShadowA;
uniform vec3 uRock;
uniform vec3 uRockDark;
uniform vec3 uTop;
uniform vec3 uInk;
uniform float uLine;
uniform float uRim;
uniform float uRimW;
uniform float uMinH;
uniform float uBase;
uniform sampler2D uWater;
uniform vec2 uWaterSize;
uniform float uWaterRange;
uniform float uHasWater;
uniform float uFoamR;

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

float decodeH(vec4 t) {
  return (floor(t.r * 255.0 + 0.5) * 256.0 + floor(t.g * 255.0 + 0.5)) / ${SCALE.toFixed(1)} - ${OFFSET.toFixed(1)};
}
// левая половина текстуры — высоты как есть, правая — размытые
float cellH(vec2 c) {
  c = clamp(c, vec2(0.0), uGrid - 1.0);
  return decodeH(texture(uField, vec2((c.x + 0.5) / (uGrid.x * 2.0), (c.y + 0.5) / uGrid.y)));
}
float cellS(vec2 c) {
  c = clamp(c, vec2(0.0), uGrid - 1.0);
  return decodeH(texture(uField, vec2((c.x + uGrid.x + 0.5) / (uGrid.x * 2.0), (c.y + 0.5) / uGrid.y)));
}

// высота: координата плавно гуляет (шум из текстуры), затем билинейно по 4 ячейкам и к ближайшему уровню
float H(vec2 w) {
  w += (texture(uWarpTex, w / uMapSize).rg * 2.0 - 1.0) * uWarp;
  vec2 g = w / uTexel - 0.5;
  vec2 i = floor(g);
  vec2 f = fract(g);
  // гладкая высота — по размытому полю, уровень — ближайший из 4 исходных клеток
  float v = mix(mix(cellS(i), cellS(i + vec2(1.0, 0.0)), f.x), mix(cellS(i + vec2(0.0, 1.0)), cellS(i + vec2(1.0, 1.0)), f.x), f.y);
  vec2 r = floor(w / uTexel);
  float a = cellH(r);
  float b = cellH(r + vec2(1.0, 0.0));
  float c = cellH(r + vec2(0.0, 1.0));
  float d = cellH(r - vec2(1.0, 0.0));
  float e = cellH(r - vec2(0.0, 1.0));
  float best = a;
  if (abs(e - v) < abs(best - v)) best = e;
  if (abs(b - v) < abs(best - v)) best = b;
  if (abs(c - v) < abs(best - v)) best = c;
  if (abs(d - v) < abs(best - v)) best = d;
  return best;
}

// гладкая (до выбора уровня) высота — для нормали края
float Vb(vec2 w) {
  w += (texture(uWarpTex, w / uMapSize).rg * 2.0 - 1.0) * uWarp;
  vec2 g = w / uTexel - 0.5;
  vec2 i = floor(g);
  vec2 f = fract(g);
  return mix(mix(cellS(i), cellS(i + vec2(1.0, 0.0)), f.x), mix(cellS(i + vec2(0.0, 1.0)), cellS(i + vec2(1.0, 1.0)), f.x), f.y);
}

// ячейки Вороного: x — до ближайшего центра, y — до второго, z — хэш ячейки
vec3 voro(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  float id = 0.0;
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = vec2(hash(i + g), hash(i + g + 31.7)) * 0.8 + 0.1;
      float d = length(g + o - f);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = hash(i + g + 7.3);
      } else if (d < d2) {
        d2 = d;
      }
    }
  return vec3(d1, d2, id);
}

// «подушки» кромки: 1 − |шум| — округлые выступы, между ними острые выемки
float scallop(vec2 p, float lam, float k) {
  return 1.0 - abs(vnoise(p / lam + k * 7.31));
}

// поверх: премультиплицированное «над»
vec4 over(vec4 top, vec4 under) {
  return top + under * (1.0 - top.a);
}

// вода: расстояние до берега, px (внутри +); воды нет — далеко снаружи
float waterSD(vec2 p) {
  if (uHasWater < 0.5) return -1e4;
  return (texture(uWater, p / uWaterSize).r - 0.5) * 2.0 * uWaterRange;
}

// расстояние до края: sgn −1 — до ниже лежащей земли, +1 — до выше лежащей; дальше reach — нет края (−1).
// Грубо кольцами, точнее по 24 лучам делением пополам; нормаль — по градиенту гладкой высоты в найденной точке
// (лучи дают направление ступеньками по 15°, ширина уступа скакала бы «зубьями»). n — к краю, hq — высота за ним.
float edgeDist(vec2 p, float h0, float sgn, float reach, out vec2 n, out float hq) {
  n = vec2(0.0, 1.0);
  hq = h0;
  float found = -1.0;
  for (int i = 1; i <= 80; i++) {
    float r = float(i) * 5.0;
    if (r > reach + 5.0) break;
    for (int k = 0; k < 12; k++) {
      float an = float(k) * 0.5236 + float(i) * 0.27;
      if (sgn * (H(p + vec2(cos(an), sin(an)) * r) - h0) > 0.01) {
        found = r;
        break;
      }
    }
    if (found > 0.0) break;
  }
  if (found < 0.0) return -1.0;
  float d = found + 3.0;
  for (int k = 0; k < 24; k++) {
    float an = float(k) * 0.2618;
    vec2 dir = vec2(cos(an), sin(an));
    // край в этом направлении ближе найденного? иначе не уточнять
    if (sgn * (H(p + dir * d) - h0) <= 0.01) continue;
    float lo = 0.0;
    float hi = d;
    for (int j = 0; j < 9; j++) {
      float m = (lo + hi) * 0.5;
      if (sgn * (H(p + dir * m) - h0) > 0.01) hi = m; else lo = m;
    }
    d = hi;
    n = dir;
  }
  hq = H(p + n * (d + 0.75));
  if (sgn * (hq - h0) <= 0.01) hq = h0 + sgn;
  vec2 q = p + n * d;
  float e = uTexel;
  vec2 gr = vec2(Vb(q + vec2(e, 0.0)) - Vb(q - vec2(e, 0.0)), Vb(q + vec2(0.0, e)) - Vb(q - vec2(0.0, e)));
  if (length(gr) > 1e-4) {
    vec2 gn = sgn * normalize(gr);
    if (dot(gn, n) > 0.5) {
      d = max(0.0, dot(q - p, gn));
      n = gn;
    }
  }
  return d;
}

// ширина уступа: число рядов и подушки — от перепада, к югу плавно шире
float ledgeBase(float drop) {
  return clamp(drop * uLedge, 6.0, 90.0);
}
float ledgeWidth(float drop, vec2 n) {
  return ledgeBase(drop) * (0.75 + 0.5 * max(0.0, n.y));
}

`

const fragment = `${common}
void main() {
  vec2 p = vWorld;
  float h0 = H(p);
  float hs = h0;
  vec4 col = vec4(0.0);
  float ink = 0.0;
  bool ledge = false;

  // под водой (водопады, реки через уступ) рельеф не рисуется — только тень; воду рисует водный шейдер
  bool wet = waterSD(p) > 1.0;
  // расстояние до края (ниже лежащей земли)
  float d = -1.0;
  vec2 n = vec2(0.0, 1.0);
  float hLow = h0;
  if (!wet && h0 > uMinH + 0.01) d = edgeDist(p, h0, -1.0, uReach, n, hLow);

  float lw = uLine * (0.85 + 0.3 * vnoise(p / 23.0));
  if (d >= 0.0) {
    float drop = h0 - hLow;
    // уступ: ширина по перепаду, у южных краёв шире; 1–3 ряда «подушек»
    // число рядов и размер подушек — только от перепада (вдоль края не скачут); к югу уступ плавно шире
    float bw0 = ledgeBase(drop);
    float bw = ledgeWidth(drop, n);
    float rows = clamp(floor(bw0 / 16.0 + 0.5), 1.0, 3.0);
    float rh = bw / rows;
    float lam = max(12.0, bw0 / rows * 2.3);
    float A = rh * 0.6;
    float b0 = A * scallop(p, lam, 0.0);
    if (d < b0) {
      // выемка между подушками — это уже нижняя земля; тонкий край туши для сглаживания
      hs = hLow;
      ink = 1.0 - smoothstep(0.0, 1.2, b0 - d);
    } else {
      float bPrev = b0;
      float bNext = -1.0;
      float row = -1.0;
      for (int k = 1; k <= 3; k++) {
        if (float(k) > rows) break;
        float bk = float(k) * rh + A * 0.6 * scallop(p, lam, float(k));
        if (d < bk) {
          row = float(k - 1);
          bNext = bk;
          break;
        }
        bPrev = bk;
      }
      if (row >= 0.0) {
        ledge = true;
        float u = clamp((d - bPrev) / max(1.0, bNext - bPrev), 0.0, 1.0);
        // подушка: внизу (у внешнего края) тёмная, к верху светлеет и скругляется
        vec3 c = mix(uRockDark, uRock, smoothstep(0.0, 0.85, u));
        c *= 0.9 + 0.14 * sin(u * 3.1416);
        // подушка выпуклая и вдоль края: к выемкам между подушками темнее
        float sn0 = abs(vnoise(p / lam + row * 7.31));
        c *= 0.78 + 0.22 * smoothstep(0.0, 0.35, sn0);
        c *= 1.0 + 0.07 * vnoise(p / 7.0) + 0.05 * vnoise(p / 19.0 + 3.0);
        // грань к солнцу светлее, от солнца темнее
        float lit = uShadowK > 0.0 ? 0.9 + 0.22 * dot(n, -uSun) : 0.95;
        // нижние ряды в тени верхних
        lit *= 1.0 - 0.1 * (rows - 1.0 - row);
        col = vec4(c * lit, 1.0);
        // швы между подушками — от выемок нижней границы ряда
        float seam = (1.0 - smoothstep(0.03, 0.075, sn0)) * (1.0 - 0.5 * u);
        // границы рядов: внешняя — толстая, внутренние и верхняя кромка — тоньше
        float wOut = row < 0.5 ? lw : lw * 0.55;
        float eLow = 1.0 - smoothstep(wOut * 0.55, wOut, d - bPrev);
        float eTop = row >= rows - 1.0 ? 1.0 - smoothstep(lw * 0.35, lw * 0.75, bNext - d) : 0.0;
        ink = max(max(eLow, eTop * 0.85), seam * 0.75);
      } else {
        // площадка поверху: у кромки сплошной камень, дальше — булыжник с травой между камнями
        float dt = d - bPrev;
        float wob = vnoise(p / 45.0) * 0.6 + vnoise(p / 15.0 + 2.0) * 0.4;
        float cover = 1.0 - smoothstep(uRimW * 0.3, uRimW, dt + wob * uRimW * 0.28);
        vec3 vc = voro(p / 16.0 + vec2(vnoise(p / 11.0), vnoise(p / 11.0 + 4.1)) * 0.15);
        float stones = smoothstep(0.0, 0.08, cover * 1.5 - 0.15 - vc.z * 0.55 - vc.x * 0.5);
        float solid = smoothstep(0.55, 0.85, cover);
        // уровень земли (и выше дна ям) камнем не покрывается — только возвышенности
        float a = max(solid, stones) * uRim * step(uBase + 0.01, h0);
        vec3 top = uTop * (0.95 + 0.06 * vnoise(p / 30.0) + 0.04 * vnoise(p / 9.0));
        // булыжник: выпуклые камни с тёмными швами там, где камень не сплошной
        vec3 cob = mix(uTop * 0.9, uTop * 1.08, vc.z) * (1.05 - 0.2 * smoothstep(0.15, 0.7, vc.x));
        float seam = 1.0 - smoothstep(0.03, 0.09, vc.y - vc.x);
        cob = mix(cob, uRockDark * 0.7, seam * 0.7);
        vec3 c = mix(cob, top, solid);
        // у самой кромки площадка чуть темнее
        c *= 1.0 - 0.14 * (1.0 - smoothstep(0.0, 7.0, dt));
        col = vec4(c * a, a);
      }
    }
  }

  // у подножия земля темнее (контактная тень)
  if (!ledge && !wet && col.a < 0.5) {
    float ao = 0.0;
    for (int k = 0; k < 8; k++) {
      float an = float(k) * 0.7854 + 0.2;
      vec2 dir = vec2(cos(an), sin(an));
      if (H(p + dir * 5.0) > hs + 0.01) ao += 1.0;
      else if (H(p + dir * 12.0) > hs + 0.01) ao += 0.45;
    }
    float a = min(1.0, ao / 3.0) * 0.3;
    col = over(vec4(uInk * 0.3 * a, a), col);
  }

  // падающая тень: луч к солнцу; рельеф выше луча — тень; полутень шире с расстоянием
  if (uShadowK > 0.0 && !ledge) {
    float occ = 0.0;
    float sstep = max(2.0, uTexel * 0.75);
    for (int i = 1; i < 200; i++) {
      float s = float(i) * sstep;
      if (s > uMaxShadow) break;
      float hq = H(p - uSun * s);
      float dd = hq - hs - s / uShadowK;
      float soft = 0.3 + (s / uShadowK) * 0.2;
      occ = max(occ, smoothstep(-soft, soft, dd));
      if (occ > 0.99) break;
    }
    // на воде тень слабее: она отражает небо
    float a = occ * uShadowA * (wet ? 0.5 : 1.0);
    col = over(vec4(vec3(0.02, 0.05, 0.06) * a, a), col);
  }

  col = over(vec4(uInk * ink, ink), col);
  finalColor = col;
}
`

const fallFragment = `${common}
// Карта водопадов (считается раз, читает водный шейдер): где вода лежит на уступе — падение,
// у подножия такого уступа — пена. RG — куда течёт вода (0.5 + n/2), B: 0.02…0.5 — падение
// (0 — кромка наверху, 0.5 — подножие), 0.5…1 — пена (0.5 — у подножия, 1 — в uFoamR от него).
void main() {
  vec2 p = vWorld;
  if (waterSD(p) < -2.0) {
    finalColor = vec4(0.0);
    return;
  }
  float h0 = H(p);
  vec2 n;
  float hq;
  if (h0 > uMinH + 0.01) {
    float d = edgeDist(p, h0, -1.0, uReach, n, hq);
    if (d >= 0.0) {
      float bw = ledgeWidth(h0 - hq, n);
      if (d < bw) {
        finalColor = vec4(n * 0.5 + 0.5, 0.02 + 0.48 * (1.0 - d / bw), 1.0);
        return;
      }
    }
  }
  // подножие: выше лежащая земля рядом и вода продолжается наверх — значит, сверху падает
  float du = edgeDist(p, h0, 1.0, uFoamR, n, hq);
  if (du >= 0.0 && waterSD(p + n * (du + 10.0)) > 0.0) {
    finalColor = vec4(-n * 0.5 + 0.5, 0.5 + 0.5 * clamp(du / uFoamR, 0.0, 1.0), 1.0);
    return;
  }
  finalColor = vec4(0.0);
}
`

let program: GlProgram | null = null

export interface ReliefParams {
  mapW: number
  mapH: number
  field: ReliefField
  /** px мира на фут */
  ppf: number
  /** ширина уступа на фут, доля ppf (см. ledgePx) */
  face: number
  /** палитра камня: ключ `ink:*` (неизвестный — серый камень) */
  style?: string | null
  /** направление, куда падают тени (единичный) */
  sun: Pt
  /** длина тени на фут высоты, px (0 — солнца нет) */
  shadowK: number
  /** непрозрачность тени */
  shadowA: number
  /** насколько гуляет край, px */
  warp?: number
  /** вода сцены: под ней рельеф не рисуется (кроме тени), а на уступах под водой — водопады */
  water?: ReliefWater | null
}

/** поле воды для рельефа: текстура water.ts (R = 0.5 + sd/(2·range)) и её размер в мире */
export interface ReliefWater {
  tex: Texture
  w: number
  h: number
  range: number
}

/** до куда от подножия водопада расходится пена, px */
export const FALL_FOAM_PX = 64

// плавный шум для изгиба края: сетка через 16 px, считается раз на размер карты
const hashJs = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}
function noiseJs(x: number, y: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const a = hashJs(ix, iy)
  const b = hashJs(ix + 1, iy)
  const c = hashJs(ix, iy + 1)
  const d = hashJs(ix + 1, iy + 1)
  return (a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy) * 2 - 1
}
/** насколько гуляет край, px: шейдер сдвигает точку на warpAt · WARP_PX */
export const WARP_PX = 9
/** плавный сдвиг края в точке мира, −1…1 по осям (то же, что в текстуре шейдера) */
export function warpAt(px: number, py: number): [number, number] {
  const wx = noiseJs(px / 110, py / 110) * 0.6 + noiseJs(px / 46 + 9.1, py / 46) * 0.4
  const wy = noiseJs(px / 110 + 13.7, py / 110 + 5.2) * 0.6 + noiseJs(px / 46, py / 46 + 3.3) * 0.4
  return [Math.max(-1, Math.min(1, wx)), Math.max(-1, Math.min(1, wy))]
}
let warpMemo: { key: string; tex: Texture } | null = null
function warpTexture(w: number, h: number): Texture {
  const key = `${w}x${h}`
  if (warpMemo?.key === key) return warpMemo.tex
  warpMemo?.tex.destroy(true)
  const step = 16
  const cw = Math.max(2, Math.ceil(w / step))
  const ch = Math.max(2, Math.ceil(h / step))
  const c = document.createElement('canvas')
  c.width = cw
  c.height = ch
  const x = c.getContext('2d')!
  const img = x.createImageData(cw, ch)
  for (let j = 0; j < ch; j++)
    for (let i = 0; i < cw; i++) {
      const px = (i + 0.5) * step
      const py = (j + 0.5) * step
      const [wx, wy] = warpAt(px, py)
      const o = (j * cw + i) * 4
      img.data[o] = Math.round((wx * 0.5 + 0.5) * 255)
      img.data[o + 1] = Math.round((wy * 0.5 + 0.5) * 255)
      img.data[o + 2] = 0
      img.data[o + 3] = 255
    }
  x.putImageData(img, 0, 0)
  const tex = Texture.from(c)
  tex.source.scaleMode = 'linear'
  warpMemo = { key, tex }
  return tex
}

/** Ресурсы шейдера рельефа (общие у картинки рельефа и карты водопадов) */
function reliefResources(fieldTex: Texture, p: ReliefParams, reach: number) {
  const { mapW: w, mapH: h } = p
  const facePx = p.face * p.ppf
  const pal = inkCliff(p.style)
  const rimW = Math.max(30, p.ppf * 6)
  const shadow = p.shadowK > 0 ? Math.min(4000, p.field.maxDrop * p.shadowK + 4) : 0
  const wt = p.water ?? null
  return {
    uField: fieldTex.source,
    uWarpTex: warpTexture(w, h).source,
    uWater: (wt?.tex ?? Texture.WHITE).source,
    reliefUniforms: {
      uGrid: { value: [p.field.gw, p.field.gh], type: 'vec2<f32>' },
      uTexel: { value: p.field.texel, type: 'f32' },
      uMapSize: { value: [w, h], type: 'vec2<f32>' },
      uWarp: { value: p.warp ?? WARP_PX, type: 'f32' },
      uLedge: { value: facePx * LEDGE_K, type: 'f32' },
      uReach: { value: reach, type: 'f32' },
      uSun: { value: [p.sun.x, p.sun.y], type: 'vec2<f32>' },
      uShadowK: { value: p.shadowK, type: 'f32' },
      uMaxShadow: { value: shadow, type: 'f32' },
      uShadowA: { value: p.shadowA, type: 'f32' },
      uRock: { value: rgb(pal.rock), type: 'vec3<f32>' },
      uRockDark: { value: rgb(pal.dark), type: 'vec3<f32>' },
      uTop: { value: rgb(pal.top), type: 'vec3<f32>' },
      uInk: { value: rgb(INK), type: 'vec3<f32>' },
      // контур — около 1/25 клетки, не тоньше 2 px
      uLine: { value: Math.max(2, p.ppf * 0.2), type: 'f32' },
      uRim: { value: pal.rim, type: 'f32' },
      uRimW: { value: rimW, type: 'f32' },
      uMinH: { value: p.field.minH, type: 'f32' },
      uBase: { value: Math.max(0, p.field.minH), type: 'f32' },
      uWaterSize: { value: [wt?.w ?? 1, wt?.h ?? 1], type: 'vec2<f32>' },
      uWaterRange: { value: wt?.range ?? 1, type: 'f32' },
      uHasWater: { value: wt ? 1 : 0, type: 'f32' },
      uFoamR: { value: FALL_FOAM_PX, type: 'f32' },
    },
  }
}

const rect = (x0: number, y0: number, x1: number, y1: number) =>
  new MeshGeometry({
    positions: new Float32Array([x0, y0, x1, y0, x1, y1, x0, y1]),
    uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
  })

/** Прямоугольник рельефа: уступы, площадки, контуры, тени — поверх земли и путей. */
export function reliefMesh(fieldTex: Texture, p: ReliefParams): Mesh<MeshGeometry, Shader> {
  program ??= GlProgram.from({ vertex, fragment, name: 'vantage-relief' })
  const pal = inkCliff(p.style)
  const maxLedge = ledgePx(p.field.maxDrop, p.face * p.ppf, 1)
  // искать край: уступ + выступы + площадка (без площадки — только уступ)
  const reach = maxLedge * 1.5 + (pal.rim > 0 ? Math.max(30, p.ppf * 6) : 0) + 4
  const shader = new Shader({ glProgram: program, resources: reliefResources(fieldTex, p, reach) })
  return new Mesh({ geometry: rect(0, 0, p.mapW, p.mapH), shader })
}

let fallProgram: GlProgram | null = null

/**
 * Карта водопадов в рамке воды box (мир): рисовать в текстуру размером с рамку со сдвигом −box.x0, −box.y0.
 * Пусто (прозрачно) там, где нет ни падения, ни пены. Читает водный шейдер.
 */
export function fallMesh(fieldTex: Texture, p: ReliefParams, box: { x0: number; y0: number; x1: number; y1: number }): Mesh<MeshGeometry, Shader> {
  fallProgram ??= GlProgram.from({ vertex, fragment: fallFragment, name: 'vantage-falls' })
  const reach = ledgePx(p.field.maxDrop, p.face * p.ppf, 1) + 4
  const shader = new Shader({ glProgram: fallProgram, resources: reliefResources(fieldTex, p, reach) })
  const mesh = new Mesh({ geometry: rect(box.x0, box.y0, box.x1, box.y1), shader })
  mesh.position.set(-box.x0, -box.y0)
  return mesh
}
