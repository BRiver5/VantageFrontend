/** Драконорождённый. Морда собрана по контурам, как у орка: половина головы на сетке (u, v), девять обведённых образцов, части смешиваются.
 *  Данные — drakes.pack, сборка — scripts/portraits/drakes. Рога, шипы и косы — в bones.mjs, окрас — в drakes.mjs. Ось x — вбок (≥ 0), y — вверх, z — вперёд */
import { rnd, ss } from './grow.mjs'
import { loadPack, STRIDE } from './geom.mjs'
import { grid, hollows, restore, sampler, volume } from './relief.mjs'
import { bones, plan, raise } from './bones.mjs'
export const DRAKES = ['pearl', 'ram', 'moss', 'ember', 'thorn', 'blaze', 'ivory', 'brute', 'mage']
/** У женщин чаще узкие и гладкие морды, у мужчин — тяжёлые */
const POOL = { f: ['ivory', 'ivory', 'pearl', 'thorn', 'ember', 'mage', 'blaze'], m: ['pearl', 'ram', 'moss', 'ember', 'thorn', 'blaze', 'brute', 'mage'] }
const PARTS = ['brow', 'muz', 'skull'], unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l) }
/** Края век на раскладке, от носа к виску */
const LIDU = [[.300, 7.165], [.355, 7.222], [.42, 7.258], [.485, 7.274], [.542, 7.262]], LIDL = [[.300, 7.165], [.355, 7.166], [.42, 7.182], [.485, 7.212], [.542, 7.262]]
let D, wait
export const loadDrakes = data => wait ||= loadPack(`${data}drakes.pack`).then(d => D = restore(d))
/** Внешность одной морды: у каждой части главный образец и немного второго, плюс личные размеры (доли, 0 — как в образце). who — один образец целиком */
export function drakeShape(seed, f, who) {
  const r = rnd(seed * 61 + 19), all = POOL[f ? 'f' : 'm'], pick = () => all[Math.floor(r() * all.length)], main = who || pick(), g = () => (r() + r() + r() - 1.5) / 1.5, q = { kind: main, fem: f ? 1 : 0 }
  for (const k of PARTS) { const a = who || (r() < .55 ? main : pick()), b = pick(), t = who ? 0 : r() * .42; q[k] = { [a]: 1 - t }; q[k][b] = (q[k][b] || 0) + t }
  if (!who && q.brow.blaze > .45) { const k = q.brow.blaze - .45, o = f ? 'pearl' : 'thorn'; q.brow.blaze = .45; q.brow[o] = (q.brow[o] || 0) + k } // его надбровье анфас закрывает глаза
  const n = who ? .15 : 1; for (const [k, v] of Object.entries({ len: .20, muzW: .07, jaw: .05, temple: .04, crown: .05, deep: .05, chin: .05, eye: .10 })) q[k] = g() * v * n
  q.grim = who ? 0 : .02 + .10 * r()
  q.nk = f ? .82 : .92; return q
}
const blur = (P, nu, nv, n) => { let A = P; for (let k = 0; k < n; k++) { const B = new Float32Array(A.length); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) for (let c = 0; c < 3; c++) { const l = Math.max(0, i - 3), r = Math.min(nu - 1, i + 3), a = Math.max(0, j - 3), b = Math.min(nv - 1, j + 3), at = (x, y) => A[(y * nu + x) * 3 + c]; B[(j * nu + i) * 3 + c] = (at(i, j) * 2 + at(l, j) + at(r, j) + at(i, a) + at(i, b)) / 6 } A = B } return A }
/** Линия затылка по середине: [высота, глубина]. Темя покатое, самое дальнее место — вверху затылка, дальше плавно в загривок */
const NAPE = [[5.6, .66], [6.0, .70], [6.3, .75], [6.6, .84], [6.9, .95], [7.2, 1.04], [7.45, 1.05], [7.65, .97], [7.85, .80], [8.1, .5]]
const curve = (T, y) => { let k = 0; while (k < T.length - 2 && y > T[k + 1][0]) k++; const p = T[Math.max(0, k - 1)][1], a = T[k][1], b = T[k + 1][1], c = T[Math.min(T.length - 1, k + 2)][1], t = Math.max(0, Math.min(1, (y - T[k][0]) / (T[k + 1][0] - T[k][0]))); return .5 * (2 * a + (b - p) * t + (2 * p - 5 * a + 4 * b - c) * t * t + (3 * a - p - 3 * b + c) * t ** 3) }
/** Затылок и темя. Обводка кончается у висков; дальше каждая высота — четверть овала от виска до линии затылка, темя — купол до макушки. Поверху гребни от надбровья к затылку и киль */
function occiput(P, A, nu, nv, q) {
  const U = A.U, Vs = A.V, i0 = U.findIndex(u => u >= .90), j0 = Vs.findIndex(v => v > 5.6), j1 = Vs.findIndex(v => v > 7.68), at = (i, j) => (j * nu + i) * 3, um = U[nu - 1], vm = Vs[nv - 1], w = new Float32Array(nu * nv), D = 1 + (q.occ || 0)
  let top = 0; for (let j = j1; j < nv; j++) top = Math.max(top, P[at(0, j) + 1])
  for (let j = j0; j < j1; j++) { const o = at(i0, j), x0 = P[o], y0 = P[o + 1], z0 = P[o + 2], y1 = y0 - .05 * ss(6.4, 7.2, y0), zb = curve(NAPE, y1) * (1 + (D - 1) * ss(6.4, 7.1, y1))
    for (let i = i0 + 1; i < nu; i++) { const p = at(i, j), t = (U[i] - U[i0]) / (um - U[i0]), a = t * Math.PI / 2; P[p] = x0 * Math.cos(a) ** .92 * (1 - .20 * ss(7.0, 7.75, y0) * ss(0, .5, t)); P[p + 1] = y0 + (y1 - y0) * ss(0, 1, t); P[p + 2] = z0 - (zb + z0) * Math.sin(a); w[j * nu + i] = ss(0, .25, t) } }
  const pole = [0, top + .01, -.02]; for (let i = 0; i < nu; i++) { const o = at(i, j1 - 1), b = at(i, j1 - 7), p = [P[o], P[o + 1], P[o + 2]], m = unit(p.map((v, c) => v - P[b + c])), L = Math.hypot(...p.map((v, c) => v - pole[c])), n = unit([-p[0], 0, pole[2] - p[2]])
    for (let j = j1; j < nv; j++) { const t = (Vs[j] - Vs[j1 - 1]) / (vm - Vs[j1 - 1]), t2 = t * t, t3 = t2 * t, e = at(i, j); for (let c = 0; c < 3; c++) P[e + c] = (2 * t3 - 3 * t2 + 1) * p[c] + (t3 - 2 * t2 + t) * m[c] * L * (.62 - .12 * Math.cos(Math.PI * U[i] / um)) + (3 * t2 - 2 * t3) * pole[c] + (t3 - t2) * n[c] * L * 1.25; w[j * nu + i] = 1 } }
  for (let i = 0; i <= i0; i++) for (let j = j1 - 12; j < j1; j++) w[j * nu + i] = Math.max(w[j * nu + i], ss(j1 - 12, j1, j))
  const relax = n => { for (; n--;) { const S = P.slice(); for (let j = j0 + 1; j < nv - 1; j++) for (let i = 0; i < nu; i++) { const k = w[j * nu + i] * .6; if (!k) continue; const o = at(i, j), l = i ? o - 3 : o + 3, r = i < nu - 1 ? o + 3 : o - 3, a = o - nu * 3, b = o + nu * 3; for (let c = 0; c < 3; c++) { const m = c ? 1 : -1; P[o + c] += ((S[l + c] * (i ? 1 : m) + S[r + c] * (i < nu - 1 ? 1 : m) + S[a + c] + S[b + c]) / 4 - S[o + c]) * k } } } }
  relax(16)
  for (let j = j0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = at(i, j), x = P[o], y = P[o + 1] - 7.12, z = P[o + 2], a = Math.atan2(y, x), m = ss(.55, .05, z) * ss(-1.0, -.55, z) * ss(6.9, 7.2, P[o + 1]), h = m * (.030 * Math.exp(-(((a - .95) / .16) ** 2)) - .035 * Math.exp(-(((a - .42) / .22) ** 2))) + ss(.1, -.35, z) * ss(6.3, 6.8, P[o + 1]) * .030 * Math.exp(-((x / .07) ** 2)), l = Math.hypot(x, y, z * .8) || 1; P[o] += x / l * h; P[o + 1] += y / l * h; P[o + 2] += z * .8 / l * h }
  relax(2)
  for (let j = j0; j < nv; j++) P[at(0, j)] = P[at(nu - 1, j)] = 0
  let y = 0, z = 0; for (let i = 0; i < nu; i++) y += P[at(i, nv - 2) + 1] / nu, z += P[at(i, nv - 2) + 2] / nu; for (let i = 0; i < nu; i++) P[at(i, nv - 1)] = 0, P[at(i, nv - 1) + 1] = y + .002, P[at(i, nv - 1) + 2] = z
  return w
}
/** Середина и радиус глаза у смеси */
function ball(q) { const E = [0, 0, 0, 0]; for (const k in q.brow) D.eye[k].forEach((v, i) => { E[i] += v * q.brow[k] }); E[0] *= 1 + q.temple * ss(7.15, 7.5, E[1]); return E }
const along = (L, u) => { let k = 0; while (k < L.length - 2 && u > L[k + 1][0]) k++; const t = Math.max(0, Math.min(1, (u - L[k][0]) / (L[k + 1][0] - L[k][0]))); return L[k][1] + (L[k + 1][1] - L[k][1]) * t }
/** Глаз: миндалина на шаре. Вдоль щели t от носа к виску; верхний край почти прямой, от носа к виску поднимается; нижний у виска сразу уходит вниз и висит широкой дугой — если он там поднят, глаз выходит косым треугольником.
 *  Глазное яблоко больше, чем в обводке: иначе щель не длиннее радужки. s — наклон щели, z — насколько она раскрыта */
const SLIT = { w: .80, turn: .20, up: .13, low: .55 }
function socket(P, A, nu, q) {
  const [x, y, z, r] = ball(q), R = .047 + r * .85, c0 = Math.cos(SLIT.turn), s0 = Math.sin(SLIT.turn), c = [x - (R - r) * s0, y, z - (R - r) * c0], e = sampler(P, P, A, nu), a = e(...LIDU[0]).p, b = e(...LIDU[4]).p
  const tilt = .09 + .62 * Math.max(.3, Math.min(1.3, (b[1] - a[1]) / Math.hypot(b[0] - a[0], b[2] - a[2]))), k = 1 + q.eye * 1.6
  const dir = (X, Y) => { const Z = Math.sqrt(Math.max(.05, 1 - X * X - Y * Y)); return [X * c0 + Z * s0, Y, Z * c0 - X * s0] }
  const rim = t => { const X = (t * 2 - 1) * SLIT.w, m = X * tilt; return [X, m + SLIT.up * k * Math.sin(t * Math.PI) ** .8, m - SLIT.low * k * (ss(0, .62, t) * (1 - ss(.66, 1, t) ** 2.2))] }
  return { c, R, dir, rim, at: (t, m) => { const [X, h, l] = rim(t); return dir(X, l + (h - l) * m) } }
}
/** Кожа вокруг глаза: край каждого века ставится на миндалину, соседняя кожа тянется следом и не проваливается в глаз. Верхнее веко толстое, со складкой, нижнее тонкое */
function eyelids(P, A, nu, nv, q) {
  const E = socket(P, A, nu, q), { c, R } = E, e0 = sampler(P.slice(), P, A, nu), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
  for (let i = 0; i < nu; i++) { const u = A.U[i]; if (u < .16 || u > .74) continue
    const t = Math.max(0, Math.min(1, (u - .30) / .242)), uc = Math.max(.30, Math.min(.542, u)), hi = along(LIDU, uc), lo = along(LIDL, uc), side = ss(.16, .30, u) * ss(.74, .542, u), in_ = ss(.0, .10, t) * ss(1, .90, t)
    const top = E.at(t, 1).map((v, k) => c[k] + v * R), low = E.at(t, 0).map((v, k) => c[k] + v * R), dh = top.map((v, k) => v - e0(uc, hi).p[k]), dl = low.map((v, k) => v - e0(uc, lo).p[k])
    for (let j = 0; j < nv; j++) { const v = A.V[j]; if (v < 6.85 || v > 7.66) continue
      const o = (j * nu + i) * 3, m = (v - lo) / Math.max(.004, hi - lo), b = v - hi, e = lo - v, inside = u > .30 && u < .542 && b < 0 && e < 0
      if (inside) { const d = E.at(t, m), h = 1 - .22 * Math.sin(m * Math.PI) ** .6 * in_; for (let k = 0; k < 3; k++) P[o + k] = c[k] + d[k] * R * h; continue }
      const w = side * (b >= 0 ? ss(.30, 0, b) : ss(.30, 0, e)), d = b >= 0 ? dh : dl; for (let k = 0; k < 3; k++) P[o + k] += d[k] * w
      const X = P[o] - c[0], Y = P[o + 1] - c[1], Z = P[o + 2] - c[2], l = Math.hypot(X, Y, Z) || 1, near = ss(.24, .30, u) * ss(.62, .542, u)
      const bump = near * (b >= 0 ? .040 * Math.exp(-(((b - .045) / .040) ** 2)) * ss(0, .012, b) - .024 * Math.exp(-(((b - .135) / .024) ** 2)) : .012 * Math.exp(-(((e - .014) / .014) ** 2)) - .008 * Math.exp(-(((e - .050) / .016) ** 2)) + .010 * Math.exp(-(((e - .095) / .030) ** 2)))
      const g = R * (1 + .06 * ss(0, .03, Math.max(b, e))), L = Math.max(Math.max(l, Z > -R * .3 ? g : 0) + bump, Z > -R * .3 ? R * (1 + .045 * ss(0, .03, Math.max(b, e))) : 0); P[o] = c[0] + X * L / l; P[o + 1] = c[1] + Y * L / l; P[o + 2] = c[2] + Z * L / l } }
  return E
}
/** Нормали: у середины затылка зеркально, на макушке — вверх */
function normals(P, nu, nv) { const N = grid(P, nu, nv); for (let j = 1; j < nv; j++) { const o = (j * nu + nu - 1) * 3, a = o - nu * 3, b = j < nv - 1 ? o + nu * 3 : o, y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], l = Math.hypot(y, z) || 1; N[o] = 0; N[o + 1] = z / l; N[o + 2] = -y / l } for (let i = 0; i < nu; i++) { const o = ((nv - 1) * nu + i) * 3; N[o] = 0; N[o + 1] = 1; N[o + 2] = 0 } return N }
function build(q) {
  const A = D.arrays, { nu, nv } = D, n = nu * nv, P = new Float32Array(n * 3), ao = new Float32Array(n)
  for (const k of DRAKES) { const w = PARTS.map(p => q[p][k] || 0); if (!w.some(Boolean)) continue; const p = A['p_' + k], a = A['a_' + k]
    for (let i = 0; i < n; i++) { const b = A.mBrow[i] / 255, m = A.mMuz[i] / 255, s = w[0] * b + w[1] * m + w[2] * Math.max(0, 1 - b - m); if (!s) continue; for (let c = 0; c < 3; c++) P[i * 3 + c] += p[i * 3 + c] * s; ao[i] += a[i] * s } }
  for (let i = 0; i < n; i++) { const o = i * 3; let x = P[o] * 1e-4, y = P[o + 1] * 1e-4 + 6.8, z = P[o + 2] * 1e-4
    const face = ss(.55, 1.0, z), low = ss(7.05, 6.55, y) * ss(5.7, 6.2, y)
    x *= 1 + q.muzW * face * ss(7.2, 6.9, y) + q.jaw * low * (1 - face) + q.temple * ss(7.15, 7.5, y)
    z += q.len * ss(.85, 1.55, z) * ss(7.35, 7.0, y) + q.chin * face * ss(6.6, 6.3, y); y += q.crown * ss(7.4, 7.9, y) + (y - 6.6) * q.deep * face * ss(6.6, 6.2, y)
    const u = A.U[i % nu], v = A.V[i / nu | 0]; 
    y -= q.grim * ss(.28, .56, u) * ss(.92, .70, u) * ss(6.34, 6.56, v) * ss(7.0, 6.80, v) // уголок рта ниже: не каждый дракон улыбается
    const tuck = 1 - (q.fem ? .17 : .13) * ss(6.42, 5.95, y); P[o] = i % nu ? x * tuck : 0; P[o + 1] = y; P[o + 2] = .05 + (z - .05) * tuck; ao[i] /= 255 }
  const eye = eyelids(P, A, nu, nv, q)
  const back = occiput(P, A, nu, nv, q); for (let i = 0; i < n; i++) ao[i] += (1 - ao[i]) * back[i] * ss(6.5, 6.9, P[i * 3 + 1])
  // рога и шипы намечены на голом черепе, кожа поднимается к ним
  const N0 = normals(P, nu, nv), at0 = sampler(P, N0, A, nu), bare = volume(P, nu, nv, A.V, [0, 7.0, .25]), G = plan(q.bones || {}, q.seed || 1, at0), calm = i => { const u = A.U[i % nu], v = A.V[i / nu | 0]; return u > .78 ? 1 : Math.max(ss(7.36, 7.52, v + u * .06), ss(.68, .78, u)) }, fix = raise(G, P, N0, n, calm, at0); // над глазом кожа остаётся на месте
  for (let j = 0; j < nv; j++) P[j * nu * 3] = P[(j * nu + nu - 1) * 3] = 0
  // место на поверхности: сколько идти по коже вбок от середины и вверх от переносицы — по нему ложится чешуя
  const Q = blur(P, nu, nv, 3), S = new Float32Array(n), T = new Float32Array(n), j0 = A.V.findIndex(v => v > 7.1), d = (a, b) => Math.hypot(Q[a * 3] - Q[b * 3], Q[a * 3 + 1] - Q[b * 3 + 1], Q[a * 3 + 2] - Q[b * 3 + 2])
  for (let j = 0; j < nv; j++) for (let i = 1; i < nu; i++) { const k = j * nu + i; S[k] = S[k - 1] + d(k, k - 1) }
  for (let i = 0; i < nu; i++) { for (let j = j0 + 1; j < nv; j++) { const k = j * nu + i; T[k] = T[k - nu] + d(k, k - nu) } for (let j = j0 - 1; j >= 0; j--) { const k = j * nu + i; T[k] = T[k + nu] - d(k, k + nu) } }
  const N = normals(P, nu, nv); for (let i = 0; i < n; i++) { const k = fix[i * 4 + 3]; if (!k) continue; const o = i * 3, e = i % nu % (nu - 1) ? 1 : 0, m = unit([(N[o] * (1 - k) + fix[i * 4] * k) * e, N[o + 1] * (1 - k) + fix[i * 4 + 1] * k, N[o + 2] * (1 - k) + fix[i * 4 + 2] * k]); N[o] = m[0]; N[o + 1] = m[1]; N[o + 2] = m[2] }
  return { P, N, ao, nu, S, T, cav: hollows(P, N, nu, nv), bare, G, eye }
}
export const DRAKE = {
  hide: 9, neck: 1.22, view: [.10, .62], frame: [[0, 6.86, .55], 3.35], iris: .66, gaze: [.62, .34, .62], slit: 1.25, glow: .85, end: 1.6, own: 1, load: loadDrakes, body: { k: 1.10, w: 1.06, slope: .04, lift: .36, back: .14, hunch: .30 },
  make(s) {
    const q = s.brow ? s : { ...drakeShape(1), ...s }, { nu, nv } = D, A = D.arrays, B = build(q), { P, N } = B, at = sampler(P, N, A, nu), { f, grad, throat } = B.bare, skin = Object.assign((x, y, z) => f(x, y, z), { m: { f, grad } })
    const { eye: E } = B, lid = s => [1, 0].map(m => Array.from({ length: 8 }, (_, i) => E.at(.03 + i / 7 * .94, m).map((v, k) => (E.c[k] + v * E.R * 1.01) * (k ? 1 : s))))
    return Object.assign(f, { set: D, at2: at, lipDark: 0, lipRed: 0, browK: 0, lid, irisK: 1, eye: { c: E.c, r: E.R, dir: unit([.22, -.02, 1]) }, throat, back: (x, y, z) => [x, y, z], teeth: (q.teeth || []).map(([m, v, L, r]) => { const { p, n } = at(...m), e = unit(v); return { p: [[-.03, -.05], [L * .45, .055], [L, .045 - L * .10]].map(([a, b]) => p.map((o, c) => o + e[c] * a + n[c] * b)), r } }), grid: B, bones: B.G, bare: skin, m: { f, grad }, septum: () => null, chin: at(0, 6.225).p[1], q })
  },
  /** Готовый буфер головы: место на раскладке, [вбок по коже, вверх по коже, темнота рта и ноздри (> 0) или край века (< 0)], затенение */
  mesh(f) {
    const { nu, nv } = f.set, A = f.set.arrays, G = f.grid, { P, N, ao } = G, n = nu * nv, V = new Float32Array(n * 2 * STRIDE), I = []
    for (let i = 0; i < n; i++) { const o = i * 3, b = i * STRIDE, inn = A.inn[i] / 255, lid = A.lid[i] / 255
      V.set([P[o], P[o + 1], P[o + 2], N[o], N[o + 1], N[o + 2], A.U[i % nu], A.V[i / nu | 0], G.S[i], G.T[i], inn > .02 ? inn : -lid, Math.max(.25, 1 - 2.3 * Math.max(-.06, G.cav[i])) * (.14 + .86 * (ao[i] + (1 - ao[i]) * Math.max(.9 * ss(6.40, 5.90, P[o + 1]), G.join?.[i] || 0)) ** 1.4) * (G.nook?.[i] ?? 1)], b); V.copyWithin(b + n * STRIDE, b, b + STRIDE); V[b + n * STRIDE] *= -1; V[b + n * STRIDE + 3] *= -1 }
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = j * nu + i, b = a + 1, c = a + nu, e = c + 1; I.push(a, b, e, a, e, c, a + n, e + n, b + n, a + n, c + n, e + n) }
    return { V, idx: new Uint32Array(I) }
  },
  /** Чешуя: какой рисунок, куда идёт второй цвет, щиты, узор */
  coat: (f, d, seed) => ({ uHr: [1, 3, 5].map(i => (parseInt((d.eyeColor || '#000000').slice(i, i + 2), 16) / 255) ** 2.2).concat(0), uCol: d.skinColor, uCol2: d.edgeColor || d.belly, uHair: d.belly, uMean: d.markColor, uGaze: d.nose || '#3a1c18', uBeard: d.paintColor || '#15161a', uK: [9, 0, d.scale || 15, 1], uK2: [d.scales || 0, d.shape?.fold || 0, d.edge || 0, seed % 17], uK3: [d.paint || 0, d.paintGlow || 0, d.paintSide || 0, 1], uWr: [d.plates ?? .6, d.gloss ?? .5, d.mark || 0, d.markK ?? .7], uDeep: d.scarColor || '#c79a86', uWb: [d.bodyScale || 6, { eye: 1, cheek: 2, claw: 3 }[d.scar] || 0, d.cam?.yaw > 0 ? -1 : 1, 0] }),
  grow: bones,
}
