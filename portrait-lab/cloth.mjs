/** Одежда по телу: берём кожу ниже линии ворота, отводим наружу, разглаживаем, режем по вороту, даём толщину края */
import { STRIDE, normals } from './geom.mjs'
import { ss } from './grow.mjs'
/** Линия ворота: > 0 — под тканью. Исходные координаты: ось шеи (0, z .1), ключицы y ≈ 5.6 */
const fromNeck = (x, y, z) => Math.hypot(x, (z - .12) * .95) + (6.0 - y) * .75
export const CUTS = {
  crew: (x, y, z) => fromNeck(x, y, z) - .92,
  vee: (x, y, z) => fromNeck(x, y, z) - .90 - (z > .2 ? 1.05 * Math.max(0, 1 - Math.abs(x) / .46) : 0),
  deep: (x, y, z) => fromNeck(x, y, z) - .98 - (z > .2 ? 1.75 * Math.max(0, 1 - Math.abs(x) / .62) : 0),
  open: (x, y, z) => fromNeck(x, y, z) - .98 - (z > .2 ? 9 * Math.max(0, 1 - Math.abs(x) / (.34 + .10 * Math.max(0, 5.4 - y))) : 0),
  wide: (x, y, z) => fromNeck(x, y, z) - 1.42 - (z > .2 ? .35 * ss(.9, 0, Math.abs(x)) : 0),
  square: (x, y, z) => z > .25 ? Math.max(Math.abs(x) - .66, 5.22 - y) : fromNeck(x, y, z) - 1.15,
  bib: (x, y, z) => { const s = .075 - Math.abs(Math.abs(x) - .56); return z > .2 ? Math.max(s, Math.min(.63 - Math.abs(x), 5.32 - y)) : s },
  high: (x, y, z) => 6.16 - .10 * ss(.2, .9, z) - y,
  stand: (x, y, z) => 5.98 - y - (z > .3 ? .5 * Math.max(0, 1 - Math.abs(x) / .16) : 0),
  mantle: (x, y, z) => fromNeck(x, y, z) - .80,
}
export const coverAt = (o, x, y, z) => { const g = CUTS[o.cut || 'crew'](x, y, z); return /high|stand/.test(o.cut) ? g : Math.min(g, (6.12 - y) * 1.5) }
/** under — поверхность слоя ниже: верхний слой всегда лежит поверх неё */
export function garment(P, N, A, { cut = 'crew', t = .05, puff = 0, smooth = 6, flare = 0, thick = .028, collar = 0 }, under = P) {
  const g0 = CUTS[cut], f = (x, y, z) => cut === 'high' || cut === 'stand' ? g0(x, y, z) : Math.min(g0(x, y, z), (6.12 - y) * 1.5), nv = P.length / 3, sd = new Float32Array(nv), Q = new Float32Array(P), F = A.idx, vi = A.vi, nb = Array.from({ length: nv }, () => null), T = []
  for (let i = 0; i < nv; i++) sd[i] = f(A.pos[i * 3], A.pos[i * 3 + 1], A.pos[i * 3 + 2])
  for (let k = 0; k < F.length; k += 3) { const a = vi[F[k]], b = vi[F[k + 1]], c = vi[F[k + 2]]; if (Math.max(sd[a], sd[b], sd[c]) < -.25 || A.pos[a * 3 + 1] > 6.7) continue; T.push([a, b, c]); for (const [i, j, l] of [[a, b, c], [b, c, a], [c, a, b]]) (nb[i] ||= new Set()).add(j).add(l) }
  const on = []; for (let i = 0; i < nv; i++) if (nb[i]) { on.push(i); nb[i] = [...nb[i]] }
  // разгладить тело под тканью, потом отвести
  for (let s = 0; s < smooth; s++) { const q = new Float32Array(Q); for (const i of on) { const m = nb[i]; for (let k = 0; k < 3; k++) { let a = 0; for (const j of m) a += q[j * 3 + k]; Q[i * 3 + k] = q[i * 3 + k] * .5 + a / m.length * .5 } } }
  const flat = Uint16Array.from(T.flat()), id = Uint16Array.from({ length: nv }, (_, i) => i), M = normals(Q, id, flat)
  for (const i of on) { const x = A.pos[i * 3], y = A.pos[i * 3 + 1], z = A.pos[i * 3 + 2], up = ss(5.5, 6.1, y), out = t + puff * ss(5.9, 5.2, y) + flare * up * up, fold = puff * .35 * Math.sin(x * 9 + Math.sin(y * 4 + z * 3) * 1.6) * ss(6, 5.3, y); let push = 0; for (let k = 0; k < 3; k++) push += (under[i * 3 + k] - Q[i * 3 + k]) * M[i * 3 + k]; for (let k = 0; k < 3; k++) Q[i * 3 + k] += M[i * 3 + k] * (out + fold + Math.max(0, push)) }
  const top = new Float32Array(under); for (const i of on) if (sd[i] > -.1) for (let k = 0; k < 3; k++) top[i * 3 + k] = Q[i * 3 + k]
  const M2 = normals(Q, id, flat), Tq = T, V = [], I = [], seen = new Map()
  const put = (i, j, h, inner) => { // точка на ребре i–j, где линия ворота
    const key = i === j ? i : (i < j ? i + '-' + j : j + '-' + i) + (inner ? 'i' : ''), g = (X, k) => X[i * 3 + k] * (1 - h) + X[j * 3 + k] * h, n = [0, 1, 2].map(k => g(mP, k)), l = Math.hypot(...n) || 1; if (seen.has(key)) return seen.get(key)
    const o = V.length / STRIDE, r = [0, 1, 2].map(k => g(isP, k)), d = sP[i] * (1 - h) + sP[j] * h
    for (let k = 0; k < 3; k++) V.push(g(qP, k) - (inner ? n[k] / l * thick : 0)); for (let k = 0; k < 3; k++) V.push(inner ? n[k] / l * .4 : n[k] / l); V.push(d, 0, ...r, inner ? .45 : (uP[i] * (1 - h) + uP[j] * h) / 255 * .3 + .7); seen.set(key, o); return o }
  // у ворота сетка мельче: линия считается по самой функции, а не по редким вершинам
  const isP = Array.from(A.pos), sP = Array.from(sd), qP = Array.from(Q), mP = Array.from(M2), uP = Array.from({ length: nv }, (_, i) => A.ao?.[i] ?? 255), md = new Map()
  const half = (a, b) => { const k = a < b ? a * 1e5 + b : b * 1e5 + a; let i = md.get(k); if (i == null) { i = sP.length; md.set(k, i); for (const X of [isP, qP, mP]) for (let c = 0; c < 3; c++) X.push((X[a * 3 + c] + X[b * 3 + c]) / 2); uP.push((uP[a] + uP[b]) / 2); sP.push(f(isP[i * 3], isP[i * 3 + 1], isP[i * 3 + 2])) } return i }
  let fine = Tq; for (let s = 0; s < 3; s++) { const cutIt = new Set(), ed = (a, b) => a < b ? a * 1e5 + b : b * 1e5 + a; for (const [a, b, c] of fine) if (Math.min(Math.abs(sP[a]), Math.abs(sP[b]), Math.abs(sP[c])) < .16 || sP[a] > 0 !== sP[b] > 0 || sP[b] > 0 !== sP[c] > 0) for (const [x, y] of [[a, b], [b, c], [c, a]]) cutIt.add(ed(x, y))
    fine = fine.flatMap(([a, b, c]) => { const x = cutIt.has(ed(a, b)) ? half(a, b) : 0, y = cutIt.has(ed(b, c)) ? half(b, c) : 0, z = cutIt.has(ed(c, a)) ? half(c, a) : 0, n = (x ? 1 : 0) + (y ? 1 : 0) + (z ? 1 : 0); if (!n) return [[a, b, c]]; if (n === 3) return [[a, x, z], [x, b, y], [z, y, c], [x, y, z]]; if (n === 1) return x ? [[a, x, c], [x, b, c]] : y ? [[a, b, y], [a, y, c]] : [[a, b, z], [z, b, c]]; return !z ? [[x, b, y], [a, x, y], [a, y, c]] : !x ? [[z, y, c], [a, b, y], [a, y, z]] : [[a, x, z], [x, b, c], [x, c, z]] }) }
  const rim = [] // отрезки края: [вершина ткани, следующая, изнанка, изнанка следующей]
  for (const t3 of fine) { const S = t3.map(i => sP[i]); if (S.every(x => x <= 0)) continue; const ring = [], edge = []
    for (let k = 0; k < 3; k++) { const a = t3[k], b = t3[(k + 1) % 3]; if (sP[a] > 0) ring.push([a, a, 0]); if (sP[a] > 0 !== sP[b] > 0) { const e = [a, b, sP[a] / (sP[a] - sP[b])]; ring.push(e); sP[a] > 0 ? edge.unshift(e) : edge.push(e) } }
    const ids = ring.map(e => put(...e)); for (let k = 1; k < ids.length - 1; k++) I.push(ids[0], ids[k], ids[k + 1])
    if (edge.length === 2) { const [a, b] = edge.map(e => put(...e)), [c, d] = edge.map(e => put(...e, true)); I.push(a, b, c, b, d, c); rim.push([a, b, c, d]) } }
  hem(V, I, rim, collar)
  return { V: new Float32Array(V), idx: new Uint16Array(I), top }
}
/** Край ворота: сгладить линию, а если нужен отложной воротник — вырастить его от края наружу */
function hem(V, I, rim, w) {
  const at = i => [V[i * STRIDE], V[i * STRIDE + 1], V[i * STRIDE + 2]], nx = new Map(), pv = new Map(), inn = new Map(); for (const [a, b, c, d] of rim) if (a !== b) { nx.set(a, b); pv.set(b, a); inn.set(a, c); inn.set(b, d) }
  const all = [...inn.keys()], was = new Map(all.map(i => [i, at(i)])), no = new Map(all.map((i, k) => [i, k])), A = Int32Array.from(all, i => no.get(pv.get(i)) ?? -1), B = Int32Array.from(all, i => no.get(nx.get(i)) ?? -1)
  let x = Float64Array.from(all.flatMap(at)), y = x.slice(); for (let s = 0; s < 160; s++) { for (let i = 0; i < A.length; i++) if (A[i] >= 0 && B[i] >= 0) for (let k = 0; k < 3; k++) y[i * 3 + k] = x[i * 3 + k] * .5 + (x[A[i] * 3 + k] + x[B[i] * 3 + k]) * .25; [x, y] = [y, x] }
  const X = new Map(all.map((i, k) => [i, [x[k * 3], x[k * 3 + 1], x[k * 3 + 2]]]))
  for (const i of all) { const p = X.get(i), q = was.get(i); for (let k = 0; k < 3; k++) { V[i * STRIDE + k] = p[k]; V[inn.get(i) * STRIDE + k] += p[k] - q[k] } }
  if (!w) return
  const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l) }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], F = new Map()
  let dirs = new Map(all.map(i => { const a = X.get(pv.get(i) ?? i), b = X.get(nx.get(i) ?? i), o = i * STRIDE; return [i, { n: [V[o + 3], V[o + 4], V[o + 5]], t: unit(b.map((v, k) => v - a[k])) }] }))
  for (let s = 0; s < 24; s++) { const Y = new Map(); for (const [i, e] of dirs) { const a = dirs.get(pv.get(i)) || e, b = dirs.get(nx.get(i)) || e; Y.set(i, { n: unit(e.n.map((v, k) => v * 2 + a.n[k] + b.n[k])), t: unit(e.t.map((v, k) => v * 2 + a.t[k] + b.t[k])) }) } dirs = Y }
  let sg = 0; for (const i of all) { const e = dirs.get(i), c = cr(e.n, e.t), p = X.get(i); sg += c[1] * -1 + c[0] * Math.sign(p[0]) * .5 } sg = Math.sign(sg) || 1
  const rows = [[0, -.01, -.8, .2], [-.05, .045, -.6, .8], [.12, .085, 0, 1], [.6, .075, .1, 1], [1, .035, .5, .9], [.97, .0, 1, 0]]
  for (const i of all) { const { n, t } = dirs.get(i), c = cr(n, t).map(x => x * sg), p = X.get(i), o = i * STRIDE, W = w * (.75 + .45 * Math.max(0, Math.min(1, p[2] * 1.2))); F.set(i, V.length / STRIDE)
    for (const [d, h, nc, nn] of rows) V.push(...p.map((v, k) => v + c[k] * d * W + n[k] * h), ...unit(n.map((v, k) => v * nn + c[k] * nc)), Math.max(.001, (1 - d) * W), 0, ...[0, 1, 2].map(k => V[o + 8 + k] + c[k] * d * W), d < 0 ? .8 : 1) }
  for (const [a, b] of nx) { const p = F.get(a), q = F.get(b); for (let r = 0; r < rows.length - 1; r++) I.push(p + r, q + r, p + r + 1, p + r + 1, q + r, q + r + 1) }
}
