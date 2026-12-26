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
  const girth = j => { let a = 0; for (let i = 0; i < M; i++) a += Math.hypot(...add(G[i + 1].p[j], G[i].p[j], -1)); return a }, broad = Math.max(arc, girth(Math.round(N * .12)), girth(Math.round(N * .30))) // самое широкое место: у собранных волос это лоб, а не середина
  const at = (s, t) => {
    let q = (s - s0) / (s1 - s0) * M; q = wrap ? ((q % M) + M) % M : Math.max(-.6, Math.min(M + .6, q)); const i = Math.max(0, Math.min(M - 1, Math.floor(q))), u = q - i, e = Math.min(1.06, Math.max(0, t)) * N, j = Math.min(N - 1, e | 0), v = e - j, A = G[i], B = G[i + 1], p = [0, 0, 0], n = [0, 0, 0]
    for (let k = 0; k < 3; k++) { p[k] = (A.p[j][k] * (1 - v) + A.p[j + 1][k] * v) * (1 - u) + (B.p[j][k] * (1 - v) + B.p[j + 1][k] * v) * u; n[k] = (A.n[j][k] * (1 - v) + A.n[j + 1][k] * v) * (1 - u) + (B.n[j][k] * (1 - v) + B.n[j + 1][k] * v) * u }
    return [p, n]
  }
  return { at, arc, broad, len: s => G[Math.max(0, Math.min(M, Math.round((s - s0) / (s1 - s0) * M)))].len }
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

/** Тонкие пряди поверх сплошной подложки: сотни узких лент лежат по тем же линиям роста, начинаются на разной глубине и сходят в остриё.
 *  o: n — сколько, w — ширина [от, до], len — доля линии [от, до], a — где начинаются [от, до], up — подъём над подложкой, flip/hook — загиб концов,
 *  wave — [размах, витков на единицу длины, разнобой 0..1, с какого места], end — до какого места доходят, stray — доля выбившихся, seg — отрезков вдоль пряди, lock/clump — ширина локона и насколько сильно пряди сходятся к его острию */
export function wisps(m, F, s0, s1, r, o) {
  const { n, w = [.05, .11], len = [.35, .6], a = [0, .6], up: h = .02, flip = 0, hook = 0, wave, end = 1.02, rag = .06, stray = .06, mess = .03, seed = 0, wrap, group = 9, clump = .6, lock = .20 } = o, span = s1 - s0, locks = Math.max(4, Math.round(F.arc / lock)), lk0 = Array.from({ length: locks }, r), LK = Array.from({ length: locks }, () => [r() - .5, r(), r() - .5])
  for (let i = 0; i < n; i++) {
    const wild = r() < stray, u0 = (i + r()) / n, sc = s0 + span * u0, L = F.len(sc), rank = r(), aa = a[0] + (a[1] - a[0]) * r(), e1 = end * (1 - rag * (.7 * lk0[(u0 * locks | 0) % locks] + .5 * r())), bb = Math.min(1.055, r() < .55 ? e1 : aa + len[0] + (len[1] - len[0]) * r(), e1), W = (w[0] + (w[1] - w[0]) * r()) * (wild ? .35 : 1), id = m.id++, tone = r(), l = (bb - aa) * L; if (bb - aa < .12) continue
    const g = wavy(u0 * group * 2 + seed, 3.3) * 2 - 1, own = r() * 2 - 1, fl = flip * (.5 + .8 * r()) + (wild ? .10 : 0), li = Math.min(locks - 1, u0 * locks | 0), lk = LK[li], pull = s0 + span * (li + .5 + lk[0] * .5) / locks - sc, hk = hook * (g * .8 + lk[2] * 1.4 + own * .15), K = wave ? Math.max(o.seg || 16, Math.min(72, Math.round(l * wave[1] * 9))) : o.seg || 16, M = 4, ph = wave ? (g * 2.4 + own * 3.14 * wave[2]) : 0, dr = (own * mess + g * mess * 1.3) * span, lh = Math.min(l, 1.1), P = [], Q = [], D = [], o0 = m.V.length / 12
    for (let j = 0; j <= K; j++) {
      const t = j / K, v = aa + (bb - aa) * t, s = sc + dr * ss(0, .8, t) * v + pull * clump * ss(.35, 1.02, v) * (wild ? .3 : 1), sw = wrap ? s : Math.max(s0, Math.min(s1, s)), [c0, n0] = F.at(sw, v), [c1] = F.at(sw, Math.min(1.06, v + .02)), [c2] = F.at(sw, Math.max(0, v - .02)), d = nrm(add(c1, c2, -1)), nn = nrm(add(n0, d, -dot(n0, d))).map(c => o.inner ? -c : c), X = cross(d, nn), q = Math.max(0, (t - .55) / .45) ** 2
      let x = hk * lh * .30 * q, y = h * (.35 + rank * .7 + lk[1] * .5) * ss(0, .22, t) * (1 - .55 * ss(.7, 1, t)) - .012 * (1 - ss(0, .12, t)) + fl * lh * .30 * q + (wild ? .03 * ss(.1, .6, t) : 0)
      if (wave) { const k = wave[0] * ss(wave[3] ?? .1, (wave[3] ?? .1) + .35, v) * (.7 + .6 * tone), A = v * L * wave[1] * 6.283 + ph; x += Math.sin(A) * k; y += (Math.cos(A) * .75 + .55) * k }
      P.push(add(add(c0, X, x), nn, y)); Q.push(nn); D.push(v)
    }
    for (let j = 0; j <= K; j++) {
      const t = j / K, d = nrm(add(P[Math.min(K, j + 1)], P[Math.max(0, j - 1)], -1)), nn = nrm(add(Q[j], d, -dot(Q[j], d))), X = cross(d, nn), k = W / 2 * Math.max(.03, Math.min(1, .45 + 2.2 * t) * (1 - Math.max(0, (t - .45) / .55) ** 1.6))
      for (let i = 0; i <= M; i++) {
        const u = i / M * 2 - 1, dome = 1 - u * u, N = nrm(add(nn, X, u * .75)), p = add(add(P[j], X, u * k), nn, dome * k * .42)
        m.V.push(...p, ...N, id * 2 + (u + 1) / 2, D[j], F.arc * sc / span + u * k + id * .37, tone, .50 + .5 * dome, (o.dim ?? 1) * (.68 + .22 * rank + .10 * lk[1])); m.T.push(...d)
        if (j < K && i < M) { const z = o0 + j * (M + 1) + i; m.I.push(z, z + M + 1, z + 1, z + 1, z + M + 1, z + M + 2) }
      }
    }
  }
}
