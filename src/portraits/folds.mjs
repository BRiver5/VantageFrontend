/** Волосы одним вылепленным куском. Слой — сплошная поверхность вдоль линий роста, поделённая на складки без щелей:
 *  соседние складки сходятся в общей борозде, гнутся одной волной и расходятся острыми языками только у концов.
 *  Вершина: vUV = [номер складки*2 + поперёк, вдоль 0..1], vR = [место поперёк в единицах сетки, случайное складки, высота гребня], vA — тень борозды и слоя */
import { ss } from './grow.mjs'
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = v => { const l = Math.sqrt(dot(v, v)) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
const wavy = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b }

/** Заготовка: все линии семейства, посчитанные один раз; at(s, t) — точка и нормаль между ними */
export function field(line, s0, s1, M, N, wrap) {
  const G = []; for (let i = 0; i <= M; i++) G.push(line(s0 + (s1 - s0) * i / M))
  let arc = 0; for (let i = 0; i < M; i++) { const j = Math.round(N * .55); arc += Math.hypot(...add(G[i + 1].p[j], G[i].p[j], -1)) }
  const at = (s, t) => {
    let q = (s - s0) / (s1 - s0) * M; q = wrap ? ((q % M) + M) % M : Math.max(-.6, Math.min(M + .6, q)); const i = Math.max(0, Math.min(M - 1, Math.floor(q))), u = q - i, e = Math.min(1.06, Math.max(0, t)) * N, j = Math.min(N - 1, e | 0), v = e - j, A = G[i], B = G[i + 1], p = [0, 0, 0], n = [0, 0, 0]
    for (let k = 0; k < 3; k++) { p[k] = (A.p[j][k] * (1 - v) + A.p[j + 1][k] * v) * (1 - u) + (B.p[j][k] * (1 - v) + B.p[j + 1][k] * v) * u; n[k] = (A.n[j][k] * (1 - v) + A.n[j + 1][k] * v) * (1 - u) + (B.n[j][k] * (1 - v) + B.n[j + 1][k] * v) * u }
    return [p, n]
  }
  return { at, arc, len: s => G[Math.max(0, Math.min(M, Math.round((s - s0) / (s1 - s0) * M)))].len }
}
export const heap = () => ({ V: [], T: [], I: [], id: 0 })
export const packed = m => ({ V: new Float32Array(m.V), T: new Float32Array(m.T), idx: new Uint32Array(m.I) })

/** o: n — складок в слое, a, b — начало и конец, h — подъём слоя, relief — высота складки, hug — прижать точку к голове, tip — с какого места складка сужается (1 — не сужается),
 *  rag — неровность среза, sway — общая волна, flip/hook — загиб концов, curl/turns — завиток, loose — доля отдельных прядей поверх, dim — тень слоя */
export function layer(m, F, s0, s1, r, o) {
  const { n, a = 0, b = 1, h = 0, relief = .05, tip = .6, rag = .1, sway = .05, flip = 0, hook = 0, curl = 0, turns = 3, loose = 0, dim = 1, wrap, side = 1, hookTo = 0, seed = 0, from = .55, wild = .4 } = o, span = s1 - s0
  // складки разной ширины: ровный частокол сразу выдаёт машину
  const W = Array.from({ length: n }, () => .55 + r() * 1.0), sum = W.reduce((x, y) => x + y, 0), strips = []; let c = s0; for (const w of W) { const hw = w / sum * span / 2; strips.push([c + hw, hw, 0]); c += hw * 2 }
  for (let i = 0; i < n * loose; i++) strips.push([s0 + span * r(), span / n * (.16 + .20 * r()), 1])
  for (const [sc, hw, free] of strips) {
    const id = m.id++, seedy = r(), L = F.len(sc), bb = Math.min(1.055, b * (1 + (r() - .5) * rag * 2) + (free ? .03 : 0)), aa = free ? a + (bb - a) * (.25 + .3 * r()) : a, lone = free ? 0 : (r() - .5) * relief * .6, up = h + (free ? relief * .9 : 0), bias = (wavy(sc * 3.1 / span * 2 + seed, 7) - .5) * 2.4, fl = flip * .42 * (.75 + .5 * r() + bias * .3), hk = hook * .40 * (hookTo ? hookTo * (sc < 0 ? -1 : 1) * side * (.5 + .7 * r()) : bias + (r() - .5) * .7), ph = r() * 6.283, tp = tip >= 1 ? 1 : Math.min(.92, tip + (r() - .5) * .22), arc = F.arc * hw * 2 / span
    const M = free ? 6 : 14, K = curl ? 84 : 64, o0 = m.V.length / 12, P = [], Q = [], H = [], R0 = relief * Math.min(1.35, .55 + arc / .22)
    for (let j = 0; j <= K; j++) {
      const t = 1 - (1 - j / K) ** 1.25, v = aa + (bb - aa) * t, x = Math.max(0, (t - tp) / (1 - tp)), wd = tip >= 1 ? 1 : Math.max(.004, 1 - x ** 2.1), grow = free ? ss(0, .3, t) : 1, end = Math.max(0, (t - from) / (1 - from))
      // волна общая для соседей: масса гнётся целиком; своя у складки только малая
      const drift = sc => (sway * ((wavy(sc * 2.2 + seed, v * 2.6 + seed * 1.7) - .5) * 2) + sway * wild * ((wavy(sc * 6 + seed, v * 4.5 + 5) - .5) * 2)) * ss(.02, .35, v) * span / F.arc, sw = drift(sc)
      const s = sc + sw, [c0, n0] = F.at(s, v), [c1] = F.at(s, Math.min(1.06, v + .02)), [c2] = F.at(s, Math.max(0, v - .02)), d = nrm(add(c1, c2, -1)), nn = nrm(add(n0, d, -dot(n0, d))), X = cross(d, nn), an = ph + t * turns * 6.283 * (.85 + .3 * seedy), cu = curl * ss(0, .16, t) * (.8 + .4 * seedy)
      const roll = o.roll ? o.roll * ss(.42, .75, v) : 0, ra = v * (o.rolls ?? 9) + wavy(sc * 2.4 + 5, seed) * 2.2, shift = roll * Math.sin(ra) * .8 + hk * L * (b - a) * .34 * end ** 2 + Math.sin(an) * cu, rise = roll * (Math.cos(ra) + .15) + fl * L * (b - a) * .30 * end ** 2 + (curl ? (Math.cos(an) * .62 + .5) * cu : 0)
      const env = (o.under ? .15 + .85 * ss(o.under - .30, o.under - .06, v) : 1) * ss(0, .16, v) * (.75 + .5 * wavy(sc * 13 + 3, v * 4)) * (1 - .55 * x)
      for (let i = 0; i <= M; i++) {
        const u = i / M * 2 - 1, su = sc + u * hw * wd, q = curl || free ? F.at(s, v)[0] : F.at(su + (wd > .98 ? drift(su) : drift(su) * wd + sw * (1 - wd)), v)[0], wide = curl || free ? add(q, X, u * arc / 2 * wd * grow * (curl ? .92 : 1)) : q
        const lap = wrap ? 1 : ss(-.01, o.lap ?? .07, Math.min(s + u * hw * wd - s0, o.both ? s1 - s - u * hw * wd : 9) / span), dome = Math.max(0, 1 - Math.abs(u) ** 3) ** .8, rib = (wavy(sc * 31 + u * 2.6 + 9, v * 3.2) - .5) * .55 + (wavy(sc * 57 + u * 5.5, v * 5) - .5) * .28, hh = ((dome * (1 + rib) - .22) * R0 + lone * dome) * env * (free ? .5 : 1)
        const at = add(add(wide, nn, (up * ss(0, .12, v) + hh) * lap - .02 * (1 - lap) + rise), X, shift); P.push(o.hug ? o.hug(at, t, v) : at); Q.push(nn); H.push([dome, u, v, t])
      }
    }
    const w = M + 1, at = (j, i) => P[Math.max(0, Math.min(K, j)) * w + Math.max(0, Math.min(M, i))]
    for (let j = 0; j <= K; j++) for (let i = 0; i <= M; i++) {
      const k = j * w + i, d = nrm(add(at(j + 1, i), at(j - 1, i), -1)), e = add(at(j, i + 1), at(j, i - 1), -1); let N = cross(e, d); N = dot(N, N) < 1e-12 ? Q[k] : nrm(N); if (dot(N, Q[k]) < 0) N = N.map(z => -z); N = nrm(add(N, Q[k], .30 + .9 * (1 - H[k][0])))
      const [dome, u, v, t] = H[k]; m.V.push(...P[k], ...N, id * 2 + (u + 1) / 2, a ? v : t * bb, F.arc * (sc + u * hw) / span + (curl ? id : 0), seedy, dome, dim * (.40 + .60 * dome ** .8)); m.T.push(...d)
      if (j < K && i < M) { const z = o0 + k; m.I.push(z, z + w, z + 1, z + 1, z + w, z + w + 1) }
    }
  }
}
