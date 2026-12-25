/** Что растёт из драконьей морды: рога, шипы, щиты, кристаллы, перепонки, кожаные косы. Место — точка раскладки (u, v), направление — в осях головы, правая половина зеркалится.
 *  Набор описан в d.bones: { crown, brow, jaw, chin, nose, ear, locks } — имена из таблиц ниже; k — общий размер, broken — на какой стороне обломан большой рог */
import { STRIDE } from './geom.mjs'
import { rnd, ss, tube } from './grow.mjs'
import { horn } from './horns.mjs'
import { join, web } from './bits.mjs'
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l) }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
/** Поворот вокруг оси */
const spin = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), x = cr(k, v), d = dot(k, v) * (1 - c); return v.map((o, i) => o * c + x[i] * s + k[i] * d) }
const flip = (v, s) => [v[0] * s, v[1], v[2]]
/** Путь: выходит из кожи по dir и заворачивает вокруг оси turn = [ось, угол, когда начинает] */
function route(p, o, s, n = 18) { const d0 = unit(o.dir), out = [], [ax, ang, wait = 1] = o.turn || [[1, 0, 0], 0], k = unit(ax); let q = p.map((v, i) => v - d0[i] * (o.sink ?? .08)); for (let i = 0; i <= n; i++) { out.push(flip(q, s)); const d = spin(d0, k, ang * ((i + .5) / n) ** wait); q = q.map((v, c) => v + d[c] * (o.L + (o.sink ?? .08)) / n) } return out }
/** Большие рога. at — место, r — толщина у корня, k — как быстро сходит, rings — колец; flat — приплюснут */
const CROWN = {
  fan: [{ at: [.70, 7.47], dir: [.97, .05, -.20], turn: [[.2, 0, 1], .95], L: 1.10, r: .185, k: 1.0, rings: 17, big: 1 }, { at: [.50, 7.72], dir: [.62, .74, -.22], turn: [[0, 0, 1], .55], L: 1.10, r: .165, k: .95, rings: 17 }, { at: [.18, 7.82], dir: [.22, .95, -.20], turn: [[0, .2, 1], .20], L: .85, r: .120, k: .95, rings: 14 }, { at: [.36, 7.92], dir: [.30, .80, -.50], turn: [[0, .2, 1], .40], L: .80, r: .120, k: .95, rings: 12 }],
  ram: [{ at: [.60, 7.60], dir: [.80, .52, -.30], turn: [[.35, 0, -1], 4.6, .85], L: 2.35, r: .205, k: 1.9, rings: 30, big: 1 }, { at: [.40, 7.80], dir: [.42, .86, -.30], turn: [[0, 0, -1], .5], L: .72, r: .105, k: 1.4, rings: 12 }, { at: [.20, 7.90], dir: [.12, .95, -.30], L: .42, r: .062, k: 1.3, rings: 7 }],
  fold: [{ at: [.46, 7.66], dir: [.62, .74, -.20], turn: [[.1, .1, -1], 2.7, .75], L: 1.02, r: .215, k: 3.2, rings: 2, flat: .50, big: 1, skin: .55 }, { at: [.42, 7.80], dir: [.05, .94, -.34], turn: [[0, 0, 1], .35], L: .95, r: .078, k: 1.5, rings: 9 }, { at: [.24, 7.88], dir: [-.20, .88, -.42], L: .48, r: .062, k: 1.4, rings: 6 }],
  tall: [{ at: [.20, 7.80], dir: [.16, .97, -.18], turn: [[1, 0, 0], -.25], L: 1.45, r: .125, k: 1.1, rings: 15, big: 1 }, { at: [.44, 7.72], dir: [.40, .88, -.22], turn: [[0, 0, 1], .32], L: 1.35, r: .120, k: 1.1, rings: 14 }, { at: [.64, 7.52], dir: [.70, .64, -.32], turn: [[0, 0, 1], .5], L: .75, r: .080, k: 1.0, rings: 10 }],
  sweep: [{ at: [.42, 7.74], dir: [.40, .66, -.62], turn: [[.9, 0, .5], 1.15, 1.2], L: 1.85, r: .230, k: 1.25, rings: 9, big: 1 }, { at: [.74, 7.26], dir: [.88, .05, -.46], turn: [[.5, 0, 1], 1.1, 1.2], L: 1.05, r: .150, k: 1.2, rings: 7 }, { at: [.76, 6.98], dir: [.86, -.10, -.50], turn: [[.2, 0, 1], .8], L: .62, r: .092, k: 1.5, rings: 5 }],
  back: [{ at: [.40, 7.78], dir: [.26, .80, -.54], turn: [[1, .2, 0], -.95, 1], L: 1.55, r: .155, k: 1.2, rings: 15, big: 1 }, { at: [.62, 7.55], dir: [.66, .46, -.58], turn: [[1, .3, .3], -.6], L: .80, r: .095, k: 1.2, rings: 10 }],
  short: [{ at: [.42, 7.76], dir: [.34, .86, -.38], turn: [[1, 0, 0], -.4], L: .50, r: .120, k: 1.4, rings: 8, big: 1 }, { at: [.66, 7.50], dir: [.78, .48, -.40], L: .34, r: .080, k: 1.3, rings: 5 }],
  crest: [{ at: [0, 7.50], dir: [0, .90, .34], turn: [[1, 0, 0], -1.0], L: .92, r: .215, flat: .17, belly: 1, side: [1, 0, 0], leaf: 1 }, { at: [0, 7.84], dir: [0, .80, -.10], turn: [[1, 0, 0], -.8], L: .66, r: .175, flat: .19, belly: 1, side: [1, 0, 0], leaf: 1 }, ...[[.24, 7.66, .52, .17], [.40, 7.62, .42, .14], [.56, 7.56, .34, .12], [.36, 7.86, .46, .15]].map(([u, v, L, r]) => ({ at: [u, v], dir: [u * .8, .80, -.15], turn: [[1, 0, 0], -.9], L: L * 1.15, r: r * .85, flat: .22, belly: 1, side: [1, 0, -.3], leaf: 1 }))],
}
/** Основание рога ложится на кожу: пока он не вышел из головы, поднимается над ней постепенно */
function settle(m, f, R, end = .20) {
  const V = m.V; for (let i = 0; i < V.length; i += STRIDE) { const t = V[i + 7]; if (t > end || V[i + 9] > .5) continue; const u = t / end, x = V[i], p = [Math.abs(x), V[i + 1], V[i + 2]], lim = -.015 + R * 2.4 * u * u; for (let n = 0; n < 3; n++) { const v = f(...p); if (v <= lim) break; const g = f.m.grad(...p); for (let c = 0; c < 3; c++) p[c] -= g[c] * (v - lim) * .9 } V[i] = p[0] * (x < 0 ? -1 : 1); V[i + 1] = p[1]; V[i + 2] = p[2]; const g = f.m.grad(...p), k = (1 - u) * .7, N = unit([V[i + 3] * (1 - k) + g[0] * (x < 0 ? -1 : 1) * k, V[i + 4] * (1 - k) + g[1] * k, V[i + 5] * (1 - k) + g[2] * k]); V[i + 3] = N[0]; V[i + 4] = N[1]; V[i + 5] = N[2]; V[i + 11] *= .62 + .38 * u }
  return m
}
/** Гладкий щит-лист или шип: приплюснутая трубка с ребром */
function leaf(p, s, o, nu = 12, n = 14) {
  const P = route(p, o, s, n), V = [], I = [], W0 = unit(o.side ? flip(o.side, s) : [0, 1, 0]), fl = o.flat ?? 1
  for (let i = 0; i <= n; i++) { const t = i / n, a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], T = unit(b.map((v, c) => v - a[c])), X = unit(W0.map((v, c) => v - T[c] * dot(W0, T))), Y = cr(T, X), R = o.r * (o.belly ? (1 - t ** 1.7) * (.95 + .32 * Math.sin(Math.min(1, t * 1.6) * Math.PI)) + .01 : Math.max(.02, 1.03 - t ** (o.k || 1.3)))
    for (let j = 0; j <= nu; j++) { const e = j / nu * 6.28319, c = Math.cos(e), q = Math.sin(e), h = fl * (1 + .35 * Math.max(0, q) ** 6), N = unit(X.map((v, k) => v * c * fl + Y[k] * q)); V.push(...P[i].map((v, k) => v + (X[k] * c + Y[k] * q * h) * R), ...N, j / nu, t, .55 + .45 * Math.abs(c), 0, 1, .62 + .38 * ss(0, .3, t)); if (i < n && j < nu) { const k = i * (nu + 1) + j; I.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1) } } }
  return { V: new Float32Array(V), idx: new Uint32Array(I) }
}
/** Гранёный кристалл: грани плоские */
function gem(p, s, o, r) {
  const d = unit(flip(o.dir, s)), X = unit(cr(d, [.3, .2, .9])), Y = cr(d, X), m = 5, ring = (h, R, tw) => Array.from({ length: m }, (_, i) => { const a = (i + tw) / m * 6.28319, k = R * (.82 + .36 * r()); return flip(p, s).map((v, c) => v + d[c] * h + (X[c] * Math.cos(a) + Y[c] * Math.sin(a)) * k) }), A = ring(-.03, o.r * .82, 0), B = ring(o.L * .45, o.r, .2), tip = flip(p, s).map((v, c) => v + d[c] * o.L), V = [], I = [], tri = (a, b, c) => { const N = unit(cr(b.map((v, i) => v - a[i]), c.map((v, i) => v - a[i]))), k = V.length / STRIDE, mid = a.map((v, i) => (v + b[i] + c[i]) / 3 - p[i] * (i ? 1 : s)), S = dot(N, mid) < 0 ? -1 : 1; for (const q of [a, b, c]) V.push(...q, ...N.map(v => v * S), 0, 0, 0, 0, 0, 1); I.push(k, k + 1, k + 2) }
  for (let i = 0; i < m; i++) { const j = (i + 1) % m; tri(A[i], A[j], B[j]); tri(A[i], B[j], B[i]); tri(B[i], B[j], tip) } return { V: new Float32Array(V), idx: new Uint32Array(I) }
}
/** Кожаная коса: свисает от корня по телу, поперёк валики, снаружи гребень; skin — расстояние до тела */
function lock(p, s, o, skin, seed) {
  const n = 40, d0 = unit(flip(o.dir, s)), P = [], r = rnd(seed), ph = r() * 6, h = o.L / n; let q = flip(p, s).map((v, i) => v - d0[i] * .06), d = d0
  for (let i = 0; i <= n; i++) { const t = i / n, R = o.r * (1 - .55 * t); P.push(q); d = unit(d.map((v, c) => v + (c === 1 ? -(o.sag ?? .10) * 1.5 : c === 0 ? .020 * Math.sin(t * 7 + ph) : .018 * Math.cos(t * 6 + ph)))); let w = q.map((v, c) => v + d[c] * h); if (i > 3) for (let k = 0; k < 3; k++) { const g = skin(...w) - R * .8; if (g >= 0) break; const e = .02, G = unit([skin(w[0] + e, w[1], w[2]) - skin(w[0] - e, w[1], w[2]), skin(w[0], w[1] + e, w[2]) - skin(w[0], w[1] - e, w[2]), skin(w[0], w[1], w[2] + e) - skin(w[0], w[1], w[2] - e)]); w = w.map((v, c) => v - G[c] * g) } d = unit(w.map((v, c) => v - q[c])); q = w }
  // витая: три валика идут винтом; гладкая: мягкие кольца
  const M = 15, nu = 24, N = 150, B = Math.round(o.L / (o.r * 1.5)), rad = t => o.r * (1.08 - .62 * t) * Math.min(1, (1 - t) * 6 + .05), m = tube(Array.from({ length: M }, (_, i) => P[Math.round(i / (M - 1) * n)]), rad, { nu, n: N, flat: o.flat || .92 })
  for (let i = 0; i < m.V.length / STRIDE; i++) { const k = i * STRIDE, j = i % (nu + 1), t = Math.floor(i / (nu + 1)) / N, f = o.plain ? t * B % 1 : 0, w = o.plain ? .82 + .18 * Math.sin(f * Math.PI) ** .5 : Math.abs(Math.cos(1.5 * j / nu * 6.28319 + s * t * o.L / o.r * 1.15)) ** .8, h = rad(t) * (w - .6) * (o.plain ? .13 : .42); for (let c = 0; c < 3; c++) m.V[k + c] += m.V[k + 3 + c] * h; m.V[k + 6] = j / nu; m.V[k + 7] = t; m.V[k + 8] = .28 + .72 * w; m.V[k + 9] = 0; m.V[k + 10] = 1; m.V[k + 11] = .40 + .60 * w }
  const cuffs = (o.cuffs || []).map(t => { const i = Math.round(t * n), a = P[i], e = unit(P[Math.min(n, i + 2)].map((v, c) => v - P[Math.max(0, i - 2)][c])), R = o.r * (1.08 - .62 * t) * 1.22; return tube([-.5, -.42, -.36, 0, .36, .42, .5].map(x => a.map((v, c) => v + e[c] * x * .10)), x => R * (x < .16 || x > .84 ? 1.10 : 1), { n: 16, nu: 16, flat: .85 }) })
  return { m, cuffs }
}
const line = (pts, n) => Array.from({ length: n }, (_, i) => { const t = i / Math.max(1, n - 1) * (pts.length - 1), k = Math.min(pts.length - 2, t | 0), u = t - k; return [0, 1].map(c => pts[k][c] * (1 - u) + pts[k + 1][c] * u) })
/** Край челюсти от щеки к подбородку */
const JAW = [[.93, 7.02], [.93, 6.84], [.90, 6.68], [.84, 6.54], [.74, 6.44], [.60, 6.37], [.44, 6.32]]
const JAWS = {
  thin: L => line(JAW.slice(0, 5), 6).map((at, i) => ({ at, dir: [.90, -.10 - .10 * i, -.55], turn: [[.3, 0, 1], .5 - .16 * i], L: L * (.22 + .07 * Math.sin(i * 1.1 + 1)), r: .030, k: 1.1 })),
  thorn: (L, r) => [...line(JAW, 5).map((at, i) => ({ at, dir: [.92 - .10 * i, -.12 - .12 * i, -.42], turn: [[0, 0, -1], .2], L: L * (.30 - .025 * i + .05 * r()), r: .066 - .004 * i, k: 1.25 })), ...line(JAW.slice(2), 3).map(([u, v], i) => ({ at: [u - .05, v - .06], dir: [.45, -.75, -.50], L: L * .16, r: .045, k: 1.2 }))],
  leaf: (L, r) => [0, 1, 2].flatMap(k => line(JAW, 8).map(([u, v], i) => ({ at: [u - .05 * k + .02, v - .055 * k - .012 * i], dir: [.80 - .05 * i, -.10 - .10 * i - .05 * k, -.55], turn: [[0, 0, -1], .3], L: L * (.20 + .11 * r()), r: .075, flat: .34, belly: 1, side: [.2, 1, .1], leaf: 1 }))),
  slab: L => line(JAW, 5).map((at, i) => ({ at, dir: [.86 - .08 * i, -.10 - .10 * i, -.55], turn: [[.2, 0, 1], .3 - .1 * i], L: L * (.50 - .05 * i), r: .125, flat: .42, k: 1.6, side: [.1, 1, .1], leaf: 1 })),
}
const CHINS = {
  fangs: [{ at: [.085, 6.27], dir: [.10, -.96, .16], L: .24, r: .060, k: 1.3 }],
  spikes: [{ at: [.17, 6.26], dir: [.34, -.90, -.10], turn: [[0, 0, -1], .4], L: .36, r: .062, k: 1.4 }, { at: [.33, 6.29], dir: [.50, -.80, -.30], L: .22, r: .050, k: 1.3 }],
  beard: Array.from({ length: 5 }, (_, i) => ({ at: [.015 + .035 * i, 6.30 - .010 * i], dir: [.03 + .10 * i, -.98, .10 - .03 * i], turn: [[1, 0, 0], .25], L: .46 - .055 * i, r: .020, k: 1.6 })),
  slab: [{ at: [.09, 6.35], dir: [.06, -.92, .35], L: .32, r: .080, flat: .34, belly: 1, side: [1, 0, 0], leaf: 1 }, { at: [.26, 6.34], dir: [.22, -.92, .20], L: .26, r: .072, flat: .34, belly: 1, side: [1, 0, 0], leaf: 1 }, { at: [.42, 6.36], dir: [.34, -.88, .0], L: .20, r: .060, flat: .34, belly: 1, side: [1, 0, 0], leaf: 1 }],
  tuft: [{ at: [.07, 6.40], dir: [.10, -.88, .30], L: .30, r: .070, flat: .7, k: 1.2 }, { at: [.03, 6.30], dir: [.02, -.98, .16], L: .36, r: .060, flat: .7, k: 1.2 }, { at: [.17, 6.32], dir: [.20, -.94, .10], L: .22, r: .050, k: 1.2 }],
}
const BROWS = {
  knobs: r => line([[.20, 7.33], [.34, 7.48], [.48, 7.56], [.62, 7.57]], 5).map(at => ({ at, dir: [.25, .75, .35], L: .055 + .035 * r(), r: .055, k: 3 })),
  spikes: r => line([[.22, 7.36], [.34, 7.49], [.48, 7.57], [.62, 7.57]], 5).map((at, i) => ({ at, dir: [.20 + .12 * i, .86, -.05 - .10 * i], turn: [[1, 0, 0], -.4], L: .11 + .045 * i, r: .040, k: 1.3 })),
  ridge: () => [...line([[.13, 7.34], [.20, 7.55], [.27, 7.72]], 5), ...line([[.27, 7.44], [.38, 7.60], [.48, 7.72]], 4)].map((at, i) => ({ at, dir: [.08, .60, .30], turn: [[1, 0, 0], -.9], L: .13, r: .050, k: 1.4 })),
}
const NOSES = { horn: [{ at: [0, 6.88], dir: [0, .85, .52], turn: [[1, 0, 0], -.6], L: .26, r: .070, k: 1.3 }], ridge: [6.93, 7.03, 7.13, 7.25, 7.40, 7.56].map((v, i) => ({ at: [0, v], dir: [0, .72, .30], turn: [[1, 0, 0], -.9], L: .08 + .02 * i, r: .042, k: 1.3 })) }
/** Ушные и щёчные перепонки: корни лучей и сами лучи */
const EARS = {
  fin: { p: [[.80, 7.42], [.84, 7.24], [.85, 7.06], [.83, 6.88]], d: [[.55, .62, -.50], [.92, .30, -.62], [.98, -.06, -.60], [.70, -.38, -.50]], L: .80 },
  small: { p: [[.80, 7.10], [.80, 6.94], [.77, 6.78], [.70, 6.62]], d: [[.75, .35, -.55], [.92, .06, -.55], [.80, -.30, -.50], [.50, -.55, -.40]], L: .36 },
}
/** Косы: корни на щеке, на челюсти, на затылке и на подбородке */
const LOCKS = {
  cheek: r => [{ at: [.80, 7.06], dir: [.80, .10, -.10], L: 1.10, r: .095, sag: .12, cuffs: [.55] }, { at: [.76, 6.80], dir: [.75, -.20, .10], L: .80, r: .080, sag: .11, cuffs: r() < .6 ? [.45, .6] : [] }],
  back: r => [[.85, 7.62, .72, .30, 1.45], [1.05, 7.45, .70, .05, 1.55], [.95, 7.20, .80, -.15, 1.30], [.60, 7.80, .50, .62, 1.50], [.35, 7.92, .30, .72, 1.55]].map(([u, v, x, y, L], i) => ({ at: [u, v], dir: [x, y, -.55], L: L * (.85 + .3 * r()), r: .100 - .005 * i, sag: .10, cuffs: r() < .45 ? [.35 + .4 * r()] : [] })),
  chin: r => [{ at: [.10, 6.28], dir: [.10, -.90, .25], L: .62, r: .058, sag: .05, cuffs: [.5] }, { at: [.24, 6.29], dir: [.30, -.90, .15], L: .48, r: .050, sag: .05, cuffs: r() < .5 ? [.6] : [] }, { at: [.40, 6.32], dir: [.45, -.85, .05], L: .38, r: .044, sag: .05 }],
  nape: r => [[.75, 7.72, .60, .20], [1.0, 7.50, .65, .0], [1.25, 7.60, .35, .15]].map(([u, v, x, y], i) => ({ at: [u, v], dir: [x, y, -.75], L: 1.45, r: .105, flat: .40, plain: 1, sag: .10, cuffs: r() < .3 ? [.5] : [] })),
}
/** own(сетка, материал) кладёт часть в портрет; hide — кожа, metal — кольца, torso — сросшееся тело */
export function bones(f, d, { own, metal, torso, seed }) {
  const B = d.bones || {}, r = rnd(seed * 43 + 9), K = B.k || 1, put = at => f.at2(...at).p, col = { uCol: d.hornColor || '#5a4a3c', uCol2: d.hornTip || '#2a211c' }, root = { uMean: d.skinColor, uHair: d.skinColor }, small = [], leaves = [], gems = [], both = torso ? (x, y, z) => torso.both(x, y, z) : f
  const sides = at => at[0] ? [1, -1] : [1]
  for (const o of CROWN[B.crown] || []) if (!o.leaf) for (const s of sides(o.at)) { const k = K * (o.big ? 1 : B.minor ?? 1); if (!k) continue; const p = put(o.at), g = { ...o, L: o.L * k, sink: .10 }, snap = o.big && B.broken === s && o.at[0] ? .42 + .2 * r() : undefined, m = horn([0, 0, 0], 1, { path: route(p, g, s, 20), r: o.r * (B.thick || 1), k: o.k, rings: Math.round(o.rings * (B.rings ?? 1)), flat: o.flat, flare: .80, snap }, seed + s)
    own(settle(m, f, o.r), { kind: 12, u: { ...col, ...(o.skin ? { uCol: d.skinColor, uCol2: d.edge === 1 ? d.edgeColor : col.uCol2 } : {}), ...root, uGaze: flip(p, s), uK: [o.r * 5, .62, 0, 0] } }) }
  const thorns = l => { for (const o of l) for (const s of sides(o.at)) (o.leaf ? leaves : small).push(leaf(put(o.at), s, { ...o, sink: .05 })) }
  thorns((CROWN[B.crown] || []).filter(o => o.leaf).map(o => ({ ...o, L: o.L * K })))
  if (B.crown === 'gems') for (const o of line([[.86, 6.72], [.90, 7.0], [.84, 7.30], [.74, 7.55], [.60, 7.70], [.44, 7.68], [.30, 7.60]], 13)) for (const s of [1, -1]) if (r() < .92) { const a = f.at2(o[0] + (r() - .5) * .05, o[1] + (r() - .5) * .05); gems.push(gem(a.p, s, { dir: a.n.map((v, i) => v + [.15, .25, -.35][i] + (r() - .5) * .5), L: (.13 + .11 * r()) * K, r: (.060 + .035 * r()) * K }, r)) }
  if (B.crown === 'quill') for (let k = 0; k < 7; k++) { const n = 6 - (k & 1), sh = (k & 1) * .06; for (const o of line([[sh, 7.50 + .065 * k], [.26 + sh, 7.50 + .062 * k], [.50 + sh, 7.46 + .058 * k], [.70 + sh, 7.36 + .052 * k], [.84 + sh, 7.14 + .045 * k]], n)) { const e = f.at2(...o), z = .10 + .058 * k + .09 * r() * (k / 6); thorns([{ at: o, dir: [o[0] * .75 + e.n[0] * .3, .72 + .1 * r(), -.50 + e.n[2] * .35], turn: [[1, 0, 0], .15], L: z * 1.25 * K, r: .058 + .007 * k, flat: .30, belly: 1, side: [1, 0, 0], leaf: 1 }]) } }
  if (JAWS[B.jaw]) thorns(JAWS[B.jaw](K, r)); if (CHINS[B.chin]) thorns(CHINS[B.chin]); for (const l of [BROWS[B.brow]?.(r), NOSES[B.nose]]) if (l) thorns(l.map(o => ({ ...o, leaf: 1 })))
  if (small.length) own(join(small), { kind: 12, u: { ...col, ...root, uGaze: [9, 9, 9], uK: [1, 1, .30, 0] } })
  if (leaves.length) own(join(leaves), { kind: 12, u: { uCol: d.skinColor, uCol2: d.leafTip || col.uCol2, ...root, uGaze: [9, 9, 9], uK: [1, 1, .45, 0] } })
  if (gems.length) own(join(gems), { kind: 3, u: { uCol: d.gemColor || '#a8301c', uK: [0, 0, .55, 46], uK2: [0, 1, 0, 0] } })
  if (B.crown === 'sail') { // перепончатый гребень от лба до затылка; у обломанного часть лучей короткая
    const end = f.set.arrays.U.at(-1), at = [[0, 7.44], [0, 7.60], [0, 7.76], [0, 7.92], [end, 7.96], [end, 7.72], [end, 7.46], [end, 7.18]], pts = at.map(q => { const p = put(q); return [0, p[1], p[2]] }), dirs = at.map((q, i) => { const n = f.at2(...q).n, h = Math.sin((i + .8) / 8.6 * Math.PI) ** .8 * .58 * K * (B.broken && i % 3 === 2 ? .35 : .94 + .12 * r()), d = unit([0, n[1] + .30, n[2] - .45]); return d.map(v => v * h) })
    own(web(pts, dirs), { kind: 5, u: { uCol: d.finColor || d.skinColor, uCol2: d.markColor, uK: [2, 0, 0, 0] } }); own(join(pts.map((p, i) => leaf(p, 1, { dir: dirs[i], L: Math.hypot(...dirs[i]) * 1.10, r: .038, k: 1.5 }))), { kind: 12, u: { uCol: d.skinColor, uCol2: col.uCol, ...root, uGaze: [9, 9, 9], uK: [1, 1, .3, 0] } }) }
  for (const name of [B.ear].flat()) { const e = EARS[name]; if (!e) continue; for (const s of [1, -1]) { const pts = e.p.map(q => flip(put(q), s)), n = 1 + .1 * r(), dirs = e.d.map(v => flip(v, s).map(x => x * e.L * n)); own(web(pts, dirs), { kind: 5, u: { uCol: d.finColor || d.skinColor, uCol2: d.markColor, uK: [2, 0, 0, 0] } }); own(join(pts.map((p, i) => leaf(flip(p, s), s, { dir: flip(dirs[i], s), L: Math.hypot(...dirs[i]) * 1.08, r: .034, k: 1.5 }))), { kind: 12, u: { uCol: d.skinColor, uCol2: col.uCol, ...root, uGaze: [9, 9, 9], uK: [1, 1, .3, 0] } }) } }
  for (const name of B.locks || []) for (const o of LOCKS[name](r)) for (const s of [1, -1]) { const { m, cuffs } = lock(put(o.at), s, { ...o, L: o.L * (.9 + .2 * r()) }, both, seed + o.at[0] * 99 + s); own(m, { kind: 12, u: { uCol: d.lockColor || d.skinColor, uCol2: d.lockTip || d.markColor, ...root, uGaze: [9, 9, 9], uK: [1, .7, .12, 0] } }); for (const c of cuffs) own(c, metal) }
}
