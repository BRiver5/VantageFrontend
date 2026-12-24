/** Гоблин и полуорк: лица без человеческой основы. Череп, надбровья, скулы, челюсть и нос — отдельные объёмы, рот режется по готовой поверхности */
import { mould } from './form.mjs'
import { ell, noise, path, rod, smax, smin, spots } from './sculpt.mjs'
import { ss } from './grow.mjs'
const add = (list, k) => (x, y, z) => { let d = list[0](x, y, z); for (let i = 1; i < list.length; i++) d = smin(d, list[i](x, y, z), k); return d }
/** o: base — объёмы лица без носа, nose, holes, eye, mouth {y, w, corner}, neck */
function face(F, o) {
  const g = F.g, base = add(o.base, o.k || .16), neck = add(o.neck, .3), E = F.eye(o.eye)
  const front = (x, y, h = 0) => { let z = 2.6; for (let i = 0; i < 70; i++) { const v = base(x, y, z); if (v < .002) break; z -= v * .8 } return [x, y, z + h] }
  const { nose: np, holes } = o.nose((y, x = 0) => front(x, y)[2]), nose = add(np, .09)
  let w = o.mouth.w * (1 + g('mouthW')); const c = o.mouth.corner + g('smile') * .10, y0 = F.at([0, o.mouth.y, 1])[1] + g('mouthY'), my = t => y0 + c * t * t + g('wave') * .05 * Math.sin(t * Math.PI), T = [0, .25, .5, .75, 1], bite = g('jawp'), zc = front(0, y0)[2]; for (let i = 0; i < 20 && front(w, my(1))[2] < zc - .62; i++) w *= .95 // угол рта не заходит за щёку
  const line = T.map(t => front(w * t, my(t))), lip = (dy, r, h) => path(T.map((t, i) => [line[i][0], line[i][1] + dy * (1 - .7 * t * t), line[i][2] - .012 + h * (1 - t * t)]), T.map(t => r * (1 - .72 * t * t) * (1 + g('lips')))), up = lip(.050, .050, .010), low = lip(-.058, .062, .012 + bite * .5), sr = [.022, .022, .021, .018, .009].map(r => r * (1 + 8 * Math.max(0, g('open')))), s0 = path(line, sr), s1 = path(line.map(([x, y, z], i) => [x * 1.02, y, z + .075 - .04 * T[i] ** 2]), sr), slit = (x, y, z) => Math.min(s0(x, y, z), s1(x, y, z))
  const fold = g('fold'), pts = l => path(l.map(([x, y]) => front(x, y)), .012), creases = fold > .05 && add([pts([[w * .52, y0 + .30], [w * .92, y0 + .12], [w * 1.12, my(1) - .10]]), pts([[0, o.browY + .26], [.22, o.browY + .29], [.40, o.browY + .24]]), pts([[0, o.browY + .39], [.20, o.browY + .42], [.34, o.browY + .38]]), pts([[E.c[0] - .10, E.c[1] - E.r * 1.55], [E.c[0] + .06, E.c[1] - E.r * 1.7], [E.c[0] + .20, E.c[1] - E.r * 1.4]])], .01)
  const wart = g('warts')
  return Object.assign((x, y, z) => {
    let d = base(x, y, z); d = smin(d, nose(x, y, z), o.nk || .09); d = E(d, x, y, z)
    if (d < .3) { d = smin(d, up(x, y, z), .05); d = smin(d, low(x, y, z), .05); d = smax(d, -slit(x, y, z), .022); for (const h of holes) d = smax(d, -h(x, y, z), .025); if (creases) d += fold * .020 * ss(.055, .0, creases(x, y, z))
      if (wart > .05 && Math.abs(d) < .12) { const q = spots(x * 3.1 + 7, y * 3.1, z * 3.1); d -= wart * .040 * ss(.20, .06, q) * ss(.02, .08, slit(x, y, z)) * ss(E.r * 1.35, E.r * 1.7, Math.hypot(x - E.c[0], y - E.c[1], z - E.c[2])) } }
    return smin(d, neck(x, y, z), .22)
  }, { eye: E, line: slit, lips: (x, y, z) => Math.min(up(x, y, z), low(x, y, z)), nose, throat: neck, at: F.at, back: F.back, z: F.z, mouth: { line, w, y: my, front } })
}
const paint = k => (f, d) => (x, y, z, n, X, Y, Z) => {
  const e = Math.hypot(X - f.eye.c[0], Y - f.eye.c[1], Z - f.eye.c[2]) - f.eye.r, nz = noise(x * 2.6, y * 2.6, z * 2.6), lip = ss(.035, -.005, f.lips(X, Y, Z)) * ss(1.2, .9, X / f.mouth.w)
  return [Math.max(ss(6.75, 6.4, y) * ss(.2, .8, z) * .45, ss(.5, .2, x) * ss(6.5, 6.2, y) * ss(.1, .4, z) * .5), Math.max(ss(.16, .02, e) * k * .55, ss(.52, .78, nz) * .32, ss(7.55, 7.95, y) * .22, lip * .40), ss(.030, .006, f.line(X, Y, Z)), Math.max(ss(.05, -.06, f.nose(X, Y, Z)) * ss(7.25, 6.95, y) * .8, lip * .55, d.blush2 || 0), 0]
}
const teeth = (f, d, kind) => { // [место, направление, длина, толщина]
  const l = [], M = f.mouth, r = d.fangK || 1; if (kind === 'goblin') { const n = 7; for (let i = 0; i < n; i++) for (const s of [1, -1]) { const t = (i + .5) / n * .86, k = Math.sin((i * 2.3 + d.seed % 7) * 1.7 + s) * .5 + .5; for (const up of [1, 0]) { if ((k > .72) === !!up || (i + up + d.seed) % 3 === 0) continue; const p = M.front(M.w * t, M.y(t) + (up ? .012 : -.012), -.030); l.push([[p[0] * s, p[1], p[2]], [s * .06, up ? -1 : 1, .10], (.045 + .055 * k) * r, .020 + .008 * k]) } } }
  const T = d.tusks ?? (kind === 'orc' ? 1 : 0); if (T) for (const s of [1, -1]) { const t = d.tuskAt || .62, p = M.front(M.w * t, M.y(t) - .03, -.015); l.push([[p[0] * s, p[1], p[2]], [s * .20, 1, .16], .20 * T * (d.tuskCut && s > 0 ? .35 : 1), .042 + .020 * T]) }
  return l
}
export const GOBLINOIDS = {
  goblin: {
    hide: 7, neck: .80, view: [.12, .72], frame: [[0, 7.02, .42], 3.9], iris: .62, end: 1.55, skin: 1, body: { k: .66, w: .90, slope: .24, lift: .46, back: .26 },
    make(s) {
      const F = mould([.75, 1.5, 6.72], s), g = F.g, nl = 1 + g('noseL'), nw = 1 + g('noseW'), nd = g('noseD'), cl = g('chin'), cu = g('chinUp')
      // нос растёт из лица: спинка, под ней клин до самой кожи, крылья у основания кончика
      const nose = z => { const a = z(7.40), b = z(7.22), c = z(7.02), N = [[0, 7.42, a - .03], [0, 7.25, b + .07 + .10 * nl], [0, 7.06 - .04 * nl + nd * .08, c + .10 + .21 * nl], [0, 6.95 - .11 * nl + nd * .26, c + .06 + .28 * nl - Math.abs(nd) * .05]], al = c + .06 + .09 * nl; return {
        nose: [path(N, [.080, .090 * nw, .112 * nw, .062 * nw]), path([[0, 7.38, a - .10], [0, 7.20, b + .02 + .03 * nl], [0, 7.02, c + .04 + .09 * nl]], [.09, .125 * nw, .150 * nw]), rod([0, 6.99, c - .04], [0, 6.98 + nd * .04, c + .05 + .13 * nl], .15 * nw, .115 * nw), ell([.115 * nw, 6.955 + nd * .06, al], [.082 * nw, .072, .12])],
        holes: [ell([.082 * nw, 6.890 + nd * .08, al + .065], [.030 * nw, .036, .050])] } }
      return face(F, {
        k: .23, browY: 7.50, base: [F.ell([0, 7.40, .10], [.64, .50, .78]), F.ell([.42, 7.02, .58], [.20, .15, .28], 0, 1 + g('cheek')), F.ell([0, 6.90, .76], [.38, .27, .40]), F.path([[.48, 6.92, .22], [.36, 6.60, .66], [.10, 6.44, .98]], [.13, .13, .13], 1 + g('jawd') * .5), F.rod([0, 6.46, .96], [0, 6.36 + cu * .5, 1.04 + .16 * cl + cu * .3], .14, .085), F.path([[.08, 7.45, .92], [.30, 7.52, .84], [.54, 7.50, .56]], [.075, .085, .06], 1 + g('brow'))],
        nose, nk: .12,
        eye: { c: [.285, 7.235, .72], r: .175, dir: [.30, .02, 1], w: 1.0, h: .62, tilt: .26, lid: .22, k: .10, sharp: .5 }, mouth: { y: 6.70, w: .46, corner: .13 },
        neck: [rod([0, 6.85, -.06], [0, 6.10, -.24], .37 * F.nk, .37 * F.nk), rod([0, 6.10, -.24], [0, 5.2, -.30], .37 * F.nk, .52), rod([.10, 6.30, -.34], [.72, 5.80, -.36], .22, .16)],
      })
    },
    paint: paint(1), teeth: (f, d) => teeth(f, d, 'goblin'), cup: { b: [.60, 7.08, .10], t: [1.62, 7.56, -.20], w: .27, d: .11, skin: 1 },
  },
  orc: {
    hide: 7, neck: 1.22, view: [.12, .62], frame: [[0, 7.0, .40], 4.15], iris: .56, end: 1.3, skin: 1, body: { k: 1.10, w: 1.06, slope: -.02, lift: .14, back: .06 },
    make(s) {
      const F = mould([.70, 1.3, 6.66], s), g = F.g, nw = 1 + g('noseW'), nl = g('noseL'), nd = g('noseD'), sn = Math.max(0, g('snout')), cl = g('chin')
      return face(F, {
        k: .29, browY: 7.46, base: [F.ell([0, 7.50, .12], [.66, .58, .74]), F.ell([.46, 6.99, .56], [.23, .17, .28], 0, 1 + g('cheek')), F.ell([0, 6.92, .74], [.42, .32, .42]), F.path([[.58, 6.94, .16], [.52, 6.52, .44], [.24, 6.38, .88], [0, 6.36, .96 + .10 * cl]], [.16, .19, .18, .18], 1 + g('jawd') * .45), F.path([[0, 7.42, .90], [.26, 7.47, .84], [.54, 7.44, .56]], [.10, .125, .09], 1 + g('brow')), ...(sn ? [rod([0, 7.0, .8], [0, 6.93, 1.06 + .22 * sn], .26, .19)] : [])],
        nose: z => { const c = z(7.02), k = sn ? 0 : c - 1.08, on = f => f.map(q => (x, y, z) => q(x, y, z - k)); return { nose: on(sn ? [rod([0, 7.30, .92], [0, 7.02, 1.16 + .26 * sn], .09, .13), ell([0, 6.97, 1.24 + .28 * sn], [.20 * nw, .165, .075], -.25)] : [rod([0, 7.36, .92], [0, 7.04, 1.19 + .10 * nl], .080 * nw, .105 * nw), ell([0, 6.98 + nd * .10, 1.25 + .16 * nl], [.115 * nw, .095, .115]), ell([.135 * nw, 6.945 + nd * .06, 1.16 + .06 * nl], [.095 * nw, .078, .11])]), holes: on([sn ? ell([.085 * nw, 6.96, 1.32 + .28 * sn], [.038, .052, .06]) : ell([.085 * nw, 6.885 + nd * .10, 1.25 + .12 * nl], [.042 * nw, .032, .06])]) } },
        eye: { c: [.285, 7.225, .70], r: .160, dir: [.20, .0, 1], w: 1.0, h: .52, tilt: .12, lid: .26, k: .11, sharp: .5 }, mouth: { y: 6.66, w: .37, corner: -.05 },
        neck: [rod([0, 6.80, -.06], [0, 5.9, .0], .54 * F.nk, .62 * F.nk), rod([0, 5.9, .0], [0, 5.0, -.05], .62, .66), rod([.20, 6.25, -.22], [.95, 5.78, -.24], .30, .20)],
      })
    },
    paint: paint(.8), teeth: (f, d) => teeth(f, d, 'orc'), cup: { b: [.63, 7.08, .06], t: [1.10, 7.44, -.14], w: .21, d: .08, skin: 1 },
  },
}
