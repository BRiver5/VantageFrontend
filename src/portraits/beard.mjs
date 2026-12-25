/** Борода и усы пластинами (cards.mjs). Волос растёт из кожи щеки, идёт по челюсти и с её края свисает; усы — отдельная деталь, любые сочетаются с любой бородой.
 *  Лицо у всех разное, поэтому линии строятся по карте кожи: место на исходной голове → точка и нормаль на этой */
import { cards } from './cards.mjs'
import { field, heap, layer, packed } from './folds.mjs'
import { rnd, ss } from './grow.mjs'
import { plait } from './locks.mjs'
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l) }, mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t))
const curve = (L, x) => { if (x <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (x <= L[i][0]) return mix(L[i - 1][1], L[i][1], ss(L[i - 1][0], L[i][0], x)); return L.at(-1)[1] }
const N = 30, ZC = .30

/** Карта кожи: u и v — развёртка исходной головы, far — что ближе к зрителю. Пустые клетки берут соседа */
function chart(P, Nn, A, U, V, uv, far) {
  const [u0, u1, nu] = U, [v0, v1, nv] = V, D = new Float32Array(nu * nv).fill(-9), O = new Float32Array(nu * nv * 6), F = A.idx, vi = A.vi, R = A.pos
  for (let t = 0; t < F.length; t += 3) {
    const q = [0, 1, 2].map(k => vi[F[t + k]] * 3); if (R[q[0] + 1] < v0 - .1 || R[q[0] + 1] > v1 + .1 || R[q[0] + 2] < .2) continue
    const c = q.map(i => { const r = [R[i], R[i + 1], R[i + 2]], [u, v] = uv(r); return [(u - u0) / (u1 - u0) * (nu - 1), (v - v0) / (v1 - v0) * (nv - 1), far(r)] }), [a, b, e] = c, den = (b[0] - a[0]) * (e[1] - a[1]) - (e[0] - a[0]) * (b[1] - a[1]); if (Math.abs(den) < 1e-9) continue
    for (let j = Math.max(0, Math.ceil(Math.min(a[1], b[1], e[1]) - .01)); j <= Math.min(nv - 1, Math.max(a[1], b[1], e[1]) + .01); j++) for (let i = Math.max(0, Math.ceil(Math.min(a[0], b[0], e[0]) - .01)); i <= Math.min(nu - 1, Math.max(a[0], b[0], e[0]) + .01); i++) {
      const w1 = ((i - a[0]) * (e[1] - a[1]) - (e[0] - a[0]) * (j - a[1])) / den, w2 = ((b[0] - a[0]) * (j - a[1]) - (i - a[0]) * (b[1] - a[1])) / den, w0 = 1 - w1 - w2; if (w0 < -.02 || w1 < -.02 || w2 < -.02) continue
      const z = a[2] * w0 + b[2] * w1 + e[2] * w2, o = j * nu + i; if (z <= D[o]) continue; D[o] = z; for (let k = 0; k < 3; k++) O[o * 6 + k] = P[q[0] + k] * w0 + P[q[1] + k] * w1 + P[q[2] + k] * w2, O[o * 6 + 3 + k] = Nn[q[0] + k] * w0 + Nn[q[1] + k] * w1 + Nn[q[2] + k] * w2
    }
  }
  for (let pass = 0; pass < 30; pass++) { let empty = 0; const was = D.slice(); for (let o = 0; o < D.length; o++) if (was[o] < -8) { const i = o % nu, near = [i ? o - 1 : -1, i < nu - 1 ? o + 1 : -1, o - nu, o + nu].find(n => n >= 0 && n < D.length && was[n] > -8); if (near === undefined) { empty++; continue } D[o] = was[near]; O.copyWithin(o * 6, near * 6, near * 6 + 6) } if (!empty) break }
  return (u, v) => {
    const x = Math.max(0, Math.min(nu - 1.001, (u - u0) / (u1 - u0) * (nu - 1))), y = Math.max(0, Math.min(nv - 1.001, (v - v0) / (v1 - v0) * (nv - 1))), i = x | 0, j = y | 0, a = x - i, b = y - j, o = j * nu + i, g = k => (O[o * 6 + k] * (1 - a) + O[o * 6 + 6 + k] * a) * (1 - b) + (O[(o + nu) * 6 + k] * (1 - a) + O[(o + nu) * 6 + 6 + k] * a) * b
    return [[g(0), g(1), g(2)], nrm([g(3), g(4), g(5)])]
  }
}
/** Готовая линия: равные шаги, нормали гладкие */
const done = (p, n, soft = 2) => {
  for (; soft--;) for (let i = 1, a = p[0]; i < p.length - 1; i++) { const b = p[i]; p[i] = [0, 1, 2].map(j => (a[j] + 2 * b[j] + p[i + 1][j]) / 4); a = b }
  const l = [0]; for (let i = 1; i < p.length; i++) l.push(l[i - 1] + Math.hypot(...add(p[i], p[i - 1], -1))); const T = l.at(-1), P = [], Q = []
  for (let i = 0, j = 0; i <= N; i++) { const s = T * i / N; while (j < p.length - 2 && l[j + 1] < s) j++; const u = (s - l[j]) / (l[j + 1] - l[j] || 1); P.push(mix3(p[j], p[j + 1], u)); Q.push(nrm(mix3(n[j], n[j + 1], u))) }
  return { p: P, n: Q, len: T }
}

/** Верх бороды на щеке и её нижний край на коже, по углу от середины подбородка */
export const TOP = [[0, 6.470], [.10, 6.450], [.19, 6.490], [.265, 6.610], [.36, 6.695], [.58, 6.745], [.74, 6.830], [.84, 6.960], [.92, 7.140], [1.00, 7.320]]
export const EDGE = [[0, 6.165], [.25, 6.185], [.60, 6.290], [.85, 6.400], [1.00, 6.560], [1.08, 6.800]]
/** Ряды: hair — длина волоса; long — дотянуться до конца линии */
const brow = (L, k) => ({ n: 80 * k, w: [.05, .09], a: [0, .14], hair: [L * .6, L], up: .003, fill: .50 }) // край у щеки и губы
const short = (L, k = 1) => [brow(L, k), { n: 120 * k, w: [.05, .09], a: [.03, .88], hair: [L * .7, L], up: .004, fill: .60 }, { n: 120 * k, w: [.05, .08], a: [.05, .90], hair: [L * .6, L], up: .012, fill: .45 }, { n: 70 * k, w: [.04, .07], a: [.05, .85], hair: [L * .7, L * 1.25], up: .022, fill: .28, free: 1 }]
const fine = L => [{ n: 170, w: [.03, .05], a: [0, .95], hair: [L * .7, L], up: .002, fill: .5 }, { n: 170, w: [.03, .05], a: [.02, .95], hair: [L * .6, L], up: .008, fill: .4 }]
const long = (L, k = 1) => [brow(L * .7, k), { n: 56 * k, w: [.05, .09], a: [.02, .62], hair: [L * .5, L * .9], up: .004, fill: .75 }, { n: 34 * k, w: [.07, .13], a: [.04, .40], len: [.80, 1], up: .012, fill: .85 }, { n: 32 * k, w: [.05, .10], a: [.05, .60], len: [.62, 1], up: .028, fill: .58 }, { n: 26 * k, w: [.03, .06], a: [.03, .62], hair: [L * .6, L * 1.3], up: .040, fill: .30, free: 1 }]
/** Бороды. reach — [от, до] угол от середины подбородка, hem — на сколько свисает ниже челюсти [угол, длина], thick — толщина, taper — сужается книзу, fork — на сколько концов расходится, mous — усы по умолчанию */
export const JAWS = {
  trim: { thick: [[0, .012]], hem: [[0, .015]], rows: fine(.075), clump: .05, stand: .28, mous: 'trim' },
  short: { thick: [[0, .050], [1.08, .020]], hem: [[0, .07], [.6, .05], [1.08, .01]], rows: short(.15, 1.4), clump: .18, stand: .22, wave: [.008, 4, .8, 0], mous: 'natural' },
  boxed: { thick: [[0, .085], [.6, .075], [1.08, .02]], hem: [[0, .16], [.35, .15], [.7, .08], [1.08, .01]], rows: short(.20, 1.15), stand: .12, wave: [.008, 3, .8, 0], rag: .03, mous: 'chevron' },
  full: { thick: [[0, .13], [.6, .13], [1.08, .035]], hem: [[0, .42], [.4, .36], [.8, .20], [1.08, .02]], taper: .22, rows: long(.26), wave: [.020, 2.2, .6, .1], hook: .5, rag: .16, mous: 'natural' },
  garibaldi: { thick: [[0, .17], [.6, .18], [1.08, .05]], hem: [[0, .55], [.4, .54], [.8, .36], [1.08, .04]], taper: .02, rows: long(.30), wave: [.030, 2.0, .6, .1], hook: .6, rag: .10, mous: 'walrus' },
  long: { thick: [[0, .15], [.6, .14], [1.08, .035]], hem: [[0, 1.05], [.4, .82], [.8, .34], [1.08, .02]], taper: .45, rows: long(.30), wave: [.032, 1.5, .5, .15], hook: .6, rag: .20, mous: 'droop' },
  wizard: { thick: [[0, .15], [.6, .13], [1.08, .03]], hem: [[0, 1.75], [.4, 1.30], [.8, .45], [1.08, .02]], taper: .55, rows: long(.34), wave: [.040, 1.2, .4, .15], hook: .5, rag: .22, mous: 'long' },
  square: { thick: [[0, .16], [.6, .17], [1.08, .05]], hem: [[0, .74], [.5, .74], [.8, .46], [1.08, .04]], taper: -.02, rows: long(.28, 1.1), wave: [.034, 3.2, .25, .1], lock: .10, clump: .7, hook: .1, rag: .03, mous: 'handlebar' },
  wild: { thick: [[0, .16], [.6, .18], [1.08, .08]], hem: [[0, .62], [.4, .60], [.8, .40], [1.08, .10]], taper: .02, rows: long(.34, .9), wave: [.045, 2.6, .9, .1], hook: 1.0, flip: .4, rag: .26, clump: .70, mous: 'walrus' },
  fork: { thick: [[0, .14], [.6, .13], [1.08, .03]], hem: [[0, .34], [.10, .62], [.22, .98], [.45, .86], [.8, .30], [1.08, .02]], taper: .55, fork: .30, rows: long(.28), wave: [.028, 1.6, .5, .15], hook: .3, rag: .14, mous: 'droop' },
  braid: { thick: [[0, .12], [.6, .12], [1.08, .035]], hem: [[0, .52], [.15, .44], [.4, .32], [.8, .16], [1.08, .02]], taper: .72, rows: long(.24), wave: [.018, 2, .5, .1], hook: .3, rag: .10, mous: 'droop', plaits: [[0, .185, .95]] },
  braids: { thick: [[0, .13], [.6, .14], [1.08, .04]], hem: [[0, .46], [.4, .42], [.8, .24], [1.08, .02]], taper: .10, rows: long(.26), wave: [.024, 2, .5, .1], hook: .4, rag: .14, mous: 'plaits', plaits: [[-.17, .105, .92], [.17, .105, .92]] },
  goatee: { reach: [0, .30], thick: [[0, .11], [.30, .05]], hem: [[0, .40], [.15, .34], [.30, .10]], taper: .45, rows: long(.20, 1.2), wave: [.014, 2, .5, .1], hook: .3, rag: .14, mous: 'natural' },
  vandyke: { reach: [0, .26], thick: [[0, .09], [.26, .035]], hem: [[0, .46], [.13, .30], [.26, .03]], taper: .85, rows: long(.18, 1.3), hook: .1, rag: .08, mous: 'handlebar' },
  circle: { reach: [0, .36], thick: [[0, .05], [.36, .02]], hem: [[0, .08], [.36, .02]], rows: short(.12, 1.3), stand: .15, ring: 1, mous: 'natural' },
  chops: { reach: [.42, 1.08], thick: [[.42, .01], [.62, .10], [.8, .11], [1.08, .04]], hem: [[.42, .0], [.60, .10], [.8, .18], [1.08, .04]], taper: -.10, rows: long(.22, 1.1), wave: [.020, 2.4, .6, .1], hook: .6, rag: .22, mous: null },
  strap: { thick: [[0, .13], [.6, .13], [1.08, .04]], low: .16, hem: [[0, .36], [.4, .34], [.8, .22], [1.08, .03]], taper: .10, rows: long(.24, 1.1), wave: [.020, 2.2, .6, .1], hook: .5, rag: .14, mous: null },
}
/** Усы. fall — волос падает от носа к губе (иначе зачёсан вбок), band — [низ, верх] над губой, tip — путь конца от уголка рта [вбок, вверх, вперёд], thin — сходятся в остриё */
export const MOUS = {
  trim: { fall: 1, over: -.005, thick: .014, rows: short(.060, 1.5), stand: .25 },
  natural: { fall: 1, over: .015, thick: .040, rows: short(.12, 1.4), stand: .05 },
  chevron: { fall: 1, over: .035, thick: .055, rows: short(.15, 1.5), stand: 0 },
  walrus: { fall: 1, over: .115, thick: .090, wide: 1.25, rows: long(.18, 1.3), hook: .3, rag: .14 },
  pencil: { band: [.018, .050], thick: .010, tip: [[.010, -.010, 0]], rows: short(.065, 2), thin: .5 },
  handlebar: { band: [.010, .125], thick: .060, tip: [[.10, -.030, .02], [.20, .030, .03], [.25, .125, .03], [.215, .185, .03]], rows: long(.14, 1.3), thin: .10, rag: .04 },
  droop: { band: [.005, .125], thick: .065, tip: [[.050, -.070, .03], [.070, -.200, .05], [.060, -.340, .06]], rows: long(.15, 1.3), thin: .30, rag: .14 },
  long: { band: [.005, .125], thick: .065, tip: [[.045, -.080, .04], [.055, -.280, .08], [.030, -.520, .10], [-.010, -.760, .10]], rows: long(.15, 1.3), thin: .22, rag: .16, wave: [.018, 1.6, .4, .3] },
  horseshoe: { band: [.005, .115], thick: .050, tip: [[.040, -.080, .01], [.055, -.220, -.02], [.045, -.360, -.04]], rows: long(.12, 1.5), thin: .75, rag: .06 },
  plaits: { band: [.005, .125], thick: .065, tip: [[.050, -.070, .03], [.065, -.160, .05]], rows: long(.15, 1.3), thin: .35, rag: .08, plaits: [.055, .62] },
}
export const FACED = d => !d.beast && (d.beard === 'moustache' || JAWS[d.beard])
/** Кривая для шейдера: тот же край рисует на коже корни, иначе между прядями видно голую щёку */
export const glsl = L => L.slice(1).reduce((s, [x, y], i) => `${s}+${(y - L[i][1]).toFixed(4)}*smoothstep(${L[i][0].toFixed(3)},${x.toFixed(3)},k)`, L[0][1].toFixed(3)).replaceAll('+-', '-')
/** Где на коже корни: [от, до] угол, насколько ниже край, усы: −1 нет, −2 есть, −3 тонкая полоска */
export const shade = d => { const J = JAWS[d.beard], m = d.mous === undefined ? d.beard === 'moustache' ? 'natural' : J?.mous : d.mous; return [J?.reach?.[0] || 0, J ? J.reach?.[1] || 1.08 : 0, J?.low || 0, m === 'pencil' ? -3 : m ? -2 : -1] }

/** Готовые детали: deck — пластины, mass — подложка, L — косы, rings — кольца на них */
export function beard(P, Nn, A, d) {
  const r = rnd((d.seed || 1) * 77 + 5), J = JAWS[d.beard], name = d.mous === undefined ? d.beard === 'moustache' ? 'natural' : J?.mous : d.mous, M = MOUS[name], deck = heap(), lip = heap(), mass = heap(), L = [], rings = []
  const side = chart(P, Nn, A, [-1.42, 1.42, 170], [5.80, 7.50, 110], q => [Math.atan2(q[0], q[2] - ZC), q[1]], q => Math.hypot(q[0], q[2] - ZC)), face = chart(P, Nn, A, [-.62, .62, 120], [6.20, 7.05, 90], q => [q[0], q[1]], q => q[2])
  const braid = (path, w, seed, ring) => { const pts = Array.from({ length: 34 }, (_, i) => { const q = i / 33 * (path.length - 1), j = Math.min(path.length - 2, q | 0); return mix3(path[j], path[j + 1], ss(0, 1, q - j) * .5 + (q - j) * .5) }); for (const q of plait(pts, w, seed).G) L.push({ ...q, seg: Math.min(140, q.pts.length), body: Math.min(.5, q.body) }); if (ring) rings.push({ p: pts[28], d: nrm(add(pts[30], pts[26], -1)), r: w * .62, L: .085 }) }
  if (J) {
    const [z0, z1] = J.reach || [0, 1.08], grow = (d.beardLen ?? 1)
    const line = az => {
      const k = Math.abs(az), top = Math.max(curve(TOP, k) - (J.low || 0) * ss(1.0, .5, k), curve(EDGE, k) + .06), low = mix(top - .04, curve(EDGE, k), z0 ? ss(z0, z0 + .18, k) : z1 < 1 ? .82 - .60 * ss(z1 * .30, z1, k) : 1), T = curve(J.thick, k), hem = curve(J.hem, k) * grow, p = [], n = [], K = 14
      for (let i = 0; i <= K; i++) { const t = i / K, [q, m] = side(az, mix(top, low, t)); p.push(add(q, m, T * ss(0, .75, t) + .010 * ss(-.05, .06, t))); n.push(m) }
      const e = p.at(-1), out = nrm([e[0], 0, e[2] - .1]), M = 14, to = J.fork ? Math.sign(az || 1) * J.fork * ss(0, .10, k) : 0
      for (let i = 1; i <= M; i++) { const t = i / M, tp = (J.taper || 0) * ss(0, 1, t); p.push([mix(e[0], to, tp) + (J.fork ? Math.sign(az || 1) * .10 * t * t * ss(0, .1, k) : 0), e[1] - hem * t, Math.max(e[2] - .10 * t * ss(.2, .9, k), mix(e[2], .98, t * ss(.7, 0, k) * .35))]); n.push(nrm(mix3(n[K], out, ss(0, .5, t)))) }
      return done(p, n, 2)
    }
    const base = { lock: .085, clump: .42, body: .10, shade: .80, root: .6, ...J }
    for (const [a, b, sd] of z0 ? [[z0, z1, 1], [-z1, -z0, 2]] : [[-z1, z1, 0]]) {
      const F = field(line, a, b, 64, N, false)
      if (curve(J.hem, 0) > .12 || z0) layer(mass, F, a, b, r, { n: Math.max(4, Math.round(F.arc / .09)), a: .10, b: .58, relief: .012, sway: .04, rag: .08, h: -.035, tip: .8, both: 1, lap: .05, dim: .7, seed: sd, loose: 0 })
      cards(deck, F, a, b, r, { ...base, seed: sd + (d.seed || 1) % 31 })
    }
    for (const [x, w, len] of J.plaits || []) { const e = line(x * .9).p.at(-1), u = line(x * .9).p[18], s = Math.sign(x); braid([add(u, [0, 0, -.02]), add(e, [0, .10, 0]), add(e, [s * .02, -len * .3, .02]), add(e, [s * .03, -len * .65, .03]), add(e, [s * .02, -len, .02])], w, (d.seed || 1) + x * 9, 1) }
  }
  if (M) for (const sd of [1, -1]) {
    const rim = x => { const LU = [6.681, 6.704, 6.711, 6.699, 6.677, 6.649, 6.611], k = Math.min(Math.abs(x) / .045, 5.999), i = Math.floor(k); return LU[i] + (LU[i + 1] - LU[i]) * (k - i) }
    const line = M.fall ? s => { // от основания носа вниз и чуть вбок, через край губы
      const x = mix(-.010, .315 * (M.wide || 1), s), y0 = mix(6.835, 6.690, ss(.25, 1, s)) , y1 = mix(rim(x), 6.52, ss(.24, .34, x)) - (M.over || 0), p = [], n = []
      for (let i = 0; i <= 16; i++) { const t = i / 16, X = x + (.02 + .16 * s) * t * t * .6, y = mix(y0, y1, t), [q, m] = face(sd * Math.min(.55, X), Math.max(y, rim(X) + .002 - .10 * ss(.24, .30, X))), dy = Math.min(0, y - rim(X)) * ss(.30, .24, X); p.push(add(add(q, m, M.thick * ss(0, .55, t) * (1 - .35 * s) + .009), [0, dy, -.25 * dy * dy])); n.push(m) }
      return done(p, n, 1)
    } : s => { // от ложбинки вбок, вдоль губы, дальше — путь конца
      const [b0, b1] = M.band, p = [], n = [], up = (s - .5) * 2, K = 14, edge = x => rim(x) - .055 * ss(.22, .31, x)
      for (let i = 0; i <= K; i++) { const t = i / K, x = mix(-.034, .300, t), h = mix(b0, b1, s) * mix(1, .55, t * t), [q, m] = face(sd * x, edge(x) + h); p.push(add(q, m, M.thick * ss(0, .3, t) * (1 - .7 * up * up) + .009)); n.push(m) }
      const e = p.at(-1), c = add(face(sd * .300, edge(.3) + mix(b0, b1, .5) * .55)[0], n.at(-1), M.thick * .7), off = add(e, c, -1), w = [[0, 0, 0], ...M.tip]
      for (let i = 1; i <= 16; i++) { const q = i / 16 * (w.length - 1), j = Math.min(w.length - 2, q | 0), u = q - j, g = k => w[Math.max(0, Math.min(w.length - 1, k))], v = [0, 1, 2].map(a => { const [A0, B, C, D] = [g(j - 1)[a], g(j)[a], g(j + 1)[a], g(j + 2)[a]]; return .5 * (2 * B + (C - A0) * u + (2 * A0 - 5 * B + 4 * C - D) * u * u + (3 * B - A0 - 3 * C + D) * u * u * u) }); p.push(add(add(c, [v[0] * sd, v[1], v[2]]), off, mix(1, M.thin ?? .3, ss(0, 1, i / 16)))); n.push(nrm([sd * .5, .1, .8])) }
      return done(p, n, 1)
    }
    const F = field(line, 0, 1, 26, N, false), seed = (d.seed || 1) % 29 + sd * 3
    if (M.thick > .055) layer(mass, F, 0, 1, r, { n: 4, a: .06, b: .84, relief: .008, sway: .02, rag: .06, h: -.022, tip: .8, both: 1, lap: .1, dim: .7, seed, loose: 0 })
    cards(lip, F, 0, 1, r, { lock: .05, clump: .30, body: .12, shade: .66, root: .7, ...M, seed })
    if (M.plaits) { const e = line(.5).p.at(-1), [w, l] = M.plaits; braid([add(e, [0, .05, 0]), add(e, [sd * .015, -l * .35, .02]), add(e, [sd * .02, -l * .7, .03]), add(e, [sd * .01, -l, .02])], w, seed + 40, 1) }
  }
  return { deck: deck.I.length ? packed(deck) : null, lip: lip.I.length ? packed(lip) : null, mass: mass.I.length ? packed(mass) : null, L, rings }
}
