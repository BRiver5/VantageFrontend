/** Волосы пластинами, как в играх: поверх сплошной подложки лежат изогнутые полосы, а отдельные волоски на них рисует шейдер (вид 13) с прозрачностью между ними.
 *  Ряды идут от кожи наружу: плотные дают объём, средние — просветы и форму локонов, редкие — выбившиеся волоски. В таком же порядке их и рисуем, поэтому сортировать не нужно.
 *  Вершина: vUV = [номер*2 + поперёк, вдоль пластины], vR = [место поперёк в единицах сетки, вдоль всей линии, плотность], vA — тень глубины */
import { ss } from './grow.mjs'
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = v => { const l = Math.sqrt(dot(v, v)) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix = (a, b, t) => a + (b - a) * t
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
const wavy = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b }
/** Ряды по умолчанию: [пластин на единицу ширины, ширина, начало от..до, длина от..до (1 — до конца), подъём, плотность волосков] */
const ROWS = [
  { n: 13, w: [.13, .19], a: [0, .02], len: [.92, 1], up: .006, fill: .95 },
  { n: 12, w: [.10, .17], a: [0, .10], len: [.72, 1], up: .022, fill: .72 },
  { n: 9, w: [.07, .13], a: [0, .30], len: [.55, 1], up: .040, fill: .50 },
  { n: 5, w: [.05, .10], a: [.02, .45], len: [.35, .8], up: .058, fill: .22, free: 1 },
]
/** cast — отдельный список треугольников плотного ряда: только он отбрасывает тень, от сотен просветов она рябит.
 *  F — поле линий роста (folds.mjs). o: rows, lock — ширина локона, clump — как сильно локон сходится к концу, wave — [размах, витков на единицу длины, разнобой, откуда], hook/flip — загиб концов вбок/наружу, stand — волос отходит от кожи к концу, rag — неровность среза, body — выпуклость пластины */
export function cards(m, F, s0, s1, r, o) {
  const { rows = ROWS, dens = 1, lock = .26, clump = .55, wave, hook = 0, flip = 0, rag = .10, seed = 0, wrap, body = .10, puff = 0, stand = 0, end = 1.03 } = o, span = s1 - s0, A0 = F.broad, n0 = Math.max(3, Math.round(A0 / lock)), LK = Array.from({ length: n0 }, (_, i) => ({ c: s0 + span * (i + .5 + (r() - .5) * .5) / n0, l: r(), h: r(), k: r() * 2 - 1, w: r() }))
  rows.forEach((R, ri) => {
    const n = Math.max(2, Math.round(A0 * R.n * dens))
    for (let i = 0; i < n; i++) {
      const u0 = (i + r()) / n, sc = s0 + span * u0, L = F.len(sc), q = Math.min(n0 - 1, Math.max(0, u0 * n0 | 0)), lk = LK[q], hw = mix(...R.w, r()) / 2 * span / A0, a0 = mix(...R.a, r()), b0 = Math.min(1.055, R.hair ? a0 + mix(...R.hair, r()) / L : end * (1 - rag * (.8 * lk.l + .4 * r())) * mix(...R.len, r() ** .6)), id = m.id++, own = r() * 2 - 1, up = R.up * (.7 + .6 * r()) + .030 * lk.h + (o.pile ?? 0) * r(), l = (b0 - a0) * L; if (b0 - a0 < (R.hair ? .02 : .12) || o.bald?.(F.at(sc, a0)[0])) continue
      const g = wavy(u0 * 7 + seed, 1.7) * 2 - 1, M = R.hair ? 2 : 4, K = Math.max(R.hair ? 6 : 14, Math.min(72, Math.round(l * (wave ? 9 * wave[1] + 6 : 11)))), ph = wave ? (g * 3.1 + lk.k * 3.1 * wave[2] + own * (R.free ? 1.6 : .35)) : 0, hk = hook * (g * .6 + lk.k + own * .25), P = [], H = [], o0 = m.V.length / 12
      for (let j = 0; j <= K; j++) {
        const t = j / K, v = a0 + (b0 - a0) * t, x = ss(.55, 1.02, t), wd = mix(1, .42, x) * (R.free ? 1 : mix(o.root ?? .8, 1, ss(0, .2, t))), to = (lk.c - sc) * clump * ss(.25, 1, v), s = sc + to + own * (R.free ? .05 : .012) * span * v, S = u => { const z = s + u * hw * wd * (1 - clump * .3 * ss(.4, 1, v)); return wrap ? z : Math.max(s0, Math.min(s1, z)) }
        const [c0, n0] = F.at(S(0), v), [c1] = F.at(S(0), Math.min(1.06, v + .02)), [c2] = F.at(S(0), Math.max(0, v - .02)), d = nrm(add(c1, c2, -1)), nn = nrm(add(n0, d, -dot(n0, d))), X = cross(d, nn), e = Math.max(0, (t - .6) / .4) ** 2, l1 = Math.min(1.2, l)
        let sx = hk * l1 * .26 * e, sy = up * ss(0, .10, v + .02) + flip * l1 * .26 * e + stand * l * t ** 1.5 + puff * Math.sin(Math.PI * Math.min(1, v * 1.4)) * (.6 + .6 * lk.h)
        if (wave) { const k = wave[0] * ss(wave[3] ?? .12, (wave[3] ?? .12) + .30, v) * (.75 + .5 * lk.w), A = v * L * wave[1] * 6.283 * (.9 + .2 * lk.l) + ph; sx += Math.sin(A) * k; sy += (Math.cos(A) * .7 + .55) * k }
        for (let c = 0; c <= M; c++) { const u = c / M * 2 - 1, [p] = F.at(S(u), v); P.push(add(add(p, X, sx), nn, sy + body * hw * A0 / span * 2 * (1 - u * u) * ss(-.02, .16, t))); H.push([u, t, v, nn]) }
      }
      const w = M + 1, at = (j, c) => P[Math.max(0, Math.min(K, j)) * w + Math.max(0, Math.min(M, c))], J = K >> 1, turn = dot(cross(add(at(J + 1, 1), at(J, 1), -1), add(at(J, 2), at(J, 1), -1)), H[J * w + 1][3]) < 0, deep = (o.dim ?? 1) * mix(o.shade ?? .58, 1, Math.min(1, (ri + .3 + .7 * lk.h) / Math.max(1, rows.length - 1)))
      for (let j = 0; j <= K; j++) for (let c = 0; c <= M; c++) {
        const k = j * w + c, d = nrm(add(at(j + 1, c), at(j - 1, c), -1)), e = add(at(j, c + 1), at(j, c - 1), -1), [u, t, v, nn] = H[k]; let N = nrm(cross(e, d)); if (dot(N, nn) < 0) N = N.map(z => -z); N = nrm(add(N, nn, .8))
        m.V.push(...P[k], ...N, id * 2 + (u + 1) / 2, t, A0 * sc / span + u * hw * A0 / span + id * .713, v, R.fill, deep); m.T.push(...d)
        if (j < K && c < M) { const z = o0 + k; const I = ri === 0 && H[k][2] < (o.cut ?? .5) && o.cast || m.I; turn ? I.push(z, z + 1, z + w, z + 1, z + w + 1, z + w) : I.push(z, z + w, z + 1, z + 1, z + w, z + w + 1) }
      }
    }
  })
}
