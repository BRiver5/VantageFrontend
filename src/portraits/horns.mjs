/** Рога тифлингов: путь от корня, кольца роста, продольные волокна, слом и спил. Корень — на лбу у края волос, кожа вокруг него вздута валиком.
 *  Вершина: vUV — [по кругу, вдоль], «исходное место» — [гребень кольца 0..1, торец 0/1, доля радиуса на торце] */
import { STRIDE } from './geom.mjs'
import { rnd } from './grow.mjs'
export const ROOT = [.35, 7.90, 1.16] // на исходной голове
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = v => { const l = Math.sqrt(dot(v, v)) || 1; return v.map(x => x / l) }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
/** path: x — от середины головы наружу, y — вверх, z — вперёд; r — толщина у корня; k — насколько быстро сходит к кончику; rings — колец на длину */
const spiral = (turns, R, L, up) => Array.from({ length: 22 }, (_, i) => { const t = i / 21, a = t * turns * 6.283, q = R * Math.min(1, t * 3) * (1 - .55 * t); return [L[0] * t + q * Math.sin(a), -.10 + up * t ** .95 + q * .3 * Math.cos(a), L[2] * t + q * Math.cos(a) - R * Math.min(1, t * 3) * .6] })
export const SHAPES = {
  back: { r: .150, k: 1.35, rings: 13, path: [[0, -.10, -.10], [.04, .10, .07], [.13, .40, .04], [.23, .64, -.24], [.29, .72, -.64], [.33, .66, -1.04]] },
  sweep: { r: .145, k: 1.25, rings: 15, path: [[0, -.10, -.10], [.07, .08, .07], [.22, .30, -.02], [.36, .42, -.38], [.43, .40, -.82], [.46, .50, -1.22], [.50, .74, -1.46]] },
  lyre: { r: .130, k: 1.3, rings: 14, path: [[0, -.10, -.08], [.06, .12, .08], [.20, .40, .10], [.30, .72, -.08], [.24, 1.02, -.26], [.12, 1.26, -.30]] },
  short: { r: .105, k: 1.5, rings: 7, path: [[0, -.10, -.06], [.03, .10, .08], [.07, .26, .11], [.09, .42, .05]] },
  knobs: { r: .120, k: 1.1, rings: 5, path: [[0, -.10, -.06], [.03, .08, .07], [.06, .19, .10], [.08, .28, .08]] },
  goat: { r: .115, k: 1.4, rings: 9, path: [[0, -.10, -.08], [.03, .12, .08], [.07, .34, .06], [.10, .52, -.10], [.12, .62, -.32]] },
  curled: { r: .175, k: 1.15, rings: 19, path: [[0, -.10, -.10], [.10, .12, .05], [.30, .24, -.14], [.50, .12, -.48], [.58, -.20, -.70], [.60, -.54, -.62], [.64, -.72, -.28], [.72, -.66, .06], [.84, -.46, .20]] },
  helix: { r: .120, k: 1.2, rings: 16, path: spiral(1.9, .11, [.42, 0, -.42], .98) },
  cut: { r: .145, k: 9, rings: 5, end: 'flat', path: [[0, -.10, -.08], [.03, .05, .05], [.07, .14, .10], [.11, .20, .15]] },
}
export const KINDS = { back: ['back', 'sweep', 'lyre', 'back'], short: ['short', 'knobs', 'goat'], curled: ['curled', 'helix', 'curled'], broken: ['back', 'sweep', 'lyre'], cut: ['cut'] }
const at = (p, t) => { const k = Math.min(.9999, Math.max(0, t)) * (p.length - 1), i = k | 0, u = k - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; return [0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u)) }
/** root — место на лице, s — сторона, h — { shape, size, thick, snap } или свой путь { path, r, k, rings, flat, flare } ; snap — на какой доле обломан */
export function horn(root, s, h, seed) {
  const S = h.path ? h : SHAPES[h.shape], r = rnd(seed * 17 + 5), size = h.size ?? 1, V = [], I = [], nu = 28, stop = h.snap ?? 1, n = Math.round(110 * Math.max(.35, stop)), P = S.path.map(([x, y, z]) => [root[0] + s * x * size, root[1] + y * size, root[2] + z * size]), R0 = S.r * (h.thick ?? 1) * (.6 + .4 * size), flat = S.end === 'flat' || stop < 1, jag = Array.from({ length: nu }, (_, j) => stop < 1 ? .05 * Math.sin(j / nu * 6.283 + 1) + .07 * r() : .008 * r()), ph = r()
  const push = (p, N, u, t, a, b, c, ao) => V.push(...p, ...N, u, t, a, b, c, ao)
  let X = null
  for (let i = 0; i <= n; i++) {
    const q = i / n, t = q * stop, p = at(P, t), D = nrm(add(at(P, t + .012), at(P, t - .012), -1)); X = nrm(X ? add(X, D, -dot(X, D)) : cross(D, [0, 0, 1])); const Y = cross(D, X)
    const f = t * S.rings + ph, c = f - Math.floor(f), ridge = c < .72 ? c / .72 : 1 - (c - .72) / .28, fade = Math.max(0, 1 - t * 1.05), R = R0 * (S.end === 'flat' ? 1 - .16 * t : Math.max(.02, 1.02 - t ** S.k)) * (1 + (S.flare || .10) * Math.exp(-(((t) / .10) ** 2))) * (1 + (.10 * ridge - .05) * fade)
    for (let j = 0; j <= nu; j++) { const a = j / nu * 6.28319, ca = Math.cos(a), sa = Math.sin(a) * (S.flat || 1), k = 1 + .07 * Math.cos(a * 2) + .025 * Math.sin(a * 5 + seed), N = nrm(add([X[0] * ca, X[1] * ca, X[2] * ca], Y, sa)), e = flat ? jag[j % nu] * Math.max(0, (q - .8) / .2) : 0; push(add(add(p, N, R * k), D, e), N, j / nu, t, .15 + .85 * (ridge * fade + (1 - fade)), 0, 1, 1 - .30 * (1 - ridge) * fade) }
    if (i < n) for (let j = 0; j < nu; j++) { const b = i * (nu + 1) + j; I.push(b, b + 1, b + nu + 1, b + 1, b + nu + 2, b + nu + 1) }
  }
  if (flat) { // торец: кольца среза, у слома — рваный
    const p = at(P, stop), D = nrm(add(at(P, stop), at(P, stop - .03), -1)), o = V.length / STRIDE, last = n * (nu + 1), m = 6
    for (let k = 0; k <= m; k++) for (let j = 0; j <= nu; j++) { const w = 1 - k / m, l = (last + j) * STRIDE, e = [V[l], V[l + 1], V[l + 2]], c = add(p, D, stop < 1 ? .03 * Math.sin(j * 1.7 + k * 2) * (1 - w) - .02 : .010), q = [0, 1, 2].map(i => c[i] + (e[i] - c[i]) * w); push(q, nrm(add(D, nrm(add(e, p, -1)), stop < 1 ? .3 * Math.sin(k * 2.1 + j) : .1 * w)), j / nu, stop, .7, 1, w, .9) }
    for (let k = 0; k < m; k++) for (let j = 0; j < nu; j++) { const b = o + k * (nu + 1) + j; I.push(b, b + 1, b + nu + 1, b + 1, b + nu + 2, b + nu + 1) }
  }
  return { V: new Float32Array(V), idx: new Uint16Array(I) }
}
/** Кожа поднимается к рогу валиком */
export function seat(P, R, k = 1) {
  for (let i = 0; i < P.length; i += 3) { if (R[i + 1] < 7.4 || R[i + 2] < .4) continue; const s = R[i] < 0 ? -1 : 1, d = Math.hypot(R[i] - ROOT[0] * s, (R[i + 1] - ROOT[1]) * .9, R[i + 2] - ROOT[2]) / .28; if (d >= 1) continue; const q = (1 - d * d) ** 2 * .115 * k, l = Math.hypot(R[i] * .8, R[i + 1] - 7.2, R[i + 2] - .3) || 1; P[i] += R[i] * .8 / l * q; P[i + 1] += (R[i + 1] - 7.2) / l * q; P[i + 2] += (R[i + 2] - .3) / l * q }
  return P
}
