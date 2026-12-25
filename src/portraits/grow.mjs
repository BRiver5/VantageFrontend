/** Общее для волос: корни на коже, форма головы, ленты и трубки. Причёски и бороды — в locks.mjs */
import { STRIDE } from './geom.mjs'
export const rnd = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
export const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l] }, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** Радиус головы по направлению — чтобы пряди не проваливались внутрь */
export function skull(P, A, even, wide = 1) {
  const nu = 72, nv = 48, R = new Float32Array(nu * nv), Q = new Float32Array(nu * nv * 3), C = [0, 0, 0]; let n = 0
  for (let i = 0; i < P.length; i += 3) if (A.pos[i + 1] > 7.0 && Math.abs(A.pos[i]) < .62) { C[0] += P[i]; C[1] += P[i + 1]; C[2] += P[i + 2]; n++ } for (let k = 0; k < 3; k++) C[k] /= n; C[0] = 0; C[2] = .25; const neck = C[1] - .72
  const cell = d => [((Math.atan2(d[0], d[2]) / 6.28319 + .5) * nu), (Math.asin(Math.max(-1, Math.min(1, d[1]))) / Math.PI + .5) * nv]
  const F = A.idx, vi = A.vi
  for (let t = 0; t < F.length; t += 3) { const q = [0, 1, 2].map(k => vi[F[t + k]] * 3); if (q.some(i => A.pos[i + 1] < 6.5)) continue; const ear = q.some(i => Math.abs(A.pos[i]) > .70 && A.pos[i + 1] > 6.7 && A.pos[i + 1] < 7.6 && A.pos[i + 2] < .75 && A.pos[i + 2] > .1); if (ear) continue
    for (const [a, b] of [[1 / 3, 1 / 3], [.1, .1], [.8, .1], [.1, .8], [.45, .45], [.1, .45], [.45, .1]]) { const p = [0, 1, 2].map(k => P[q[0] + k] * (1 - a - b) + P[q[1] + k] * a + P[q[2] + k] * b - C[k]), l = Math.hypot(...p), [u, v] = cell(p.map(x => x / l)), i = Math.min(nv - 1, v | 0) * nu + (u | 0) % nu; if (l > R[i]) { R[i] = l; for (let k = 0; k < 3; k++) Q[i * 3 + k] = A.pos[q[0] + k] * (1 - a - b) + A.pos[q[1] + k] * a + A.pos[q[2] + k] * b } } }
  // even — дыру на месте уха заполнять с обеих сторон разом: иначе левый и правый бок выходят разными
  for (let pass = 0; pass < 14; pass++) { const old = even ? R.slice() : R; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) if (!R[j * nu + i]) { let s = 0, c = 0; const w = [0, 0, 0]; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const jj = j + y; if (jj < 0 || jj >= nv) continue; const e = jj * nu + (i + x + nu) % nu, r = old[e]; if (r) { s += r; c++; for (let k = 0; k < 3; k++) w[k] += Q[e * 3 + k] } } if (c) { R[j * nu + i] = s / c; for (let k = 0; k < 3; k++) Q[(j * nu + i) * 3 + k] = w[k] / c } } }
  const rest = d => { const [u, v] = cell(d), i = Math.floor(u - .5), j = Math.max(0, Math.min(nv - 2, Math.floor(v - .5))), a = u - .5 - i, b = Math.max(0, Math.min(1, v - .5 - j)), g = (x, y, k) => Q[(y * nu + (x + nu) % nu) * 3 + k]; return [0, 1, 2].map(k => (g(i, j, k) * (1 - a) + g(i + 1, j, k) * a) * (1 - b) + (g(i, j + 1, k) * (1 - a) + g(i + 1, j + 1, k) * a) * b) } // где эта точка на исходной голове
  const at = d => { const [u, v] = cell(d), i = Math.floor(u - .5), j = Math.max(0, Math.min(nv - 2, Math.floor(v - .5))), a = u - .5 - i, b = Math.max(0, Math.min(1, v - .5 - j)), g = (x, y) => R[y * nu + (x + nu) % nu]; return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b }
  return { C, neck, at, rest, over(p) { const d = [p[0] - C[0], p[1] - C[1], p[2] - C[2]], l = Math.hypot(...d) || 1; return p[1] < neck ? 1 : l - at(d.map(x => x / l)) }, push(p, h, cling = 0) { const d = [p[0] - C[0], p[1] - C[1], p[2] - C[2]], l = Math.hypot(...d) || 1, u = d.map(x => x / l), r = at(u) + h; if (p[1] < neck) { const x = p[0], z = p[2] - .02, q = Math.hypot(x, z) || 1, R0 = .57 * wide + h * .8 + .55 * ss(5.75, 5.2, p[1] - neck + 6.75); return q < R0 ? [x / q * R0, p[1], .02 + z / q * R0] : p } const t = l < r ? 1 : cling * ss(neck - .1, neck + .5, p[1]), k = l + (r - l) * t; return [C[0] + u[0] * k, C[1] + u[1] * k, C[2] + u[2] * k] } }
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
export const mous = (x, y, z) => z > 1.2 && x < .34 && y > 6.675 - .10 * ss(.2, .34, x) && y < 6.80 - .02 * x && !isLip(x, y, z) ? 1 : 0
export const BEARDS = {
  trim: { area: jaw, len: () => .085, mous: .075, D: .027, W: .020 },
  short: { area: (x, y, z) => jaw(x, y, z), len: x => .16, mous: .13 },
  full: { area: jaw, len: x => .26 + .34 * ss(.55, .05, x), mous: .20 },
  long: { area: jaw, len: x => .32 + 1.25 * ss(.52, .02, x), mous: .36, w: .12 },
  circle: { area: (x, y, z) => under(x, y, z) || (z > 1.15 && x > .27 && x < .36 && y > 6.42 && y < 6.72 ? 1 : 0), len: () => .075, mous: .070, D: .026, W: .020 },
  goatee: { area: under, len: x => .22 + .26 * ss(.25, 0, x), mous: .20 },
  moustache: { area: () => 0, len: () => 0, mous: .16, curl: 1 },
  chops: { area: (x, y, z) => jaw(x, y, z) * (x > .34 ? 1 : 0), len: () => .28, mous: 0 },
}
/** Область волос на черепе: линия роста в исходных координатах */
// от середины лба к виску: небольшая залысина, дальше край спускается к уху, поэтому лоб сужается кверху и не выглядит прямоугольным
export const edge = (x, front = 7.98) => front - .05 + .06 * ss(.05, .36, x) - .05 * ss(.42, .55, x) - .42 * ss(.53, .64, x)
export const hairline = (c, front = 7.98) => { const x = Math.abs(c[0]), y = c[1], z = c[2]; if (y < 6.45) return 0; if (z > .78) return y > edge(x, front) ? 1 : 0; if (x > .60 && y < 7.62 && z > .12) return y > 7.38 ? 1 : 0; return z < .5 || y > 7.35 ? (y > 6.55 + .25 * ss(-.4, .3, z) ? 1 : 0) : 0 }
/** Пламя вместо волос: языки вверх, с колебанием */
export function flame(P, N, A, seed = 1) {
  const r = rnd(seed * 131 + 9), m = poly(), H = skull(P, A), K = 8
  for (const { p, n, r: q } of roots(P, N, A, c => hairline(c), 231, r)) {
    const L = .55 * (.82 + .36 * r()), lay = r(), h = .02 * (.4 + lay * 1.3) + .012, ph = q[0] * 5 + q[2] * 4 + q[1] * 2 + (r() - .5) * .9, pts = [add(p, n, -.01)], nf = [n]
    let d = nrm(add(nrm([q[0] * .5, 1, -.35]), n, .55)), c = pts[0]
    for (let i = 1; i <= K; i++) { const t = i / K; let D = nrm(add(d, [0, 1, 0], .35 * (.35 + t))); D = nrm(add(D, [Math.sin(ph + t * 9) * .35, 0, Math.cos(ph * 1.7 + t * 8) * .35], .8)); c = H.push(add(c, D, L / K), h, 0); d = nrm(add(c, pts[i - 1], -1)); pts.push(c); nf.push(nrm(add(add(c, H.C, -1), [0, .35, 0]))) }
    const u = r() * .82, W = .15 * (.7 + .6 * r()); ribbon(m, pts, t => W * (.25 + .85 * ss(0, .22, t) - .75 * t ** 4), i => nf[i], u, u + .13, .05 + .10 * r(), .965, t => .60 + .18 * lay + .22 * ss(0, .5, t))
  }
  return out(m)
}
/** Рог, клык, трубка: путь и толщина */
export function tube(path, rad, { nu = 14, n = 36, ring = 0, flat = 1 } = {}) {
  const m = poly(), at = t => { const k = t * (path.length - 1), i = Math.min(path.length - 2, Math.floor(k)), u = k - i, a = path[Math.max(0, i - 1)], b = path[i], c = path[i + 1], d = path[Math.min(path.length - 1, i + 2)]; return [0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u)) }
  let X = null; for (let i = 0; i <= n; i++) { const t = i / n, p = at(t), D = nrm(add(at(Math.min(1, t + .01)), at(Math.max(0, t - .01)), -1)); X = nrm(X ? add(X, D, -dot(X, D)) : cross(D, Math.abs(D[1]) > .9 ? [1, 0, 0] : [0, 1, 0])); const Y = cross(D, X), R = rad(t) * (1 + ring * Math.sin(t * 95) * (1 - t)); for (let j = 0; j <= nu; j++) { const a = j / nu * 6.28319, N = nrm(add([X[0] * Math.cos(a), X[1] * Math.cos(a), X[2] * Math.cos(a)], Y, Math.sin(a))); m.V.push(p[0] + (X[0] * Math.cos(a) + Y[0] * Math.sin(a) * flat) * R, p[1] + (X[1] * Math.cos(a) + Y[1] * Math.sin(a) * flat) * R, p[2] + (X[2] * Math.cos(a) + Y[2] * Math.sin(a) * flat) * R, ...N, j / nu, t, ...p, 1 - .35 * ring * 8 * (Math.sin(t * 95) < 0 ? 1 : 0) * (1 - t)); if (i < n && j < nu) { const b = i * (nu + 1) + j; m.I.push(b, b + 1, b + nu + 1, b + 1, b + nu + 2, b + nu + 1) } } } return out(m)
}
