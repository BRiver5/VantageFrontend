/** Что растёт из драконьей морды: рога, шипы, щиты, кристаллы, перепонки, кожаные косы. Место — точка раскладки (u, v), направление — в осях головы, правая половина зеркалится.
 *  Набор описан в d.bones: { crown, brow, jaw, chin, nose, ear, locks } — имена из таблиц ниже; k — общий размер, broken — на какой стороне обломан большой рог */
import { STRIDE } from './geom.mjs'
import { rnd, ss, tube } from './grow.mjs'
import { join, web } from './bits.mjs'
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l) }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
/** Поворот вокруг оси */
const spin = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), x = cr(k, v), d = dot(k, v) * (1 - c); return v.map((o, i) => o * c + x[i] * s + k[i] * d) }
const flip = (v, s) => [v[0] * s, v[1], v[2]]
/** Путь: выходит из кожи по dir и заворачивает вокруг оси turn = [ось, угол, когда начинает] */
function route(p, o, s, n = 18) { const d0 = unit(o.dir), out = [], [ax, ang, wait = 1] = o.turn || [[1, 0, 0], 0], k = unit(ax); let q = p.map((v, i) => v - d0[i] * (o.sink ?? .08)); for (let i = 0; i <= n; i++) { out.push(flip(q, s)); const d = spin(d0, k, ang * ((i + .5) / n) ** wait); q = q.map((v, c) => v + d[c] * (o.L + (o.sink ?? .08)) / n) } return out }
/** Большие рога: длинные и прилизаны назад, анфас их укорачивает перспектива. from — откуда по черепу идёт валик, at — где рог отрывается от головы, pts — путь дальше от этого места (вбок, вверх, вперёд), r — толщина у корня, k — как быстро сходит, rings — колец.
 *  flat — приплюснут, skin — на сколько корней вверх заходит чешуя, ridge — толщина валика у брови (доля r), rib — кольца начинаются прямо на валике, 1 — да, -1 — колец нет, до кончика чешуя */
const CROWN = {
  fan: [{ from: [.56, 7.42], at: [.88, 7.54], pts: [[.32, .08, -.30], [.66, .16, -.78], [.86, .34, -1.22], [.88, .74, -1.48]], r: .275, k: 1.25, rings: 22, flat: .62, ridge: .5, rib: 1, big: 1 }, { from: [.30, 7.46], at: [.66, 7.78], pts: [[.18, .20, -.32], [.38, .40, -.74], [.48, .72, -1.08], [.42, 1.14, -1.22]], r: .225, k: 1.15, rings: 20, rib: 1 }, { from: [0, 7.62], at: [0, 7.90], pts: [[0, .20, -.26], [0, .46, -.54], [0, .84, -.72]], r: .180, k: 1.1, rings: 14, rib: 1 }, { at: [1.28, 7.74], pts: [[.18, .14, -.34], [.32, .34, -.66], [.34, .68, -.84]], r: .160, k: 1.1, rings: 12 }, { at: [1.10, 7.34], pts: [[.24, .02, -.30], [.40, .14, -.62], [.42, .40, -.84]], r: .150, k: 1.1, rings: 11 }],
  ram: [{ from: [.44, 7.46], at: [.78, 7.72], pts: [[.34, .16, -.20], [.68, .08, -.46], [.88, -.32, -.54], [.86, -.78, -.32], [.72, -1.08, .06], [.66, -1.18, .42]], r: .285, k: 2.4, rings: 34, flat: .80, rib: 1, big: 1 }, { from: [.46, 7.68], at: [.60, 7.86], pts: [[.18, .24, -.28], [.28, .54, -.46], [.22, .92, -.48]], r: .165, k: 1.2, rings: 13, rib: 1 }, { from: [.30, 7.82], at: [.40, 7.94], pts: [[.04, .18, -.24], [.04, .42, -.38]], r: .100, k: 1.2, rings: 7 }, { at: [1.40, 7.74], pts: [[.14, .14, -.32], [.24, .30, -.62], [.26, .54, -.80]], r: .140, k: 1.1, rings: 10 }],
  fold: [{ from: [.40, 7.44], at: [.64, 7.76], pts: [[.26, .10, -.22], [.50, .0, -.40], [.60, -.30, -.44], [.54, -.70, -.28]], r: .320, k: 2.2, rings: 9, ridge: .62, flat: .46, big: 1, skin: 9, rib: -1 }, { from: [.44, 7.56], at: [.74, 7.82], pts: [[.24, .20, -.30], [.36, .48, -.62], [.24, .92, -.86], [.06, 1.32, -.92]], r: .135, k: 1.1, rings: 14 }, { from: [.30, 7.80], at: [.44, 7.94], pts: [[.08, .16, -.32], [.08, .38, -.62], [-.06, .66, -.78]], r: .105, k: 1.2, rings: 9 }],
  tall: [{ from: [.13, 7.36], at: [.44, 7.88], pts: [[.10, .18, -.36], [.22, .46, -.78], [.24, .96, -1.06], [.18, 1.56, -1.16]], r: .250, k: 1.0, rings: 30, ridge: .72, rib: 1, big: 1 }, { from: [.34, 7.42], at: [.74, 7.76], pts: [[.18, .16, -.32], [.42, .46, -.70], [.58, .94, -.92], [.68, 1.48, -1.02]], r: .220, k: 1.0, rings: 28, ridge: .66, rib: 1 }, { from: [.56, 7.40], at: [.96, 7.50], pts: [[.24, .08, -.32], [.48, .26, -.62], [.62, .56, -.78]], r: .130, k: 1.0, rings: 12, rib: 1 }, { at: [1.42, 7.72], pts: [[.10, .14, -.34], [.20, .40, -.62], [.22, .74, -.72]], r: .130, k: 1, rings: 11 }],
  sweep: [{ from: [.18, 7.42], at: [.58, 7.82], pts: [[.18, .16, -.38], [.42, .46, -.84], [.54, .98, -1.06], [.46, 1.50, -.94], [.42, 2.02, -1.10]], r: .370, k: 1.35, rings: 11, ridge: .6, rib: -1, skin: 3.2, big: 1 }, { from: [.66, 7.18], at: [.98, 7.22], pts: [[.26, -.04, -.38], [.48, .06, -.80], [.58, .40, -1.06], [.56, .86, -1.20]], r: .225, k: 1.25, rings: 9, rib: -1, skin: 2.6 }, { from: [.74, 6.94], at: [.98, 6.92], pts: [[.22, -.06, -.34], [.36, -.02, -.68], [.42, .18, -.94]], r: .155, k: 1.4, rings: 6, rib: -1, skin: 2.6 }],
  back: [{ from: [.24, 7.42], at: [.62, 7.80], pts: [[.12, .18, -.46], [.26, .34, -1.00], [.36, .42, -1.54], [.38, .64, -2.00]], r: .230, k: 1.15, rings: 24, rib: 1, big: 1 }, { from: [.56, 7.42], at: [.98, 7.50], pts: [[.24, .06, -.36], [.42, .14, -.80], [.50, .32, -1.16]], r: .160, k: 1.15, rings: 14, rib: 1 }],
  short: [{ from: [.28, 7.44], at: [.66, 7.80], pts: [[.12, .16, -.32], [.22, .34, -.62], [.24, .62, -.78]], r: .185, k: 1.2, rings: 11, rib: 1, big: 1 }, { from: [.56, 7.42], at: [.94, 7.52], pts: [[.20, .06, -.26], [.34, .18, -.50]], r: .130, k: 1.2, rings: 7 }, { at: [1.35, 7.70], pts: [[.12, .10, -.26], [.20, .26, -.48]], r: .115, k: 1.2, rings: 6 }],
  crest: [{ at: [0, 7.50], dir: [0, .90, .34], turn: [[1, 0, 0], -1.0], L: .92, r: .215, flat: .17, belly: 1, side: [1, 0, 0], leaf: 1 }, { at: [0, 7.84], dir: [0, .80, -.10], turn: [[1, 0, 0], -.8], L: .66, r: .175, flat: .19, belly: 1, side: [1, 0, 0], leaf: 1 }, ...[[.24, 7.66, .52, .17], [.40, 7.62, .42, .14], [.56, 7.56, .34, .12], [.36, 7.86, .46, .15]].map(([u, v, L, r]) => ({ at: [u, v], dir: [u * .8, .80, -.15], turn: [[1, 0, 0], -.9], L: L * 1.15, r: r * .85, flat: .22, belly: 1, side: [1, 0, -.3], leaf: 1 })), ...[[.85, 7.80, .42, .15], [1.10, 7.62, .36, .13], [1.35, 7.82, .44, .15], [1.55, 7.56, .38, .14]].map(([u, v, L, r]) => ({ at: [u, v], dir: [.75 * Math.sin((1.9 - u) * 1.6), .62, -.55], turn: [[1, 0, 0], -.7], L, r, flat: .22, belly: 1, side: [1, 0, -.3], leaf: 1 }))],
}
/** Гребень по середине затылка: щитки один за другим от темени до загривка */
const spine = (r, k) => [7.90, 7.74, 7.58, 7.42, 7.25, 7.06, 6.86, 6.64, 6.42].map((v, i) => ({ at: [9, v], dir: [0, .80 - .05 * i, -.55], turn: [[1, 0, 0], -.55], L: k * (.30 - .018 * i) * (.9 + .2 * r()), r: .105 - .005 * i, flat: .26, belly: 1, side: [1, 0, 0], leaf: 1 }))
/** Рог как осевая линия с толщиной: сначала гребнем по черепу, потом наружу. Всё для правой половины, левая — зеркало */
function trunk(o, at, k, thick) {
  const r = o.r * thick * (.55 + .45 * k), A = at(...o.at), way = o.from ? [0, .25, .5, .75, 1].map(t => { const e = at(...[0, 1].map(c => o.from[c] + (o.at[c] - o.from[c]) * t)), g = o.ridge || .36, h = r * (g + (.92 - g) * t ** 1.1); return { p: e.p.map((v, i) => v - e.n[i] * h * (o.ridge ? .30 + .20 * t : .60 - .10 * t)), r: h } }) : [{ p: A.p.map((v, i) => v - A.n[i] * r * .7), r: r * .92 }]
  const w0 = A.p.map((v, i) => v - A.n[i] * r * .35), W = [w0, ...o.pts.map(q => q.map((v, c) => w0[c] + v * k))], P = Array.from({ length: 23 }, (_, i) => { const t = i / 22 * (W.length - 1), n = Math.min(W.length - 2, t | 0), a = t - n, [p0, p1, p2, p3] = [-1, 0, 1, 2].map(d => W[Math.max(0, Math.min(W.length - 1, n + d))]); return p1.map((_, c) => .5 * (2 * p1[c] + (p2[c] - p0[c]) * a + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * a * a + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * a ** 3)) }), m = way.length - 1; let q = [...way.slice(0, m).map(w => w.p), ...P]; const rad = [...way.slice(0, m).map(w => w.r), ...P.map((_, i) => r * Math.max(.02, 1.02 - (i / 22) ** o.k))]
  for (let n = 0; n < 4; n++) q = q.map((p, i) => i && i < q.length - 1 ? p.map((v, c) => v * .5 + (q[i - 1][c] + q[i + 1][c]) * .25) : p)
  const S = [0]; for (let i = 1; i < q.length; i++) S.push(S[i - 1] + Math.hypot(...q[i].map((v, c) => v - q[i - 1][c]))); const n = 130, C = [], R = [], s = [], end = S.at(-1), lift = S[m]; let k0 = 0
  for (let i = 0; i <= n; i++) { const l = end * i / n; while (k0 < q.length - 2 && S[k0 + 1] < l) k0++; const a = (l - S[k0]) / (S[k0 + 1] - S[k0] || 1), [p0, p1, p2, p3] = [-1, 0, 1, 2].map(d => q[Math.max(0, Math.min(q.length - 1, k0 + d))]); C.push(p1.map((_, c) => .5 * (2 * p1[c] + (p2[c] - p0[c]) * a + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * a * a + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * a ** 3))); R.push(rad[k0] * (1 - a) + rad[k0 + 1] * a); s.push(l - lift) }
  const X = [], Y = [], T = []; let x = null; for (let i = 0; i <= n; i++) { const d = unit(C[Math.min(n, i + 1)].map((v, c) => v - C[Math.max(0, i - 1)][c])); x = unit((x || cr(d, i ? d : at(...(o.from || o.at)).n)).map((v, c, a) => v - d[c] * dot(a, d))); X.push(x); Y.push(cr(d, x)); T.push(d) }
  return { o, r, C, R, s, X, Y, T, flat: o.flat || 1, len: end - lift, K: r * .95 + .035, n, Ks: s.map(v => (r * .95 + .035) * (o.ridge ? .26 + .74 * ss(-r * 1.6, r * .3, v) : 1)) }
}
/** Расстояние до рога и направление наружу; дальше near — пропуск */
function away(H, p, near) {
  let b = 1e9, i = 0; for (let k = 0; k <= H.n; k += 5) { const c = H.C[k], d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (d < b) b = d, i = k } if (Math.sqrt(b) > near + H.r + H.len / 30) return null
  for (let k = Math.max(0, i - 4), e = Math.min(H.n, i + 4); k <= e; k++) { const c = H.C[k], d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (d < b) b = d, i = k }
  const c = H.C[i], e = p.map((v, k) => v - c[k]), x = dot(e, H.X[i]), y = dot(e, H.Y[i]), z = dot(e, H.T[i]), l = Math.hypot(x, y / H.flat, i && i < H.n ? 0 : z) || 1e-6; return { d: (l - H.R[i]) * (H.flat < 1 ? H.flat + (1 - H.flat) * Math.abs(x) / l : 1), n: unit(H.X[i].map((v, k) => v * x + H.Y[i][k] * y / H.flat ** 2)), K: H.Ks[i] }
}
/** Плавное слияние двух поверхностей: [расстояние, доля второй] */
const melt = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return [Math.min(a, b) - h * h * k * .25, Math.max(0, Math.min(1, .5 + .5 * (a - b) / k))] }
/** Всё, что растёт, — до того как готова кожа: ей надо знать, где подняться к рогу */
export function plan(B, seed, at) {
  const r = rnd(seed * 43 + 9), K = B.k || 1, big = [], small = [], leaves = [], thorns = l => { for (const o of l) (o.leaf ? leaves : small).push({ ...o, ...at(...o.at) }) }
  for (const o of CROWN[B.crown] || []) if (!o.leaf) { const k = K * (o.big ? 1 : B.minor ?? 1); if (k) big.push(Object.assign(trunk(o, at, k, B.thick || 1), { rings: Math.max(3, Math.round(o.rings * (B.rings ?? 1))), ph: r(), wob: r() * 6, snap: o.big && B.broken ? .42 + .2 * r() : 0 })) }
  thorns((CROWN[B.crown] || []).filter(o => o.leaf).map(o => ({ ...o, L: o.L * K })))
  if (B.crown === 'quill') { for (let k = 0; k < 7; k++) { const n = 6 - (k & 1), sh = (k & 1) * .06; for (const o of line([[sh, 7.50 + .065 * k], [.26 + sh, 7.50 + .062 * k], [.50 + sh, 7.46 + .058 * k], [.70 + sh, 7.36 + .052 * k], [.84 + sh, 7.14 + .045 * k]], n)) { const e = at(...o), z = .10 + .058 * k + .09 * r() * (k / 6); thorns([{ at: o, dir: [o[0] * .75 + e.n[0] * .3, .72 + .1 * r(), -.50 + e.n[2] * .35], turn: [[1, 0, 0], .15], L: z * 1.25 * K, r: .058 + .007 * k, flat: .30, belly: 1, side: [1, 0, 0], leaf: 1 }]) } }
    for (let k = 0; k < 6; k++) for (let i = 0; i < 6 - (k & 1); i++) { const o = [1.02 + .165 * (i + (k & 1) * .5) + .07 * (r() - .5), 7.86 - .17 * k + .03 * i + .13 * (r() - .5)], e = at(...o); thorns([{ at: o, dir: [e.n[0] * .75, .42 - .16 * k + .12 * r(), e.n[2] * .55 - .35], turn: [[1, 0, 0], -.35], L: (.46 - .045 * k) * (.85 + .3 * r()) * K, r: .100 - .005 * k, flat: .28, belly: 1, side: [1, 0, -.2], leaf: 1 }]) } }
  if (B.spine) thorns(spine(r, K))
  if (JAWS[B.jaw]) thorns(JAWS[B.jaw](K, r)); if (CHINS[B.chin]) thorns(CHINS[B.chin]); for (const l of [BROWS[B.brow]?.(r), NOSES[B.nose]]) if (l) thorns(l.map(o => ({ ...o, leaf: 1 })))
  return { big, small, leaves }
}
/** Кожа поднимается к рогам и шипам: вершина идёт наружу, пока не ляжет на общую поверхность. Возвращает поправки нормалей */
export function raise(G, P, N, n, calm, at) {
  const fix = new Float32Array(n * 4)
  const B = P.slice(), up = new Float32Array(n); for (const H of G.big) for (let i = 0; i < n; i++) { const p = [B[i * 3], B[i * 3 + 1], B[i * 3 + 2]]; if (p[1] < 6.7 || !calm(i)) continue; const m = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]; let e = away(H, p, H.K); if (!e || e.d > e.K) continue
    let s = 0, w = 0; const cap = H.r * 1.5; for (let k = 0; k < 9; k++) { const [d, q] = melt(s, e.d, e.K); w = q; if (d > -.002) break; s -= d * .9; if (s >= cap) { s = cap; break } e = away(H, p.map((v, c) => v + m[c] * s), 9) } s *= calm(i); w *= calm(i); if (s <= up[i]) continue
    up[i] = s; for (let c = 0; c < 3; c++) { P[i * 3 + c] = B[i * 3 + c] + m[c] * s; fix[i * 4 + c] = m[c] * (1 - w) + e.n[c] * w } fix[i * 4 + 3] = ss(0, .02, s) }
  // шипы — уже на поднятой коже, иначе валик их накроет
  for (const o of [...G.small, ...G.leaves]) { Object.assign(o, at(...o.at)); const w = o.r * (o.belly ? .85 : 1.05), d = unit(o.dir.map((v, c) => v + o.n[c])), lim = w * 2.7; for (let i = 0; i < n; i++) { const a = P[i * 3] - o.p[0], b = P[i * 3 + 1] - o.p[1], c = P[i * 3 + 2] - o.p[2]; if (Math.abs(a) > lim || Math.abs(b) > lim || Math.abs(c) > lim) continue; const l = Math.hypot(a, b, c), k = ss(lim, w * .5, l) ** 2 * w * .95; if (k) { if (P[i * 3]) P[i * 3] += d[0] * k; P[i * 3 + 1] += d[1] * k; P[i * 3 + 2] += d[2] * k } } }
  return fix
}
/** Сетка рога: кольца сходят на нет к корню, у головы поверхность та же, что у поднятой кожи. vUV — [по кругу, вдоль; больше 1 — слом], vR — [номер кольца, путь от корня и путь рисунка, оба в толщинах корня, у самой кожи 0] */
function tusk(H, s, f, snap) {
  const V = [], I = [], nu = 32, F = H.flat, rib = H.o.rib > 0, i0 = Math.max(0, H.s.findIndex(v => v > (rib ? H.s[0] * .80 : -H.r * .9))), i1 = snap ? H.s.findIndex(v => v > H.len * snap) : H.n, put = (p, N, a) => V.push(p[0] * s, p[1], p[2], N[0] * s, N[1], N[2], ...a), G = f.m.grad
  for (let i = i0; i <= i1; i++) { const l = Math.max(0, H.s[i]), t = l / H.len, l2 = rib ? H.s[i] - H.s[i0] : l, rg = ((t || H.s[i] / H.len) + .012 * Math.sin(t * 23 + H.wob)) * H.rings + H.ph + 40, c = rg - Math.floor(rg), ridge = c < .72 ? c / .72 : 1 - (c - .72) / .28, on = rib ? ss(.2, 1.4, l2 / H.r) : H.o.rib < 0 ? 0 : ss(1.0, 2.4, l / H.r), fade = Math.max(0, 1 - t * 1.05) * on, R = H.R[i] * (1 + (.10 * ridge - .05) * fade), jag = snap ? ss(i1 - 9, i1, i) : 0
    for (let j = 0; j <= nu; j++) { const a = j / nu * 6.28319, x = Math.cos(a), y = Math.sin(a), k = 1 + (.06 * Math.cos(a * 2) + .025 * Math.sin(a * 5 + H.wob)) * on; let N = unit(H.X[i].map((v, c) => v * x * F + H.Y[i][c] * y)), p = H.C[i].map((v, c) => v + (H.X[i][c] * x + H.Y[i][c] * y * F) * R * k + H.T[i][c] * jag * (.06 * Math.sin(a + 1) + .05 * Math.sin(a * 5 + H.wob) - .03)), u = f(...p); if (u < H.Ks[i] && u > -.16) { let q = 0, w = 0; for (let n = 0; n < 4; n++) { const [d, m] = melt(f(...p.map((v, c) => v + N[c] * q)), q, H.Ks[i]); w = m; q -= d } const g = unit(G(...p.map((v, c) => v + N[c] * q))); p = p.map((v, c) => v + N[c] * (q + .012 * ss(.1, .7, l2 / H.r) - .009)); N = unit(N.map((v, c) => v * w + g[c] * (1 - w))) }
      put(p, N, [j / nu, Math.min(.999, t), rg, l / H.r * ss(H.K * .3, H.K * 1.5, u), l2 / H.r * ss(H.Ks[i] * (rib ? .10 : .3), H.Ks[i] * (rib ? .55 : 1.5), u), .86 + .14 * on - .26 * (1 - ridge) * fade]) }
    if (i < i1) for (let j = 0; j < nu; j++) { const b = (i - i0) * (nu + 1) + j; I.push(b, b + 1, b + nu + 1, b + 1, b + nu + 2, b + nu + 1) } }
  if (snap) { const o = V.length / STRIDE, last = (i1 - i0) * (nu + 1), D = H.T[i1], C = H.C[i1], m = 6; for (let k = 0; k <= m; k++) for (let j = 0; j <= nu; j++) { const w = 1 - k / m, q = (last + j) * STRIDE, e = [V[q] * s, V[q + 1], V[q + 2]]; put(C.map((v, c) => v + (e[c] - v) * w + D[c] * (.025 * Math.sin(j * 1.7 + k * 2) - .02) * (1 - w)), unit(D.map((v, c) => v + (e[c] - C[c]) / H.r * .4 * Math.sin(k * 2.1 + j))), [j / nu, 1 + w, 0, 9, 9, .9]) } for (let k = 0; k < m; k++) for (let j = 0; j < nu; j++) { const b = o + k * (nu + 1) + j; I.push(b, b + 1, b + nu + 1, b + 1, b + nu + 2, b + nu + 1) } }
  return { V: new Float32Array(V), idx: new Uint32Array(I) }
}
/** Гладкий щит-лист или шип: приплюснутая трубка с ребром */
function leaf(p, s, o, nu = 12, n = 14) {
  const P = route(p, o, s, n), V = [], I = [], W0 = unit(o.side ? flip(o.side, s) : [0, 1, 0]), fl = o.flat ?? 1
  for (let i = 0; i <= n; i++) { const t = i / n, a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], T = unit(b.map((v, c) => v - a[c])), X = unit(W0.map((v, c) => v - T[c] * dot(W0, T))), Y = cr(T, X), R = o.r * (o.belly ? (1 - t ** 1.7) * (.95 + .32 * Math.sin(Math.min(1, t * 1.6) * Math.PI)) + .01 : Math.max(.02, 1.03 - t ** (o.k || 1.3)))
    for (let j = 0; j <= nu; j++) { const e = j / nu * 6.28319, c = Math.cos(e), q = Math.sin(e), h = fl * (1 + .35 * Math.max(0, q) ** 6), N = unit(X.map((v, k) => v * c * fl + Y[k] * q)); V.push(...P[i].map((v, k) => v + (X[k] * c + Y[k] * q * h) * R), ...(o.n && t < .28 ? unit(N.map((v, k) => v * (.2 + .8 * t / .28) + (k ? 1 : s) * o.n[k] * .8 * (1 - t / .28))) : N), j / nu, t * .999, Math.abs(c), t * o.L / o.r, t * o.L / o.r, .80 + .20 * ss(0, .3, t)); if (i < n && j < nu) { const k = i * (nu + 1) + j; I.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1) } } }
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
  for (let i = 0; i <= n; i++) { const t = i / n, R = o.r * (1 - .55 * t); P.push(q); d = unit(d.map((v, c) => v + (c === 1 ? -(o.sag ?? .10) * 2.2 : c === 0 ? .020 * Math.sin(t * 7 + ph) : .018 * Math.cos(t * 6 + ph)))); let w = q.map((v, c) => v + d[c] * h); if (i > 3) for (let k = 0; k < 3; k++) { const g = skin(...w) - R * .8; if (g >= 0) break; const e = .02, G = unit([skin(w[0] + e, w[1], w[2]) - skin(w[0] - e, w[1], w[2]), skin(w[0], w[1] + e, w[2]) - skin(w[0], w[1] - e, w[2]), skin(w[0], w[1], w[2] + e) - skin(w[0], w[1], w[2] - e)]); w = w.map((v, c) => v - G[c] * g) } d = unit(w.map((v, c) => v - q[c])); q = w }
  // витая: три валика идут винтом
  const M = 15, nu = 24, N = 150, rad = t => o.r * (1.08 - .62 * t) * Math.min(1, (1 - t) * 6 + .05), m = tube(Array.from({ length: M }, (_, i) => P[Math.round(i / (M - 1) * n)]), rad, { nu, n: N, flat: o.flat || .92 })
  for (let i = 0; i < m.V.length / STRIDE; i++) { const k = i * STRIDE, j = i % (nu + 1), t = Math.floor(i / (nu + 1)) / N, w = Math.abs(Math.cos(1.5 * j / nu * 6.28319 + s * t * o.L / o.r * 1.15)) ** .8, h = rad(t) * (w - .6) * .42; for (let c = 0; c < 3; c++) m.V[k + c] += m.V[k + 3 + c] * h; m.V[k + 6] = j / nu; m.V[k + 7] = t; m.V[k + 8] = .28 + .72 * w; m.V[k + 9] = 0; m.V[k + 10] = 1; m.V[k + 11] = .40 + .60 * w }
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
  crest: r => [.05, .13, .22, .31, .40, .48].flatMap((u, i) => [{ at: [u, 7.42 + .072 * i], dir: [.10 + .4 * u, .80, -.22], turn: [[1, 0, 0], -.8], L: .24 + .045 * i + .04 * r(), r: .105, flat: .34, belly: 1, side: [1, 0, -.4] }]),
  ridge: () => [...line([[.13, 7.34], [.20, 7.55], [.27, 7.72]], 5), ...line([[.27, 7.44], [.38, 7.60], [.48, 7.72]], 4)].map((at, i) => ({ at, dir: [.08, .60, .30], turn: [[1, 0, 0], -.9], L: .20, r: .066, k: 1.3 })),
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
  back: r => [[.92, 7.60, .72, .16, 1.40], [1.02, 7.34, .74, .0, 1.35], [.80, 7.80, .55, .40, 1.50], [1.22, 7.72, .55, .10, 1.55], [1.30, 7.40, .55, -.05, 1.35], [1.52, 7.80, .32, .16, 1.60], [1.60, 7.48, .28, .0, 1.45], [1.80, 7.66, .10, .05, 1.55]].map(([u, v, x, y, L], i) => ({ at: [u, v], dir: [x, y, -.40], L: L * (.85 + .3 * r()), r: .100 - .005 * i, sag: .10, cuffs: r() < .45 ? [.35 + .4 * r()] : [] })),
  chin: r => [{ at: [.10, 6.28], dir: [.10, -.90, .25], L: .62, r: .058, sag: .05, cuffs: [.5] }, { at: [.24, 6.29], dir: [.30, -.90, .15], L: .48, r: .050, sag: .05, cuffs: r() < .5 ? [.6] : [] }, { at: [.40, 6.32], dir: [.45, -.85, .05], L: .38, r: .044, sag: .05 }],
  nape: r => [[1.02, 7.40, .62, .0], [1.12, 7.10, .60, -.1], [1.28, 7.52, .42, .05], [1.42, 7.20, .36, -.1], [1.62, 7.46, .20, .05], [1.80, 7.20, .08, -.1]].map(([u, v, x, y], i) => ({ at: [u, v], dir: [x * .6, y - .3, -.45], L: 1.25, r: .095 - .008 * (i % 3), sag: .08 + .05 * r(), cuffs: r() < .3 ? [.5] : [] })),
}
/** own(сетка, материал) кладёт часть в портрет; hide — кожа, metal — кольца, torso — сросшееся тело */
export function bones(f, d, { own, metal, torso, seed, hide }) {
  const B = d.bones || {}, G = f.bones, r = rnd(seed * 43 + 10), K = B.k || 1, put = at => f.at2(...at).p, both = torso ? (x, y, z) => torso.both(x, y, z) : f, sides = at => at[0] && at[0] < 1.89 ? [1, -1] : [1]
  // чешуя с головы заходит на рог: skin — на сколько корней вверх, kind — 0 рог, 1 шип или щиток
  const horn = (skin, kind, tip = d.hornTip || '#2a211c', c = d.hornColor || '#5a4a3c', rib = 0) => ({ kind: 6, u: { ...hide, uHr: [rib, 0, 0, 0], uGaze: c, uBeard: tip, uK: [10, skin, d.scale || 15, kind], uK3: [0, 0, 0, 0] } }), fin = { kind: 5, u: { uCol: d.finColor || d.skinColor, uCol2: d.markColor, uK: [2, 0, 0, 0] } }, ray = horn(9, 1, d.finColor || d.skinColor)
  for (const H of G.big) for (const s of sides(H.o.at)) own(tusk(H, s, f.bare, H.snap && B.broken === s ? H.snap : 0), horn(H.o.skin ?? 1.3, 0, H.o.skin > 5 && d.edge === 1 ? d.edgeColor : undefined, undefined, H.o.rib || 0))
  const row = l => join(l.flatMap(o => sides(o.at).map(s => leaf(o.p, s, { ...o, sink: o.belly ? Math.max(.05, o.r * .75) : .05 }))))
  if (G.small.length) own(row(G.small), horn(.8, 1)); if (G.leaves.length) own(row(G.leaves), horn(9, 1, d.leafTip))
  const gems = []; if (B.crown === 'gems') for (const o of line([[.86, 6.72], [.90, 7.0], [.88, 7.30], [.84, 7.55], [.70, 7.70], [.50, 7.70], [.30, 7.62]], 13)) for (const s of [1, -1]) if (r() < .97) { const a = f.at2(o[0] + (r() - .5) * .05, o[1] + (r() - .5) * .05); gems.push(gem(a.p, s, { dir: a.n.map((v, i) => v + [.15, .25, -.35][i] + (r() - .5) * .5), L: (.13 + .11 * r()) * K, r: (.060 + .035 * r()) * K }, r)) }
  if (gems.length) own(join(gems), { kind: 3, u: { uCol: d.gemColor || '#a8301c', uK: [0, 0, .55, 46], uK2: [0, 1, 0, 0] } })
  if (B.crown === 'sail') { // перепончатый гребень от лба до затылка; у обломанного часть лучей короткая
    const at = [[0, 7.44], [0, 7.60], [0, 7.76], [0, 7.92], [9, 7.94], [9, 7.74], [9, 7.50], [9, 7.24], [9, 6.96]], pts = at.map(q => { const p = put(q); return [0, p[1], p[2]] }), dirs = at.map((q, i) => { const n = f.at2(...q).n, h = Math.sin((i + .8) / 9.6 * Math.PI) ** .8 * .58 * K * (B.broken && i % 3 === 2 ? .35 : .94 + .12 * r()), d = unit([0, n[1] + .30, n[2] - .45]); return d.map(v => v * h) })
    own(web(pts, dirs), fin); own(join(pts.map((p, i) => leaf(p, 1, { dir: dirs[i], L: Math.hypot(...dirs[i]) * 1.10, r: .046, k: 1.5 }))), ray) }
  for (const name of [B.ear].flat()) { const e = EARS[name]; if (!e) continue; for (const s of [1, -1]) { const pts = e.p.map(q => flip(put(q), s)), n = 1 + .1 * r(), dirs = e.d.map(v => flip(v, s).map(x => x * e.L * n)); own(web(pts, dirs), fin); own(join(pts.map((p, i) => leaf(flip(p, s), s, { dir: flip(dirs[i], s), L: Math.hypot(...dirs[i]) * 1.08, r: .042, k: 1.5 }))), ray) } }
  for (const name of B.locks || []) for (const o of LOCKS[name](r)) for (const s of [1, -1]) { const { m, cuffs } = lock(put(o.at), s, { ...o, L: o.L * (.9 + .2 * r()) }, both, seed + o.at[0] * 99 + s); own(m, { kind: 12, u: { uCol: d.lockColor || d.skinColor, uCol2: d.lockTip || d.markColor, uMean: d.skinColor, uHair: d.skinColor, uGaze: [9, 9, 9], uK: [1, .7, .16, 0] } }); for (const c of cuffs) own(c, metal) }
}
