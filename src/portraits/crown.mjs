/** Волосы, брови и борода на вылепленной голове: прядь растёт от кожи и ложится вдоль поверхности */
import { ribbon, rnd, ss } from './grow.mjs'
import { lock } from './locks.mjs'
import { STRIDE } from './geom.mjs'
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l) }
const scalp = (x, y, z, line = 0) => y > 7.66 + line + .14 * ss(.55, .85, z) - .30 * ss(.55, .15, z) - .62 * ss(.10, -.30, z) + .012 * Math.sin(x * 23) && z < 1.1 - .45 * ss(.25, .6, x) ? 1 : 0
/** on(x, y, z) — где растёт (исходные пропорции), dir — куда ложится, L — длина, lift — пышность, n — густота */
const KINDS = {
  crop: { on: (x, y, z) => scalp(x, y, z), dir: (x, y, z) => [x * .5, -.1 + .7 * ss(.45, .9, z), -1], L: .13, lift: .035, n: 900 },
  curly: { on: (x, y, z) => scalp(x, y, z), dir: (x, y, z) => [x, .2 - ss(0, -.5, z), -.3], L: .30, lift: .11, n: 800, curl: .07 },
  slick: { on: (x, y, z) => scalp(x, y, z), dir: (x, y, z) => [x * .35, -.15 - .8 * ss(0, -.5, z) + .9 * ss(.4, .85, z), -1], L: .85, lift: .05, n: 620 },
  mane: { on: (x, y, z) => scalp(x, y, z), dir: (x, y, z) => [x * 1.1, -.35 - 1.2 * ss(.2, -.4, z) + 1.1 * ss(.4, .85, z), -.75], L: 1.45, lift: .085, n: 620 },
  topknot: { on: (x, y, z) => scalp(x, y, z), to: [0, 8.12, -.36], L: .9, lift: .03, n: 620 },
  mohawk: { on: (x, y, z) => x < .15 && scalp(x, y, z, -.05), dir: () => [0, 1, -.55], L: .55, lift: 9, n: 1500 },
  brow: { on: (x, y, z, Y) => Y > -.030 && Y < .040 - .05 * ss(.3, .5, x) && x > .11 && x < .50 && z > .5 ? 1 : 0, dir: x => [1, .25 - x, -.4], L: .11, lift: .020, n: 2300, w: .38 },
  short: { on: (x, y, z, Y, m) => m < 0 && y < 6.80 && y > 6.16 && z > .28 ? 1 : 0, dir: x => [x * .4, -1, .15], L: .24, lift: .05, n: 900 },
  full: { on: (x, y, z, Y, m) => m < 0 && y < 6.85 && y > 6.16 && z > .22 ? 1 : 0, dir: x => [x * .15, -1, .25], L: .70, lift: .08, n: 800 },
  goatee: { on: (x, y, z, Y, m) => m < 0 && x < .20 && y < 6.56 && y > 6.16 && z > .6 ? 1 : 0, dir: x => [-x * .6, -1, .3], L: .48, lift: .07, n: 1300 },
}
export function crown(M, m, f, kind, seed, browY = 7.47, thin = 0) {
  const K = thin ? { ...KINDS.brow, on: (x, y, z, Y) => Y > -.016 && Y < .022 - .03 * ss(.3, .5, x) && x > .13 && x < .47 && z > .5 ? 1 : 0, L: .085, lift: .012, n: 2100, w: .30 } : KINDS[kind] || KINDS.short, r = rnd(seed * 37 + kind.length), o = { V: [], I: [], G: [] }, V = M.V, S = STRIDE, to = K.to && f.at(K.to), at = i => [V[i * S], V[i * S + 1], V[i * S + 2]]; let carry = r()
  const grows = p => { const b = f.back(Math.abs(p[0]), p[1], p[2]), below = p[1] - f.mouth.y(Math.min(1, Math.abs(p[0]) / f.mouth.w)) + (Math.abs(p[0]) < f.mouth.w * 1.05 ? .085 : -.10); return K.on(b[0], b[1], b[2], b[1] - (browY.call ? browY(b[0]) : browY), below) }
  for (let t = 0; t < M.idx.length; t += 3) {
    const A = at(M.idx[t]), B = at(M.idx[t + 1]), C = at(M.idx[t + 2]); if (A[1] < 6 || !(grows(A) || grows(B) || grows(C))) continue
    const e = B.map((v, i) => v - A[i]), h = C.map((v, i) => v - A[i]); carry += Math.hypot(e[1] * h[2] - e[2] * h[1], e[2] * h[0] - e[0] * h[2], e[0] * h[1] - e[1] * h[0]) / 2 * K.n
    for (; carry > 1; carry--) {
      let u = r(), v = r(); if (u + v > 1) u = 1 - u, v = 1 - v; let p = A.map((q, i) => q + e[i] * u + h[i] * v); if (!grows(p)) continue; const pts = [], nn = [], n = kind === 'crop' || kind === 'brow' ? 3 : 8, L = K.L * (.75 + .5 * r()), root = p, ph = r() * 6.3, free = K.lift > 1; let g = unit(m.grad(...p)); const w = r() * .86, lay = r()
      for (let i = 0; i <= n; i++) { const q = i / n; pts.push(p); nn.push(g); const a = to ? to.map((c, k) => c - p[k]) : K.dir(Math.abs(p[0]) * 1, p[1], p[2]).map((c, k) => k ? c : c * Math.sign(root[0])); let s = unit(a.map((c, k) => c + (r() - .5) * .16)); if (to && Math.hypot(...a) < .08) break; const k = s[0] * g[0] + s[1] * g[1] + s[2] * g[2]; if (!free) s = unit(s.map((c, j) => c - g[j] * k * .85)); if (K.curl) s = unit(s.map((c, j) => c + g[j] * Math.sin(ph + q * 11) * .9)); let z = p.map((c, j) => c + s[j] * L / n)
        const fall = p[1] < 7.0 && !/short|full|goatee/.test(kind) ? 1 : 0; if (!free) { if (fall) z = p.map((c, j) => c + [Math.sign(root[0]) * .12 * Math.abs(root[0]), -1, -.10 - .75 * ss(-.35, .25, p[2])][j] * L / n); const y = f(Math.abs(z[0]), z[1], z[2]), G = unit(m.grad(...z)), want = K.lift * (.35 + .65 * Math.sin(Math.min(1, q * 1.4 + .15) * 2.2)) * (.5 + lay * .7); if (y < want || (!fall && y < want + .25)) z = z.map((c, j) => c + G[j] * (want - y) * (y < want ? 1 : .8)); g = G } p = z }
      if (pts.length < 2) continue; if (pts.length < 3) pts.push(p), nn.push(g)
      if (kind !== 'brow') { const wide = { mohawk: .10, crop: .075, short: .075, curly: .11, full: .11, goatee: .09 }[kind] || .15; lock(o, pts, pts.map((_, i) => nn[Math.min(nn.length - 1, i)]), wide * (.8 + .4 * r()), { body: .2, tip: .4, ao: q => .48 + .25 * lay + .3 * ss(0, .5, q) }); continue }
      ribbon(o, pts, q => (K.w || 1) * (n < 4 ? .040 : .062) * (.8 + .4 * q - .95 * q * q), i => nn[Math.min(nn.length - 1, i)], w, w + .10, .04 + .1 * r(), .97, q => .5 + .28 * lay + .2 * q, .1)
    }
  }
  return kind === 'brow' ? { V: new Float32Array(o.V), idx: new Uint32Array(o.I) } : o
}
