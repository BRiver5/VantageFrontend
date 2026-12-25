/** Драконорождённый. Морда собрана по контурам, как у орка: половина головы на сетке (u, v), девять обведённых образцов, части смешиваются.
 *  Данные — drakes.pack, сборка — scripts/portraits/drakes. Рога, шипы и косы — в bones.mjs, окрас — в drakes.mjs. Ось x — вбок (≥ 0), y — вверх, z — вперёд */
import { rnd, ss } from './grow.mjs'
import { loadPack, STRIDE } from './geom.mjs'
import { grid, hollows, restore, sampler, volume } from './relief.mjs'
import { bones } from './bones.mjs'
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
function build(q) {
  const A = D.arrays, { nu, nv } = D, n = nu * nv, P = new Float32Array(n * 3), ao = new Float32Array(n)
  for (const k of DRAKES) { const w = PARTS.map(p => q[p][k] || 0); if (!w.some(Boolean)) continue; const p = A['p_' + k], a = A['a_' + k]
    for (let i = 0; i < n; i++) { const b = A.mBrow[i] / 255, m = A.mMuz[i] / 255, s = w[0] * b + w[1] * m + w[2] * Math.max(0, 1 - b - m); if (!s) continue; for (let c = 0; c < 3; c++) P[i * 3 + c] += p[i * 3 + c] * s; ao[i] += a[i] * s } }
  for (let i = 0; i < n; i++) { const o = i * 3; let x = P[o] * 1e-4, y = P[o + 1] * 1e-4 + 6.8, z = P[o + 2] * 1e-4
    const face = ss(.55, 1.0, z), low = ss(7.05, 6.55, y) * ss(5.7, 6.2, y)
    x *= 1 + q.muzW * face * ss(7.2, 6.9, y) + q.jaw * low * (1 - face) + q.temple * ss(7.15, 7.5, y)
    z += q.len * ss(.85, 1.55, z) * ss(7.35, 7.0, y) + q.chin * face * ss(6.6, 6.3, y); y += q.crown * ss(7.4, 7.9, y) + (y - 6.6) * q.deep * face * ss(6.6, 6.2, y)
    const u = A.U[i % nu], v = A.V[i / nu | 0]; y += (.018 + q.eye * .10) * Math.exp(-(((u - .42) / .15) ** 2)) * ss(7.19, 7.255, v) * ss(7.46, 7.31, v) // разрез глаза чуть шире
    y -= q.grim * ss(.28, .56, u) * ss(.92, .70, u) * ss(6.34, 6.56, v) * ss(7.0, 6.80, v) // уголок рта ниже: не каждый дракон улыбается
    const hump = ss(-.10, -.85, z) * ss(6.7, 7.3, y); z *= 1 - .17 * hump; y -= .13 * hump
    const tuck = 1 - (q.fem ? .17 : .13) * ss(6.42, 5.95, y); P[o] = i % nu ? x * tuck : 0; P[o + 1] = y; P[o + 2] = .05 + (z - .05) * tuck; ao[i] /= 255 }
  // место на поверхности: сколько идти по коже вбок от середины и вверх от переносицы — по нему ложится чешуя
  const Q = blur(P, nu, nv, 3), S = new Float32Array(n), T = new Float32Array(n), j0 = A.V.findIndex(v => v > 7.1), d = (a, b) => Math.hypot(Q[a * 3] - Q[b * 3], Q[a * 3 + 1] - Q[b * 3 + 1], Q[a * 3 + 2] - Q[b * 3 + 2])
  for (let j = 0; j < nv; j++) for (let i = 1; i < nu; i++) { const k = j * nu + i; S[k] = S[k - 1] + d(k, k - 1) }
  for (let i = 0; i < nu; i++) { for (let j = j0 + 1; j < nv; j++) { const k = j * nu + i; T[k] = T[k - nu] + d(k, k - nu) } for (let j = j0 - 1; j >= 0; j--) { const k = j * nu + i; T[k] = T[k + nu] - d(k, k + nu) } }
  const N = grid(P, nu, nv); return { P, N, ao, nu, S, T, cav: hollows(P, N, nu, nv) }
}
export const DRAKE = {
  hide: 9, neck: 1.22, view: [.10, .62], frame: [[0, 6.86, .55], 3.35], iris: .70, slit: 1, glow: 1.1, end: 1.6, own: 1, load: loadDrakes, body: { k: 1.10, w: 1.06, slope: .04, lift: .36, back: .14, hunch: .30 },
  make(s) {
    const q = s.brow ? s : { ...drakeShape(1), ...s }, { nu, nv } = D, A = D.arrays, B = build(q), { P, N } = B, at = sampler(P, N, A, nu), { f, grad, throat } = volume(P, nu, nv, A.V, [0, 7.0, .25])
    const E = [0, 0, 0, 0]; for (const k in q.brow) D.eye[k].forEach((v, i) => { E[i] += v * q.brow[k] }); E[0] *= 1 + q.temple * ss(7.15, 7.5, E[1])
    const lid = s => [LIDU, LIDL].map(l => Array.from({ length: 8 }, (_, i) => { const t = i / 7 * 3.999, k = t | 0, a = t - k, p = at(...[0, 1].map(c => l[k][c] * (1 - a) + l[k + 1][c] * a)).p; return [p[0] * s, p[1], p[2]] }))
    return Object.assign(f, { set: D, at2: at, lipDark: 0, lipRed: 0, browK: 0, lid, irisK: 1, eye: { c: E.slice(0, 3), r: E[3], dir: unit([.22, -.02, 1]) }, throat, back: (x, y, z) => [x, y, z], teeth: (q.teeth || []).map(([m, v, L, r]) => { const { p, n } = at(...m), e = unit(v); return { p: [[-.03, -.05], [L * .45, .055], [L, .045 - L * .10]].map(([a, b]) => p.map((o, c) => o + e[c] * a + n[c] * b)), r } }), grid: B, m: { f, grad }, septum: () => null, chin: at(0, 6.225).p[1], q })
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
  coat: (f, d, seed) => ({ uCol: d.skinColor, uCol2: d.edgeColor || d.belly, uHair: d.belly, uMean: d.markColor, uGaze: d.nose || '#3a1c18', uBeard: d.paintColor || '#15161a', uK: [9, 0, d.scale || 15, 1], uK2: [d.scales || 0, d.shape?.fold || 0, d.edge || 0, seed % 17], uK3: [d.paint || 0, d.paintGlow || 0, d.paintSide || 0, 1], uWr: [d.plates ?? .6, d.gloss ?? .5, d.mark || 0, d.markK ?? .7], uDeep: d.scarColor || '#c79a86', uWb: [d.bodyScale || 6, { eye: 1, cheek: 2, claw: 3 }[d.scar] || 0, d.cam?.yaw > 0 ? -1 : 1, 0] }),
  grow: bones,
}
