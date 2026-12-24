/** Волосы и бороды лентами-прядями: корни на коже, рост по направлению, тяжесть, обход головы */
import { STRIDE } from './geom.mjs'
export const rnd = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
export const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l] }, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

/** Радиус головы по направлению — чтобы пряди не проваливались внутрь */
export function skull(P, A) {
  const nu = 72, nv = 48, R = new Float32Array(nu * nv), C = [0, 0, 0]; let n = 0
  for (let i = 0; i < P.length; i += 3) if (A.pos[i + 1] > 7.0 && Math.abs(A.pos[i]) < .62) { C[0] += P[i]; C[1] += P[i + 1]; C[2] += P[i + 2]; n++ } for (let k = 0; k < 3; k++) C[k] /= n; C[0] = 0; C[2] = .25; const neck = C[1] - .72
  const cell = d => [((Math.atan2(d[0], d[2]) / 6.28319 + .5) * nu), (Math.asin(Math.max(-1, Math.min(1, d[1]))) / Math.PI + .5) * nv]
  const F = A.idx, vi = A.vi
  for (let t = 0; t < F.length; t += 3) { const q = [0, 1, 2].map(k => vi[F[t + k]] * 3); if (q.some(i => A.pos[i + 1] < 6.5)) continue; const ear = q.some(i => Math.abs(A.pos[i]) > .70 && A.pos[i + 1] > 6.7 && A.pos[i + 1] < 7.6 && A.pos[i + 2] < .75 && A.pos[i + 2] > .1); if (ear) continue
    for (const [a, b] of [[1 / 3, 1 / 3], [.1, .1], [.8, .1], [.1, .8], [.45, .45], [.1, .45], [.45, .1]]) { const p = [0, 1, 2].map(k => P[q[0] + k] * (1 - a - b) + P[q[1] + k] * a + P[q[2] + k] * b - C[k]), l = Math.hypot(...p), [u, v] = cell(p.map(x => x / l)), i = Math.min(nv - 1, v | 0) * nu + (u | 0) % nu; R[i] = Math.max(R[i], l) } }
  for (let pass = 0; pass < 14; pass++) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) if (!R[j * nu + i]) { let s = 0, c = 0; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const jj = j + y; if (jj < 0 || jj >= nv) continue; const r = R[jj * nu + (i + x + nu) % nu]; if (r) s += r, c++ } if (c) R[j * nu + i] = s / c }
  const at = d => { const [u, v] = cell(d), i = Math.floor(u - .5), j = Math.max(0, Math.min(nv - 2, Math.floor(v - .5))), a = u - .5 - i, b = Math.max(0, Math.min(1, v - .5 - j)), g = (x, y) => R[y * nu + (x + nu) % nu]; return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b }
  return { C, neck, push(p, h, cling = 0) { const d = [p[0] - C[0], p[1] - C[1], p[2] - C[2]], l = Math.hypot(...d) || 1, u = d.map(x => x / l), r = at(u) + h; if (p[1] < neck) { const x = p[0], z = p[2] - .02, q = Math.hypot(x, z) || 1, R0 = .57 + h * .8 + .55 * ss(5.75, 5.2, p[1] - neck + 6.75); return q < R0 ? [x / q * R0, p[1], .02 + z / q * R0] : p } const t = l < r ? 1 : cling * ss(neck - .1, neck + .5, p[1]), k = l + (r - l) * t; return [C[0] + u[0] * k, C[1] + u[1] * k, C[2] + u[2] * k] } }
}
const poly = () => ({ V: [], I: [] })
const out = m => ({ V: new Float32Array(m.V), idx: m.V.length / STRIDE > 65000 ? new Uint32Array(m.I) : new Uint16Array(m.I) })
/** Лента по точкам: w(t) — ширина, nor(i) — нормаль для света, uv — окно на листе прядей */
export function ribbon(m, pts, w, nor, u0, u1, v0, v1, ao, bow = .22, rest) {
  const base = m.V.length / STRIDE, n = pts.length - 1
  for (let i = 0; i <= n; i++) { const t = i / n, d = nrm(add(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)], -1)), N = nor(i), s = nrm(cross(d, N)), W = w(t) / 2, v = v0 + (v1 - v0) * t, a = ao(t); for (const k of [-1, 0, 1]) { const p = add(add(pts[i], s, k * W), N, k ? -W * bow : 0), q = nrm(add(N, s, k * .22)); m.V.push(...p, ...q, u0 + (u1 - u0) * (k + 1) / 2, v, ...(rest || p), a) } if (i < n) { const b = base + i * 3; m.I.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5) } }
}
/** Корни: равномерно по площади в области, f(rest) → вероятность 0..1 */
export function roots(P, N, A, f, density, r) {
  const F = A.idx, vi = A.vi, o = []; let carry = .5
  for (let t = 0; t < F.length; t += 3) { const q = [0, 1, 2].map(k => vi[F[t + k]] * 3), v = q.map(i => f([A.pos[i], A.pos[i + 1], A.pos[i + 2]])), k = Math.max(...v, f([0, 1, 2].map(k => (A.pos[q[0] + k] + A.pos[q[1] + k] + A.pos[q[2] + k]) / 3))); if (k <= 0) continue
    const e = [0, 1, 2].map(i => P[q[1] + i] - P[q[0] + i]), g = [0, 1, 2].map(i => P[q[2] + i] - P[q[0] + i]), area = Math.hypot(...cross(e, g)) / 2; carry += area * density * k
    while (carry >= 1) { carry--; let a = r(), b = r(); if (a + b > 1) a = 1 - a, b = 1 - b; const L = X => [0, 1, 2].map(i => X[q[0] + i] * (1 - a - b) + X[q[1] + i] * a + X[q[2] + i] * b); const at = L(A.pos); if (f(at) >= k * (k < 1 ? r() : .5)) o.push({ p: L(P), n: nrm(L(N)), r: at }) /* край области — по самой точке, а не по треугольнику */ } }
  return o
}
/** Борода. Области — в координатах исходной головы */
const LIP = 6.585, isLip = (x, y, z) => z > 1.22 && x < .315 && y > 6.455 && y < 6.70 - .03 * ss(.1, .3, x)
const cheekTop = x => 6.52 + .36 * ss(.36, .66, x) + .30 * ss(.665, .70, x)
const jaw = (x, y, z) => { const top = cheekTop(x); return y < top && y > 6.02 + .18 * ss(.7, 1.2, z) - .10 * ss(.7, .3, z) && z > .30 && !(y > 6.60 && z < .82) && x < .72 && !isLip(x, y, z) ? 1 : 0 }
const under = (x, y, z) => x < .30 && y < 6.47 && y > 6.05 && z > 1.05 ? 1 : 0
const mous = (x, y, z) => z > 1.2 && x < .34 && y > 6.675 - .10 * ss(.2, .34, x) && y < 6.80 - .02 * x && !isLip(x, y, z) ? 1 : 0
export const BEARDS = {
  short: { area: (x, y, z) => jaw(x, y, z), len: x => .16, mous: .13 },
  full: { area: jaw, len: x => .26 + .34 * ss(.55, .05, x), mous: .20 },
  long: { area: jaw, len: x => .32 + 1.25 * ss(.52, .02, x), mous: .36, w: .12 },
  goatee: { area: under, len: x => .22 + .26 * ss(.25, 0, x), mous: .20 },
  moustache: { area: () => 0, len: () => 0, mous: .16, curl: 1 },
  chops: { area: (x, y, z) => jaw(x, y, z) * (x > .34 ? 1 : 0), len: () => .28, mous: 0 },
}
export function beard(P, N, A, kind, seed = 1) {
  const B = BEARDS[kind], r = rnd(seed * 77 + 5), m = poly(), S = B.len(0) > .8
  for (const { p, n, r: q } of roots(P, N, A, c => B.area(Math.abs(c[0]), c[1], c[2]), S ? 800 : 1050, r)) {
    const x = Math.abs(q[0]), top = cheekTop(x), L = B.len(x) * (.75 + .5 * r()) * (.22 + .78 * ss(0, .34, top - q[1])), sd = Math.sign(q[0]), lay = r()
    // вниз и от лица, к подбородку сходится клином
    let d = nrm([n[0] * .34 + sd * .03, -.85 + n[1] * .1, n[2] * .40 + .08]), c = add(p, n, -.012); const pts = [c], k = 6
    for (let i = 1; i <= k; i++) { const t = i / k; d = nrm(add(d, [-q[0] * .55 * Math.min(1, L) * t + (r() - .5) * .16, -.42 * Math.min(1.4, L * 1.6 + .35), (S ? .10 - .22 * t : -.10) + (r() - .5) * .10], .8)); c = add(c, d, L / k); pts.push(c) }
    const u = r() * .84, W = (B.w || .085) * (.7 + .6 * r()), N0 = nrm(add(n, [0, .15, .35])); ribbon(m, pts, t => W * (.35 + 1.1 * ss(0, .3, t) - 1.15 * t * t * t), i => nrm(mix(N0, [pts[i][0] * .8, .1, 1], .35)), u, u + .12, .16 + .1 * r(), .965, t => .66 + .20 * lay + .14 * t)
  }
  if (B.mous) for (const { p, n, r: q } of roots(P, N, A, c => mous(Math.abs(c[0]), c[1], c[2]), 2600, r)) {
    const x = Math.abs(q[0]), s = Math.sign(q[0]) || 1, L = B.mous * .82 * (.55 + .8 * ss(.02, .25, x)) * (.8 + .4 * r()); let d = nrm([s * (.55 + .9 * x), -.62, .42]), c = add(p, n, -.008); const pts = [c]
    for (let i = 1; i <= 5; i++) { d = nrm(add(d, B.curl ? [s * .16, -.42 + i * .17, -.26] : [s * .10, -.30, -.20], .8)); c = add(c, d, L / 5); pts.push(c) }
    const u = r() * .86, W = .052 * (.7 + .6 * r()); ribbon(m, pts, t => W * (.8 + .4 * t - 1.0 * t * t * t), () => nrm(add(n, [0, .1, .5])), u, u + .08, .2, .965, t => .62 + .38 * r())
  }
  return out(m)
}
/** Область волос на черепе: линия роста в исходных координатах */
const edge = (x, front) => front - .16 * ss(.25, .62, x) - .34 * ss(.56, .70, x) + .10 * ss(.10, .42, x) * ss(.7, .42, x)
export const hairline = (c, front = 7.98) => { const x = Math.abs(c[0]), y = c[1], z = c[2]; if (y < 6.45) return 0; if (z > .78) return y > edge(x, front) ? 1 : 0; if (x > .60 && y < 7.62 && z > .12) return z > .62 ? (y > 7.36 ? 1 : 0) : y > 7.52 ? 1 : 0; return z < .5 || y > 7.35 ? (y > 6.55 + .25 * ss(-.4, .3, z) ? 1 : 0) : 0 }
/** Причёски лентами. comb — куда зачёсано, grav — тяжесть, len — длина по месту */
export const STYLES = {
  fire: { n: 420, len: q => .55, comb: q => [q[0] * .5, 1, -.35], grav: -.35, lift: .02, w: .15, wave: .35, cling: 0 },
  slick: { open: .06, n: 560, area: c => c[1] > 7.02 || c[2] > .3 ? 1 : 0, len: q => .55 + .55 * ss(7.2, 8.0, q[1]), comb: q => [q[0] * .25, .05, -1], grav: .10, lift: .02, w: .15, cling: .9, vol: .03 },
  loose: { open: .08, n: 430, len: q => 2.0 + .3 * (q[2] < 0 ? 1 : 0), comb: q => [Math.sign(q[0] + .06) * (1.0 - .3 * Math.abs(q[0])), .0, -.42], grav: .62, lift: .03, w: .17, wave: .10, cling: .8, vol: .05 },
  shoulder: { open: .08, n: 480, len: () => 1.45, comb: q => [Math.sign(q[0] - .16) * 1.0, .0, -.30], grav: .66, lift: .03, w: .16, wave: .05, cling: .85, vol: .05 },
  mane: { open: .08, n: 460, len: () => 1.5, comb: q => [q[0] * .9, .15, -.75], grav: .42, lift: .05, w: .20, wave: .28, cling: .5, vol: .10 },
  crop: { n: 950, len: q => .26 + .16 * ss(7.7, 8.2, q[1]), comb: q => [q[0] * .3 + .35, -.1, q[2] > .3 ? .5 : -.2], grav: .22, lift: .012, w: .13, cling: .8, vol: .02 },
  messy: { n: 640, len: q => .40 + .25 * ss(7.6, 8.2, q[1]), comb: q => [q[0] * .9 + .3, .10, q[2] > .4 ? .5 : -.3], grav: .26, lift: .03, w: .14, wave: .45, cling: .45, vol: .06 },
  mohawk: { cling: 0, n: 900, area: c => Math.abs(c[0]) < .20 ? 1 : 0, len: q => .75, comb: q => [q[0] * .3, 1, -.45], grav: .02, lift: 0, w: .12 },
  topknot: { n: 560, area: c => c[1] > 7.72 ? 1 : 0, len: () => .85, knot: [0, 8.45, -.55], comb: () => [0, .4, -1], grav: 0, lift: .03, w: .18 },
  tonsure: { n: 800, area: c => (Math.hypot(c[0], c[2] - .05) > .62 || c[1] < 8.0) && c[1] < 8.12 ? 1 : 0, len: () => .42, comb: q => [q[0] * .5, -.6, q[2] * .6], grav: .5, lift: .03, w: .11, cling: .6 },
  fringe: { n: 760, area: c => c[1] < 7.95 && (c[2] < .75) ? 1 : 0, len: () => .40, comb: q => [q[0] * .5, -.5, q[2] * .3 - .3], grav: .5, lift: .03, w: .15 },
  curly: { open: .12, n: 1000, area: c => c[1] > 6.85 ? 1 : 0, len: q => .22 + .46 * ss(7.1, 8.0, q[1]), comb: q => [q[0] * .9 + .1, .15, q[2] > .4 ? .3 : -.3], grav: .26, lift: .04, w: .095, wave: .95, cling: .5, vol: .09 },
  waves: { open: .08, n: 300, len: () => 1.85, comb: q => [Math.sign(q[0] + .05) * 1, .0, -.32], grav: .62, lift: .04, w: .18, wave: .36, cling: .7, vol: .08 },
  curls: { open: .14, n: 330, len: q => .55 + .3 * ss(7.6, 8.2, q[1]), comb: q => [q[0] * .9, .2, .15], grav: .30, lift: .04, w: .15, coil: .085, cling: .5, vol: .06 },
  longcurls: { open: .10, n: 260, len: () => 1.8, comb: q => [Math.sign(q[0] + .05) * 1, .05, -.25], grav: .60, lift: .04, w: .18, coil: .075, cling: .7, vol: .07 },
}
export function hair(P, N, A, kind, seed = 1, front) {
  const S = STYLES[kind], r = rnd(seed * 131 + 9), m = poly(), H = skull(P, A), K = S.coil ? (S.len([0, 8, 0]) > 1 ? 24 : 14) : S.len([0, 8, 0]) > 1 ? 14 : 8
  for (const { p, n, r: q } of roots(P, N, A, c => hairline(c, front) * (S.area ? S.area(c) : 1), S.n * .55, r)) {
    const L = S.len(q) * (.82 + .36 * r()), lay = r(), h = S.lift * (.4 + lay * 1.3) + .012; let d = nrm(add(nrm(S.comb(q)), n, .55)), c = add(p, n, -.01); const pts = [c], ph = q[0] * 5 + q[2] * 4 + q[1] * 2 + (r() - .5) * .9, wv = (S.wave || 0)
    const nf = [n]
    for (let i = 1; i <= K; i++) { const t = i / K; let D = d
      if (S.knot) { const k = add(S.knot, c, -1); D = nrm(mix(d, nrm(k), Math.min(1, t * 1.6))) } else D = nrm(add(d, [0, -1, 0], S.grav * (.35 + t) + .9 * ss(.1, -.45, c[2]) * (S.cling >= .9 ? 1 : 0) + (S.grav > .08 ? 1.2 * ss(H.neck + .55, H.neck - .1, c[1]) : 0)))
      const fx = Math.abs(c[0]); if (!S.knot && L > .6 && c[2] > .55 && fx < .74 && c[1] < H.C[1] + .62) D = nrm(add(D, [(Math.sign(c[0]) || 1) * 1.3, -.2, -.75], ss(.78, .55, fx) + .15))
      if (wv) D = nrm(add(D, [Math.sin(ph + t * 9) * wv, 0, Math.cos(ph * 1.7 + t * 8) * wv], .8))
      c = add(c, D, L / K); c = H.push(c, h + (S.coil ? .05 : 0) + (S.vol || 0) * ss(0, .4, t), S.cling ?? .55); d = nrm(add(c, pts[i - 1], -1)); pts.push(c); nf.push(nrm(add(add(c, H.C, -1), [0, .35, 0]))) }
    if (S.coil) for (let i = 1; i <= K; i++) { const a = ph + i * 1.25; pts[i] = add(pts[i], [Math.cos(a), Math.sin(a) * .6, Math.sin(a)], S.coil * Math.min(1, i / 3)) }
    // одинокая прядь поперёк лба выглядит ошибкой: у зачёсанных причёсок таких нет
    const u = r() * .82, W = S.w * (.7 + .6 * r()); if (S.open && pts.some(c => { const x = Math.abs(c[0]); return x < .52 && c[2] - p[2] + q[2] > .72 && c[1] - p[1] + q[1] < edge(x, front || 7.98) - S.open })) continue; ribbon(m, pts, t => W * (.25 + .85 * ss(0, .22, t) - .75 * t ** 4), i => nf[i], u, u + .13, .05 + .10 * r(), .965, t => .60 + .18 * lay + .22 * ss(0, .5, t))
  }
  if (S.knot) tuft(m, add(S.knot, [0, .02, -.05]), .26, r)
  return out(m)
}
function tuft(m, c, R, r) { for (let i = 0; i < 46; i++) { const a = i * 2.4, b = Math.acos(1 - 2 * (i + .5) / 46), q = [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)], tan = nrm(cross(q, [.3, 1, .2])), pts = [], u = r() * .85; for (let k = 0; k <= 5; k++) { const e = (k / 5 - .5) * 1.7; pts.push(add(c, nrm(add(q, tan, Math.tan(e) * .8)), R * (1 + .05 * r()))) } ribbon(m, pts, () => .16, k => nrm(add(pts[k], c, -1)), u, u + .12, .2, .8, () => .7 + .3 * r(), .1) } }
/** Коса: три жгута, обвивающих путь */
export function braid(path, w, seed = 1) {
  const m = poly(), r = rnd(seed), n = 44, at = t => { const k = t * (path.length - 1), i = Math.min(path.length - 2, Math.floor(k)), u = k - i, a = path[Math.max(0, i - 1)], b = path[i], c = path[i + 1], d = path[Math.min(path.length - 1, i + 2)]; return [0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u)) }
  const len = path.slice(1).reduce((s, p, i) => s + Math.hypot(...add(p, path[i], -1)), 0), turns = len / w / 1.9
  for (let s = 0; s < 3; s++) { const c = []; for (let i = 0; i <= n; i++) { const t = i / n, p = at(t), D = nrm(add(at(Math.min(1, t + .02)), at(Math.max(0, t - .02)), -1)), X = nrm(cross(D, [0, .1, 1])), Y = cross(X, D), a = t * turns * 6.283 + s * 2.094, k = w * (1 - .35 * t); c.push({ p: add(add(p, X, Math.sin(a) * k * .50), Y, Math.sin(2 * a) * k * .24), X, Y, k }) }
    const base = m.V.length / STRIDE, nu = 8, u0 = r() * .7; for (let i = 0; i <= n; i++) for (let j = 0; j <= nu; j++) { const a = j / nu * 6.283, q = c[i], N = nrm(add([q.X[0] * Math.cos(a), q.X[1] * Math.cos(a), q.X[2] * Math.cos(a)], q.Y, Math.sin(a))); m.V.push(...add(q.p, N, q.k * .34), ...N, u0 + j / nu * .25, .1 + (i / n * turns * .9) % .7, ...q.p, .6 + .4 * Math.max(0, Math.sin(a))); if (i < n && j < nu) { const b = base + i * (nu + 1) + j; m.I.push(b, b + nu + 1, b + 1, b + 1, b + nu + 1, b + nu + 2) } } }
  const e = at(1); tuftDown(m, e, w, r); return out(m)
}
function tuftDown(m, e, w, r) { for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28, d = [Math.cos(a) * w * .35, 0, Math.sin(a) * w * .35], u = r() * .85; ribbon(m, [add(e, d), add(e, [d[0] * 1.5, -.12, d[2] * 1.5]), add(e, [d[0], -.30, d[2]])], t => w * .8 * (1 - t * .7), () => nrm([d[0], .1, d[2] + .02]), u, u + .1, .5, .97, () => .8) } }
/** Рог, клык, трубка: путь и толщина */
export function tube(path, rad, { nu = 14, n = 36, ring = 0, flat = 1 } = {}) {
  const m = poly(), at = t => { const k = t * (path.length - 1), i = Math.min(path.length - 2, Math.floor(k)), u = k - i, a = path[Math.max(0, i - 1)], b = path[i], c = path[i + 1], d = path[Math.min(path.length - 1, i + 2)]; return [0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u)) }
  let X = null; for (let i = 0; i <= n; i++) { const t = i / n, p = at(t), D = nrm(add(at(Math.min(1, t + .01)), at(Math.max(0, t - .01)), -1)); X = nrm(X ? add(X, D, -dot(X, D)) : cross(D, Math.abs(D[1]) > .9 ? [1, 0, 0] : [0, 1, 0])); const Y = cross(D, X), R = rad(t) * (1 + ring * Math.sin(t * 95) * (1 - t)); for (let j = 0; j <= nu; j++) { const a = j / nu * 6.28319, N = nrm(add([X[0] * Math.cos(a), X[1] * Math.cos(a), X[2] * Math.cos(a)], Y, Math.sin(a))); m.V.push(p[0] + (X[0] * Math.cos(a) + Y[0] * Math.sin(a) * flat) * R, p[1] + (X[1] * Math.cos(a) + Y[1] * Math.sin(a) * flat) * R, p[2] + (X[2] * Math.cos(a) + Y[2] * Math.sin(a) * flat) * R, ...N, j / nu, t, ...p, 1 - .35 * ring * 8 * (Math.sin(t * 95) < 0 ? 1 : 0) * (1 - t)); if (i < n && j < nu) { const b = i * (nu + 1) + j; m.I.push(b, b + 1, b + nu + 1, b + 1, b + nu + 2, b + nu + 1) } } } return out(m)
}
