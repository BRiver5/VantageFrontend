/** Частая сетка вокруг рта и носа. Сетка MakeHuman там редкая: растянутая улыбкой губа шла ломаной.
 *  У каждой вершины считается, как место вокруг неё растянуто против исходного лица; новые точки берутся по этим растяжениям, а не по прямой. */
import { STRIDE } from './geom.mjs'
const N = 3, inside = (R, i) => R[i + 1] > 6.28 && R[i + 1] < 7.90 && Math.abs(R[i]) < (R[i + 1] > 7.12 ? .62 : .50) && R[i + 2] > (R[i + 1] > 7.6 ? .95 : R[i + 1] > 7.2 ? 1.2 : .95)
/** Живой коже (flesh.mjs) частая сетка нужна ещё на щеках, челюсти, висках и шее: там висит кожа */
export const WIDE = (R, i) => { const x = Math.abs(R[i]), y = R[i + 1], z = R[i + 2]; return y > 5.30 && y < 7.95 && z > (y > 6.9 ? .55 : .12) && x < (y < 6.2 ? .62 : .70) }
/** plan считается один раз на сетку: какие треугольники дробить, соседи и веса растяжения */
export function plan(A, on = inside) {
  const { idx, vi, pos: R } = A, pick = [], rest = [], use = new Map(), nb = new Map(), edge = new Set()
  for (let t = 0; t < idx.length; t += 3) { const v = [idx[t], idx[t + 1], idx[t + 2]]; if (v.every(k => on(R, vi[k] * 3))) pick.push(v); else { rest.push(...v); for (const k of v) edge.add(vi[k]) } }
  for (const v of pick) for (const k of v) { const p = vi[k]; if (!nb.has(p)) nb.set(p, new Set()); for (const q of v) if (vi[q] !== p) nb.get(p).add(vi[q]) }
  for (const [p, S] of nb) {
    if (edge.has(p)) continue
    const M = [[1e-5, 0, 0], [0, 1e-5, 0], [0, 0, 1e-5]], D = [...S].map(q => [0, 1, 2].map(k => R[q * 3 + k] - R[p * 3 + k])); for (const d of D) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) M[a][b] += d[a] * d[b]
    const [[a, b, c], [d, e, f], [g, h, i]] = M, A1 = e * i - f * h, B1 = f * g - d * i, C1 = d * h - e * g, det = a * A1 + b * B1 + c * C1, I = [[A1, c * h - b * i, b * f - c * e], [B1, a * i - c * g, c * d - a * f], [C1, b * g - a * h, a * e - b * d]].map(r => r.map(v => v / det))
    use.set(p, [...S].map((q, n) => [q, ...I.map(r => r[0] * D[n][0] + r[1] * D[n][1] + r[2] * D[n][2])]))
  }
  // гладкая подгонка сдвига губ: у каждой точки — веса соседей той же губы (по ширине парабола, по высоте и глубине прямая)
  const calm = new Map(), ids = [...use.keys()].filter(p => R[p * 3 + 1] > 6.33 && R[p * 3 + 1] < 6.86), far = (x, y) => { // путь по сетке от середины губы: так верхняя и нижняя различаются и там, где соприкасаются
    let s = 0, m = 9; for (const p of nb.keys()) { const d = Math.hypot(R[p * 3] - x, R[p * 3 + 1] - y, (R[p * 3 + 2] - 1.6) * .5); if (d < m) m = d, s = p }
    const L = new Map([[s, 0]]), go = [s]; while (go.length) { const p = go.shift(); for (const q of nb.get(p) || []) { const l = L.get(p) + Math.hypot(...[0, 1, 2].map(k => R[p * 3 + k] - R[q * 3 + k])); if (l < (L.get(q) ?? 9) - 1e-6) L.set(q, l), go.push(q) } } return L
  }, dn = far(0, 6.53), up = far(0, 6.68), low = p => (dn.get(p) ?? 9) < (up.get(p) ?? 9)
  for (const p of ids) {
    const [x0, y0, z0] = [0, 1, 2].map(k => R[p * 3 + k]), k = Math.min(1, (y0 - 6.33) / .08, (6.86 - y0) / .10, (.46 - Math.abs(x0)) / .12); if (k <= 0) continue
    const Q = [], M = Array.from({ length: 5 }, (_, i) => Array.from({ length: 5 }, (_, j) => i === j ? [0, 1e-3, 1e-3, 1e-3, 1e-2][i] : 0))
    for (const q of ids) { const x = (R[q * 3] - x0) / .1, y = (R[q * 3 + 1] - y0) / .1, z = (R[q * 3 + 2] - z0) / .1, r = x * x / 1.0 + y * y / .30 + z * z / .8; if (r > 5 || low(q) !== low(p) && Math.max(Math.abs(x0), Math.abs(R[q * 3])) < .262) continue; const w = Math.exp(-r), b = [1, x, y, z, x * x]; Q.push([q, w, b]); for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) M[i][j] += w * b[i] * b[j] }
    const e = [1, 0, 0, 0, 0]; for (let i = 0; i < 5; i++) for (let r = i + 1; r < 5; r++) { const f = M[r][i] / M[i][i]; for (let c = i; c < 5; c++) M[r][c] -= f * M[i][c]; e[r] -= f * e[i] }
    for (let i = 4; i >= 0; i--) { for (let c = i + 1; c < 5; c++) e[i] -= M[i][c] * e[c]; e[i] /= M[i][i] }
    calm.set(p, { k, W: Q.map(([q, w, b]) => [q, w * b.reduce((s, v, i) => s + v * e[i], 0)]) })
  }
  return { pick, rest, use, calm, edge }
}
/** Улыбка складывается из многих сдвигов и ложится зубцами — сдвиг губ сглаживается (правит P) */
export function soothe(P, A, X) {
  const R = A.pos, to = []; for (const [p, { k, W }] of X.calm) for (let i = 0; i < 3; i++) { let v = 0; for (const [q, w] of W) v += w * (P[q * 3 + i] - R[q * 3 + i]); to.push([p * 3 + i, (v - P[p * 3 + i] + R[p * 3 + i]) * k]) }
  for (const [i, v] of to) P[i] += v
}
/** Разбиение зависит только от сетки, поэтому считается один раз: точки (вершина, вес), треугольники и какие точки совпадают поверх шва */
function weave(n0, A, X) {
  const at = [0], who = [], wt = [], tri = [], seen = new Map(), weld = Int32Array.from(A.vi), same = new Map(), seam = []; let n = n0, m = A.pos.length / 3; const more = []
  const point = (v, b) => { const live = b.map((w, i) => [w, v[i]]).filter(q => q[0]); if (live.length === 1) return live[0][1]; const key = live.map(([w, k]) => k + ':' + w).sort().join('|'), old = seen.get(key); if (old !== undefined) return old
    for (const [w, k] of live) who.push(k), wt.push(w); at.push(who.length); const q = live.map(([w, k]) => A.vi[k] + ':' + w).sort().join('|'); let id = same.get(q); if (id === undefined) { same.set(q, id = m++); if (live.length === 2 && live.every(([, k]) => X.edge.has(A.vi[k]))) seam.push([id, A.vi[live[0][1]], A.vi[live[1][1]], live[0][0] / N]) } more.push(id); seen.set(key, n); return n++ }
  for (const v of X.pick) for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) { const p = (a, b) => point(v, [N - a - b, a, b]); tri.push(p(i, j), p(i + 1, j), p(i, j + 1)); if (i + j < N - 1) tri.push(p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)) }
  const list = X.rest.concat(tri), id = new Int32Array(n); id.set(weld); id.set(more, n0); return { n, at: Int32Array.from(at), who: Int32Array.from(who), wt: Float64Array.from(wt), idx: n > 65535 ? new Uint32Array(list) : new Uint16Array(list), weld: id, count: m, seam }
}
export function refine({ V }, A, P, X) {
  const R = A.pos, n0 = V.length / STRIDE, T = X.woven ||= weave(n0, A, X), J = new Float64Array(R.length * 3), W = new Float32Array(T.n * STRIDE), has = X.has ||= new Uint8Array(R.length / 3); W.set(V)
  // растяжение считается от сдвига, поэтому недостающее направление (вглубь) остаётся как было
  for (const [p, Q] of X.use) { has[p] = 1; const o = p * 9; for (const [q, a, b, c] of Q) for (let k = 0; k < 3; k++) { const d = P[q * 3 + k] - R[q * 3 + k] - P[p * 3 + k] + R[p * 3 + k]; J[o + k * 3] += a * d; J[o + k * 3 + 1] += b * d; J[o + k * 3 + 2] += c * d } }
  const o = new Float64Array(STRIDE)
  for (let i = 0; i < T.n - n0; i++) {
    const a = T.at[i], b = T.at[i + 1]; o.fill(0); for (let e = a; e < b; e++) { const k = T.who[e] * STRIDE, w = T.wt[e]; for (let c = 0; c < STRIDE; c++) o[c] += V[k + c] * w / N }
    for (let e = a; e < b; e++) { const k = T.who[e], p = A.vi[k]; if (!has[p]) continue; const w = T.wt[e], m = p * 9, d0 = o[8] - V[k * STRIDE + 8], d1 = o[9] - V[k * STRIDE + 9], d2 = o[10] - V[k * STRIDE + 10]; for (let c = 0; c < 3; c++) o[c] += .5 * w / N * (J[m + c * 3] * d0 + J[m + c * 3 + 1] * d1 + J[m + c * 3 + 2] * d2) }
    const l = Math.hypot(o[3], o[4], o[5]) || 1; o[3] /= l; o[4] /= l; o[5] /= l; W.set(o, (n0 + i) * STRIDE)
  }
  return { V: W, idx: T.idx }
}
