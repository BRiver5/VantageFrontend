/**
 * Шейдеры рельефа (GLSL): вершинный, общая часть (поле высот, расстояние до края, шум),
 * рельеф и водопады на уступах. Высота в текстуре — 16 бит: (ft + OFFSET) · SCALE.
 */
import { glslNoise } from '../lib/gl/noise'

/** запись высоты в 16 бит: (ft + OFFSET) · SCALE */
export const OFFSET = 256
export const SCALE = 64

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

${glslNoise({ signed: true })}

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

export const fragment = `${common}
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

export const fallFragment = `${common}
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
