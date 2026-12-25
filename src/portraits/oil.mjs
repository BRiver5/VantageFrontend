/** Роспись лица маслом. На портретах человека делает не только форма головы, но и краска: где впадина щеки, как лежит тень от брови, какой длины складка у рта.
 *  У каждого лица своя карта рельефа поверх сетки. По ней положен свет сверху, и всё это набрано широкими мазками, у каждого мазка чуть свой оттенок.
 *  Координаты — исходная голова спереди (x −1..1, y 6..8.6), как в skin.mjs, поэтому рисунок едет за ползунками.
 *  Рельеф отклоняет и настоящий свет: см. uRel и uSlope в gl.mjs */
import { rnd, ss } from './grow.mjs'
export const OW = 420, OH = 546
const PX = OW / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), G = t => Math.exp(-t * t)

/** Из чего складывается роспись, всё 0..1, если не сказано иначе:
 *  brow — выступ надбровья, socket — глубина глазницы, inner — тень у переносицы, temple — висок, front — грань лба, frown — бугры межбровья,
 *  bone — скула, boneY — её высота (−1..1), edge — жёсткость скулы, hollow — впадина щеки, slant — её наклон, apple — яблочко щеки,
 *  trough — борозда от уголка глаза, bag — мешок, fold — носогубная складка, foldL — её длина, paren — вторая складка-скобка, dimple — ямка у рта,
 *  bridge — грани носа, ball — кончик, wing — крылья, phil — желобок, sub — тень под губой, chin — подушка подбородка, cleft — ямка, mario — складка вниз от рта,
 *  jaw — грань челюсти, chew — жевательная мышца, jowl — брыли, lines — лоб в морщинах;
 *  большие пятна света, −1..1: top — лоб, mid — середина лица, low — челюсть и рот, side — бока; core — тени глубже и резче или мягче;
 *  краска: tone — светлее или темнее, warm — розовее (+) или оливковее (−), rosy — румянец, rosyY — где он, nose — красный нос, ring — круги у глаз, ringV — их лиловость, stub — тень щетины, blot — пятнистость */
const BASE = { brow: .35, socket: .35, inner: .3, temple: .25, front: .3, frown: .1, bone: .35, boneY: 0, edge: .3, hollow: .25, slant: .5, apple: .2, trough: .25, bag: .1, fold: .25, foldL: .5, paren: 0, dimple: .1, bridge: .4, ball: .3, wing: .35, phil: .35, sub: .4, chin: .3, cleft: 0, mario: .1, jaw: .35, chew: .15, jowl: 0, lines: 0, tone: 0, warm: 0, rosy: .3, rosyY: 0, nose: .2, ring: .25, ringV: .3, stub: 0, blot: .4, top: 0, mid: 0, low: 0, side: 0, core: 0 }
export const PAINTS = {
  m: {
    'каменное': { brow: .95, socket: .85, inner: .7, front: .7, bone: .8, edge: .9, hollow: .55, slant: .7, bridge: .9, chin: .7, jaw: .95, chew: .5, sub: .7, rosy: .05, stub: .45, warm: -.2, tone: -.15, side: -.7, core: .6, low: -.3 },
    'смешливое': { apple: .85, fold: .95, foldL: .9, paren: .8, dimple: .7, bag: .3, trough: .4, bone: .6, chin: .75, brow: .5, rosy: .45, ball: .7, warm: .2, lines: .35, tone: .1, mid: .7, side: -.2 },
    'усталое': { bag: .9, trough: .95, socket: .75, inner: .6, ring: .95, ringV: .9, fold: .55, mario: .55, hollow: .45, rosy: .05, warm: -.25, tone: -.05, stub: .35, frown: .4, mid: -.5, top: .3, low: -.4, core: .2 },
    'гладкое': { brow: .15, socket: .12, inner: .1, temple: .05, front: .1, bone: .15, edge: 0, hollow: 0, apple: .45, trough: .05, bag: 0, fold: .06, bridge: .2, jaw: .1, rosy: .55, tone: .35, ring: .05, warm: .25, sub: .25, top: .4, mid: .3, low: .4, core: -.6 },
    'обветренное': { brow: .7, frown: .7, lines: .9, fold: .75, foldL: .75, paren: .4, bag: .5, trough: .5, rosy: .95, rosyY: .3, nose: .95, blot: 1, warm: .55, tone: -.3, hollow: .35, stub: .3, bone: .6, top: -.6, mid: -.2, low: .2, core: .3 },
    'худое': { hollow: 1, slant: .85, temple: .95, bone: .95, boneY: .35, edge: .75, socket: .7, bridge: .8, fold: .4, jaw: .8, chin: .45, rosy: 0, warm: -.15, tone: .1, ring: .5, trough: .6, top: .6, side: -.9, low: -.3, core: .5 },
    'мясистое': { apple: .75, fold: .75, foldL: .35, jowl: .8, chin: .85, ball: .95, wing: .9, bag: .4, hollow: 0, bone: .1, jaw: .05, rosy: .8, nose: .75, warm: .45, brow: .3, sub: .75, low: .4, mid: .4, side: .2 },
    'точёное': { bone: .9, boneY: .6, edge: .6, hollow: .6, slant: 1, cleft: .85, phil: .8, bridge: .65, brow: .5, jaw: .75, fold: .1, bag: 0, trough: .15, rosy: .2, tone: .2, stub: .15, mid: .6, side: -.6, top: .2 },
    'челюсть': { chew: 1, jaw: 1, mario: .6, sub: .95, chin: .9, dimple: .35, hollow: .3, slant: .2, brow: .6, bone: .3, fold: .35, stub: .75, warm: -.05, tone: -.12, front: .5, low: -.8, top: .3, core: .3 },
    'носатое': { bridge: 1, ball: .8, wing: .85, inner: .8, socket: .55, fold: .5, foldL: .6, trough: .55, nose: .5, bone: .45, hollow: .35, warm: .1, chin: .15, mid: .4, top: -.4, side: -.4, core: .2 },
    'юное': { brow: .2, socket: .2, apple: .6, rosy: .95, rosyY: -.2, nose: .6, tone: .45, warm: .35, fold: .05, bone: .25, hollow: .05, jaw: .2, blot: .7, ring: .1, chin: .4, phil: .6, mid: .5, low: .5, core: -.5 },
    'смуглое': { socket: .95, inner: .85, ring: .8, ringV: .1, stub: 1, warm: -.75, tone: -.45, brow: .7, bridge: .65, fold: .35, hollow: .4, rosy: 0, bone: .55, boneY: .2, jaw: .6, low: -1, mid: .1, side: -.5, core: .4 },
  },
  f: {
    'фарфоровое': { brow: .1, socket: .2, inner: .15, front: .1, bone: .25, edge: 0, hollow: .05, apple: .3, trough: .05, fold: .04, bridge: .3, jaw: .15, rosy: .15, tone: .6, warm: -.05, ring: .1, blot: .1, sub: .4, top: .5, mid: .5, low: .5, core: -.5 },
    'румяное': { apple: .85, rosy: 1, rosyY: -.1, nose: .6, dimple: .6, fold: .2, bone: .2, chin: .55, tone: .2, warm: .45, ball: .55, hollow: 0, blot: .6, mid: .2, low: .5, top: .1, core: -.2 },
    'скуластое': { bone: .95, boneY: .3, edge: .5, hollow: .65, slant: .85, jaw: .55, socket: .4, bridge: .5, rosy: .1, tone: -.05, warm: -.1, fold: .1, chin: .35, temple: .5, side: -.9, mid: .5, core: .4 },
    'усталое': { bag: .7, trough: .8, socket: .6, ring: .95, ringV: .95, fold: .3, mario: .3, rosy: .05, warm: -.2, hollow: .3, inner: .45, tone: .1, mid: -.6, top: .3, core: .1 },
    'обветренное': { rosy: .9, rosyY: .3, nose: .7, blot: 1, warm: .5, tone: -.25, fold: .4, trough: .4, frown: .35, lines: .4, brow: .4, bone: .5, jaw: .4, top: -.5, mid: -.2, side: -.2, core: .2 },
    'смешливое': { apple: .75, fold: .55, foldL: .7, paren: .4, dimple: .95, bag: .2, rosy: .5, warm: .2, bone: .45, chin: .5, tone: .15, mid: .6, low: .2 },
    'смуглое': { socket: .7, inner: .55, ring: .65, ringV: .1, warm: -.7, tone: -.4, bridge: .5, bone: .5, hollow: .25, rosy: .05, fold: .15, jaw: .35, side: -.5, low: -.4, core: .3 },
    'худое': { hollow: .85, slant: .7, temple: .8, bone: .75, boneY: .2, edge: .4, socket: .55, bridge: .65, jaw: .6, tone: .25, rosy: .05, warm: -.1, trough: .45, fold: .2, top: .5, side: -.8, low: -.2, core: .3 },
    'мягкое': { apple: .55, jowl: .35, chin: .75, fold: .35, foldL: .3, bone: .05, hollow: 0, jaw: .05, ball: .6, rosy: .55, warm: .3, tone: .1, sub: .6, low: .4, mid: .2, core: -.4 },
    'строгое': { brow: .55, frown: .3, socket: .6, inner: .5, bridge: .85, bone: .55, edge: .4, jaw: .7, mario: .3, chin: .5, cleft: .3, phil: .6, sub: .6, rosy: .1, front: .5, warm: -.15, top: -.2, side: -.6, low: -.3, core: .5 },
    'золотистое': { tone: -.15, warm: -.25, rosy: .5, rosyY: .2, nose: .3, bone: .55, boneY: .1, hollow: .2, apple: .35, blot: .5, socket: .3, bridge: .4, top: -.4, mid: .4, side: -.3 },
  },
}
/** Роспись лица: одна главная, немного второй и личные отклонения. Считается от номера лица и не трогает общий ряд случайных чисел */
export function paintOf(seed, f, want) {
  const L = PAINTS[f ? 'f' : 'm'], N = Object.keys(L), r = rnd(seed * 97 + 41), a = L[want] ? want : N[Math.floor(r() * N.length)], b = N[Math.floor(r() * N.length)], t = L[want] ? 0 : .30 * r(), q = { name: a }
  const mean = k => N.reduce((s, n) => s + (L[n][k] ?? BASE[k]), 0) / N.length // отличия от средней росписи чуть усилены, иначе примесь второй их съедает
  for (const k in BASE) { const A = L[a][k] ?? BASE[k], B = L[b][k] ?? BASE[k], v = A + (B - A) * t; q[k] = Math.max(/^(tone|warm|boneY|rosyY|top|mid|low|side|core)$/.test(k) ? -1.3 : 0, v + (v - mean(k)) * .18) + (r() + r() - 1) * (/^(tone|warm)$/.test(k) ? .30 : /^(boneY|rosyY|top|mid|low|side|core)$/.test(k) ? .16 : .11 * (BASE[k] || A ? 1 : 0)) }
  q.rosy = Math.min(.80, q.rosy); q.nose = Math.min(.85, q.nose); q.gold = r() * 1.5 - .4; q.brow2 = r(); q.sun = [r(), r()]; q.lip = [r(), r(), r()]; return q // губы: бледнее, темнее, коричневее
}
/** Расстояние до ломаной: [расстояние, с какой стороны, доля пути] */
function near(p, x, y) {
  let b = 9, s = 1, u = 0; const n = p.length - 1
  for (let i = 0; i < n; i++) { const [ax, ay] = p[i], dx = p[i + 1][0] - ax, dy = p[i + 1][1] - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1), ex = x - ax - dx * t, ey = y - ay - dy * t, d = Math.hypot(ex, ey); if (d < b) b = d, s = dx * ey - dy * ex > 0 ? 1 : -1, u = (i + t) / n }
  return [b, s, u]
}
const bend = p => { const o = [], n = p.length - 1; for (let i = 0; i < n * 5; i++) { const t = i / 5, k = t | 0, u = t - k, A = p[Math.max(0, k - 1)], B = p[k], C = p[k + 1], D = p[Math.min(n, k + 2)]; o.push([0, 1].map(j => .5 * (2 * B[j] + (C[j] - A[j]) * u + (2 * A[j] - 5 * B[j] + 4 * C[j] - D[j]) * u * u + (3 * B[j] - A[j] - 3 * C[j] + D[j]) * u ** 3))) } o.push(p[n]); return o }

/** Рельеф половины лица на грубой сетке hw × hh (x 0..1, y 6..8.6); дважды, потому что стороны лица чуть разные */
function form(q, r) {
  const L = [], add = (box, f) => L.push([box, f]), k = () => 1 + (r() - .5) * .22, j = v => v + (r() - .5) * .018
  const bump = (cx, cy, rx, ry, h, a = 0) => { if (Math.abs(h) < 2e-4) return; const c = Math.cos(a), s = Math.sin(a), R = Math.max(rx, ry) * 2.4; h *= k(); cx = cx && j(cx); cy = j(cy); add([cx - R, cx + R, cy - R, cy + R], (x, y) => { const X = x - cx, Y = y - cy; return h * G((X * c + Y * s) / rx) * G((Y * c - X * s) / ry) }) }
  /** Складка: бороздка и валик с одной стороны от неё; roll — сторона валика */
  const fold = (p, w, h, roll = 1, full = .9) => { if (h < 6e-4) return; h *= k(); p = bend(p.map(([x, y]) => [j(x), j(y)])); const X = p.map(a => a[0]), Y = p.map(a => a[1]), R = w * 7; add([Math.min(...X) - R, Math.max(...X) + R, Math.min(...Y) - R, Math.max(...Y) + R], (x, y) => { const [d, s, u] = near(p, x, y), t = ss(0, .22, u) * ss(1, .70, u) + .06; return h * t * (-G(d / w) + (s === roll ? full * G((d - w * 2.2) / (w * 2.0)) : .12 * G((d - w * 2) / (w * 1.6)))) }) }
  /** Грань: поверхность уходит вниз за линией */
  const drop = (p, w, h, side = 1) => { if (h < 6e-4) return; h *= k(); p = bend(p); const X = p.map(a => a[0]), Y = p.map(a => a[1]), R = w * 4; add([Math.min(...X) - R, Math.max(...X) + R, Math.min(...Y) - R, Math.max(...Y) + R], (x, y) => { const [d, s, u] = near(p, x, y), t = ss(0, .2, u) * ss(1, .8, u) * ss(R, w * 1.2, d); return -h * t * ss(-w, w, d * (s === side ? 1 : -1)) }) }
  const by = q.boneY * .07
  bump(.22, 7.565, .15, .055, .020 * q.brow, .10); bump(.44, 7.535, .13, .050, .020 * q.brow, -.25)
  bump(.33, 7.40, .19, .055, -.022 * q.socket, 0); bump(.150, 7.37, .055, .085, -.026 * q.inner - .008 * q.socket)
  bump(.62, 7.52, .12, .17, -.034 * q.temple); drop([[.47, 7.95], [.50, 7.75], [.49, 7.58]], .05, .022 * q.front, 1); bump(.17, 7.76, .14, .10, .012 * q.front)
  fold([[.045, 7.42], [.060, 7.50], [.045, 7.60]], .022, .018 * q.frown, -1); bump(.10, 7.50, .05, .05, .012 * q.frown)
  bump(.47, 7.07 + by, .19, .095 - .015 * q.edge, .044 * q.bone, .34); drop([[.30, 6.90 + by], [.42, 6.93 + by], [.58, 7.03 + by], [.70, 7.14 + by]], .120 - .035 * q.edge, .030 * q.bone * (.35 + q.edge), -1)
  { const a = .55 + .6 * q.slant; bump(.48 + .03 * q.slant, 6.76 + by * .5, .25, .150, -.070 * q.hollow, a) }
  bump(.36, 6.98, .15, .13, .046 * q.apple)
  fold([[.160, 7.240], [.200, 7.175], [.265, 7.105], [.33, 7.065]], .034, .018 * q.trough, 1, .35); bump(.31, 7.165, .12, .040, .018 * q.bag, .06); fold([[.20, 7.155], [.30, 7.115], [.41, 7.130]], .022, .013 * q.bag, 1, .3)
  { const e = 6.72 - .30 * q.foldL; fold([[.200, 6.965], [.265, 6.875], [.325, 6.760], [.352, Math.max(6.62, e + .06)], [.350, e]], .034, .032 * q.fold, 1) }
  fold([[.44, 6.90], [.475, 6.75], [.470, 6.58], [.42, 6.44]], .040, .022 * q.paren, 1); bump(.325, 6.615, .034, .05, -.020 * q.dimple)
  bump(0, 7.22, .052, .24, .026 * q.bridge); bump(.125, 7.13, .040, .15, -.022 * q.bridge, -.10); bump(0, 6.955, .080, .062, .030 * q.ball); bump(.062, 6.945, .020, .05, -.007 * q.ball)
  bump(.150, 6.915, .040, .045, .018 * q.wing); fold([[.135, 7.010], [.188, 6.970], [.206, 6.905], [.185, 6.855]], .014, .016 * q.wing, 1, .3)
  bump(0, 6.775, .022, .055, -.013 * q.phil); bump(.045, 6.775, .018, .055, .010 * q.phil); bump(.16, 6.75, .09, .045, .010 * q.phil)
  bump(0, 6.425, .15, .040, -.030 * q.sub); bump(0, 6.290, .13, .085, .036 * q.chin); bump(.155, 6.33, .06, .07, .014 * q.chin); bump(0, 6.275, .020, .055, -.022 * q.cleft)
  fold([[.285, 6.585], [.325, 6.49], [.320, 6.38], [.285, 6.28]], .030, .026 * q.mario, 1)
  drop([[.70, 6.86], [.625, 6.62], [.50, 6.38], [.30, 6.20]], .050, .036 * q.jaw, -1); bump(.60, 6.70, .085, .15, .030 * q.chew, .15); bump(.42, 6.40, .11, .10, .032 * q.jowl)
  for (let i = 0; i < 3; i++) fold([[0, 7.705 + i * .085], [.16, 7.72 + i * .085], [.34, 7.70 + i * .08]], .012, .010 * q.lines * (1 - i * .15), -1, .5)
  const w = OW / 4, hh = OH / 2, F = new Float32Array(w * hh | 0), Y = v => (8.6 - v) / 2.6 * hh
  for (const [b, f] of L) for (let j = Math.max(0, Math.ceil(Y(b[3]) - .5)), j1 = Math.min(hh - 1, Y(b[2]) - .5); j <= j1; j++) for (let i = Math.max(0, Math.ceil(b[0] * w - .5)), i1 = Math.min(w - 1, b[1] * w - .5); i <= i1; i++) F[j * w + i] += f((i + .5) / w, 8.6 - (j + .5) / hh * 2.6)
  return (x, y) => { const u = clamp(x * w - .5, 0, w - 1.001), v = clamp(Y(y) - .5, 0, hh - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * w + i; return (F[o] * (1 - a) + F[o + 1] * a) * (1 - b) + (F[o + w] * (1 - a) + F[o + w + 1] * a) * b }
}
/** Насколько кожа тёмная: 0 — светлая, 1 — тёмно-коричневая. На тёмной коже румянец и тёплая тень почти не видны, иначе она уходит в кирпич */
export const dark = hex => { const [a, b, c] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255); return ss(.56, .32, a * .3 + b * .59 + c * .11) }
/** Свой тон кожи: светлее или темнее, розовее или оливковее. Меняется вся кожа, а не только лицо, иначе у шеи будет граница */
export const tint = (hex, q) => { const k = dark(hex), w = 1 - .6 * k, C = [1, 3, 5].map((i, c) => parseInt(hex.slice(i, i + 2), 16) * Math.exp(q.tone * .17 + q.warm * w * [.045, -.040, -.050][c] + (q.gold || 0) * w * [.012, -.005, -.070][c])), g = C[0] * .3 + C[1] * .59 + C[2] * .11; return '#' + C.map(v => Math.round(clamp(v + (g - v) * .34 * k, 0, 255)).toString(16).padStart(2, '0')).join('') }
/** Губы под цвет кожи: у кого бледные, у кого тёмные или буроватые */
export const lips = (skin, col, q) => { const [a, b, c] = q.lip, S = [1, 3, 5].map(i => parseInt(skin.slice(i, i + 2), 16)), C = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16)); return '#' + C.map((v, i) => Math.round(clamp((v + (S[i] - v) * .45 * a) * (1 - .24 * b) * (1 + [-.06, .06, -.02][i] * (c * 2 - .6)), 0, 255)).toString(16).padStart(2, '0')).join('') }
/** Картинка из двух половин: сверху краска (множитель цвета, корень из половины), снизу наклоны рельефа. d.oils — роспись */
export function oil(d) {
  const q = { ...d.oils }, r = rnd((d.seed || 1) * 53 + 19), f = d.sex < .5, n = OW * OH, H = new Float32Array(n)
  const old = clamp((d.age - .62) / .3, 0, 1), ripe = clamp((d.age - .5) / .2, 0, 1), thin = clamp((.5 - (d.weight ?? .5)) * 1.6, -.6, .6), smile = d.smile ? 1 : d.folds === 'smile' ? .6 : 0
  const up = (k, v) => { q[k] = clamp(q[k] + v, /^(tone|warm|top|mid|low|side|core)$/.test(k) || /Y$/.test(k) ? -1 : 0, 1.35) }
  for (const k of ['fold', 'bag', 'trough', 'mario', 'jowl', 'lines', 'frown', 'paren']) { q[k] *= .55 + .45 * ripe; up(k, .45 * old) }
  if (f) q.frown *= .35, q.lines *= .6
  const dk = dark(d.skinColor || '#d09a76'); q.rosy *= (1 - .45 * old) * (1 - .55 * dk); q.nose *= (1 - .3 * old) * (1 - .5 * dk)
  up('hollow', thin * .5); up('bone', thin * .25); up('jowl', -thin * .4); up('fold', .30 * smile); up('apple', .40 * smile); up('dimple', .25 * smile); if (d.folds === 'stern') up('frown', .5), up('brow', .15)
  if (d.brows && (d.m?.['v-cover'] || 0) > .5) q.socket *= .7 // под глазом-щёлкой с тяжёлой бровью впадины нет
  const flat = () => 0, sides = d.canvas ? [flat, flat] : [form(q, r), form(q, r)]
  for (let j = 0; j < OH; j++) { const y = 8.6 - (j + .5) / OH * 2.6; if (y < 6.02 || y > 8.15) continue; for (let i = 0; i < OW; i++) { const x = (i + .5) / PX - 1, a = Math.abs(x); if (a > .92) continue; const e = ss(.95, .72, a) * ss(6.02, 6.16, y) * ss(8.14, 7.95, y), m = .5 + .5 * clamp(x / .04, -1, 1); H[j * OW + i] = e * (sides[0](a, y) * m + (m < 1 ? sides[1](a, y) * (1 - m) : 0)) } }
  const box = (A, R) => { const B = new Float32Array(n), C = new Float32Array(n), w = 1 / (2 * R + 1); for (let j = 0; j < OH; j++) { let s = 0; const o = j * OW; for (let i = -R; i <= R; i++) s += A[o + clamp(i, 0, OW - 1)]; for (let i = 0; i < OW; i++) { B[o + i] = s * w; s += A[o + Math.min(OW - 1, i + R + 1)] - A[o + Math.max(0, i - R)] } } for (let i = 0; i < OW; i++) { let s = 0; for (let j = -R; j <= R; j++) s += B[clamp(j, 0, OH - 1) * OW + i]; for (let j = 0; j < OH; j++) { C[j * OW + i] = s * w; s += B[Math.min(OH - 1, j + R + 1) * OW + i] - B[Math.max(0, j - R) * OW + i] } } return C }
  const wide = box(box(H, 16), 16), T = new Float32Array(n * 3), sx = new Float32Array(n), sy = new Float32Array(n)
  const deep = 1.12 * (1 + .30 * q.core), wash = .20, SH = (d.oils.warm > 0 ? [.78, 1.28, 1.52] : [.90, 1.20, 1.44]).map((v, c) => v + ([1.02, 1.06, 1.08][c] - v) * dk), LT = [1.0, .98, .86], ro = [.15, -.34, -.27], ring = [-.10, -.17 - .05 * (1 - q.ringV), -.02 - .22 * (1 - q.ringV)], stub = [-.36, -.32, -.25]
  for (let j = 1; j < OH - 1; j++) { const y = 8.6 - (j + .5) / OH * 2.6; for (let i = 1; i < OW - 1; i++) { const o = j * OW + i, x = (i + .5) / PX - 1, a = Math.abs(x), hx = (H[o + 1] - H[o - 1]) * PX / 2, hy = (H[o - OW] - H[o + OW]) * PX / 2
    sx[o] = hx; sy[o] = hy; const l = 1 / Math.sqrt(1 + hx * hx + hy * hy), lit = (-hy * .64 + .77) * l - .77, turn = Math.abs(hx) * .30, pit = (H[o] - wide[o]) * 9
    let t = (lit * 1.45 - turn + clamp(pit, -.40, .20)) * deep; t = t < 0 ? -.50 * (1 - Math.exp(t / .50)) : .22 * (1 - Math.exp(-t / .26)) // тени глубоки, но не проваливаются; света мягче
    const eye = ss(1.5, .85, Math.hypot((a - .345) / .20, (y - 7.285) / .075)); t *= 1 - .75 * eye
    t += wash * (q.top * ss(7.45, 7.75, y) + q.mid * G(a / .42) * G((y - 7.05) / .22) + q.low * ss(6.80, 6.50, y) + q.side * ss(.42, .68, a) * ss(6.1, 6.5, y)) * (1 - .7 * eye)
    const C = t < 0 ? SH : LT, rs = q.rosy * (G((a - .43) / .17) * G((y - 7.0 - q.rosyY * .10) / .13) + .35 * G(a / .30) * G((y - 7.80) / .10) * q.blot) + q.nose * .9 * G(a / .12) * G((y - 6.95) / .10), rg = q.ring * (G((a - .29) / .15) * G((y - 7.165) / .055) + .7 * G((a - .17) / .06) * G((y - 7.33) / .08) + .45 * G((a - .36) / .18) * G((y - 7.42) / .05)) * (1 - .6 * eye)
    const lip = ss(.30, .24, a) * ss(6.47, 6.50, y) * ss(6.72, 6.69, y), jaw = 6.55 + .36 * ss(.36, .66, a), b = f ? 0 : q.stub * (Math.max(ss(jaw + .10, jaw - .10, y), ss(.31, .24, a) * ss(6.64, 6.70, y) * ss(6.86, 6.78, y)) * (1 - lip) * ss(6.05, 6.22, y))
    for (let c = 0; c < 3; c++) T[o * 3 + c] = t * C[c] + rs * ro[c] + rg * ring[c] * 1.5 + b * stub[c] * .85 } }
  if (d.canvas) { const { w, h, t } = d.canvas; sx.fill(0); sy.fill(0) // готовый холст: тон, снятый с картины, логарифм множителя ×100
    for (let j = 0; j < OH; j++) for (let i = 0; i < OW; i++) { const u = clamp((i + .5) / OW * w - .5, 0, w - 1.001), v = clamp((j + .5) / OH * h - .5, 0, h - 1.001), a = u | 0, b = v | 0, p = u - a, q = v - b; for (let c = 0; c < 3; c++) { const g = (x, y) => t[(y * w + x) * 3 + c]; const o = (j * OW + i) * 3 + c; T[o] = (d.face ? T[o] : 0) + ((g(a, b) * (1 - p) + g(a + 1, b) * p) * (1 - q) + (g(a, b + 1) * (1 - p) + g(a + 1, b + 1) * p) * q) / 100 } } }
  else { const C = new Float32Array(n); for (let c = 0; c < 3; c++) { for (let i = 0; i < n; i++) C[i] = T[i * 3 + c]; const B = box(C, 3); for (let i = 0; i < n; i++) T[i * 3 + c] = B[i] } }
  // мазки: от крупных к мелким; мелкие ложатся только там, где крупные промахнулись мимо рисунка
  const P = new Float32Array(n * 3)
  const br = new Float32Array(64 * 16); for (let i = 0; i < br.length; i++) br[i] = r()
  for (const [len, wid, step, thr, hit] of [[.150, .066, .062, 0, .95], [.105, .042, .040, .045, .8], [.060, .024, .026, .070, .6]]) {
    const st = step * PX; for (let gy = 0; gy < OH; gy += st) for (let gx = PX * .10; gx < PX * 1.90; gx += st) {
      const X = gx + (r() - .5) * st * 1.3, Y = gy + (r() - .5) * st * 1.3, xi = X | 0, yi = Y | 0, j1 = r(), j2 = r(), j3 = r(), j4 = r(); if (xi < 1 || yi < 1 || xi > OW - 2 || yi > OH - 2) continue
      const y = 8.6 - Y / OH * 2.6; if (y < 6.0 || y > 8.2) continue
      const o = yi * OW + xi; if (thr && Math.abs(T[o * 3 + 1] - P[o * 3 + 1]) < thr) continue
      // вдоль формы: поперёк уклона, а на ровном месте — вокруг лица
      const g = Math.hypot(sx[o], sy[o]), x0 = X / PX - 1, R = ss(.02, .14, g), an0 = Math.atan2(-(x0 * 1.1), (y - 7.05)) , an1 = Math.atan2(sx[o], sy[o]); let da = an1 - an0; da -= Math.PI * Math.round(da / Math.PI); const an = -(an0 + da * R) + (j1 - .5) * .7, c = Math.cos(an), s = Math.sin(an), lx = len * PX * (.7 + .6 * j2), ly = wid * PX * (.75 + .5 * j3), ex = Math.ceil(Math.abs(c) * lx + Math.abs(s) * ly), ey = Math.ceil(Math.abs(s) * lx + Math.abs(c) * ly)
      const amp = .085 * (.6 + q.blot * .6) * (thr ? .6 : 1), tj = (j4 - .5) * amp, hj = (j1 - .5) * amp * 1.5, col = [T[o * 3] + tj + hj, T[o * 3 + 1] + tj - hj * .5, T[o * 3 + 2] + tj - hj], row = (j2 * 16 | 0) * 64
      for (let v = Math.max(0, yi - ey); v <= Math.min(OH - 1, yi + ey); v++) for (let u = Math.max(0, xi - ex); u <= Math.min(OW - 1, xi + ex); u++) { const dx = u - X, dy = v - Y, A = (dx * c + dy * s) / lx, B = (dy * c - dx * s) / ly, e = 1 - A * A - B * B * B * B; if (e <= 0) continue; const bv = (B * .5 + .5) * 14, bi = bv | 0, bf = bv - bi, hair = br[row + bi] * (1 - bf) + br[row + bi + 1] * bf, w = Math.min(1, e * 2.6) * hit * (.45 + .55 * hair), p = (v * OW + u) * 3; for (let k = 0; k < 3; k++) P[p + k] += (col[k] - P[p + k]) * w } } }
  const A = new Uint8Array(n * 8), S = A.subarray(n * 4), mix = d.brush ?? .72
  for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) A[i * 4 + c] = Math.round(255 * Math.sqrt(clamp(Math.exp(T[i * 3 + c] * (1 - mix) + P[i * 3 + c] * mix) / 2, 0, 1))); A[i * 4 + 3] = 255; S[i * 4] = clamp(Math.round(128 + sx[i] * 160), 0, 255); S[i * 4 + 1] = clamp(Math.round(128 + sy[i] * 160), 0, 255); S[i * 4 + 3] = 255 }
  return A
}
