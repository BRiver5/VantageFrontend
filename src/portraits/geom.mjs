import { warp, drape } from './faces.mjs'
import { point } from './ears.mjs'
/** Голова из ползунков: морфы → вершины, вещи натягиваются по привязке */
const TYPES = { float32: Float32Array, uint16: Uint16Array, int16: Int16Array, uint8: Uint8Array }
export async function loadPack(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ': ' + r.status)
  // сетки лежат сжатыми, байты чисел разложены по разрядам (scripts/portraits/squeeze.py)
  const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(b).getUint32(0, true)
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)))
  for (const [k, [t, at, len]] of Object.entries(head.arrays)) {
    const T = TYPES[t], w = T.BYTES_PER_ELEMENT, src = new Uint8Array(b, 4 + n + at, len * w), out = new Uint8Array(len * w); for (let k = 0; k < w; k++) for (let i = 0, o = k * len; i < len; i++) out[i * w + k] = src[o + i]
    head.arrays[k] = new T(out.buffer)
  }
  return head
}
/** Пары морфов: один ползунок от −1 до +1 */
const PAIRS = [['decr', 'incr'], ['down', 'up'], ['in', 'out'], ['backward', 'forward'], ['concave', 'convex'], ['compress', 'uncompress']]
export function sliders(names) {
  const out = {}, set = new Set(names)
  for (const n of names) {
    if (/^(caucasian|african|asian|female|male)-/.test(n)) continue
    let done = false
    for (const [a, b] of PAIRS) if (n.endsWith('-' + a) && set.has(n.slice(0, -a.length) + b)) { out[n.slice(0, -a.length - 1) + (a === 'decr' ? '' : a === 'in' || a === 'down' || a === 'backward' ? ':' + b : '')] = [n, n.slice(0, -a.length) + b]; done = true }
      else if (n.endsWith('-' + b) && set.has(n.slice(0, -b.length) + a)) done = true
    if (!done) out[n] = [null, n]
  }
  return out
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
/** Кожа снаружи: всё, до чего можно дойти по сетке от макушки, не переступая край век. 1 — наружная, 2 — сам край, 0 — изнанка */
function outside({ pos, vi, idx }) {
  const n = pos.length / 3, nb = Array.from({ length: n }, () => []), o = new Uint8Array(n), edge = [4555, 4556]; for (let i = 3651; i <= 3676; i++) edge.push(i)
  for (let t = 0; t < idx.length; t += 3) for (let e = 0; e < 3; e++) { const a = vi[idx[t + e]], b = vi[idx[t + (e + 1) % 3]]; nb[a].push(b); nb[b].push(a) }
  for (const i of edge) { o[i] = 2; let m = 9, k = 0; for (let j = 0; j < n; j++) { const d = Math.hypot(pos[j * 3] + pos[i * 3], pos[j * 3 + 1] - pos[i * 3 + 1], pos[j * 3 + 2] - pos[i * 3 + 2]); if (d < m && nb[j].length) m = d, k = j } o[k] = 2 }
  let top = 0; for (let i = 0; i < n; i++) if (pos[i * 3 + 1] > pos[top * 3 + 1] && nb[i].length) top = i
  const go = [top]; o[top] = 1; while (go.length) for (const b of nb[go.pop()]) if (!o[b]) o[b] = 1, go.push(b)
  return o
}
export class Head {
  constructor(base) { this.b = base; this.a = base.arrays; this.sl = sliders(Object.keys(base.morphs)); this.out = outside(this.a) }
  /** d: { sex 0 жен..1 муж, age 0 ребёнок · .5 молодой · 1 старый, race:[евр, афр, азиат], muscle, weight 0..1, m:{ползунок: значение} } */
  weights(d) {
    const w = {}, add = (k, v) => { if (v && this.b.morphs[k]) w[k] = (w[k] || 0) + v }
    const sex = { female: 1 - d.sex, male: d.sex }, ag = clamp(d.age, 0, 1), age = { child: Math.max(0, 1 - ag * 2), young: 1 - Math.abs(ag - .5) * 2, old: Math.max(0, ag * 2 - 1) }
    const rs = d.race[0] + d.race[1] + d.race[2] || 1, race = { caucasian: d.race[0] / rs, african: d.race[1] / rs, asian: d.race[2] / rs }
    const three = x => ({ min: Math.max(0, 1 - x * 2), average: 1 - Math.abs(x - .5) * 2, max: Math.max(0, x * 2 - 1) }), mu = three(d.muscle ?? .5), we = three(d.weight ?? .5)
    for (const s in sex) for (const a in age) { const k = sex[s] * age[a]; if (!k) continue; for (const r in race) add(`${r}-${s}-${a}`, k * race[r]); const a2 = a === 'child' ? 'young' : a; for (const m in mu) for (const q in we) add(`${s}-${a2}-${m}m-${q}w`, k * mu[m] * we[q]) }
    for (const [k, v] of Object.entries(d.m || {})) { const p = this.sl[k]; if (!p) { if (!/^[kvb]-/.test(k)) console.warn('нет ползунка', k); continue } if (v < 0 && p[0]) add(p[0], -v); else if (v > 0 || !p[0]) add(p[1], v) }
    return w
  }
  /** Сгладить нормали лица: тени на нём уже нарисованы, мелкая рябь сетки дала бы лишние складки */
  even(N, times) {
    const { vi, idx, pos: R } = this.a; if (!this.near) { this.near = new Map(); const on = i => i < 5235 && Math.abs(R[i * 3]) < .70 && R[i * 3 + 1] > 5.9 && R[i * 3 + 2] > .35; for (let t = 0; t < idx.length; t += 3) { const v = [vi[idx[t]], vi[idx[t + 1]], vi[idx[t + 2]]]; for (const a of v) if (on(a)) for (const b of v) if (a !== b && b < 5235) this.near.has(a) ? this.near.get(a).add(b) : this.near.set(a, new Set([b])) } }
    for (; times--;) { const W = N.slice(); for (const [i, S] of this.near) { const v = [0, 0, 0]; for (const j of S) for (let k = 0; k < 3; k++) v[k] += W[j * 3 + k] / S.size; for (let k = 0; k < 3; k++) v[k] = v[k] * .6 + W[i * 3 + k] * .4; const l = Math.hypot(...v) || 1; for (let k = 0; k < 3; k++) N[i * 3 + k] = v[k] / l } }
  }
  /** Под готовой росписью впадины не темним второй раз */
  lit(o, on) { if (on) for (const i of this.near.keys()) o[i] = Math.max(o[i], 235); return o }
  shape(d) {
    const P = new Float32Array(this.a.pos)
    for (const [k, v] of Object.entries(this.weights(d))) { const q = this.a['mi:' + k], e = this.a['md:' + k], s = this.b.morphs[k] * v; for (let i = 0; i < q.length; i++) { const j = q[i] * 3; P[j] += e[i * 3] * s; P[j + 1] += e[i * 3 + 1] * s; P[j + 2] += e[i * 3 + 2] * s } }
    if (d.ear) point(P, this.a, d.ear)
    drape(warp(P, this.a.pos, d.m), this.a.pos, d.m, this.out); return d.mold ? mold(P, d.mold, [this.a.eye_l, this.a.eye_r], this.out) : P
  }
}
/** Лепка по точкам: каждая точка лица тянет кожу вокруг себя, между точками сдвиг плавный. o: { p: [x, y, dx, dy, dz, …] в местах готовой головы, w: веса решения }.
 *  Сдвиг зависит только от места спереди и гаснет к затылку и к плечам, поэтому виски и челюсть едут вместе с контуром */
const rbf = q => q > 0 ? Math.sqrt(q + .0016) : .04
export function mold(P, { p, w, back = [-1.1, -.1], low = [5.35, 5.95] }, eyes = [], skin) {
  const n = p.length / 2, ball = ids => { const { c, r } = eyeball(P, ids); return { c, r } }, was = eyes.map(ball), hug = []
  was.forEach(({ c, r }, e) => { for (let i = 0; i < 5235 * 3; i += 3) { if (skin && !skin[i / 3]) continue; const q = Math.hypot(P[i] - c[0], P[i + 1] - c[1], P[i + 2] - c[2]) / r; if (q > .97 && q < 1.8 && P[i + 2] > c[2]) hug.push([e, i, Math.min(q, 1.12)]) } })
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2]; if (y < low[0] || z < back[0]) continue
    const t = clamp((z - back[0]) / (back[1] - back[0]), 0, 1), u = clamp((y - low[0]) / (low[1] - low[0]), 0, 1), k = t * t * (3 - 2 * t) * u * u * (3 - 2 * u), o = [0, 0, 0]
    for (let j = 0; j < n; j++) { const a = x - p[j * 2], b = y - p[j * 2 + 1], f = rbf(a * a + b * b); for (let c = 0; c < 3; c++) o[c] += f * w[j * 3 + c] }
    for (let c = 0; c < 3; c++) P[i + c] += k * (o[c] + w[n * 3 + c] + w[n * 3 + 3 + c] * x + w[n * 3 + 6 + c] * y)
  }
  // веко остаётся лежать на глазном яблоке, куда бы его ни потянули
  const now = eyes.map(ball); for (const [e, i, q] of hug) { const { c, r } = now[e], a = (q * r) ** 2 - (P[i] - c[0]) ** 2 - (P[i + 1] - c[1]) ** 2; if (a > 0) P[i + 2] = Math.max(P[i + 2], c[2] + Math.sqrt(a)) }
  return P
}
/** Вершины вещи по трём опорным точкам головы */
export function fit(item, P, rest) {
  const { bind, w, off } = item.arrays, n = bind.length / 3, O = new Float32Array(n * 3), sc = [1, 1, 1]
  'xyz'.split('').forEach((ax, a) => { const s = item.scale[ax]; if (s) sc[a] = Math.abs(P[s[0] * 3 + a] - P[s[1] * 3 + a]) / s[2] })
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) O[i * 3 + a] = P[bind[i * 3] * 3 + a] * w[i * 3] + P[bind[i * 3 + 1] * 3 + a] * w[i * 3 + 1] + P[bind[i * 3 + 2] * 3 + a] * w[i * 3 + 2] + off[i * 3 + a] * sc[a]
  return O
}
export function normals(P, vi, idx) {
  const N = new Float32Array(P.length)
  for (let t = 0; t < idx.length; t += 3) { const a = vi[idx[t]] * 3, b = vi[idx[t + 1]] * 3, c = vi[idx[t + 2]] * 3, e0 = P[b] - P[a], e1 = P[b + 1] - P[a + 1], e2 = P[b + 2] - P[a + 2], f0 = P[c] - P[a], f1 = P[c + 1] - P[a + 1], f2 = P[c + 2] - P[a + 2], x = e1 * f2 - e2 * f1, y = e2 * f0 - e0 * f2, z = e0 * f1 - e1 * f0; for (const i of [a, b, c]) { N[i] += x; N[i + 1] += y; N[i + 2] += z } }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l }
  return N
}
/** Впадины именно этого лица темнее, выступы светлее: ao × кривизна */
export function cavity(P, N, A) {
  const n = P.length / 3, S = new Float32Array(P.length), c = new Float32Array(n), F = A.idx, vi = A.vi
  for (let t = 0; t < F.length; t += 3) for (let e = 0; e < 3; e++) { const a = vi[F[t + e]], b = vi[F[t + (e + 1) % 3]]; for (let k = 0; k < 3; k++) { S[a * 3 + k] += P[b * 3 + k] - P[a * 3 + k]; S[b * 3 + k] += P[a * 3 + k] - P[b * 3 + k] } c[a]++; c[b]++ }
  const o = new Uint8Array(n); for (let i = 0; i < n; i++) { const j = i * 3, q = c[i] ? (S[j] * N[j] + S[j + 1] * N[j + 1] + S[j + 2] * N[j + 2]) / c[i] : 0; o[i] = Math.max(0, Math.min(255, (A.ao ? A.ao[i] : 255) * (1 - Math.max(-.12, Math.min(.30, q * 20))) * .92)) }
  return o
}
/** Чередующийся буфер: место 3, нормаль 3, uv 2, исходное место 3, затенение 1 */
export const STRIDE = 12
export function mesh(P, N, vi, uv, idx, rest, ao) {
  const V = new Float32Array(vi.length * STRIDE)
  for (let i = 0; i < vi.length; i++) { const j = vi[i] * 3, o = i * STRIDE; for (let k = 0; k < 3; k++) { V[o + k] = P[j + k]; V[o + 3 + k] = N[j + k]; V[o + 8 + k] = rest ? rest[j + k] : P[j + k] } V[o + 6] = uv[i * 2]; V[o + 7] = uv[i * 2 + 1]; V[o + 11] = ao ? ao[vi[i]] / 255 : 1 }
  return { V, idx }
}
/** Глаз: шар по опорным точкам века; uv — направление от центра */
export function eyeball(P, ids, out = 0) {
  const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const i of ids) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i * 3 + k]); hi[k] = Math.max(hi[k], P[i * 3 + k]) }
  const c = lo.map((x, k) => (x + hi[k]) / 2 + (k > 1 ? out : 0)), r = (hi[0] - lo[0] + hi[1] - lo[1]) / 4, nu = 32, nv = 20, V = [], idx = []
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i / nu * 6.28319, b = j / nv * 2.2, n = [Math.cos(a) * Math.sin(b), Math.sin(a) * Math.sin(b), Math.cos(b)]; V.push(c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r, ...n, 0, 0, ...n, 1); if (j < nv && i < nu) { const q = j * (nu + 1) + i; idx.push(q, q + nu + 1, q + 1, q + 1, q + nu + 1, q + nu + 2) } }
  return { V: new Float32Array(V), idx: new Uint16Array(idx), c, r }
}
/** Края век как параболы y = a + bx + cx² в долях радиуса глаза: по ним ложится тень и кромка. Номера вершин — ободок левого глаза, у правого те же минус 2596 */
export const UP = [3671, 3670, 3669, 3652, 3651, 3653, 3654, 3655]
export const LOW = [3661, 3662, 3663, 3664, 3665, 3666, 3667, 3668]
export function lids(P, e, side) { const at = ids => ids.map(i => { const j = (side > 0 ? i : i - 2596) * 3; return [P[j], P[j + 1], P[j + 2]] }); return arcs(e, at(UP), at(LOW)) }
export function arcs(e, up, low) {
  const arc = l => {
    const M = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]
    for (const p of l) { const q = p.map((v, k) => v - e.c[k]), n = Math.hypot(...q), x = q[0] / n, v = [1, x, x * x, q[1] / n]; for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) M[a][b] += v[a] * v[b] }
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (a !== b) { const k = M[b][a] / M[a][a]; for (let c = a; c < 4; c++) M[b][c] -= M[a][c] * k }
    return M.map((r, a) => r[3] / r[a])
  }
  return [arc(up), arc(low)]
}
