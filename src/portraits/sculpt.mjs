/** Лепка черепов с нуля: объёмы и сечения складываются в поле расстояний, из него вынимается сетка. Человеческой головы здесь нет.
    Ось x — вбок (череп симметричен, x всегда ≥ 0), y — вверх, z — вперёд; единицы и место шеи те же, что у тела */
import { STRIDE } from './geom.mjs'
export const smin = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * .25 }
export const smax = (a, b, k) => -smin(-a, -b, k)
export const ell = (c, r, pitch = 0) => { const cp = Math.cos(pitch), sp = Math.sin(pitch), m = Math.min(...r); return (x, y, z) => { const X = x - c[0], Y0 = y - c[1], Z0 = z - c[2], Y = Y0 * cp - Z0 * sp, Z = Y0 * sp + Z0 * cp, a = Math.sqrt((X / r[0]) ** 2 + (Y / r[1]) ** 2 + (Z / r[2]) ** 2), b = Math.sqrt((X / r[0] ** 2) ** 2 + (Y / r[1] ** 2) ** 2 + (Z / r[2] ** 2) ** 2); return b < 1e-6 ? -m : a * (a - 1) / b } }
/** Трубка с разной толщиной на концах; sx — сплющить поперёк */
export const rod = (a, b, ra, rb, sx = 1) => { const A = [a[0] / sx, a[1], a[2]], d = [b[0] / sx - A[0], b[1] - a[1], b[2] - a[2]], L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; return (x, y, z) => { const X = x / sx - A[0], Y = y - A[1], Z = z - A[2], t = Math.max(0, Math.min(1, (X * d[0] + Y * d[1] + Z * d[2]) / L)); return Math.sqrt((X - d[0] * t) ** 2 + (Y - d[1] * t) ** 2 + (Z - d[2] * t) ** 2) - ra - (rb - ra) * t } }
export const path = (pts, r) => { const s = pts.slice(1).map((p, i) => rod(pts[i], p, Array.isArray(r) ? r[i] : r, Array.isArray(r) ? r[i + 1] : r)); return (x, y, z) => { let d = 9; for (const f of s) d = Math.min(d, f(x, y, z)); return d } }
/** Череп или челюсть сечениями вдоль z: [z, верх, самое широкое место, низ, полуширина, округлость верха, округлость низа] */
export function loft(st, { back = .3, tip = .25 } = {}) {
  const N = 96, z0 = st[0][0], z1 = st[st.length - 1][0], L = Array.from({ length: 6 }, () => new Float64Array(N + 2))
  for (let i = 0; i <= N + 1; i++) { const z = z0 + (z1 - z0) * Math.min(1, i / N); let k = 0; while (k < st.length - 2 && st[k + 1][0] < z) k++; const a = st[Math.max(0, k - 1)], b = st[k], c = st[k + 1], d = st[Math.min(st.length - 1, k + 2)], u = (z - b[0]) / (c[0] - b[0]), H = c[0] - b[0]; for (let q = 0; q < 6; q++) { const v = s => s[q + 1] ?? 2.2, mb = b === a ? (v(c) - v(b)) / H : (v(c) - v(a)) / (c[0] - a[0]), mc = c === d ? (v(c) - v(b)) / H : (v(d) - v(b)) / (d[0] - b[0]), u2 = u * u, u3 = u2 * u; L[q][i] = (2 * u3 - 3 * u2 + 1) * v(b) + (u3 - 2 * u2 + u) * H * mb + (3 * u2 - 2 * u3) * v(c) + (u3 - u2) * H * mc } }
  const at = z => { const c = Math.max(z0, Math.min(z1, z)), i = Math.round((c - z0) / (z1 - z0) * N), e = c > z1 - tip ? (c - z1 + tip) / tip : 0, s = Math.sqrt(Math.max(.0009, 1 - e * e)); return { top: L[1][i] + (L[0][i] - L[1][i]) * s, bot: L[1][i] - (L[1][i] - L[2][i]) * s, w: L[3][i] * s } }
  return Object.assign((x, y, z) => {
    const c = Math.max(z0, Math.min(z1, z)), t = (c - z0) / (z1 - z0) * N, i = Math.floor(t), u = t - i, g = q => L[q][i] + (L[q][i + 1] - L[q][i]) * u, e = c > z1 - tip ? (c - z1 + tip) / tip : c < z0 + back ? (z0 + back - c) / back : 0, s = Math.sqrt(Math.max(.0009, 1 - e * e)), M = g(1), dy = y - M, up = dy > 0, h = Math.max(.01, (up ? g(0) - M : M - g(2)) * s), w = Math.max(.01, g(3) * s), n = up ? g(4) : g(5), a = x / w, b = Math.abs(dy) / h
    const q = n > 1.95 && n < 2.05 ? Math.sqrt(a * a + b * b) : (a ** n + b ** n) ** (1 / n), d = (q - 1) * Math.min(w, h * 1.5), dz = z - c; return dz ? Math.hypot(Math.max(0, d), dz) : d
  }, { at })
}
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l) }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
/** Глаз: шар, веко вокруг него и миндалевидная щель по направлению взгляда */
export function eye({ c, r, dir, w = 1, h = .7, tilt = 0, lid = .15, k = .08, sharp = .5 }) {
  const D = unit(dir), X0 = unit(cr([0, 1, 0], D)), Y0 = cr(D, X0), ct = Math.cos(tilt), st = Math.sin(tilt), X = X0.map((v, i) => v * ct + Y0[i] * st), Y = Y0.map((v, i) => v * ct - X0[i] * st)
  const f = (d, x, y, z) => { const a = x - c[0], b = y - c[1], e = z - c[2], l = Math.sqrt(a * a + b * b + e * e); if (l > r * 2.6 + k) return d; d = smin(d, l - r * (1 + lid), k); const g = a * D[0] + b * D[1] + e * D[2]; if (g > r * .1) { const p = (a * X[0] + b * X[1] + e * X[2]) / g / w, q = (a * Y[0] + b * Y[1] + e * Y[2]) / g / (h * Math.max(.05, 1 - sharp * p * p)); const op = (Math.hypot(p, q) - 1) * Math.min(w, h) * g; d = smax(d, -op, r * .10); d = Math.max(d, -Math.max(l - r, op - r * .22)) } return d }
  return Object.assign(f, { c, r, dir: D })
}
/** Поле → сетка (один узел на ячейку, потом узлы дотягиваются до поверхности) */
export function skin(f, box, h = .036) {
  const [lo, hi] = box, nx = Math.ceil(hi[0] / h) + 2, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, F = new Float32Array(nx * ny * nz).fill(9), X = i => (i - 1.5) * h, Y = j => lo[1] + j * h, Z = k => lo[2] + k * h, id = (i, j, k) => (k * ny + j) * nx + i, S = 4
  // сначала редкая сетка: плотно считаем только рядом с поверхностью
  for (let k = 0; k < nz; k += S) for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) { const v = f(Math.abs(X(i + S / 2)), Y(j + S / 2), Z(k + S / 2)), far = Math.abs(v) > h * S * 1.25; for (let c = k; c < Math.min(nz, k + S); c++) for (let b = j; b < Math.min(ny, j + S); b++) for (let a = i; a < Math.min(nx, i + S); a++) F[id(a, b, c)] = far ? v : f(Math.abs(X(a)), Y(b), Z(c)) }
  const P = [], V = new Int32Array(nx * ny * nz).fill(-1), Q = [], C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let m = 0; const v = C.map(([a, b, c], q) => { const t = F[id(i + a, j + b, k + c)]; if (t < 0) m |= 1 << q; return t }); if (!m || m === 255) continue; let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) if ((m >> a & 1) !== (m >> b & 1)) { const t = v[a] / (v[a] - v[b]); x += C[a][0] + (C[b][0] - C[a][0]) * t; y += C[a][1] + (C[b][1] - C[a][1]) * t; z += C[a][2] + (C[b][2] - C[a][2]) * t; n++ } V[id(i, j, k)] = P.length / 3; P.push(X(i) + x / n * h, Y(j) + y / n * h, Z(k) + z / n * h) }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const o = F[id(i, j, k)] < 0; for (const [ax, n1, n2] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) { if (o === F[id(i + ax[0], j + ax[1], k + ax[2])] < 0) continue; if (i < n1[0] + n2[0]) continue; const q = [V[id(i, j, k)], V[id(i - n1[0], j - n1[1], k - n1[2])], V[id(i - n1[0] - n2[0], j - n1[1] - n2[1], k - n1[2] - n2[2])], V[id(i - n2[0], j - n2[1], k - n2[2])]]; if (q.some(v => v < 0)) continue; o ? Q.push(q[0], q[1], q[2], q[0], q[2], q[3]) : Q.push(q[0], q[2], q[1], q[0], q[3], q[2]) } }
  const G = (x, y, z, e = .008) => { const g = (a, b, c) => f(Math.abs(a), b, c); return [g(x + e, y, z) - g(x - e, y, z), g(x, y + e, z) - g(x, y - e, z), g(x, y, z + e) - g(x, y, z - e)].map(v => v / (2 * e)) }
  for (let i = 0; i < P.length; i += 3) { const g = G(P[i], P[i + 1], P[i + 2]), l = g[0] ** 2 + g[1] ** 2 + g[2] ** 2; if (l > .04) for (let s = 0; s < 2; s++) { const v = f(Math.abs(P[i]), P[i + 1], P[i + 2]); const q = Math.max(-h * .5, Math.min(h * .5, v / Math.sqrt(l))) / Math.sqrt(l); for (let c = 0; c < 3; c++) P[i + c] -= g[c] * q } }
  // правая половина считается вместе с узкой полосой у x = 0, левая — её отражение
  const n = P.length / 3, A = new Float32Array(n * 6), I = new Uint32Array(Q.length * 2); for (let i = 0; i < P.length; i += 3) { if (Math.abs(P[i]) < h * .75) P[i] = 0; for (let c = 0; c < 3; c++) A[i + c] = P[i + c]; A[n * 3 + i] = -P[i]; A[n * 3 + i + 1] = P[i + 1]; A[n * 3 + i + 2] = P[i + 2] }
  for (let t = 0; t < Q.length; t += 3) { I.set([Q[t], Q[t + 1], Q[t + 2], Q[t] + n, Q[t + 2] + n, Q[t + 1] + n], t * 2) }
  const N = new Float32Array(A.length); for (let i = 0; i < n * 3; i += 3) { const g = unit(G(Math.max(A[i], 0), A[i + 1], A[i + 2])); if (A[i] === 0) g[0] = 0; for (let c = 0; c < 3; c++) N[i + c] = N[n * 3 + i + c] = g[c]; N[n * 3 + i] = -g[0] }
  return { P: A, N, idx: I, f, grad: G }
}
/** Точка на поверхности рядом с заданной */
export function snap(m, p) { const s = Math.sign(p[0]) || 1, q = [Math.abs(p[0]), p[1], p[2]]; let g; for (let i = 0; i < 6; i++) { const v = m.f(...q); g = m.grad(...q); const l = g[0] ** 2 + g[1] ** 2 + g[2] ** 2 || 1; for (let c = 0; c < 3; c++) q[c] -= g[c] * v / l * .9 } g = unit(g); return { p: [q[0] * s, q[1], q[2]], n: [g[0] * s, g[1], g[2]] } }
/** Буфер для рисования. paint(x,y,z,n,X,Y,Z) — точка в исходных пропорциях вида, нормаль, настоящая точка → [брюхо, рисунок, тёмное, нос/клюв, крупность чешуи] */
export function toMesh(m, paint) {
  const n = m.P.length / 3, V = new Float32Array(n * STRIDE)
  const half = n / 2; for (let i = 0; i < half; i++) { const p = m.P.subarray(i * 3, i * 3 + 3), q = m.N.subarray(i * 3, i * 3 + 3); let ao = 0, w = 0; for (const e of [.05, .12, .24, .42]) { const d = m.f(Math.abs(p[0] + q[0] * e), p[1] + q[1] * e, p[2] + q[2] * e); ao += Math.max(0, Math.min(1, d / e)) / (1 + e * 2); w += 1 / (1 + e * 2) } const a = Math.abs(p[0]), r = m.f.back ? m.f.back(a, p[1], p[2]) : [a, p[1], p[2]], k = paint(r[0], r[1], r[2], q, a, p[1], p[2]); V.set([...p, ...q, k[3], k[4], k[0], k[1], k[2], .25 + .75 * ao / w], i * STRIDE); const o = (i + half) * STRIDE; V.copyWithin(o, i * STRIDE, (i + 1) * STRIDE); V[o] = -V[o]; V[o + 3] = -V[o + 3] }
  return { V, idx: m.idx }
}
/** Шум для рисунков */
const hs = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s) }
export const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = t => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), m = (a, b, t) => a + (b - a) * t; return m(m(m(hs(i, j, k), hs(i + 1, j, k), u), m(hs(i, j + 1, k), hs(i + 1, j + 1, k), u), v), m(m(hs(i, j, k + 1), hs(i + 1, j, k + 1), u), m(hs(i, j + 1, k + 1), hs(i + 1, j + 1, k + 1), u), v), w) }
export const spots = (x, y, z) => { let b = 9; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) for (let e = -1; e < 2; e++) { const X = i + a, Y = j + c, Z = k + e; b = Math.min(b, Math.hypot(X + .15 + .7 * hs(X, Y, Z) - x, Y + .15 + .7 * hs(Y, Z, X) - y, Z + .15 + .7 * hs(Z, X, Y) - z)) } return b }
