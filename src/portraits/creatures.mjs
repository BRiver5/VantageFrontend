/** Восемь нечеловеческих народов: у каждого свой череп. s — личные отличия (ползунки, 0 — как у вида в среднем) */
import { mould } from './form.mjs'
import { GOBLINOIDS } from './goblinoid.mjs'
import { ORC } from './orc.mjs'
import { ell, noise, path, rod, smax, smin, spots } from './sculpt.mjs'
import { ribbon, rnd, ss } from './grow.mjs'
import { STRIDE } from './geom.mjs'
/** Нижняя челюсть поворачивается вокруг сустава */
const hinge = (f, y0, z0, a) => { const c = Math.cos(a), s = Math.sin(a); return (x, y, z) => f(x, y0 + (y - y0) * c + (z - z0) * s, z0 - (y - y0) * s + (z - z0) * c) }
const union = (k, ...l) => (x, y, z) => { let d = l[0](x, y, z); for (let i = 1; i < l.length; i++) d = smin(d, l[i](x, y, z), k); return d }
/** Ящеричий череп: крыша черепа с верхней челюстью и отдельная нижняя, рот — щель между ними */
function reptile(F, U, J, o) {
  const h = F.at([0, ...o.hinge]), top = F.loft(U, { back: .45, tip: o.tip }), jaw = hinge(F.loft(J, { back: .35, tip: o.tip * .9 }, F.g('jawp')), h[1], h[2], o.open + F.g('open')), bulk = union(.22, ...o.bulk), neck = union(.3, ...o.neck), ridge = o.ridge && union(.08, ...o.ridge), E = F.eye(o.eye), nos = o.nostril, more = o.more
  return Object.assign((x, y, z) => { let d = smin(top(x, y, z), bulk(x, y, z), .20); if (ridge) d = smin(d, ridge(x, y, z), .20); if (more) d = smin(d, more(x, y, z), .16); if (nos) d = smin(d, nos.bump(x, y, z), .10); d = E(d, x, y, z); if (nos) d = smax(d, -nos.hole(x, y, z), .03)
    const back = ss(o.gape + .25, o.gape - .1, z); d = smin(d, jaw(x, y, z), .012 + .25 * back); return smin(d, neck(x, y, z), .05 + .30 * back) }, { eye: E, top, jaw, z: F.z, at: F.at, back: F.back, throat: union(.3, ...o.neck.slice(0, o.cut || 9)) })
}
const lipShade = (f, x, y, z) => ss(.10, .0, Math.abs(f.top(x, y, z)) + Math.abs(f.jaw(x, y, z)))
export const CREATURES = {
  dragon: {
    body: { k: 1.06, w: 1.04, slope: .02 }, end: 2.35, hide: 1, neck: 1.32, drop: .06, view: [.55, .95], frame: [[0, 7.02, .75], 4.0], iris: .95, slit: 1,
    make(s) {
      const F = mould([.9, 2.35, 6.84], s)
      return reptile(F, [[-.55, 7.70, 7.25, 6.90, .52], [-.1, 8.02, 7.30, 6.85, .72], [.45, 8.00, 7.22, 6.84, .77, 2.4], [.9, 7.72, 7.10, 6.84, .64, 2.5, 3], [1.35, 7.42, 7.02, 6.82, .50, 2.5, 3.5], [1.85, 7.34, 6.97, 6.76, .46, 2.6, 3.5], [2.35, 7.30, 6.94, 6.70, .42, 2.8, 3]].map(q => [q[0], q[1], q[2], q[3], q[4], q[5] || 2.1, q[6] || 2.2]),
        [[-.25, 6.95, 6.80, 6.38, .58, 2.4, 2.2], [.4, 6.88, 6.76, 6.30, .62, 3, 2.2], [1.0, 6.84, 6.74, 6.40, .54, 3.5, 2.2], [1.7, 6.80, 6.72, 6.46, .42, 3.5, 2.2], [2.22, 6.76, 6.69, 6.44, .36, 3, 2.2]],
        { tip: .30, hinge: [6.9, .0], open: .05, gape: .45, bulk: [F.ell([.50, 6.98, .22], [.30, .42, .46], 0, 1 + F.g('cheek'))], neck: [rod([0, 6.95, -.25], [0, 5.9, -.12], .62 * F.nk, .70), rod([0, 5.9, -.12], [0, 5.0, -.05], .66, .55)],
          ridge: [F.path([[.34, 7.50, 1.42], [.50, 7.72, 1.12], [.66, 7.86, .72], [.68, 7.92, .30]], [.05, .10, .13, .08], 1 + F.g('brow')), F.path([[.0, 7.36, 2.0], [0, 7.52, 1.4], [0, 7.80, .95]], [.05, .06, .05], 1 + F.g('brow'))],
          eye: { c: [.55, 7.50, .90], r: .185, dir: [.86, .10, .46], w: .95, h: .62, tilt: .22, lid: .27, k: .10 }, nostril: { bump: F.ell([.21, 7.27, 2.13], [.13, .11, .17]), hole: F.ell([.285, 7.31, 2.20], [.05, .035, .075], .5) } })
    },
    paint: f => (x, y, z, n, X, Y, Z) => { const m = lipShade(f, X, Y, Z), under = Math.max(ss(6.74, 6.56, y) * ss(.3, .7, z), ss(.45, .2, x) * ss(.2, .45, z) * ss(6.5, 6.3, y)); return [under, ss(.30, .06, x) * ss(7.2, 7.6, y) * .8 + ss(.45, .8, noise(x * 3, y * 3, z * 3)) * .3, m, 0, ss(1.0, .3, z) * (1 - m) * .9] },
    teeth: s => ({ z: [2.20, 2.08, 1.94, 1.74, 1.54, 1.32, 1.12], len: [.10, .20, .11, .15, .10, .12, .08], low: [2.02, 1.62] }),
    horns: [[.46, 7.92, .28]], spikes: [[.70, 7.45, .02, .26], [.74, 7.12, .02, .30], [.70, 6.78, .10, .26], [.60, 6.48, .22, .18]], brows: [[.50, 7.80, 1.06, .10], [.62, 7.93, .76, .16], [.66, 7.99, .44, .20]],
    crest: [[0, 7.86, .85], [0, 8.04, .5], [0, 8.06, .1], [0, 7.88, -.35], [0, 7.5, -.72], [0, 7.0, -.88]],
  },
  kobold: {
    body: { k: .68, w: .88, slope: .20, lift: .28, back: .10 }, end: 2.1, hide: 1, neck: 1.0, view: [.5, .95], frame: [[0, 6.95, .62], 3.7], iris: .92, slit: 1,
    make(s) {
      const F = mould([.8, 2.1, 6.80], s)
      return reptile(F, [[-.45, 7.45, 7.12, 6.85, .36, 2.1, 2.2], [0, 7.72, 7.16, 6.82, .54, 2.1, 2.2], [.45, 7.70, 7.12, 6.80, .57, 2.2, 2.4], [.85, 7.40, 7.02, 6.80, .43, 2.2, 3], [1.3, 7.12, 6.93, 6.78, .28, 2.3, 3], [1.75, 7.05, 6.89, 6.74, .22, 2.4, 3], [2.1, 7.02, 6.87, 6.71, .19, 2.4, 3]],
        [[-.2, 6.92, 6.80, 6.50, .40, 2.4, 2.2], [.3, 6.86, 6.76, 6.44, .43, 3, 2.2], [.85, 6.82, 6.74, 6.52, .33, 3, 2.2], [1.4, 6.78, 6.72, 6.57, .22, 3, 2.2], [1.98, 6.75, 6.70, 6.57, .15, 3, 2.2]],
        { tip: .20, hinge: [6.85, 0], open: .05, gape: .42, bulk: [F.ell([.36, 6.98, .2], [.24, .32, .36], 0, 1 + F.g('cheek'))], neck: [rod([0, 6.85, -.12], [0, 6.0, .02], .37 * F.nk, .42), rod([0, 6.0, .02], [0, 5.0, 0], .42, .42)],
          ridge: [F.path([[.24, 7.26, 1.12], [.42, 7.52, .92], [.53, 7.62, .55]], [.03, .07, .07], 1 + F.g('brow'))],
          eye: { c: [.40, 7.30, .72], r: .215, dir: [.80, .10, .58], w: 1.0, h: .76, tilt: .18, lid: .23, k: .09 }, nostril: { bump: F.ell([.10, 6.99, 1.96], [.07, .06, .10]), hole: F.ell([.145, 7.01, 2.0], [.03, .024, .05], .4) } })
    },
    paint: f => (x, y, z, n, X, Y, Z) => { const m = lipShade(f, X, Y, Z); return [Math.max(ss(6.76, 6.62, y) * ss(.3, .6, z), ss(.32, .14, x) * ss(.15, .35, z) * ss(6.6, 6.4, y)), ss(.24, .05, x) * ss(7.0, 7.4, y) * .8 + ss(.45, .8, noise(x * 4, y * 4, z * 4)) * .35, m, 0, ss(.7, .1, z) * (1 - m) * .75] },
    teeth: () => ({ z: [1.93, 1.82, 1.66, 1.44, 1.22, 1.02], len: [.06, .11, .07, .08, .06, .05], low: [1.76] }), horns: [[.36, 7.64, .20]], spikes: [[.50, 7.10, -.02, .16], [.46, 6.86, .02, .14]], brows: [],
    crest: [[0, 7.58, .7], [0, 7.73, .35], [0, 7.70, 0], [0, 7.45, -.4], [0, 7.05, -.5]],
  },
  lizard: {
    body: { k: 1.02, w: 1.0, slope: .10 }, end: 2.55, hide: 1, neck: 1.28, drop: .22, view: [.6, 1.0], frame: [[0, 6.72, .78], 3.95], iris: .95, slit: 1,
    make(s) {
      const F = mould([.9, 2.55, 6.68], s)
      const sk = [[-.60, 7.25, 6.98, 6.72, .50, 2.2, 2.2], [-.1, 7.50, 7.02, 6.70, .72, 2.4, 2.2], [.4, 7.50, 6.98, 6.70, .76, 2.6, 2.6], [.85, 7.34, 6.92, 6.70, .66, 2.6, 3], [1.3, 7.10, 6.86, 6.68 - 0.034, .52, 2.4, 3.5], [1.75, 6.99, 6.82, 6.64 + 0.035, .45, 2.4, 3.5], [2.15, 6.98, 6.80, 6.62 - 0.025, .44, 2.4, 3.5], [2.55, 6.94, 6.78, 6.60, .36, 2.4, 3]]
      return reptile(F, sk, [[-.3, 6.80, 6.66, 6.28, .60, 2.4, 2.2], [.4, 6.74, 6.63, 6.22, .67, 3, 2.2], [1.0, 6.70, 6.61, 6.30, .55, 3.5, 2.2], [1.7, 6.66, 6.59, 6.38, .42, 3.5, 2.2], [2.42, 6.62, 6.56, 6.38, .32, 3, 2.2]],
        { tip: .30, hinge: [6.72, -.1], open: .055, gape: .3, bulk: [F.ell([.52, 6.78, .10], [.30, .38, .46], 0, 1 + F.g('cheek'))], neck: [rod([0, 6.72, -.35], [0, 5.9, -.15], .60 * F.nk, .72), rod([0, 5.9, -.15], [0, 5.0, -.05], .68, .55), ell([0, 6.18 - .10 * F.g('dewlap'), .62 + .10 * F.g('dewlap')], [.13, .34 * (1 + .6 * F.g('dewlap')), .48 * (1 + .35 * F.g('dewlap'))], .5)],
          ridge: [F.path([[.30, 7.18, 1.35], [.42, 7.40, 1.05], [.56, 7.58, .72], [.56, 7.56, .35]], [.04, .08, .10, .06], 1 + F.g('brow'))],
          more: s.casque && union(.2, F.rod([0, 7.45, .55], [0, 7.45 + .62 * s.casque, -.62], .16, .10, .8), F.rod([0, 7.45 + .62 * s.casque, -.62], [0, 6.9, -.62], .10, .22, .8), F.ell([0, 7.45 + .18 * s.casque, -.22], [.16, .38, .46], -.5)),
          eye: { c: [.52, 7.30, .78], r: .185, dir: [.92, .22, .32], w: .95, h: .68, tilt: .06, lid: .27, k: .10 }, nostril: { bump: F.ell([.18, 6.98, 2.34], [.11, .08, .12]), hole: F.ell([.23, 7.02, 2.38], [.045, .03, .05], .2) } })
    },
    paint: f => (x, y, z, n, X, Y, Z) => { const m = lipShade(f, X, Y, Z), b = Math.max(ss(6.62, 6.46, y) * ss(.2, .6, z), ss(.45, .2, x) * ss(.1, .4, z) * ss(6.4, 6.2, y)); return [b, Math.max(ss(.55, .75, .5 + .5 * Math.sin(z * 9 + noise(x * 2, y * 2, z * 2) * 4)) * ss(6.7, 7.1, y) * .55, ss(.3, .1, x) * ss(7.0, 7.3, y) * .6), m, 0, ss(.9, .2, z) * (1 - m)] },
    teeth: () => ({ z: [2.40, 2.29, 2.18, 2.0, 1.82, 1.64, 1.45, 1.26, 1.08], len: [.08, .13, .09, .16, .09, .12, .08, .11, .07], low: [2.26, 1.90, 1.55] }), horns: [[.40, 7.48, .1]], spikes: [[.70, 7.05, -.2, .16], [.72, 6.78, -.15, .18]], brows: [],
    crest: [[0, 7.34, .85], [0, 7.50, .5], [0, 7.52, .1], [0, 7.36, -.4], [0, 6.98, -.80], [0, 6.4, -.86]],
  },
  turtle: {
    body: { k: .94, w: .96, slope: .22 }, end: 1.72, hide: 2, neck: 1.12, view: [.45, .9], frame: [[0, 6.85, .5], 3.8], iris: .80, shell: 1,
    make(s) {
      const F = mould([.95, 1.72, 6.82], s)
      const f = reptile(F, [[-.55, 7.50, 7.10, 6.80, .42, 2, 2.2], [-.05, 7.62, 7.12, 6.80, .66, 2.2, 2.2], [.45, 7.62, 7.10, 6.84, .70, 2.3, 2.4], [.95, 7.46, 7.06, 6.84, .60, 2.3, 3], [1.35, 7.26, 7.01, 6.80, .43, 2.2, 3], [1.72, 7.08, 6.95, 6.74, .24, 2, 2.4]],
        [[-.2, 6.96, 6.80, 6.46, .50, 2.4, 2.2], [.4, 6.90, 6.78, 6.40, .55, 3, 2.2], [.95, 6.84, 6.75, 6.48, .42, 3, 2.2], [1.42, 6.76, 6.70, 6.54, .19, 3, 2.2]],
        { tip: .26, hinge: [6.9, 0], open: .035, gape: .42, bulk: [F.ell([.38, 6.98, .22], [.26, .32, .40], 0, 1 + F.g('cheek')), F.rod([0, 6.98, 1.44], [0, 6.80 - .085 * F.g('hook'), 1.63 - .075 * Math.max(0, F.g('hook'))], .15, .055 - .02 * Math.max(0, F.g('hook')), 1.3)], neck: [rod([0, 6.95, -.1], [0, 6.1, -.02], .47 * F.nk, .50), rod([0, 6.1, -.02], [0, 5.0, -.05], .50, .48)],
          more: s.snork && F.rod([0, 7.02, 1.50], [0, 7.05, 1.66 + .28 * s.snork], .10, .055, 1.25),
          ridge: [F.path([[.36, 7.32, 1.15], [.52, 7.44, .90], [.60, 7.42, .55]], [.04, .06, .05], 1 + F.g('brow'))], eye: { c: [.43, 7.24, .92], r: .175, dir: [.80, .02, .60], w: 1.0, h: .52, tilt: -.16, lid: .32, k: .14 }, nostril: { bump: F.ell([.06, 7.02, 1.64], [.04, .04, .04]), hole: F.ell([s.snork ? .035 : .06, 7.05, 1.69 + .32 * F.g('snork')], [.018, .022, .035]) } })
      const wr = (x, y, z) => ss(6.75, 6.4, y) * .030 * (1 + F.g('wrinkle')) * Math.sin(y * 21 + noise(x * 2.4, y * 1.6, z * 2.4) * 7); return Object.assign((x, y, z) => f(x, y, z) + wr(x, y, z), { ...f })
    },
    paint: f => (x, y, z, n, X, Y, Z) => { const m = lipShade(f, X, Y, Z), a = z - .55 * x, bk = Math.max(ss(1.22, 1.34, a) * ss(7.02, 6.94, y - .06 * ss(1.4, 1.7, z)), ss(.075, .04, Math.abs(y - 6.82 - .02 * ss(1, .5, z))) * ss(.45, .7, z)) * ss(6.40, 6.5, y); return [Math.max(ss(6.8, 6.6, y) * ss(.3, .7, z) * .8, ss(.4, .15, x) * ss(.1, .4, z) * ss(6.6, 6.4, y)), ss(.60, .85, Math.sin((y * 1.1 + z * .35 + noise(x * 2, y * 2, z * 2) * .16) * 27)) * ss(.24, .36, x) * ss(7.35, 7.15, y) * (1 - bk), m * .9, bk, 0] },
  },
  frog: {
    body: { k: .84, w: .94, slope: .34 }, end: 1.62, hide: 3, neck: 1.75, view: [.12, .6], frame: [[0, 6.72, .45], 3.75], iris: .93, slit: 2,
    make(s) {
      const F = mould([.5, 1.62, 6.65], s)
      const sac = s.sac || 0, f = reptile(F, [[-.75, 6.95, 6.80, 6.60, .72, 2.2, 2.2], [-.3, 7.24, 6.84, 6.60, 1.00, 2.2, 2.4], [.2, 7.32, 6.84, 6.62, 1.10, 2.2, 3], [.7, 7.26, 6.82, 6.64, .98, 2.2, 3.5], [1.15, 7.12, 6.80, 6.65, .74, 2.2, 3.5], [1.62, 6.96, 6.78, 6.66, .40, 2.2, 3]],
        [[-.6, 6.72, 6.58, 6.10, .84, 2.4, 2.1], [.1, 6.70, 6.60, 6.02, 1.08, 3, 2.1], [.7, 6.70, 6.61, 6.10, .96, 3.5, 2.1], [1.15, 6.70, 6.62, 6.28, .71, 3.5, 2.1], [1.55, 6.70, 6.64, 6.46, .37, 3, 2.1]],
        { cut: 1, tip: .34, hinge: [6.68, -.3], open: .012, gape: -.25, bulk: [F.ell([.40, 6.85, -.35], [.55, .35, .5], 0, 1 + F.g('cheek'))], neck: [rod([.18, 6.55, -.35], [0, 5.0, -.15], .72 * F.nk, .55), ell([0, 6.06 - .10 * sac, .50 + .16 * sac], [.66 + .16 * sac, .36 + .22 * sac, .56 + .14 * sac])],
          more: (s.eyehorn || s.gland) && union(.1, ...[s.eyehorn && F.rod([.66, 7.52, .52], [.86, 7.60 + .34 * s.eyehorn, .40], .17, .03), s.gland && F.ell([.80, 7.14, -.12], [.20, .17 * s.gland, .36], .2)].filter(Boolean)),
          ridge: [F.path([[.56, 7.22, .98], [.36, 7.10, 1.36]], [.05, .03], 1 + F.g('brow')), F.path([[1.0, 7.18, .28], [1.02, 7.0, -.1], [.96, 6.8, -.45]], [.05, .06, .05], 1 + F.g('brow'))], eye: { c: [.62, 7.32, .60], r: .29, dir: [.74, .20, .64], w: 1.1, h: .84, tilt: .04, lid: .19, k: .22, sharp: .3 }, nostril: { bump: F.ell([.15, 7.03, 1.50], [.05, .035, .05]), hole: F.ell([.16, 7.06, 1.52], [.022, .02, .03]) } })
      const oe = F.at([1.02, 6.98, .02]), wart = s.warts || 0, ear = path(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * 6.2832; return [oe[0], oe[1] + Math.sin(a) * .13, oe[2] + Math.cos(a) * .13] }), .012), g = (x, y, z) => { let d = f(x, y, z); if (Math.abs(d) > .15) return d; if (wart && y > 6.5) { const e = f.eye.c; d -= wart * .042 * ss(.30, .08, spots(x * 4.6, y * 4.6, z * 4.6)) * ss(.30, .42, Math.hypot(x - e[0], y - e[1], z - e[2])) * ss(.07, .20, Math.abs(f.top(x, y, z)) + Math.abs(f.jaw(x, y, z))) } return x > .7 ? smin(d, ear(x, y, z) - .012, .03) : d }; return Object.assign(g, { ...f })
    },
    paint: (f, d) => (x, y, z, n, X, Y, Z) => { const m = lipShade(f, X, Y, Z), v = d.vivid; return [v ? 0 : ss(6.68, 6.56, y) * ss(-.7, -.2, z), Math.max(v ? ss(.50, .42, spots(x * 2.6 + v, y * 2.6, z * 2.6)) : 0, ss(.42, .30, spots(x * 1.9 + 3, y * 1.9, z * 1.9))) * ss(6.68, 6.75, y) * .85, m * .8, 0, 0] },
  },
  cat: {
    body: { k: .86, w: .92, slope: .10, lift: .14 }, end: 1.65, hide: 0, neck: 1.08, view: [.05, .55], frame: [[0, 7.28, .45], 4.0], iris: .97, slit: 1, nose: '#a5635c', fur: 1,
    make(s) {
      const F = mould([1, 1.65, 6.87], s), o = Math.max(0, -F.g('len')) * .16 / (1 + F.g('len')), nl = 1 + F.g('leather')
      const body = union(.26, F.ell([0, 7.40, .38], [.80, .72, .80]), F.ell([.44, 7.02, .58], [.40, .42, .46], 0, 1 + F.g('cheek'))), brg = F.rod([0, 7.52, 1.02], [0, 7.09, 1.47], .20, .105, 1.15), base = F.ell([0, 6.93, 1.10], [.42, .30, .40]), pad = F.ell([.145, 6.865, 1.44], [.195, .155, .19]), chin = F.ell([0, 6.67, 1.25], [.21, .13, .24]), jaw = F.ell([0, 6.78, .85], [.42, .22, .52]), leather = F.ell([0, 7.045, 1.585 + o], [.105 * nl, .058 * nl, .06], -.4), tipb = F.ell([.055 * nl, 7.02, 1.56 + o], [.06, .05, .06])
      const E = F.eye({ c: [.335, 7.325, .965], r: .205, dir: [.30, .0, 1], w: 1.0, h: .74, tilt: .30, lid: .24, k: .14, sharp: .5 }), line = F.path([[0, 7.0, 1.665 + o], [0, 6.86, 1.66 + o], [.05, 6.77, 1.60 + o * .8], [.17, 6.735, 1.53], [.29, 6.77, 1.38], [.37, 6.86, 1.16]], [.012, .014, .016, .018, .018, .008]), hole = F.ell([.058 * nl, 7.02, 1.635 + o], [.024, .016, .03]), nk = union(.3, rod([0, 6.9, .1], [0, 6.0, .06], .56 * F.nk, .56), rod([0, 6.0, .06], [0, 5.0, 0], .54, .48)), brow = F.rod([.18, 7.62, 1.10], [.52, 7.68, .82], .06 * (1 + F.g('brow')), .06 * (1 + F.g('brow')))
      return Object.assign((x, y, z) => { let d = body(x, y, z); d = smin(d, base(x, y, z), .22); d = smin(d, brg(x, y, z), .16); d = smin(d, jaw(x, y, z), .2); d = smin(d, brow(x, y, z), .16); d = E(d, x, y, z); d = smin(d, chin(x, y, z), .10); d = smin(d, pad(x, y, z), .055); d = smin(d, tipb(x, y, z), .04); d = smin(d, leather(x, y, z), .03); d = smax(d, -line(x, y, z), .03); d = smax(d, -hole(x, y, z), .02); return smin(d, nk(x, y, z), .3) }, { eye: E, line, leather, nosePt: F.at([0, 7.05, 1.55]), pad: F.at([.16, 6.88, 1.6]), z: F.z, at: F.at, back: F.back })
    },
    paint: (f, d) => (x, y, z, n, X, Y, Z) => {
      const nz = noise(x * 3, y * 3, z * 3), muz = ss(.30, .20, Math.hypot(x * .8, (y - 6.86) * 1.1)) * ss(1.2, 1.35, z), b = Math.max(muz, ss(6.84, 6.68, y) * ss(.5, .3, x) * ss(.7, 1, z), ss(.42, .2, x + (nz - .5) * .2) * ss(.2, .45, z) * ss(6.7, 6.5, y), ss(.34, .28, Math.hypot(x - .34, y - 7.33)) * ss(.6, .8, z) * .22); let k = 0
      if (d.marking === 1) { const top = ss(7.45, 7.6, y) * ss(.62, .5, x); k = Math.max(top * ss(.1, .6, Math.sin(x * 30 + 1.5 + (y - 7.6) * x * 9)), (1 - top) * ss(.25, .7, Math.sin((y * 1.05 - (1 - z) * .55 + (nz - .5) * .3) * 21)) * ss(.42, .55, x + ss(.5, 0, z) * .5)) }
      if (d.tears) k = Math.max(k, ss(.045, .015, Math.abs(x - .20 - .14 * ss(6.95, 7.2, y) * 0 - .10 * ss(7.22, 6.9, y))) * ss(7.24, 7.16, y) * ss(6.80, 6.88, y) * ss(.9, 1.05, z)); if (d.marking === 2) { const c = spots(x * (d.spot || 4.6), y * (d.spot || 4.6), z * (d.spot || 4.6)); k = Math.max(k, (ss(.42, .32, c) - .7 * ss(.22, .14, c)) * ss(1.25, 1.0, z)) }
      return [b, k * (1 - b) * .9, Math.max(ss(.035, .008, f.line(X, Y, Z)), ss(.030, .0, Math.hypot(X - f.eye.c[0], Y - f.eye.c[1], Z - f.eye.c[2]) - f.eye.r * 1.083) * ss(.0, .1, z - .95) * .9), ss(.03, .0, f.leather(X, Y, Z)), 0] },
    cup: { b: [.46, 7.86, .42], t: [.80, 8.78, .40], w: .38, d: .17 }, whiskers: 1,
  },
  fox: {
    body: { k: .76, w: .90, slope: .14, lift: .20, back: .04 }, end: 2.25, hide: 0, neck: 1.0, view: [.3, .85], frame: [[0, 7.28, .72], 4.15], iris: .92, slit: 1, nose: '#1d1716', fur: 1.3,
    make(s) {
      const F = mould([1, 2.2, 6.87], s)
      const body = union(.28, F.ell([0, 7.36, .34], [.62, .56, .74]), F.ell([.36, 7.04, .46], [.34, .36, .46], 0, 1 + F.g('cheek'))), up = F.loft([[.45, 7.76, 7.25, 6.90, .52, 2, 2.4], [.95, 7.52, 7.12, 6.87, .38, 2, 2.6], [1.30, 7.22, 7.03, 6.87, .245, 2.1, 3], [1.75, 7.11, 6.98, 6.86, .175, 2.2, 3], [2.18, 7.08, 6.97, 6.87, .125, 2.2, 2.6]], { back: .3, tip: .13 }), jaw = hinge(F.loft([[.2, 6.98, 6.86, 6.60, .36, 2.4, 2.2], [.9, 6.90, 6.83, 6.64, .29, 3, 2.2], [1.4, 6.88, 6.83, 6.70, .18, 3, 2.2], [2.0, 6.87, 6.83, 6.75, .10, 3, 2.2]], { back: .3, tip: .12 }), F.at([0, 6.9, .3])[1], .3, .035 + F.g('open')), leather = F.ell([0, 7.045, 2.19], [.085, .068, .075])
      const E = F.eye({ c: [.315, 7.315, .90], r: .15, dir: [.60, .04, .80], w: 1.05, h: .62, tilt: .38, lid: .30, k: .10, sharp: .6 }), hole = F.ell([.055, 7.04, 2.25], [.026, .018, .035]), nk = union(.3, rod([0, 6.9, -.05], [0, 6.0, .02], .48 * F.nk, .50), rod([0, 6.0, .02], [0, 5.0, 0], .49, .46))
      return Object.assign((x, y, q) => { let d = smin(body(x, y, q), up(x, y, q), .20); d = E(d, x, y, q); d = smin(d, jaw(x, y, q), .012 + .2 * ss(.95, .6, q)); d = smin(d, leather(x, y, q), .03); d = smax(d, -hole(x, y, q), .02); return smin(d, nk(x, y, q), .05 + .28 * ss(.9, .5, q)) }, { eye: E, top: up, jaw, leather, nosePt: F.at([0, 7.05, 2.1]), pad: F.at([.13, 6.95, 1.92]), z: F.z, at: F.at, back: F.back })
    },
    paint: f => (x, y, z, n, X, Y, Z) => { const nz = noise(x * 3.5, y * 3.5, z * 3.5) - .5, edge = 7.02 + .05 * ss(1.0, 2, z) - .10 * ss(.7, .2, z), b = Math.max(ss(edge + .06, edge - .06, y + nz * .12) * ss(-.1, .3, z), ss(.36, .16, x + nz * .1) * ss(.1, .35, z) * ss(6.7, 6.5, y)); return [b, ss(.07, .03, Math.abs(y - (7.18 + (1.3 - z) * .28))) * ss(1.0, 1.15, z) * ss(1.75, 1.5, z) * .8 * ss(.05, .12, x), Math.max(lipShade(f, X, Y, Z) * ss(.75, 1.0, z), ss(.03, .0, Math.hypot(X - f.eye.c[0], Y - f.eye.c[1], Z - f.eye.c[2]) - f.eye.r * 1.12) * .9), ss(.03, 0, f.leather(X, Y, Z)), 0] },
    cup: { b: [.36, 7.76, .30], t: [.56, 8.82, .24], w: .33, d: .17, dark: 1 }, whiskers: .6, teeth: () => ({ z: [2.0], len: [.10], low: [] }),
  },
  mushroom: {
    body: { k: .72, w: .80, slope: .42 }, hide: 4, neck: 1.10, view: [.05, .45], frame: [[0, 7.25, .2], 4.5], iris: 1.3, cap: 1,
    make(s) {
      const g = k => s[k] || 0, W = 1 + g('wide'), T = 1 + g('top'), B = 1 + g('belly'), ex = .26 * (1 + g('eyeOut')), ey = 7.17 + g('eyeUp'), er = .115 * (1 + g('eye')), my = 6.70 + g('mouthY'), mw = .33 * (1 + g('mouthW')), sm = g('smile')
      const stem = union(.35, rod([0, 7.80, .12], [0, 7.4, .16], .56 * W * T, .64 * W * T), rod([0, 7.4, .16], [0, 6.5, .14], .64 * W * T, .72 * W * B), rod([0, 6.5, .14], [0, 5.0, .05], .70 * W * B, .60)), hit = (x, y) => { let z = 2; for (let i = 0; i < 60; i++) { const v = stem(x, y, z); if (v < .002) break; z -= v * .8 } return z }
      const zb = hit(.2, ey + .2), zc = hit(.28, my + .2), fold = union(.12, rod([.04, ey + .19, zb + .02], [ex + .20, ey + .25 + g('browUp'), hit(ex + .2, ey + .2) + .01], .07 * (1 + g('brow')), .10 * (1 + g('brow'))), ell([.28, my + .22, zc - .10], [.24, .10, .16], .2)), skin = (x, y, z) => smin(stem(x, y, z), fold(x, y, z), .14), front = (x, y) => { let z = 2; for (let i = 0; i < 60; i++) { const v = skin(x, y, z); if (v < .002) break; z -= v * .8 } return [x, y, z - .012] }
      const ez = hit(ex, ey), sock = ell([ex, ey, ez + .06], [er * 1.48, er * 1.17, .20]), k = [.058, .054, .046, .022].map(v => v * (1 + g('lips'))), mouth = path([front(0, my), front(mw * .33, my - .005 + sm * .015), front(mw * .67, my - .03 + sm * .07), front(mw, my - .09 + sm * .19)], k), rib = (x, y, z) => (.012 + g('ribs')) * Math.sin(Math.atan2(x, z - .14) * 26 + noise(x * 2, y * 1.2, z * 2) * 5), skirt = s.skirt && ((x, y, z) => { const r = Math.hypot(x, z - .12), yy = 6.28 - (r - .7) * .75 + .035 * Math.sin(Math.atan2(x, z) * 11); return Math.max(Math.abs(y - yy) * .8 - .022, r - 1.08 * W, .3 - r) })
      return Object.assign((x, y, z) => { let d = skin(x, y, z); d = smax(d, -sock(x, y, z), .06); const o = mouth(x, y, z); d = smax(d, -o, .025); d += rib(x, y, z) * ss(.0, .09, o); return skirt ? smin(d, skirt(x, y, z), .05) : d }, { eye: { c: [ex, ey, ez - .11], r: er, dir: [.15, 0, 1] }, mouth, sock })
    },
    paint: f => (x, y, z, n, X, Y, Z) => [ss(7.6, 8.1, y) * .5, ss(.62, .8, noise(x * 4, y * 4, z * 4)) * .5, Math.max(ss(.045, .015, f.mouth(X, Y, Z)), ss(.05, -.04, f.sock(X, Y, Z)) * .9), 0, 0],
  },
}
Object.assign(CREATURES, GOBLINOIDS, { orc: ORC })
const nz = p => noise(p[0] * 3, p[1] * 3, p[2] * 3)
/** Шерсть: короткие пряди от носа назад, длиннее на щеках и шее. V — готовый буфер черепа, окрас корня берётся из него */
export function pelt(M, C, f, seed, covered) {
  const r = rnd(seed * 91 + 3), m = { V: [], I: [] }, V = M.V, np = f.nosePt, E = f.eye, k0 = C.fur * (f.fluff || 1), mane = f.mane || 0, nape = f.nape, S = STRIDE; let carry = .5
  const g = (i, o) => [V[i * S + o], V[i * S + o + 1], V[i * S + o + 2]]
  for (let t = 0; t < M.idx.length; t += 3) {
    const [a, b, c] = [M.idx[t], M.idx[t + 1], M.idx[t + 2]], A = g(a, 0), B = g(b, 0), D = g(c, 0); if (A[1] < 5.3) continue
    const e = B.map((v, i) => v - A[i]), h = D.map((v, i) => v - A[i]); carry += Math.hypot(e[1] * h[2] - e[2] * h[1], e[2] * h[0] - e[0] * h[2], e[0] * h[1] - e[1] * h[0]) / 2 * 620; if (carry < 1) continue; carry--; if (carry > 1) carry = 1
    let u = r(), v = r(); if (u + v > 1) u = 1 - u, v = 1 - v; const L = (x, y, z) => x.map((q, i) => q * (1 - u - v) + y[i] * u + z[i] * v), p = L(A, B, D), n = L(g(a, 3), g(b, 3), g(c, 3)), q0 = L(g(a, 8), g(b, 8), g(c, 8)), x = Math.abs(p[0]), sd = Math.sign(p[0]) || 1
    if (V[a * S + 6] > .25 || q0[2] > .45 || Math.hypot(x - E.c[0], p[1] - E.c[1], p[2] - E.c[2]) < E.r * 1.30 && (p[0] * Math.sign(p[0]) - E.c[0]) * E.dir[0] + (p[1] - E.c[1]) * E.dir[1] + (p[2] - E.c[2]) * E.dir[2] > E.r * .78 || covered(p)) continue
    const hair = mane && mane * ss(5.6, 6.2, p[1]) * (nape ? ss(.32, .16, x) * ss(.45, .2, p[2]) * ss(7.2, 7.4, p[1] + ss(.2, -.1, p[2])) : ss(.0, .18, Math.hypot(x * 1.05, (p[1] - 7.12) * .92) - .56 + (nz(p) - .5) * .12) * ss(1.30, 1.05, p[2]) * ss(.95, .75, p[2] - (p[1] - 7.4) * .2)), dn = Math.hypot(p[0] - np[0], p[1] - np[1], p[2] - np[2]), far = ss(.25, .95, dn), cheek = ss(.36, .6, x) * ss(7.3, 7.0, p[1]) * ss(6.2, 6.6, p[1]), neck = ss(6.75, 6.3, p[1]) * ss(1.1, .7, p[2]), len = (.045 + .085 * far + .16 * cheek * k0 + .15 * neck * k0) * (.75 + .5 * r()) + hair * (.42 + .38 * r()), W = (.036 + .034 * far + .02 * neck) * (hair > .3 ? 1.8 : 1) * (.8 + .5 * r())
    let d = [(p[0] - np[0]) / dn + sd * cheek * .5, (p[1] - np[1]) / dn * .8 - neck * 1.6 - cheek * .45, (p[2] - np[2]) / dn * (1 - neck * .8)]; const o = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; d = d.map((v, i) => v - n[i] * o); let l = Math.hypot(...d) || 1; d = d.map((v, i) => v / l + n[i] * (.14 + .20 * cheek + .10 * neck + (hair ? .55 * Math.min(1, hair) * (nape ? 1.4 : 1) : 0)) + (r() - .5) * .24); l = Math.hypot(...d); d = d.map(v => v / l)
    const w = r() * .86, lay = r(), q = hair > .15 ? [0, Math.min(.85, hair * (.5 + .5 * nz(p))), q0[2]] : q0; ribbon(m, [0, .5, 1].map(z => p.map((v, i) => v - n[i] * .010 + d[i] * len * z - (i === 1 ? .10 * len * z * z : 0))), z => W * (.75 + .5 * z - 1.0 * z * z), () => n, w, w + .09, .30 + .2 * r(), .965, z => .66 + .20 * lay + .14 * z, .1, q)
  }
  return { V: new Float32Array(m.V), idx: new Uint32Array(m.I) }
}
