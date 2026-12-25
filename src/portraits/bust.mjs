/** Торс, сросшийся с лепной головой. Тело от человеческой сетки (уже ссутуленное) сглаживается и мельчится, потом голова и тело садятся на одну поверхность:
 *  плавное объединение головы, туловища и мышц. На стыке обе сетки совпадают вместе с нормалями, поэтому шва нет */
import { ss } from './grow.mjs'
import { STRIDE } from './geom.mjs'
const C = [0, 4.9, -.25], NA = 200, NE = 220, hyp = Math.hypot
/** Плавное объединение: k — ширина перехода */
const melt = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * .25 }
/** Мышцы и кости у ворота: [угол от лица, высота], толщина в начале и в конце, насколько утоплены (доля толщины), мягкость слияния. На поверхность садятся сами */
const CORDS = [
  { p: [[1.62, 6.50], [1.18, 6.12], [.72, 5.74], [.26, 5.36], [.14, 5.22]], r: [.13, .055], in: [.45, .55], k: .09, neck: 1 }, // от уха к ярёмной ямке
  { p: [[1.70, 6.30], [1.36, 5.96], [1.05, 5.66], [.86, 5.48]], r: [.10, .05], in: [.8, 1.0], k: .12, neck: 1 }, // второй пучок, к ключице
  { p: [[.16, 5.10], [.48, 5.13], [.76, 5.24], [.98, 5.40], [1.16, 5.60], [1.3, 5.8]], r: [.065, .035], in: [.5, 2.2], k: .12 }, // ключица
]
const near = (l, x, y, z) => { let b = 9, t = 0; for (let i = 0; i < l.length - 1; i++) { const a = l[i], e = l[i + 1], ux = e[0] - a[0], uy = e[1] - a[1], uz = e[2] - a[2], q = Math.max(0, Math.min(1, ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / (ux * ux + uy * uy + uz * uz))), d = hyp(x - a[0] - ux * q, y - a[1] - uy * q, z - a[2] - uz * q); if (d < b) b = d, t = (i + q) / (l.length - 1) } return [b, t] }
/** Мелкая гладкая сетка тела: каждый треугольник на 16, потом сглаживание */
function fine(P, A) {
  const rest = Array.from(A.pos), pos = Array.from(P), id = new Map(), out = new Map(), at = i => { let k = out.get(i); if (k == null) out.set(i, k = out.size); return k }
  let F = []; for (let i = 0; i < A.idx.length; i += 3) { const t = [0, 1, 2].map(k => A.vi[A.idx[i + k]]); if (t.every(v => rest[v * 3 + 1] < 5.95 && rest[v * 3 + 1] > 2.6)) F.push(t) }
  const mid = (a, b) => { const k = a < b ? a * 2e5 + b : b * 2e5 + a; let i = id.get(k); if (i == null) { i = pos.length / 3; id.set(k, i); for (let c = 0; c < 3; c++) { pos.push((pos[a * 3 + c] + pos[b * 3 + c]) / 2); rest.push((rest[a * 3 + c] + rest[b * 3 + c]) / 2) } } return i }
  for (let n = 0; n < 2; n++) F = F.flatMap(([a, b, c]) => { const x = mid(a, b), y = mid(b, c), z = mid(c, a); return [[a, x, z], [x, b, y], [z, y, c], [x, y, z]] })
  const idx = new Uint32Array(F.length * 3); F.forEach((t, i) => t.forEach((v, k) => { idx[i * 3 + k] = at(v) })); const n = out.size, Q = new Float32Array(n * 3), R = new Float32Array(n * 3); for (const [v, k] of out) for (let c = 0; c < 3; c++) Q[k * 3 + c] = pos[v * 3 + c], R[k * 3 + c] = rest[v * 3 + c]
  // край сетки (рёбра с одним треугольником) при сглаживании стоит на месте
  const E = new Map(); for (let i = 0; i < idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = idx[i + k], b = idx[i + (k + 1) % 3], e = a < b ? a * 2e5 + b : b * 2e5 + a; E.set(e, (E.get(e) || 0) + 1) } const S = new Float32Array(n * 3), W = new Float32Array(n), hold = new Uint8Array(n); for (const [e, c] of E) if (c === 1) hold[Math.floor(e / 2e5)] = hold[e % 2e5] = 1
  const ea = new Uint32Array(E.size), eb = new Uint32Array(E.size); let m = 0; for (const e of E.keys()) ea[m] = Math.floor(e / 2e5), eb[m++] = e % 2e5
  for (let s = 0; s < 10; s++) { S.fill(0); W.fill(0); for (let i = 0; i < m; i++) { const a = ea[i], b = eb[i]; W[a]++; W[b]++; for (let c = 0; c < 3; c++) S[a * 3 + c] += Q[b * 3 + c], S[b * 3 + c] += Q[a * 3 + c] } const l = s % 2 ? -.52 : .55; for (let i = 0; i < n; i++) if (!hold[i]) for (let c = 0; c < 3; c++) Q[i * 3 + c] += (S[i * 3 + c] / W[i] - Q[i * 3 + c]) * l }
  return { Q, R, idx }
}
const cell = (x, y, z) => { const l = hyp(x, y, z) || 1e-6; return [Math.atan2(Math.abs(x), z) / Math.PI * (NA - 1), (Math.asin(y / l) / Math.PI + .5) * (NE - 1), l] }
/** Дальность до тела по направлениям от середины груди */
function map(Q, idx, R) {
  const D = new Float32Array(NA * NE), T = new Float32Array(NA * NE * 3), put = (x, y, z, r) => { const [a, e, l] = cell(x - C[0], y - C[1], z - C[2]), i = Math.round(e) * NA + Math.round(a); if (l > D[i]) D[i] = l, T[i * 3] = Math.abs(R[r]), T[i * 3 + 1] = R[r + 1], T[i * 3 + 2] = R[r + 2] }
  for (let t = 0; t < idx.length; t += 3) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3; for (const [u, v] of [[0, 0], [.5, 0], [0, .5], [.5, .5], [.33, .33]]) { const w = 1 - u - v; put(Q[a] * w + Q[b] * u + Q[c] * v, Q[a + 1] * w + Q[b + 1] * u + Q[c + 1] * v, Q[a + 2] * w + Q[b + 2] * u + Q[c + 2] * v, u > .4 ? b : v > .4 ? c : a) } }
  for (let it = 0, left = 1; it < 60 && left; it++) { left = 0; const S = D.slice(); for (let e = 0; e < NE; e++) for (let a = 0; a < NA; a++) if (!S[e * NA + a]) { let t = 0, m = 0; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const f = e + y, g = a + x; if (f >= 0 && f < NE && g >= 0 && g < NA && S[f * NA + g]) t += S[f * NA + g], m++ } if (m) { D[e * NA + a] = t / m; const i = e * NA + a, k = a && S[i - 1] ? i - 1 : a < NA - 1 && S[i + 1] ? i + 1 : e && S[i - NA] ? i - NA : i + NA; for (let c = 0; c < 3; c++) T[i * 3 + c] = T[k * 3 + c] } else left = 1 } }
  for (let it = 0; it < 3; it++) { const S = D.slice(); for (let e = 1; e < NE - 1; e++) for (let a = 0; a < NA; a++) { const l = a ? a - 1 : 1, r = a < NA - 1 ? a + 1 : NA - 2; D[e * NA + a] = S[e * NA + a] * .4 + (S[e * NA + l] + S[e * NA + r] + S[(e - 1) * NA + a] + S[(e + 1) * NA + a]) * .15 } }
  for (let it = 0; it < 4; it++) { const S = T.slice(), k = NA * 3; for (let e = 1; e < NE - 1; e++) for (let a = 1; a < NA - 1; a++) for (let c = 0; c < 3; c++) { const i = (e * NA + a) * 3 + c; T[i] = S[i] * .2 + (S[i - 3] + S[i + 3] + S[i - k] + S[i + k]) * .2 } } // край под одеждой ровный
  return { D, T }
}
/** P — вершины тела, f — «расстояние» до головы, hidden(x, y, z) — насколько точка исходного тела скрыта одеждой, strong — сила мышц */
export function bust(P, A, f, hidden, strong = 1) {
  const { Q, R, idx } = fine(P, A), { D, T } = map(Q, idx, R)
  const torso = (x, y, z) => { const [a, e, l] = cell(x - C[0], y - C[1], z - C[2]), i = Math.min(NA - 2, a | 0), j = Math.min(NE - 2, e | 0), u = a - i, v = e - j, k = j * NA + i; return (l - ((D[k] * (1 - u) + D[k + 1] * u) * (1 - v) + (D[k + NA] * (1 - u) + D[k + NA + 1] * u) * v)) * .85 }
  const both = (x, y, z) => melt(f(x, y, z), torso(x, y, z), .26)
  const cords = CORDS.map(o => ({ ...o, p: o.p.map(([a, y], i) => { const r = o.r[0] + (o.r[1] - o.r[0]) * i / (o.p.length - 1), dip = o.in[0] + (o.in[1] - o.in[0]) * i / (o.p.length - 1); let l = 2.4; for (let n = 0; n < 40; n++) { const v = (o.neck && y > 5.6 ? f : both)(Math.sin(a) * l, y, Math.cos(a) * l); if (v < .003) break; l -= v * .7 } l -= r * dip * strong; return [Math.sin(a) * l, y, Math.cos(a) * l] }) }))
  const field = (x, y, z) => { x = Math.abs(x); let d = both(x, y, z); if (d < .3 && z > -.4) for (const o of cords) { const [n, t] = near(o.p, x, y, z), r = (o.r[0] + (o.r[1] - o.r[0]) * t) * strong; d = melt(d, n - r, o.k) } return d }
  const slope = (x, y, z, e = .018) => { const a = field(x + e, y, z) - field(x - e, y, z), b = field(x, y + e, z) - field(x, y - e, z), c = field(x, y, z + e) - field(x, y, z - e), l = hyp(a, b, c) || 1; return [a / l, b / l, c / l, l / (2 * e)] }
  const settle = (p, n = 3) => { let g; for (let i = 0; i < n; i++) { g = slope(...p); const v = field(...p) / Math.max(.5, g[3]); for (let c = 0; c < 3; c++) p[c] -= g[c] * Math.max(-.12, Math.min(.12, v)); if (Math.abs(v) < .002) break } return g }
  /** Насколько далеко вбок торчит голова на этой высоте и глубине */
  const side = (y, z) => { let l = 1.5; for (let i = 0; i < 40; i++) { const v = f(l, y, z); if (v < .004) break; l -= Math.max(.01, v * .8) } return Math.max(0, l) }
  /** Насколько точка в углу между головой и телом: там темнее */
  const nook = (x, y, z) => .42 + .58 * ss(.02, .46, Math.max(f(Math.abs(x), y, z), torso(Math.abs(x), y, z)))
  // голова: низ щёк, шея и затылок садятся на общую поверхность
  const head = g => { const n = g.P.length / 3; g.nook = new Float32Array(n).fill(1); g.join = new Float32Array(n); for (let i = 0; i < n; i++) { const o = i * 3, p = [g.P[o], g.P[o + 1], g.P[o + 2]]; if (p[1] > 7.4) continue; const b = torso(...p); if (b > .5 && !(p[1] < 6.7 && p[2] > -.2 && b < .8)) continue; g.nook[i] = nook(...p); g.join[i] = ss(.34, .10, b); if (b < -.10) continue; const k = ss(.42, .24, b); if (!k || p[1] > 6.9 && p[2] > .3) continue; const q = [...p], m = settle(q); for (let c = 0; c < 3; c++) { g.P[o + c] += (q[c] - p[c]) * k; g.N[o + c] = g.N[o + c] * (1 - k) + m[c] * k } const e = cell(q[0] - C[0], q[1] - C[1], q[2] - C[2]), t = (Math.round(e[1]) * NA + Math.round(e[0])) * 3, u = .20 * ss(.14, .03, b) * ss(.02, .22, hidden(T[t], T[t + 1], T[t + 2])); /* под одеждой горло уходит внутрь */ if (u) for (let c = 0; c < 3; c++) g.P[o + c] -= g.N[o + c] * u; if (i % g.nu === 0) g.P[o] = 0 } }
  // туловище — своя сетка лучей от середины груди; у шеи луч идёт до общей поверхности
  const e0 = Math.floor(NE * .24), m = (NE - e0) * NA, X = new Float32Array(m * 3), G = new Float32Array(m * 3), w = new Float32Array(m), deep = new Uint8Array(m), O = []
  for (let e = e0; e < NE; e++) for (let a = 0; a < NA; a++) {
    const i = (e - e0) * NA + a, k = e * NA + a, t = a / (NA - 1) * Math.PI, u = (e / (NE - 1) - .5) * Math.PI, dir = [Math.sin(t) * Math.cos(u), Math.sin(u), Math.cos(t) * Math.cos(u)], at = l => [C[0] + dir[0] * l, C[1] + dir[1] * l, C[2] + dir[2] * l]; let l = D[k], p = at(l)
    const h = f(...p); if (h < -.30) deep[i] = 1; else if (h < .9 && p[1] > 4.4) { const q = Math.max(ss(.62, .40, h), ss(1.95, 1.55, p[0]) * ss(-.35, -.1, p[2])); if (q) { let r = l; for (let n = 0; n < 7; n++) { const v = field(...at(r)); r -= Math.max(-.10, Math.min(.10, v)); if (Math.abs(v) < .002) break } l += (r - l) * q; p = at(l); w[i] = q; const g = slope(...p); G[i * 3] = g[0]; G[i * 3 + 1] = g[1]; G[i * 3 + 2] = g[2] } }
    const far = torso(...p); if (far > .24 && h < .2) p = at(l - .16 * ss(.24, .42, far)); /* выше стыка поверхность ведёт сетка головы */ const c = hidden(T[k * 3], T[k * 3 + 1], T[k * 3 + 2]); if (c > .02) p = at(l - .11 * ss(.02, .22, c)); if (a === 0 || a === NA - 1) p[0] = 0; X.set(p, i * 3)
  }
  for (let e = 0; e < NE - e0 - 1; e++) for (let a = 0; a < NA - 1; a++) { const i = e * NA + a; if (deep[i] && deep[i + 1] && deep[i + NA] && deep[i + NA + 1]) continue; O.push(i, i + 1, i + NA + 1, i, i + NA + 1, i + NA) }
  const N = new Float32Array(m * 3); for (let i = 0; i < O.length; i += 3) { const a = O[i] * 3, b = O[i + 1] * 3, c = O[i + 2] * 3, u = [X[b] - X[a], X[b + 1] - X[a + 1], X[b + 2] - X[a + 2]], v = [X[c] - X[a], X[c + 1] - X[a + 1], X[c + 2] - X[a + 2]], z = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const j of [a, b, c]) for (let k = 0; k < 3; k++) N[j + k] += z[k] }
  const V = new Float32Array(m * 2 * STRIDE), J = new Uint32Array(O.length * 2); for (let i = 0; i < m; i++) { const o = i * 3, a = i % NA; if (a === 0 || a === NA - 1) N[o] = 0; const l = hyp(N[o], N[o + 1], N[o + 2]) || 1, k = w[i], q = [0, 1, 2].map(c => N[o + c] / l * (1 - k) + G[o + c] * k), z = hyp(...q) || 1; V.set([X[o], X[o + 1], X[o + 2], q[0] / z, q[1] / z, q[2] / z, 0, 0, 0, 0, 0, nook(X[o], X[o + 1], X[o + 2])], i * STRIDE); V.copyWithin((i + m) * STRIDE, i * STRIDE, (i + 1) * STRIDE); V[(i + m) * STRIDE] *= -1; V[(i + m) * STRIDE + 3] *= -1 }
  for (let i = 0; i < O.length; i += 3) { J[i] = O[i]; J[i + 1] = O[i + 1]; J[i + 2] = O[i + 2]; J[O.length + i] = O[i] + m; J[O.length + i + 1] = O[i + 2] + m; J[O.length + i + 2] = O[i + 1] + m }
  /** Насколько точка поверхности закрыта одеждой */
  const cover = (x, y, z) => { const [a, e] = cell(Math.abs(x) - C[0], y - C[1], z - C[2]), t = (Math.max(0, Math.min(NE - 1, Math.round(e))) * NA + Math.max(0, Math.min(NA - 1, Math.round(a)))) * 3; return hidden(T[t], T[t + 1], T[t + 2]) }
  return { V, idx: J, head, side, cover, both: (x, y, z) => both(Math.abs(x), y, z) }
}
