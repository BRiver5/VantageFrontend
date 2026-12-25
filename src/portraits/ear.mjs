/** Ухо орка: раковина с тёмной чашей, загнутый край, козелок и мясистая мочка. Основание идёт по голове сверху донизу, поэтому ухо не отрывается */
import { rnd, ss, tube } from './grow.mjs'
import { STRIDE } from './geom.mjs'
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l) }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const bez = (p, t) => { const u = 1 - t; return [0, 1].map(c => p[0][c] * u ** 3 + 3 * p[1][c] * u * u * t + 3 * p[2][c] * u * t * t + p[3][c] * t ** 3) }
/** Уши каждого лица: [низ мочки, высота основания, вылет кончика, подъём кончика, разворот от затылка, мочка, горб верхнего края] */
export const EARS = {
  chief: [6.88, .42, .50, .52, 1.15, .5, .5], fighter: [6.86, .44, .50, .66, 1.12, .5, .5], boulder: [6.90, .42, .48, .48, 1.15, .6, .5], elder: [6.88, .42, .50, .58, 1.15, .6, .4], grunt: [6.92, .36, .42, .60, .95, .5, .4], ogre: [6.84, .52, .42, .52, 1.10, .9, .9],
  raider: [6.84, .54, .32, 1.16, 1.10, .5, .3], warlord: [6.82, .60, .52, 1.08, .98, .6, .4], titan: [6.90, .56, .58, .50, 1.02, .9, .9], painted: [6.98, .50, .36, .66, 1.20, .6, .4], sage: [6.64, .72, .46, .78, .90, 1., .8], tusker: [6.84, .50, .42, .98, .62, .9, .4],
  roarer: [6.74, .68, .52, .62, 1.05, .8, 1.1], brave: [6.86, .44, .64, .60, 1.12, .6, .4], huntress: [6.95, .54, .40, .78, 1.0, .7, .4], matron: [6.95, .44, .48, .74, .92, .5, .3], ember: [6.92, .50, .36, .88, 1.05, .6, .3], widow: [6.86, .46, .34, .68, 1.1, .5, .3], she: [6.90, .36, .50, .56, 1.15, .4, .4],
}
/** side(y, z) — насколько голова торчит вбок; skin(x, y, z) — расстояние до головы и шеи; e — строка из EARS */
export function orcEar({ side, both: skin }, e, s, seed = 1) {
  const [y0, h, out, up, turn, lobe, hump] = e, r = rnd(seed * 7 + (s > 0 ? 1 : 2)), z0 = -.02, w = Math.min(.42, out * .55 + .10), nick = r() < .35 ? .25 + .5 * r() : -1
  const roots = Array.from({ length: 13 }, (_, i) => [side(y0 - .12 * lobe + i / 12 * h * 1.15, z0) * s, 0, z0]), root = b => { const t = Math.max(0, Math.min(11.999, (b + .12 * lobe) / (h * 1.15) * 12)), i = t | 0, u = t - i; return [0, 2].map(c => roots[i][c] * (1 - u) + roots[i + 1][c] * u) }
  for (let k = 0; k < 6; k++) for (let i = 1; i < 12; i++) for (const c of [0, 2]) roots[i][c] = roots[i][c] * .5 + (roots[i - 1][c] + roots[i + 1][c]) * .25
  const O = [Math.sin(turn) * s, 0, -Math.cos(turn)], F = [Math.cos(turn) * s, 0, Math.sin(turn)], L = lobe * .10
  // край уха: верх до кончика, задний край до мочки, мочка, вдоль головы обратно
  const A = [[[-.05, h * .98], [out * .30, h + hump * .13], [out * .62, up * .72 + h * .28 + hump * .07], [out, up]], [[out, up], [out * .95, up * .62], [w * 1.22, h * .50], [w * .86, h * .14]], [[w * .86, h * .14], [w * .72, -L * .7], [w * .30, -L * 1.6], [-.03, -L * .5]], [[-.03, -L * .5], [-.26, h * .2], [-.24, h * .7], [-.05, h * .98]]]
  const nu = [30, 26, 12, 14], ring = [], seg = []; A.forEach((p, k) => { for (let i = 0; i < nu[k]; i++) { const t = i / nu[k]; ring.push(bez(p, k ? t : 1 - (1 - t) ** 1.25)); seg.push(k + t) } }); const n = ring.length, C = [w * .30, h * .42], nv = 26, rc = Math.min(w * .36, h * .27), roll = .062 * (.8 + .3 * h)
  if (nick > 0) ring.forEach((p, i) => { const t = seg[i] - 1, k = Math.exp(-(((t - nick) / .03) ** 2)) * .035; p[0] -= k; p[1] -= k * .3 })
  /** Рельеф: чаша, гребень вокруг неё, ложбина и валик по краю */
  const relief = (a, b, d, sg) => {
    const dx = a - C[0], dy = (b - C[1]) * .80, q = Math.hypot(dx, dy), rear = ss(-.4, .5, dx / (q + 1e-4)), edge = sg < 1 ? 1 + .5 * hump * Math.sin(Math.min(1, sg * 1.2) * Math.PI) : sg < 2 ? 1.05 * ss(2.0, 1.75, sg) + .15 : .15
    const bowl = -.105 * Math.exp(-((q / rc) ** 4)) - .035 * Math.exp(-((q / (rc * 2.2)) ** 2)), anti = .066 * Math.exp(-(((q - rc * 1.42) / (rc * .30)) ** 2)) * rear * ss(-.06, .10, b), leg = .026 * Math.exp(-((((b - C[1]) - (a - C[0]) * .95 - .02) / .045) ** 2)) * ss(rc * 1.2, rc * 1.8, q) * ss(.12, .24, d)
    const R = roll * edge, rim = R * 1.05 * Math.exp(-(((d - R * .55) / (R * .55)) ** 2)) - R * .55 * Math.exp(-(((d - R * 1.75) / (R * .6)) ** 2)), trag = .060 * Math.exp(-(((a - .035) / .035) ** 2) - (((b - h * .36) / .055) ** 2)), pad = .045 * lobe * Math.exp(-(((a - w * .22) / (w * .30)) ** 2) - (((b + L * .3) / .10) ** 2))
    return [(bowl + anti + leg + rim + trag + pad) * ss(0, .012, d) + .10 * a * a * ss(0, .3, a) - .16 * Math.max(0, a - out * .55) ** 2 / out, Math.exp(-((q / (rc * 1.12)) ** 4)), ss(R * 1.1, R * 2.4, d)]
  }
  // голова за ухом бывает шире, чем у корня: лист приподнимается над ней
  const over = Array.from({ length: 13 }, (_, i) => { const b = i / 12 * up, [x, z] = root(b), a = w * .6, p = [x + O[0] * a, y0 + b, z + O[2] * a]; return Math.max(0, side(p[1], p[2]) - Math.abs(p[0]) + .06) }), lift = b => { const t = Math.max(0, Math.min(11.999, b / up * 12)), i = t | 0; return over[i] + (over[i + 1] - over[i]) * (t - i) }
  for (let k = 0; k < 3; k++) for (let i = 1; i < 12; i++) over[i] = Math.max(over[i], (over[i - 1] + over[i + 1]) * .5)
  let face; const P = (a, b, z, off = .05) => { const [x, y] = root(b); const p = [x + s * lift(b) * ss(0, w * .5, a) + O[0] * a + F[0] * z, y0 + b, y + O[2] * a + F[2] * z], k = ss(-.08, .08, a); /* шея и загривок не протыкают ухо */ if (k) for (let n = 0; n < 9; n++) { const v = (off - skin(...p)) * k; if (v < .001) break; p[0] += F[0] * v * 1.2; p[2] += F[2] * v * 1.2 } return p }, V = [], I = []
  for (const back of [0, 1]) {
    const o = V.length / STRIDE, G = [], K = []
    for (let j = 0; j <= nv; j++) for (let i = 0; i < n; i++) { const t = 1 - (1 - j / nv) ** 1.7, [x, y] = ring[i], a = C[0] + (x - C[0]) * t, b = C[1] + (y - C[1]) * t, len = Math.hypot(x - C[0], y - C[1]), d = (1 - t) * len, k = relief(a, b, d, seg[i]), bend = .10 * a * a * ss(0, .3, a) - .16 * Math.max(0, a - out * .55) ** 2 / out; const zb = bend - (.045 + .105 * Math.exp(-((Math.hypot(a - C[0], b - C[1]) / (rc * 1.5)) ** 2))) * Math.sqrt(Math.max(0, 1 - t ** 5)); if (back) { const f = face[G.length], q = P(a, b, zb, .012), gap = (f[0] - q[0]) * F[0] + (f[2] - q[2]) * F[2], m = .028 * (1 - t ** 5); /* изнанка всегда позади лица */ G.push(gap < m ? [f[0] - F[0] * m, f[1], f[2] - F[2] * m] : q) } else G.push( P(a, b, Math.max(k[0], zb + .026 * (1 - t ** 5)))); K.push(back ? [0, 0, 0] : [1, k[1], k[2]]) }
    if (!back) face = G
    for (let j = 0; j <= nv; j++) for (let i = 0; i < n; i++) {
      const q = j * n + i, l = G[j * n + (i + n - 1) % n], m = G[j * n + (i + 1) % n], c = G[Math.max(0, j - 1) * n + i], e = G[Math.min(nv, j + 1) * n + i]; let N = j ? unit(cr(m.map((v, k) => v - l[k]), e.map((v, k) => v - c[k]))) : F; const face = N[0] * F[0] + N[2] * F[2]
      if (j && face * (back ? -1 : 1) < 0 && Math.abs(face) > .05) N = N.map(v => -v); if (!j && back) N = F.map(v => -v); if (j > nv - 1) { const [x, y] = ring[i], u = unit([x - C[0], y - C[1], 0]); N = unit([O[0] * u[0], u[1], O[2] * u[0]]) }
      const [f, deep, inn] = K[q], tip = ss(.6, 1.05, Math.hypot(ring[i][0], 0) / out) * j / nv; V.push(...G[q], ...N, f * inn * .35, 0, .55 * deep, f * (.10 + .28 * inn) + .25 * tip, .85 * deep, f ? 1 - .60 * deep - .30 * inn : .8)
      if (j < nv) { const b = o + q, u = o + j * n + (i + 1) % n; I.push(b, b + n, u, u, b + n, u + n) }
    }
  }
  /** Кольцо в край уха или в мочку: t — место по заднему краю, 1 — мочка */
  const loop = (t, R, w) => { const p = t >= 1 ? [w * 0 + A[2][1][0] * .62, -L * .45] : bez(A[1], t), c = P(p[0], p[1] - (t < 1 ? 0 : R * .75), 0); return tube(Array.from({ length: 33 }, (_, i) => { const a = i / 32 * 6.28319; return [c[0] + F[0] * Math.sin(a) * R + (t < 1 ? O[0] * Math.cos(a) * R : 0), c[1] + (t < 1 ? 0 : Math.cos(a) * R), c[2] + F[2] * Math.sin(a) * R + (t < 1 ? O[2] * Math.cos(a) * R : 0)] }), () => w, { nu: 10, n: 48 }) }
  return { V: new Float32Array(V), idx: new Uint32Array(I), lobe: P(w * .25, -L * .4, .02), loop }
}
