/** Орк. Лицо собрано по контурам: край брови, веки, грани носа, складки, губы, челюсть обведены как линии, кожа натянута между ними и ломается на них.
 *  Сетка половины головы (u, v) у всех одна, поэтому бровь, нос и рот берутся от разных лиц и смешиваются. Данные — orcs.pack (мужчины) и orcs-f.pack (женщины), сборка — scripts/portraits/orcs. Ось x — вбок (≥ 0), y — вверх, z — вперёд */
import { rnd, ribbon, ss, tube } from './grow.mjs'
import { loadPack, STRIDE } from './geom.mjs'
import { EARS } from './ear.mjs'
import { field, heap, layer, packed, wisps } from './folds.mjs'
/** Четырнадцать мужских лиц и четыре женских; зубы обведённых лежат в тех же файлах. she — прежнее общее женское лицо, теперь только примесь */
export const ORCS = ['chief', 'fighter', 'boulder', 'elder', 'grunt', 'ogre', 'raider', 'warlord', 'titan', 'painted', 'sage', 'tusker', 'roarer', 'brave']
export const SHES = ['huntress', 'matron', 'ember', 'widow']
const ALL = [...ORCS, ...SHES, 'she'], PARTS = ['brow', 'nose', 'mouth', 'skull'], unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l) }
/** Клыки и зубы каждого рта: корень, середина, конец, толщина. main — клык, который бывает сломан или золотой; flat — резец */
const TEETH = {
  chief: [{ p: [[.335, 6.55, .885], [.415, 6.71, .955], [.418, 6.885, .965]], r: .068, main: 1 }, { p: [[.215, 6.625, 1.015], [.272, 6.685, 1.055], [.298, 6.775, 1.05]], r: .037 }, { p: [[.040, 6.628, 1.085], [.042, 6.65, 1.10], [.044, 6.672, 1.10]], r: .033, flat: 1 }, { p: [[.118, 6.628, 1.07], [.127, 6.658, 1.085], [.140, 6.692, 1.08]], r: .036, flat: 1 }],
  fighter: [{ p: [[.385, 6.33, .90], [.515, 6.46, .985], [.520, 6.70, .975]], r: .094, main: 1 }, { p: [[.262, 6.335, .985], [.285, 6.40, 1.02], [.282, 6.475, 1.02]], r: .040 }, ...[[.05, .065], [.115, .095], [.185, .060]].map(([x, h]) => ({ p: [[x, 6.335, 1.055 - x * .3], [x * 1.05, 6.335 + h * .6, 1.075 - x * .3], [x * 1.05, 6.34 + h, 1.07 - x * .3]], r: .025 })), ...[[.055, .06, .018], [.125, .075, .020], [.215, .150, .028], [.33, .075, .020]].map(([x, h, r]) => ({ p: [[x, 6.66, 1.04 - x * .55], [x, 6.655 - h * .5, 1.05 - x * .55], [x * 1.02, 6.635 - h, 1.035 - x * .55]], r, up: 1 }))],
  boulder: [{ p: [[.525, 6.60, .72], [.540, 6.79, .815], [.528, 6.99, .84]], r: .062, main: 1, ring: 1 }, { p: [[.275, 6.585, .915], [.282, 6.70, .985], [.268, 6.82, .99]], r: .035 }, { p: [[.145, 6.265, .955], [.225, 6.02, 1.06], [.150, 5.76, 1.03]], r: .105, main: 2 }],
  elder: [{ p: [[.395, 6.50, .845], [.485, 6.69, .955], [.445, 6.965, .985]], r: .080, main: 1 }, { p: [[.285, 6.56, .985], [.302, 6.64, 1.03], [.298, 6.725, 1.03]], r: .036 }],
  grunt: [{ p: [[.330, 6.545, .955], [.372, 6.665, 1.02], [.352, 6.800, 1.01]], r: .066, main: 1 }, { p: [[.205, 6.585, 1.07], [.212, 6.63, 1.095], [.208, 6.685, 1.085]], r: .031 }, { p: [[.125, 6.59, 1.10], [.130, 6.62, 1.115], [.134, 6.650, 1.105]], r: .022 }, { p: [[.150, 6.685, 1.00], [.152, 6.66, 1.01], [.156, 6.632, 1.00]], r: .022, up: 1 }],
  ogre: [{ p: [[.365, 6.400, .915], [.432, 6.545, 1.00], [.420, 6.715, .995]], r: .062, main: 1 }, { p: [[.225, 6.42, 1.06], [.268, 6.50, 1.10], [.275, 6.595, 1.085]], r: .042 }, { p: [[.040, 6.43, 1.02], [.041, 6.46, 1.03], [.042, 6.485, 1.03]], r: .034, flat: 1 }, { p: [[.120, 6.43, 1.00], [.122, 6.46, 1.01], [.124, 6.480, 1.01]], r: .034, flat: 1 }],
  raider: [{ p: [[.400, 6.455, .955], [.448, 6.63, 1.03], [.468, 6.830, 1.01]], r: .070, main: 1 }, { p: [[.270, 6.465, 1.09], [.276, 6.525, 1.12], [.278, 6.60, 1.11]], r: .042 }, { p: [[.160, 6.47, 1.14], [.163, 6.51, 1.155], [.165, 6.555, 1.145]], r: .032 }, { p: [[.052, 6.47, 1.155], [.053, 6.50, 1.17], [.054, 6.532, 1.165]], r: .034, flat: 1 }, ...[[.05, .055], [.135, .06], [.215, .055], [.30, .085]].map(([x, h]) => ({ p: [[x, 6.62 - x * .10, 1.08 - x * .5], [x, 6.61 - h * .5 - x * .10, 1.09 - x * .5], [x, 6.60 - h - x * .10, 1.08 - x * .5]], r: .026, up: 1 }))],
  warlord: [{ p: [[.405, 6.525, .915], [.432, 6.73, 1.01], [.408, 6.965, 1.02]], r: .084, main: 1 }, { p: [[.245, 6.615, 1.04], [.252, 6.69, 1.075], [.250, 6.785, 1.07]], r: .030 }],
  she: [{ p: [[.215, 6.665, .925], [.240, 6.73, .975], [.236, 6.805, .975]], r: .027, main: 1 }],
}
/** Сколько щетины в брови: у лысых черепов её почти нет */
const BROWS = { chief: .75, fighter: 0, boulder: .85, elder: .8, grunt: 0, ogre: 1.25, raider: 0, warlord: 0, titan: 0, painted: 0, sage: .45, tusker: 0, roarer: .45, brave: .3, huntress: .75, matron: .6, ember: 1.1, widow: 1.15, she: .7 }
/** Череп мужчин шире, чем на образцах: общий множитель, скулам и челюсти сверху ещё немного */
const WIDE = 1.08
let D // набор лиц, с которым сейчас идёт работа: мужской или женский
const sets = {}, waits = {}
/** Края век на раскладке, от носа к виску */
const LIDU = [[.155, 7.163], [.205, 7.200], [.275, 7.219], [.34, 7.210], [.392, 7.185]], LIDL = [[.155, 7.163], [.205, 7.150], [.275, 7.146], [.34, 7.158], [.392, 7.185]]
export const loadOrcs = (data, look) => { const s = look?.shape?.fem ? '-f' : ''; return waits[s] ||= loadPack(`${data}orcs${s}.pack`).then(d => {
  // в файле лежат ошибки предсказания по соседям, оси по отдельности: собрать точки обратно
  const { nu, nv, arrays: A } = d, n = nu * nv
  for (const k in A) if (A[k] instanceof Int16Array) { const q = A[k], m = q.length / n, o = new Int16Array(q.length); for (let c = 0; c < m; c++) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const b = j * nu + i, at = (x, y) => x < 0 || y < 0 ? 0 : o[(y * nu + x) * m + c]; o[b * m + c] = q[c * n + b] + at(i - 1, j) + at(i, j - 1) - at(i - 1, j - 1) } A[k] = o }
  Object.assign(TEETH, d.teeth); sets[s] = d; return d
}) }
/** Внешность одного орка: у каждой части лица главное лицо и немного второго, плюс личные размеры (доли, 0 — как в образце). who — одно лицо целиком */
export function orcShape(seed, f, who) {
  const r = rnd(seed * 73 + 11), all = f ? SHES : ORCS, pick = () => all[Math.floor(r() * all.length)], main = who || pick(), g = () => (r() + r() + r() - 1.5) / 1.5, q = { kind: main, fem: f ? 1 : 0 }
  for (const k of PARTS) { const a = who || (r() < .5 ? main : pick()), b = pick(), t = who ? 0 : r() * .35, w = { [a]: 1 - t }; w[b] = (w[b] || 0) + t; if (f && !who) { const e = .25 * r(); for (const i in w) w[i] *= 1 - e; w.she = e } q[k] = w }
  const n = who ? .25 : 1; for (const [k, v] of Object.entries({ jaw: .055, cheek: .035, temple: .03, noseW: .10, noseZ: .035, chin: .035, mouthW: .05, long: .020 })) q[k] = g() * v * n
  q.tk = 1 + g() * .14 * n; q.nk = f ? .80 : 1
  return q
}
/** Собрать голову: части смешиваются по картам долей, потом личные размеры и складки по возрасту */
function build(q) {
  const A = D.arrays, { nu, nv } = D, n = nu * nv, W = {}, M = { brow: A.mBrow, nose: A.mNose, mouth: A.mMouth }, P = new Float32Array(n * 3), H = new Float32Array(n), ao = new Float32Array(n), cut = new Float32Array(n), old = .35 + .75 * (q.fold ?? .6)
  for (const k of ALL) { const w = PARTS.map(p => q[p][k] || 0); if (!w.some(Boolean)) continue; const p = A['p_' + k], h = A['h_' + k], c = A['c_' + k], a = A['a_' + k], full = q.kind === k && !q.fem ? 1 : 0
    for (let i = 0; i < n; i++) { const b = M.brow[i] / 255, e = M.nose[i] / 255, m = M.mouth[i] / 255, s = w[0] * b + w[1] * e + w[2] * m + w[3] * Math.max(0, 1 - b - e - m); if (!s) continue; P[i * 3] += p[i * 3] * s; P[i * 3 + 1] += p[i * 3 + 1] * s; P[i * 3 + 2] += p[i * 3 + 2] * s; H[i] += h[i] * s; ao[i] += a[i] * s; cut[i] += c[i] * s } W[k] = full }
  for (let i = 0; i < n; i++) { const o = i * 3; let x = P[o] * 1e-4, y = P[o + 1] * 1e-4 + 6.8, z = P[o + 2] * 1e-4
    if (!q.fem) x *= WIDE * (1 + .07 * ss(.28, .60, x)); const low = ss(7.0, 6.5, y), face = ss(.2, .6, z), nose = Math.exp(-(((x / .24) ** 2 + ((y - 7.0) / .16) ** 2) ** 2)) * face
    x *= 1 + q.jaw * low * ss(5.7, 6.2, y) + q.cheek * Math.exp(-(((y - 7.05) / .22) ** 2)) + q.temple * ss(7.2, 7.6, y) + q.noseW * nose + q.mouthW * Math.exp(-(((x / .5) ** 2 + ((y - 6.6) / .22) ** 2) ** 2)) * face
    z += q.noseZ * nose * ss(.90, 1.1, z) + q.chin * Math.exp(-(((x / .3) ** 2 + ((y - 6.3) / .2) ** 2))) * face; y += (y - 7.1) * q.long * ss(5.6, 6.2, y)
    const tuck = 1 - .24 * ss(5.95, 5.5, y) - (q.fem ? .17 * ss(6.42, 6.0, y) : 0); /* низ шеи уходит внутрь поднятых плеч */ P[o] = x * tuck; P[o + 1] = y; P[o + 2] = .05 + (z - .05) * tuck; H[i] *= 1e-5 * old; ao[i] /= 255; cut[i] *= Math.min(1, old) / 255 }
  const N = grid(P, nu, nv); for (let i = 0; i < n; i++) { const o = i * 3; for (let c = 0; c < 3; c++) P[o + c] += N[o + c] * H[i]; if (i % nu === 0) P[o] = 0 }
  // впадины темнее, рёбра светлее: насколько соседи выше или ниже точки
  const F = grid(P, nu, nv), cav = new Float32Array(n); for (const [d, w] of [[2, .55], [5, .45]]) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = (j * nu + i) * 3, l = Math.abs(i - d), r = Math.min(nu - 1, i + d), a = Math.max(0, j - d), b = Math.min(nv - 1, j + d); let v = 0, L = 0; for (const [q, m] of [[j * nu + l, i - d < 0 ? -1 : 1], [j * nu + r, 1], [a * nu + i, 1], [b * nu + i, 1]]) { const e = [P[q * 3] * m - P[o], P[q * 3 + 1] - P[o + 1], P[q * 3 + 2] - P[o + 2]]; v += e[0] * F[o] + e[1] * F[o + 1] + e[2] * F[o + 2]; L += Math.hypot(...e) } cav[j * nu + i] += v / (L + 1e-4) * w }
  return { P, N: F, ao, cut, nu, cav }
}
/** Нормали сетки; у оси головы — зеркально */
function grid(P, nu, nv) {
  const N = new Float32Array(P.length)
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = (j * nu + i) * 3, l = i ? o - 3 : o + 3, r = i < nu - 1 ? o + 3 : o - 3, d = j ? o - nu * 3 : o, u = j < nv - 1 ? o + nu * 3 : o, a = [P[r] - (i ? P[l] : -P[l]), P[r + 1] - P[l + 1], P[r + 2] - P[l + 2]], b = [P[u] - P[d], P[u + 1] - P[d + 1], P[u + 2] - P[d + 2]]; let x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; if (!i) x = 0; const L = Math.hypot(x, y, z) || 1; N[o] = x / L; N[o + 1] = y / L; N[o + 2] = z / L }
  return N
}
const find = (T, x) => { let a = 0, b = T.length - 1; while (b - a > 1) { const m = (a + b) >> 1; T[m] <= x ? a = m : b = m } return [a, Math.max(0, Math.min(1, (x - T[a]) / (T[b] - T[a])))] }
export const ORC = {
  hide: 8, neck: 1.22, view: [.14, .62], frame: [[0, 6.72, .45], 3.45], iris: .36, end: 1.4, skin: 1, own: 1, load: loadOrcs, cup: { b: [.60, 7.08, .02], t: [1.10, 7.40, -.18], w: .185, d: .09, skin: 1 }, body: { k: 1.14, w: 1.10, slope: .02, lift: .50, back: .34, hunch: 1 },
  make(s) {
    const q = s.brow ? s : { ...orcShape(1), ...s }; D = sets[q.fem ? '-f' : '']; const { nu, nv } = D, A = D.arrays, B = build(q), { P, N } = B, main = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0][0]
    /** Точка и нормаль на лице по раскладке */
    const at = (u, v) => { const [i, a] = find(A.U, Math.abs(u)), [j, b] = find(A.V, v), o = [j * nu + i, j * nu + i + 1, (j + 1) * nu + i, (j + 1) * nu + i + 1], w = [(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b], g = T => [0, 1, 2].map(c => o.reduce((e, k, m) => e + T[k * 3 + c] * w[m], 0)), p = g(P), n = unit(g(N)); if (u < 0) p[0] = -p[0], n[0] = -n[0]; return { p, n } }
    // голова как «расстояние до поверхности» для волос, бороды, очков и ушей: дальность по направлению от середины
    const na = 72, ne = 96, C = [0, 7.05, .05], R = new Float32Array(na * ne), dir = (x, y, z) => { const l = Math.hypot(x, y, z) || 1e-6; return [Math.atan2(Math.abs(x), z) / Math.PI * (na - 1), (Math.asin(y / l) / Math.PI + .5) * (ne - 1), l] }
    for (let i = 0; i < nu * nv; i++) { const y = P[i * 3 + 1]; if (y < 6.0 && P[i * 3 + 2] < .5) continue; const [a, e, l] = dir(P[i * 3], y - C[1], P[i * 3 + 2] - C[2]), k = Math.round(e) * na + Math.round(a); if (l > R[k]) R[k] = l }
    for (let it = 0; it < 40; it++) { let left = 0; const S = R.slice(); for (let e = 0; e < ne; e++) for (let a = 0; a < na; a++) if (!S[e * na + a]) { let t = 0, m = 0; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const b = e + y, c = a + x; if (b >= 0 && b < ne && c >= 0 && c < na && S[b * na + c]) t += S[b * na + c], m++ } if (m) R[e * na + a] = t / m; else left++ } if (!left) break }
    // шея: радиус по кругу на двух высотах
    const ring = v => { const [j] = find(A.V, v), T = new Float32Array(64); let y = 0; for (let k = 0; k < 64; k++) { const a = k / 63 * Math.PI; let b = 9; for (let i = 0; i < nu; i++) { const o = (j * nu + i) * 3, d = Math.abs(Math.atan2(P[o], P[o + 2]) - a); if (d < b) b = d, T[k] = Math.hypot(P[o], P[o + 2]) } } for (let i = 0; i < nu; i++) y += P[(j * nu + i) * 3 + 1] / nu; return { T, y } }, n0 = ring(5.6), n1 = ring(5.85), rad = (o, a) => { const t = a / Math.PI * 63, i = Math.min(62, t | 0); return o.T[i] + (o.T[i + 1] - o.T[i]) * (t - i) }
    const throat = (x, y, z) => { const a = Math.atan2(Math.abs(x), z), t = Math.min(1.2, (y - n0.y) / (n1.y - n0.y)), r0 = rad(n0, a), r1 = rad(n1, a); return Math.hypot(x, z) - (r0 + (r1 - r0) * t) }
    const f = (x, y, z) => { const [a, e, l] = dir(x, y - C[1], z - C[2]), i = Math.min(na - 2, a | 0), j = Math.min(ne - 2, e | 0), u = a - i, v = e - j, r = (R[j * na + i] * (1 - u) + R[j * na + i + 1] * u) * (1 - v) + (R[(j + 1) * na + i] * (1 - u) + R[(j + 1) * na + i + 1] * u) * v, d = (l - r) * .85; return y < 6.3 ? Math.min(d, throat(x, y, z)) : d }
    const grad = (x, y, z, e = .02) => { const g = (a, b, c) => f(Math.abs(a), b, c); return [g(x + e, y, z) - g(x - e, y, z), g(x, y + e, z) - g(x, y - e, z), g(x, y, z + e) - g(x, y, z - e)].map(v => v / (2 * e)) }
    const E = [0, 0, 0, 0]; let sum = 0; for (const k in q.brow) { sum += q.brow[k]; D.eye[k].forEach((v, i) => { E[i] += v * q.brow[k] }) } for (let i = 0; i < 4; i++) E[i] /= sum; if (!q.fem) E[0] *= WIDE; E[3] *= 1.02; const irisK = q.fem ? 1.22 * .125 / E[3] : Math.min(1, .125 / E[3]); E[1] += (E[1] - 7.1) * q.long
    // зубы: берутся у главного рта и едут вместе с губой
    const mouth = main(q.mouth), src = A['p_' + mouth], teeth = TEETH[mouth].map(t => { const [x, y, z] = t.p[0]; let b = 9, k = 0; for (let i = 0; i < nu * nv; i++) { const d = (src[i * 3] * 1e-4 - x) ** 2 + (src[i * 3 + 1] * 1e-4 + 6.8 - y) ** 2 * 2 + (src[i * 3 + 2] * 1e-4 - z) ** 2 * .3; if (d < b) b = d, k = i } const m = [P[k * 3] - src[k * 3] * 1e-4, P[k * 3 + 1] - src[k * 3 + 1] * 1e-4 - 6.8, P[k * 3 + 2] - src[k * 3 + 2] * 1e-4], L = (t.main ? q.tk : 1); return { ...t, r: t.r * (t.main ? Math.sqrt(L) : 1), p: t.p.map(p => p.map((v, i) => t.p[0][i] + (v - t.p[0][i]) * L + m[i])) } })
    const c = v => at(0, v).p
    const share = (o, k) => (o[k] || 0) / Object.values(o).reduce((a, b) => a + b)
    return Object.assign(f, { set: D, at2: at, lipDark: q.fem ? .85 * share(q.mouth, 'ember') + 1.05 * share(q.mouth, 'matron') + .30 * share(q.mouth, 'widow') + .10 * share(q.mouth, 'huntress') : 0, lipRed: .12 + .45 * share(q.mouth, 'fighter') + .42 * share(q.mouth, 'boulder') + .22 * share(q.mouth, 'elder') + .10 * share(q.mouth, 'grunt') + .15 * share(q.mouth, 'ogre') + .34 * share(q.mouth, 'roarer') + .30 * share(q.mouth, 'brave') + .10 * share(q.mouth, 'painted') + .36 * share(q.mouth, 'she') + .34 * share(q.mouth, 'huntress') + .06 * share(q.mouth, 'matron') + .14 * share(q.mouth, 'ember') + .34 * share(q.mouth, 'widow'), browK: ALL.reduce((a, k) => a + BROWS[k] * share(q.brow, k), 0), ear: { shape: EARS.chief.map((_, i) => ALL.reduce((a, k) => a + EARS[k][i] * share(q.skull, k), 0)) }, lid: q.fem && (s => [LIDU, LIDL].map(l => Array.from({ length: 8 }, (_, i) => { const t = i / 7 * 3.999, k = t | 0, a = t - k, p = at(...[0, 1].map(c => l[k][c] * (1 - a) + l[k + 1][c] * a)).p; return [p[0] * s, p[1], p[2]] }))), irisK, eye: { c: E.slice(0, 3), r: E[3], dir: unit([.10, -.02, 1]) }, throat, back: (x, y, z) => [x, y, z], teeth, grid: B, m: { f, grad }, septum: () => { const p = c(6.885), k = q.fem ? .56 : 1, R = .095 * k; return tube(Array.from({ length: 29 }, (_, i) => { const a = (-.42 + i / 28 * 5.45 + .02) + 0; return [Math.sin(a - 2.31 + Math.PI) * R, p[1] - .055 * k + Math.cos(a - 2.31 + Math.PI) * R, p[2] + .012 + .02 * Math.cos(a - 2.31 + Math.PI)] }), () => .017 * (.4 + .6 * k), { nu: 10, n: 60 }) }, chin: c(6.205)[1], lipLow: c(6.53)[1], mouth: { w: at(.392, 6.572).p[0], y: () => (c(6.70)[1] + c(6.638)[1]) / 2 }, q })
  },
  /** Готовый буфер головы: [губы, щетина], [складки, краснота, провал рта], затенение */
  mesh(f, d) {
    const { nu, nv } = f.set, A = f.set.arrays, { P, N, ao, cut } = f.grid, n = nu * nv, V = new Float32Array(n * 2 * STRIDE), I = [], fem = f.q.fem
    for (let i = 0; i < n; i++) { const o = i * 3, b = i * STRIDE, c = k => A[k][i] / 255, z = P[o + 2], s = f.scalp && z > -9 ? f.scalp(P[o], P[o + 1], z) : 0, inn = c('inn'), stub = (d.stubble || 0) * c('stub')
      V.set([P[o], P[o + 1], P[o + 2], N[o], N[o + 1], N[o + 2], c('lips'), Math.max(s, stub * (d.beard && d.beard !== 'goatee' ? 1.1 : .45)), Math.min(1, cut[i] * .85 + c('fold') * (fem ? .10 : .28) + (fem ? c('sock') * .22 + c('lid') * .75 : c('sock') * .80)), Math.min(1, c('lid') * (fem ? .5 : .9) + c('noseR') * .5 + c('sock') * .45), inn, Math.max(.35, 1 - 1.5 * Math.max(-.10, f.grid.cav[i])) * (.10 + .90 * (ao[i] + (1 - ao[i]) * Math.max(.9 * ss(6.40, 5.90, P[o + 1]), f.grid.join?.[i] || 0)) ** 1.6) * (f.grid.nook?.[i] ?? 1)], b); V.copyWithin(b + n * STRIDE, b, b + STRIDE); V[b + n * STRIDE] *= -1; V[b + n * STRIDE + 3] *= -1 }
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = j * nu + i, b = a + 1, c = a + nu, e = c + 1; I.push(a, b, e, a, e, c, a + n, e + n, b + n, a + n, c + n, e + n) }
    return { V, idx: new Uint32Array(I) }
  },
}
/** Клык или зуб: изогнут, к корню темнее. Вершины — как у рога (kind 12) */
export function fang(t, s, cut, seed = 0) {
  if (!t.main) { const h = k => { const v = Math.sin((t.p[0][0] * 91 + s * 3.7 + seed * 1.31 + k) * 43.7) * 917; return v - Math.floor(v) }, g = .68 + .55 * h(1), e = (h(2) - .5) * .5 * t.r; t = { ...t, r: t.r * (.85 + .3 * h(3)), p: t.p.map((p, i) => [t.p[0][0] + (p[0] - t.p[0][0]) * g + e * i, t.p[0][1] + (p[1] - t.p[0][1]) * g, p[2]]) } }
  const [a, b, c] = t.p.map(p => [p[0] * s, p[1], p[2]]), root = a.map((v, i) => v - (b[i] - v) * .35 - (i === 2 ? .03 : 0)), end = cut ? b.map((v, i) => a[i] + (v - a[i]) * .85) : c, P = [root, a, cut ? a.map((v, i) => v + (b[i] - v) * .5) : b, end]
  const m = tube(P, k => t.flat ? t.r * (k > .96 ? .5 : .92 + .20 * k) : t.r * Math.max(.02, 1.02 - Math.max(0, k - .34) ** (cut ? 3 : 1.25) * (cut ? .4 : 1.72)), { n: t.main ? 44 : 18, nu: t.main ? 20 : 12, flat: t.flat ? .55 : 1 }), nu = (t.main ? 20 : 12) + 1, n = m.V.length / STRIDE
  for (let i = 0; i < n; i++) { const v = m.V, j = i * STRIDE, k = Math.floor(i / nu) / Math.max(1, Math.floor((n - 1) / nu)); v[j + 6] = (i % nu) / (nu - 1); v[j + 7] = k; v[j + 8] = .8; v[j + 9] = 0; v[j + 10] = 0; v[j + 11] = .40 + .60 * ss(.25, .50, k) }
  return m
}
/** Язык и дёсны раскрытого рта; у сомкнутого их не видно */
export function maw(f) {
  const lo = f.at2(0, 6.638).p, hi = f.at2(0, 6.70).p, gap = hi[1] - lo[1]; if (gap < .10) return []
  const w = f.mouth.w, n = 17, row = (v, dy, dz, r) => tube(Array.from({ length: n }, (_, i) => { const u = (i / (n - 1) * 2 - 1) * .34, p = f.at2(u, v).p; return [p[0] * .96, p[1] + dy, p[2] - dz] }), t => r * Math.sin(Math.PI * Math.min(1, Math.max(0, t * .9 + .05))) ** .4, { n: 60, nu: 12 }), k = Math.min(1, gap / .4), out = [row(6.638, .012 * k, .075, .042), row(6.70, -.010 * k, .085, .040)]
  // язык: приплюснутый, с ложбинкой посередине
  const V = [], I = [], a = 28, b = 18, R = [w * .62, gap * .20 + .03, .15], c = [0, lo[1] + gap * .16, lo[2] - .20]
  for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const p = i / a * 6.28319, q = j / b * Math.PI, d = [Math.cos(p) * Math.sin(q), Math.cos(q), Math.sin(p) * Math.sin(q)], g = .30 * Math.exp(-((d[0] / .22) ** 2)) * Math.max(0, d[1]); V.push(c[0] + d[0] * R[0], c[1] + d[1] * R[1] * (1 - g) + .05 * d[0] * d[0], c[2] + d[2] * R[2], ...unit([d[0] / R[0] + g * Math.sign(d[0]) * -4 * Math.min(1, Math.abs(d[0]) * 4), d[1] / R[1], d[2] / R[2]]), i / a, j / b, 0, 0, 0, .75); if (j < b && i < a) { const o = j * (a + 1) + i; I.push(o, o + a + 1, o + 1, o + 1, o + a + 1, o + a + 2) } }
  out.push({ V: new Float32Array(V), idx: new Uint32Array(I), tongue: 1 }); return out
}
/** Валики кожи вокруг клыка, растущего из щеки; hoop — вместо них железное кольцо на самом клыке */
export function collar(t, s, hoop) {
  const [a, b] = t.p.map(p => [p[0] * s, p[1], p[2]]), d = unit(b.map((v, i) => v - a[i])), X = unit([d[1], -d[0], 0]), Y = [d[1] * X[2] - d[2] * X[1], d[2] * X[0] - d[0] * X[2], d[0] * X[1] - d[1] * X[0]], V = [], I = []
  for (const [h, R, w] of hoop ? [[.075, .96, .014], [.098, .97, .018], [.121, .93, .014]] : [[.045, 1.02, .022], [.005, 1.28, .030]]) { const m = tube(Array.from({ length: 29 }, (_, i) => { const e = i / 28 * 6.28319; return a.map((v, k) => v + d[k] * h + (X[k] * Math.cos(e) + Y[k] * Math.sin(e)) * t.r * R) }), () => w, { nu: 12, n: 56 }), o = V.length / STRIDE; for (let i = 0; i < m.V.length; i += STRIDE) { const v = Array.from(m.V.subarray(i, i + STRIDE)); v[6] = v[7] = 0; v[8] = .25; v[9] = .5; v[10] = 0; v[11] = .8; V.push(...v) } for (const i of m.idx) I.push(i + o) }
  return { V: new Float32Array(V), idx: new Uint32Array(I) }
}
/** Бровь: щетина растёт с нависшего края и ложится к виску; у орка она торчит пучками */
export function browHair(f, seed) {
  const r = rnd(seed * 37 + 5), o = { V: [], I: [], G: [] }, rim = f.set.rim, fem = f.q.fem, K0 = f.browK, N = Math.round((fem ? 420 : 460) * Math.min(1.3, K0 + .15)), at = t => { const k = t * (rim.length - 1), i = Math.min(rim.length - 2, k | 0), u = k - i; return [0, 1].map(c => rim[i][c] * (1 - u) + rim[i + 1][c] * u) }
  for (const s of [1, -1]) for (let i = 0; i < N; i++) {
    const t = .02 + .78 * r(), up = r(), clump = Math.sin(t * 60 + seed) * .5 + .5, [u, v] = at(t), body = Math.sin(Math.min(1, t * 1.25 + .16) * 3.0) ** .5, h = (fem ? (.008 + .022 * K0) * (.35 + .65 * ss(0, .20, t)) : .016 + .014 * K0) * up * body * (1 - .55 * t), L = (fem ? .030 + .030 * K0 : .040 + .034 * K0) * (.6 + .6 * r()) * (.75 + .5 * clump), pts = [], nn = [], a = .25 + .5 * r() - .5 * t, lay = r()
    for (let k = 0; k <= 4; k++) { const e = k / 4, uu = u + L * e * Math.cos(a), vv = v + h + (at(Math.min(1, t + e * L * 1.9))[1] - v) * .9 + L * e * Math.sin(a) * .35, { p, n } = f.at2(uu, vv), lift = (fem ? .008 : .016) * (.4 + lay) * Math.sin(Math.min(1, e * 1.2 + .15) * 2.4); pts.push(p.map((c, j) => (c + n[j] * (.004 + lift) + (j === 1 ? e * e * .010 * clump : 0)) * (j || s > 0 ? 1 : -1))); nn.push([n[0] * s, n[1], n[2]]) }
    ribbon(o, pts, q => (fem ? .0062 : .0095) * (1 - .85 * q * q), k => nn[Math.min(4, k)], r() * .86, r() * .1 + .9, .04, .97, q => .45 + .35 * lay + .2 * q, .1)
  }
  return { V: new Float32Array(o.V), idx: new Uint32Array(o.I) }
}
/** Борода: пряди растут под губой и вдоль челюсти, ложатся по лицу и свисают с подбородка. L — длина, half — докуда к ушам */
const BEARDS = { short: { L: .16, half: 1.75 }, full: { L: .62, half: 1.75 }, goatee: { L: .55, half: .46 } }
export function whiskers(f, kind, seed) {
  const B = BEARDS[kind] || BEARDS.short, r = rnd(seed * 19 + 3), m = heap(), N = 30, y0 = f.lipLow - .02, reach = (a, y) => { let l = 1.6; const X = Math.abs(Math.sin(a)), Z = Math.cos(a); for (let i = 0; i < 14; i++) { const v = f(X * l, y, .2 + Z * l); if (v < .006) break; l -= v * .9 } return l }
  const line = s => {
    const a = s * B.half, k = Math.abs(a), top = B.half < 1 ? y0 - .10 * (k / B.half) ** 2 : y0 + (6.98 - y0) * ss(.50, 1.20, k), end = B.half < 1 ? f.chin - B.L * (1 - .45 * (k / B.half) ** 2) : f.chin + .02 - B.L * (1 - .55 * ss(.25, 1.1, k)) + .22 * ss(.8, 1.6, k), p = [], n = [], K = 18; let l = 0; const pts = []
    for (let i = 0; i <= K; i++) { const t = i / K, y = top + (end - top) * t, w = reach(a, y); l = i ? Math.max(w, l - .022 - .02 * t) : w; pts.push([Math.sin(a) * (l + .012 + .035 * Math.min(1, t * 3)) * (1 - (B.L > .3 ? .25 : .05) * t * t), y, .2 + Math.cos(a) * (l + .012 + .035 * Math.min(1, t * 3))]) }
    for (let i = 0; i <= N; i++) { const t = i / N * K, j = Math.min(K - 1, t | 0), u = t - j; p.push([0, 1, 2].map(c => pts[j][c] * (1 - u) + pts[j + 1][c] * u)); const L = Math.hypot(1, .3); n.push([Math.sin(a) / L, -.3 / L, Math.cos(a) / L]) } return { p, n, len: Math.max(.05, top - end) }
  }
  const F = field(line, -1, 1, 72, N), o = { seed: seed % 53, both: 1, lap: .05 }
  layer(m, F, -1, 1, r, { ...o, n: Math.max(5, Math.round(F.arc / .10)), b: .90, relief: .018, sway: .05, rag: .10, taperAt: .7, tip: .7, dim: .7 })
  wisps(m, F, -1, 1, r, { ...o, n: Math.round(F.arc * 260), w: [.018, .045], len: [.35, .6], a: [0, .55], up: .035, lock: .16, clump: .65, hook: .6, flip: .10, rag: .22, stray: .06, wave: [.022, 1.6, .4, .2] })
  return packed(m)
}
