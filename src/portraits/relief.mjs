/** Общее для лиц на сетке «половина головы (u, v)»: орки и драконорождённые. Распаковка, нормали, впадины, точка по раскладке и голова как объём */
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l) }
/** В файле лежат ошибки предсказания по соседям, оси по отдельности: собрать точки обратно */
export function restore(d) {
  const { nu, nv, arrays: A } = d, n = nu * nv
  for (const k in A) if (A[k] instanceof Int16Array) { const q = A[k], m = q.length / n, o = new Int16Array(q.length); for (let c = 0; c < m; c++) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const b = j * nu + i, at = (x, y) => x < 0 || y < 0 ? 0 : o[(y * nu + x) * m + c]; o[b * m + c] = q[c * n + b] + at(i - 1, j) + at(i, j - 1) - at(i - 1, j - 1) } A[k] = o }
  return d
}
/** Нормали сетки; у оси головы — зеркально */
export function grid(P, nu, nv) {
  const N = new Float32Array(P.length)
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = (j * nu + i) * 3, l = i ? o - 3 : o + 3, r = i < nu - 1 ? o + 3 : o - 3, d = j ? o - nu * 3 : o, u = j < nv - 1 ? o + nu * 3 : o, a = [P[r] - (i ? P[l] : -P[l]), P[r + 1] - P[l + 1], P[r + 2] - P[l + 2]], b = [P[u] - P[d], P[u + 1] - P[d + 1], P[u + 2] - P[d + 2]]; let x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; if (!i) x = 0; const L = Math.hypot(x, y, z) || 1; N[o] = x / L; N[o + 1] = y / L; N[o + 2] = z / L }
  return N
}
export const find = (T, x) => { let a = 0, b = T.length - 1; while (b - a > 1) { const m = (a + b) >> 1; T[m] <= x ? a = m : b = m } return [a, Math.max(0, Math.min(1, (x - T[a]) / (T[b] - T[a])))] }
/** Впадины темнее, рёбра светлее: насколько соседи выше или ниже точки */
export function hollows(P, F, nu, nv) {
  const cav = new Float32Array(nu * nv); for (const [d, w] of [[2, .55], [5, .45]]) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = (j * nu + i) * 3, l = Math.abs(i - d), r = Math.min(nu - 1, i + d), a = Math.max(0, j - d), b = Math.min(nv - 1, j + d); let v = 0, L = 0; for (const [q, m] of [[j * nu + l, i - d < 0 ? -1 : 1], [j * nu + r, 1], [a * nu + i, 1], [b * nu + i, 1]]) { const e = [P[q * 3] * m - P[o], P[q * 3 + 1] - P[o + 1], P[q * 3 + 2] - P[o + 2]]; v += e[0] * F[o] + e[1] * F[o + 1] + e[2] * F[o + 2]; L += Math.hypot(...e) } cav[j * nu + i] += v / (L + 1e-4) * w }
  return cav
}
/** Точка и нормаль на лице по раскладке */
export const sampler = (P, N, A, nu) => (u, v) => { const [i, a] = find(A.U, Math.abs(u)), [j, b] = find(A.V, v), o = [j * nu + i, j * nu + i + 1, (j + 1) * nu + i, (j + 1) * nu + i + 1], w = [(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b], g = T => [0, 1, 2].map(c => o.reduce((e, k, m) => e + T[k * 3 + c] * w[m], 0)), p = g(P), n = unit(g(N)); if (u < 0) p[0] = -p[0], n[0] = -n[0]; return { p, n } }
/** Голова как «расстояние до поверхности» для волос, бороды, очков и ушей: дальность по направлению от середины C; vs — линии раскладки по высоте */
export function volume(P, nu, nv, vs, C = [0, 7.05, .05]) {
  const na = 72, ne = 96, R = new Float32Array(na * ne), dir = (x, y, z) => { const l = Math.hypot(x, y, z) || 1e-6; return [Math.atan2(Math.abs(x), z) / Math.PI * (na - 1), (Math.asin(y / l) / Math.PI + .5) * (ne - 1), l] }
  for (let i = 0; i < nu * nv; i++) { const y = P[i * 3 + 1]; if (y < 6.0 && P[i * 3 + 2] < .5) continue; const [a, e, l] = dir(P[i * 3], y - C[1], P[i * 3 + 2] - C[2]), k = Math.round(e) * na + Math.round(a); if (l > R[k]) R[k] = l }
  for (let it = 0; it < 40; it++) { let left = 0; const S = R.slice(); for (let e = 0; e < ne; e++) for (let a = 0; a < na; a++) if (!S[e * na + a]) { let t = 0, m = 0; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const b = e + y, c = a + x; if (b >= 0 && b < ne && c >= 0 && c < na && S[b * na + c]) t += S[b * na + c], m++ } if (m) R[e * na + a] = t / m; else left++ } if (!left) break }
  // шея: радиус по кругу на двух высотах
  const ring = v => { const [j] = find(vs, v), T = new Float32Array(64); let y = 0; for (let k = 0; k < 64; k++) { const a = k / 63 * Math.PI; let b = 9; for (let i = 0; i < nu; i++) { const o = (j * nu + i) * 3, d = Math.abs(Math.atan2(P[o], P[o + 2]) - a); if (d < b) b = d, T[k] = Math.hypot(P[o], P[o + 2]) } } for (let i = 0; i < nu; i++) y += P[(j * nu + i) * 3 + 1] / nu; return { T, y } }, n0 = ring(5.6), n1 = ring(5.85), rad = (o, a) => { const t = a / Math.PI * 63, i = Math.min(62, t | 0); return o.T[i] + (o.T[i + 1] - o.T[i]) * (t - i) }
  const throat = (x, y, z) => { const a = Math.atan2(Math.abs(x), z), t = Math.min(1.2, (y - n0.y) / (n1.y - n0.y)), r0 = rad(n0, a), r1 = rad(n1, a); return Math.hypot(x, z) - (r0 + (r1 - r0) * t) }
  const f = (x, y, z) => { const [a, e, l] = dir(x, y - C[1], z - C[2]), i = Math.min(na - 2, a | 0), j = Math.min(ne - 2, e | 0), u = a - i, v = e - j, r = (R[j * na + i] * (1 - u) + R[j * na + i + 1] * u) * (1 - v) + (R[(j + 1) * na + i] * (1 - u) + R[(j + 1) * na + i + 1] * u) * v, d = (l - r) * .85; return y < 6.3 ? Math.min(d, throat(x, y, z)) : d }
  const grad = (x, y, z, e = .02) => { const g = (a, b, c) => f(Math.abs(a), b, c); return [g(x + e, y, z) - g(x - e, y, z), g(x, y + e, z) - g(x, y - e, z), g(x, y, z + e) - g(x, y, z - e)].map(v => v / (2 * e)) }
  return { f, grad, throat }
}
