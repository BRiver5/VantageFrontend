/** Причёски и бороды: направляющие пряди, по которым mass.mjs лепит единую массу волос.
 *  Прядь — ось, ширина и толщина; соседние растут почти одинаково. Мелкие прядки рисует шейдер. */
import { BEARDS, edge, hairline, mous, rnd, roots, skull, ss } from './grow.mjs'
const len = v => Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]), nrm = v => { const l = len(v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const flat = (d, n) => nrm(add(d, n, -dot(d, n)))
export const poly = () => ({ G: [] })

/** Прядь-направляющая: pts — ось, nor — наружу, W — ширина, body — толщина в долях ширины, ao(t) — затенение, tip — где начинает сужаться, edge(t) — глубина от края роста, far — докуда доросла */
export const lock = (m, pts, nor, W, { body = .34, ao = () => 1, tip = .55, edge, far } = {}) => { m.G.push({ pts, nor, W, tip: Math.min(1, tip), body, ao, edge, far }) }
/** Корни на равном расстоянии друг от друга */
function spaced(list, D) {
  const g = new Map(), o = [], key = (a, b, c) => a * 73856093 ^ b * 19349663 ^ c * 83492791
  for (const q of list) { const [a, b, c] = q.p.map(v => Math.floor(v / D)); let ok = 1; for (let x = -1; ok && x < 2; x++) for (let y = -1; ok && y < 2; y++) for (let z = -1; ok && z < 2; z++) for (const e of g.get(key(a + x, b + y, c + z)) || []) if (len(add(e.p, q.p, -1)) < D) { ok = 0; break } if (ok) { const k = key(a, b, c); g.has(k) ? g.get(k).push(q) : g.set(k, [q]); o.push(q) } }
  return o
}
/** Гладкий шум по месту: соседние пряди отклоняются вместе */
const drift = (q, s) => Math.sin(q[0] * 5.1 + s) * .5 + Math.sin(q[2] * 4.3 + q[1] * 3.7 + s * 1.7) * .5

// направления зачёса; u — направление от центра головы
const away = w => { const W = nrm(w); return u => add([u[0] * dot(u, W), u[1] * dot(u, W), u[2] * dot(u, W)], W, -1) } // от макушки во все стороны
const down = u => [u[0] * .1, -1, -.12]
const back = u => mix([u[0] * .1, .15 * ss(.2, .8, u[2]), -1], down(u), ss(-.25, -.75, u[2]))
const parted = (p, swing = -.35, side = .06) => (u, q) => { const s = q[0] - p < 0 ? -1 : 1; return mix([s, .05, swing + .5 * ss(.5, .9, u[2])], [s * .05, -1, side - .5 * ss(.1, -.5, u[2])], ss(.45, .88, Math.abs(u[0])) + ss(-.3, -.7, u[2])) }
const to = k => (u, q, c) => add(k, c, -1)

/** D — расстояние между корнями, W — ширина, L — длина, hem — высота среза (доли головы от подбородка: 0 подбородок, 1 макушка), h — [у корня, в середине, на конце] над кожей */
export const CUTS = {
  back: { D: .135, W: .25, L: q => .80 + .25 * ss(7.6, 8.1, q[1]), flow: back, h: [.03, .10, .035], grav: .10, open: .02 },
  side: { D: .135, W: .24, L: q => .34 + .52 * ss(7.55, 8.05, q[1]), flow: parted(.30, -.15, -.35), h: [.02, .10, .03], grav: .12, open: .03 },
  messy: { D: .105, W: .15, L: q => .42 + .24 * ss(7.6, 8.1, q[1]), flow: away([.12, .80, -.55]), h: [.03, .09, .12], grav: .12, stray: .50, fly: .10 },
  crop: { D: .062, W: .085, L: q => .30 + .10 * ss(7.6, 8.1, q[1]), flow: away([.10, .85, -.50]), h: [.010, .026, .018], grav: .06, stray: .30, body: .2, tip: .35 },
  shoulder: { D: .15, W: .27, L: () => 2.7, hem: -.22, flow: parted(.16), part: .16, h: [.03, .09, .10], grav: .75, wave: .035, open: .05 },
  long: { D: .15, W: .29, L: () => 3.7, hem: -.95, flow: parted(0), h: [.03, .10, .11], grav: .75, wave: .035, open: .05, vol: .10 },
  waves: { D: .16, W: .30, L: () => 3.7, hem: -.62, flow: parted(.20), part: .20, h: [.04, .13, .16], grav: .72, wave: .16, open: .05, vol: .26 },
  bob: { D: .14, W: .27, L: () => 1.7, hem: .06, flow: parted(.22), part: .22, h: [.03, .11, .09], grav: .75, tip: .72, open: .05, tuck: .5 },
  bangs: { D: .14, W: .27, L: () => 1.7, hem: .02, flow: parted(0), h: [.03, .11, .09], grav: .75, tip: .74, open: .05, tuck: .5, bang: { x: .50, hem: .535, sweep: .05 } },
  swept: { D: .14, W: .27, L: () => 1.6, hem: .10, flow: parted(.34), part: .34, h: [.03, .11, .09], grav: .75, tip: .68, open: .05, tuck: .4, bang: { x: .55, hem: .55, sweep: -.75 } },
  mane: { D: .16, W: .29, L: () => 1.9, hem: -.40, flow: u => mix([u[0] * .8 * ss(.75, .2, u[2]), .1, -1], down(u), ss(.1, -.5, u[2])), h: [.02, .14, .14], grav: .45, wave: .07, stray: .2, open: .04 },
  curls: { D: .145, W: .15, L: q => .50 + .30 * ss(7.5, 8.1, q[1]), flow: away([.05, .85, -.45]), h: [.05, .12, .14], grav: .20, coil: .058, turns: 2.0, stray: .3, open: .15 },
  ringlets: { D: .17, W: .21, L: () => 2.3, hem: -.45, flow: parted(.12), part: .12, h: [.04, .13, .16], grav: .70, coil: .050, turns: 5, open: .05 },
  // крупные рыхлые завитки, чёлка набок, лохматое каре, волнистое каре с чёлкой, длинные с прямой чёлкой, длинные за ушами
  tousled: { D: .125, W: .17, L: q => .58 + .34 * ss(7.5, 8.1, q[1]), flow: away([.10, .85, -.45]), h: [.04, .13, .15], grav: .34, coil: .062, turns: 1.05, stray: .34, open: .06, body: .28 },
  fringe: { D: .11, W: .17, L: q => .62 + .22 * ss(7.6, 8.1, q[1]), flow: away([.05, .85, -.40]), h: [.03, .10, .13], grav: .30, stray: .34, tip: .42, open: .02, bang: { x: .54, hem: .67, sweep: .42, rag: .13, tip: .35, W: .75 } },
  shag: { D: .125, W: .20, L: () => 1.5, hem: .10, flow: parted(0), h: [.03, .13, .24], grav: .55, tip: .45, open: .05, stray: .30, vol: .10, rag: .22, bang: { x: .50, hem: .655, sweep: .05, rag: .05, tip: .78, W: .8 } },
  lob: { D: .14, W: .24, L: () => 1.8, hem: .0, flow: parted(0), h: [.04, .14, .18], grav: .70, wave: .13, tip: .60, open: .05, vol: .30, bang: { x: .52, hem: .60, sweep: .03, rag: .05, tip: .8 } },
  veil: { D: .14, W: .27, L: () => 3.7, hem: -.95, flow: parted(0), h: [.03, .09, .09], grav: .78, wave: .02, open: .05, behind: 1, bang: { x: .50, hem: .665, sweep: 0, rag: .025, tip: .9, W: .8 } },
  tucked: { D: .14, W: .26, L: () => 3.3, hem: -.60, flow: parted(.03), part: .03, h: [.02, .07, .10], grav: .72, wave: .07, open: .04, behind: 1, vol: .08 },
  afro: { D: .085, W: .085, L: () => .38, flow: null, h: [0, 0, 0], grav: 0, coil: .045, turns: 2.2 },
  cloud: { D: .125, W: .17, L: () => 2.1, hem: -.42, flow: parted(.10), h: [.08, .30, .34], grav: .55, coil: .075, turns: 5, open: .06, vol: .40, stray: .25 },
  blown: { D: .15, W: .30, L: () => 3.7, hem: -.75, flow: parted(.10), h: [.05, .18, .20], grav: .70, wave: .17, open: .06, vol: .40, part: .10 },
  trim: { D: .062, W: .11, L: q => .09 + .36 * ss(7.72, 8.10, q[1]) * ss(-.9, .2, q[2]), flow: (u, q) => mix([.75, .25, -.35], down(u), ss(8.0, 7.6, q[1])), h: [.012, .055, .035], grav: .05, stray: .22, body: .22, tip: .4, open: .02, hk: q => ss(7.66, 8.0, q[1]) },
  quiff: { D: .066, W: .12, L: q => .08 + .44 * ss(7.74, 8.10, q[1]) * ss(-.9, .5, q[2]), flow: (u, q) => mix([.12, 1.0 * ss(.2, .8, q[2]), -.75], down(u), ss(8.0, 7.6, q[1])), h: [.012, .15, .16], grav: .0, stray: .22, body: .24, tip: .4, open: .02, hk: q => ss(7.72, 8.05, q[1]) * ss(-.9, .2, q[2]) },
  buzz: { D: .034, W: .018, L: () => .075, flow: away([.10, .85, -.40]), h: [.003, .010, .012], grav: .05, stray: .3, body: .1, tip: .2 },
  rows: { D: .12, W: .20, L: () => 2.2, knot: [0, 7.45, -.95], h: [.010, .020, .020], open: .02, bun: .30, stray: .01, rows: 1 },
braids: { D: .165, W: .10, L: () => 1.75, hem: -.02, flow: parted(.04), part: .04, h: [.022, .10, .12], grav: .80, open: .04, braid: 1, body: .85, tip: .95, vol: .10, stray: .02 },
  tail: { D: .13, W: .23, L: () => 2.2, knot: [0, 7.80, -.98], h: [.015, .035, .03], open: .02, tail: 1 },
  bun: { D: .13, W: .23, L: () => 2.2, knot: [0, 7.72, -.98], h: [.015, .035, .03], open: .02, bun: .33 },
  topknot: { D: .13, W: .22, L: () => 1.6, knot: [0, 8.62, -.50], h: [.015, .035, .03], open: .02, bun: .24 },
  plait: { D: .13, W: .23, L: () => 2.2, knot: [0, 7.10, -.92], h: [.015, .045, .03], open: .02 },
  pairs: { D: .13, W: .22, L: () => 1.9, knots: 1, h: [.015, .045, .03], open: .02 },
  receding: { D: .13, W: .20, L: () => .45, flow: back, h: [.01, .045, .02], grav: .22, area: c => { const x = Math.abs(c[0]); return c[2] < 1.12 - .55 * Math.exp(-(((x - .44) / .19) ** 2)) ? 1 : 0 }, open: 0 },
  wreath: { D: .11, W: .17, L: () => .34, flow: u => [u[0] * .1, -1, -.55], h: [.01, .045, .03], grav: .3, area: c => c[1] < 7.86 && c[2] < .66 ? 1 : 0 },
}
const edgeY = edge
/** Поправки, когда волосы — единая масса: пряди крупнее и их меньше, мелочь дорисует шейдер */
const BULK = {
  crop: { D: .11, W: .20, stray: .14 }, trim: { D: .11, W: .20, stray: .12 }, quiff: { D: .11, W: .20, stray: .14 }, buzz: { D: .10, W: .16, stray: .1 }, messy: { stray: .30 },
  long: { wave: .10, W: .36, D: .20, body: .46, end: .07, vol: .02, h: [.02, .07, .07] }, waves: { wave: .24, W: .40, D: .23, body: .52, end: .15, vol: .12, h: [.03, .08, .10] }, blown: { wave: .26, W: .42, D: .24, body: .52, end: .16, vol: .20, h: [.04, .12, .12] }, veil: { wave: .06 }, tucked: { wave: .12, D: .20, W: .34, body: .46, end: .07 }, shoulder: { wave: .10 }, lob: { wave: .20, D: .20, W: .33, body: .46, end: .09 }, mane: { wave: .14, D: .20, W: .34, body: .46, end: .06, behind: 1 }, ringlets: { coil: .075, W: .24, D: .19 }, cloud: { coil: .085, W: .20 },
}

/** f: { chin, hh — высота подбородка и головы, ear — уши острые: волосы уходят за них } */
export function locks(P, N, A, kind, seed, f) {
  const S = { ...CUTS[kind], ...f.tune, ...BULK[kind] }, r = rnd(seed * 131 + 9), m = poly(), H = skull(P, A), s0 = r() * 6.28, hemY = S.hem === undefined ? -9 : f.chin + f.hh * (S.hem - (S.hem < -.4 ? .30 : 0))
  const burn = c => f.burn && Math.abs(c[0]) > .56 && c[2] > .66 && c[2] < .92 - .10 * ss(7.4, 6.95, c[1]) && c[1] > f.burn && c[1] < 7.6 ? 1 : 0 // виски перед ухом
  const on = c => burn(c) || (S.hem === undefined && !S.knot && !S.knots && c[1] < 6.95 ? 0 : hairline(c)) * (S.area ? S.area(c) : 1),
    // насколько глубоко точка внутри волос: край считается вниз и вперёд, к лицу
    wob = c => .020 * Math.sin(c[0] * 8.3 + s0) + .013 * Math.sin(c[0] * 21 + c[2] * 9 + s0 * 3), inside = (c, d) => { if (c[1] < 6.7) return on(c); const y = c[1] - d + wob(c); return on([c[0], c[2] < .66 && d > 0 ? c[1] - d * .35 : y, c[2]]) && on([c[0], y, c[2] + Math.max(0, d) * .8]) && (!S.area || d < 0 || (on([c[0] * (1 - d * 1.3), c[1] + d * .5, c[2]]) && on([c[0], c[1] + d, c[2] + d * .5]))) ? 1 : 0 },
    deg = S.area ? 1.9 : 1, face = c => S.area ? c[1] > 7.4 || burn(c) : c[2] > .05 && c[1] > (f.burn ? 6.8 : 7.2), wide = c => c[1] > 6.4 && (on(c) || (face(c) && inside(c, -.16))) ? 1 : 0, // корни берутся с запасом и отсеиваются по самой точке, иначе край повторяет треугольники сетки
    dep = c => face(c) ? [.03, .07, .12, .17, .23].reduce((s, d) => s + inside(c, d * deg), 0) / 5 : 1, all = roots(P, N, A, wide, 5 / S.D ** 2, r).filter(({ r: c }) => face(c) ? inside(c, .02 + .10 * r()) : on(c))
  const step = .115 // шаг вдоль пряди
  // длинные волосы ниже виска висят занавесом: корни спереди дают переднюю кромку у щеки, корни сзади — спину, без щелей и поверх ушей
  const vol = S.vol || 0, ear = f.ear || S.behind
  const curtain = (c, q, o) => {
    const k = ss(H.C[1] + .55, H.C[1] + .05, c[1]) * ss(.28, .52, Math.abs(c[0])); if (!k) return c
    const s = Math.sign(q[0] - (S.part || 0)) || 1, side = q[2] < -.2 ? Math.sign(q[0]) || 1 : s, a0 = ear ? 1.55 : .84, a = Math.min(3.1, a0 + (3.14 - a0) * ss(1.25, -.95, q[2]) * .95 + (Math.abs(q[0]) < .2 && q[2] < -.3 ? .3 * (1 - Math.abs(q[0]) / .2) : 0)), y = (c[1] - f.chin) / f.hh
    const fat = vol * ss(1.0, .35, y) * (.12 + .88 * ss(.84, 1.45, a)) + .06 * o.lay, rx = .90 + fat + .15 * Math.exp(-(((y - .42) / .24) ** 2)) * ss(2.2, 1.4, a) - .10 * ss(.25, -.05, y) * (vol ? 0 : 1), rz = .92 + fat * .7, x = side * Math.sin(a) * rx, z = Math.cos(a) * rz + (a < 1.6 ? .26 * ss(.40, -.80, y) : -.05)
    return [c[0] + (x - c[0]) * k * .46, c[1], c[2] + (z - c[2]) * k * .46]
  }
  const grow = (R, o) => {
    const { p, n, r: q } = R, L = o.L * (.90 + .2 * r()) * (S.short && !o.bang ? .22 + .78 * ss(7.45, 7.95, q[1]) : 1), K = Math.max(3, Math.min(S.coil ? 44 : 34, Math.round(L / (S.coil ? .05 : step)))), ds = L / K, flow = o.flow, turn = (S.stray || .06) * (drift(q, s0) + (r() - .5) * .7), k0 = drift(q, s0 + 2)
    const f0 = flat(nrm(flow(nrm(add(p, H.C, -1)), q, p)), n); let c = add(add(p, n, -.03), f0, 0), d = null; if (S.hem !== undefined) c = H.push(c, .02, 1); const pts = [c], nn = [n]
    for (let i = 1; i <= K; i++) {
      const t = i / K, u = nrm(add(c, H.C, -1)); let F = nrm(flow(u, q, c)); if (o.to && len(add(o.to, c, -1)) < .12) break
      if (turn) F = nrm(add(F, cross(u, F), turn))
      if (S.grav) F = nrm(add(F, [0, -1, 0], S.grav * (.15 + 1.5 * t) + (S.grav > .3 ? 1.6 * ss(H.neck + .7, H.neck, c[1]) : 0)))
      const x = Math.abs(c[0]), sd = x < Math.abs(S.part || 0) + .05 ? Math.sign(q[0] - (S.part || 0)) || 1 : Math.sign(c[0]) || 1 // у пробора сторону решает корень, иначе прядь мечется и сбивается в ком
      // длинные волосы не падают на лицо
      if (S.grav > .3 && !o.bang && c[2] > .42 && x < (S.hem !== undefined && !ear ? .60 : .80) && c[1] < H.C[1] + .62) F = nrm(add(F, [sd * 1.4, -.5, -.08], ss(.82, .66, x)))
      d = d ? nrm(mix(d, F, .55)) : nrm(add(F, n, .25)); const e = add(c, d, ds)
      const h = (S.hk ? .22 + .78 * S.hk(q) : 1) * o.lay * (S.h[0] + (S.h[1] - S.h[0]) * ss(0, .45, t) + (S.h[2] - S.h[1]) * ss(.5, 1, t)) + .008 * o.lift; c = H.push(e, h, S.fly ? .7 : .85)
      // уши: у обычных волосы ложатся сверху, у острых уходят за ухо
      if (!o.free && (S.grav > .3 || S.knot)) { const y = (c[1] - f.chin) / f.hh, z = c[2]; if (Math.abs(c[0]) > .5 && y > .08 && y < .80) { const k = ss(.08, .30, y) * ss(.80, .50, y); if (f.ear || S.knot) { if (z > .02 && z < .75) c = [c[0], c[1], c[2] - .10 * k] } else if (S.hem === undefined) c = [c[0] + sd * Math.max(0, .89 + o.lay * .05 - Math.abs(c[0])) * k * ss(-.35, .10, z) * ss(1.0, .60, z), c[1], c[2]] } }
      if (S.bang && !o.bang && i > 2) { const q1 = add(add(c, p, -1), q); if (q1[2] > .6 && Math.abs(q1[0]) < .56 && q1[1] < edgeY(Math.abs(q1[0])) + .06) break }
      if (S.open && !o.bang && !S.coil) { const q1 = add(add(c, p, -1), q), x1 = Math.abs(q1[0]); if (q1[2] > .55 && x1 < .60) { const y = edgeY(x1) + S.open * .6, k = ss(.55, .75, q1[2]); if (q1[1] < y) c = [c[0], c[1] + (y - q1[1]) * k, c[2]] } }
      if (S.wave && t > .15) { const a = c[1] * 4.6 + s0 + k0 * (1.7), e = S.wave * ss(.15, .6, t); c = [c[0] + Math.sign(q[0]) * Math.cos(a) * e * .9 * ds / step * .55, c[1], c[2] + Math.sin(a) * e * ds / step * .55] }
      if (S.hem !== undefined && !o.bang && !o.free) c = curtain(c, q, o)
      if (S.tuck && t > .6 && c[1] < f.chin + f.hh * .22) c = [c[0] * (1 - .02 * S.tuck), c[1], c[2]]
      if (c[1] < o.hem) { pts.push(c); nn.push(nrm(add(c, [0, c[1], .1], -1))); break }
      if (S.hem !== undefined && !o.bang && !o.free && c[1] < f.chin - .12 && Math.abs(c[0]) < .52 && c[2] > -.15) break // на горло волосы не ложатся
      const low = ss(H.neck + .4, H.neck - .2, c[1]); pts.push(c); nn.push(nrm(mix(nrm(add(c, H.C, -1)), nrm([c[0], .12, c[2] + .05]), low)))
    }
    if (pts.length < 3 || (S.hem !== undefined && !S.coil && pts.length > 9 && len(add(pts[9], pts[0], -1)) < ds * 4)) return null // вторая часть: прядь топчется на месте и сбилась бы в ком
    if (!S.coil) for (let n = S.hem === undefined ? 5 : 14; n--;) for (let i = 1, a = pts[0]; i < pts.length - 1; i++) { const b = pts[i]; pts[i] = [0, 1, 2].map(j => (a[j] + 2 * b[j] + pts[i + 1][j]) / 4); a = b }
    if (S.end && !o.bang && !o.free && pts.length > 8) { const a0 = Math.sign(q[0] || 1), n = pts.length - 1; for (let i = 1; i <= n; i++) { const y = pts[i][1] - o.hem, k = ss(1.5, .1, y), a = y * 5.2 + s0 + k0 * 2.4, N = nn[i], X = nrm(cross([0, 1, 0], N)); pts[i] = add(add(pts[i], X, Math.cos(a) * S.end * k * a0), N, (Math.sin(a) + .6) * S.end * k * .8) } }
    if (S.coil) { const w = S.turns * 6.283, a0 = r() * 6.28; for (let i = 1; i < pts.length; i++) { const t = i / (pts.length - 1), T = nrm(add(pts[i], pts[i - 1], -1)), X = nrm(cross(T, nn[i])), a = a0 + t * w * (kind === 'afro' ? 1 : pts.length / K), e = S.coil * (o.coil || 1) * ss(0, .18, t); nn[i] = nrm(add(nn[i].map(v => v * Math.cos(a)), X, Math.sin(a) * .8)); pts[i] = add(pts[i], nn[i], e) } }
    return { pts, nn, fade: S.hem !== undefined && !o.bang && pts.at(-1)[1] > o.hem + .15 } // не дотянулась до среза — конец растворяется
  }
  const hid = c => burn(c) || (S.bang && c[2] > .6 && Math.abs(c[0]) < S.bang.x && !inside(c, .30))
  const temple = u => [u[0] * .1, -1, -.18]
  const crossesFace = (g, q, p) => S.open && g.pts.some((c, i) => { const x = Math.abs(c[0]); return i > 2 && x < .54 && c[2] - p[2] + q[2] > .74 && c[1] - p[1] + q[1] < edgeY(x) - S.open })
  const flows = S.knots ? q => to([Math.sign(q[0] || 1) * .56, 6.95 + (H.C[1] - 7.4), -.52]) : S.knot ? () => { const k = [S.knot[0], S.knot[1] + H.C[1] - 7.42, S.knot[2]]; return to(k) } : () => S.flow
  if (kind === 'afro') {
    for (const [D, W, L0, a0] of [[.13, .20, .24, .35], [S.D, S.W, S.L(), .62]]) for (const { p, n } of spaced(all, D)) { const L = L0 * (.85 + .3 * r()), o = nrm(add(add(n, nrm(add(p, H.C, -1)), 1.2), [(r() - .5) * .5, (r() - .5) * .5, (r() - .5) * .5])), X = nrm(cross(o, [.3, 1, .2])), Y = cross(o, X), b = r() * 6.28, pts = [], nn = [], tone = .8 + .25 * r(); for (let i = 0; i <= 9; i++) { const t = i / 9, a = b + t * S.turns * 6.283, e = S.coil * ss(0, .3, t); pts.push(add(add(add(p, o, L * t - .02), X, Math.cos(a) * e), Y, Math.sin(a) * e)); nn.push(nrm(add(add(X.map(v => v * Math.cos(a)), Y, Math.sin(a)), o, .9))) } lock(m, pts, nn, W, { body: .4, tip: .8, root: .9, ao: t => tone * (a0 + (1 - a0) * t) }) }
    return m
  }
  // единая масса: сплошной слой по коже, основные пряди и несколько верхних; край сходит на нет вместе с объёмом
  {
    const at0 = c => { let k = 0; for (const d of [-.03, .01, .05, .10, .16]) k += inside(c, d * deg); return k / 5 }, grown = (R, g) => { const own = ss(.2, .6, at0(R.r)), l = g.pts.map((c, i) => { const q = add(add(c, R.p, -1), R.r); return Math.max(face(q) ? at0(q) : inside(q, 0) ? 1 : 0, own * .85 * (1 - ss(.45, 1, i / (g.pts.length - 1))), ss(.07, .17, H.over(c))) }), n = l.length - 1; return t => { const i = Math.min(n - 1, t * n | 0); return l[i] + (l[i + 1] - l[i]) * (t * n - i) } }
    const rim = roots(P, N, A, c => c[1] > 6.4 && (on(c) || (face(c) && inside(c, -.05))) && !((S.knot || S.knots) && c[1] < 7.05 && c[2] > -.25) ? 1 : 0, 900, r)
    for (const R of spaced(rim, .075)) { const b = burn(R.r), k = b ? temple : S.flow === null ? u => u : flows(R.r), L = Math.min(b ? .16 : .26, S.L(R.r)), g = grow(R, { L, flow: k, lay: .06 + .22 * at0(R.r), lift: 0, hem: hemY, bang: 1, to: null, coil: .3 }); if (g) lock(m, g.pts, g.nn, .15, { tip: .9, root: .8, body: .22, edge: grown(R, g), far: .06, ao: () => .6 }) }
    for (const [D, W, lay, a0, a1] of [[S.D, S.W * 1.15, .75, .5, .95], [S.D * 1.9, S.W * 1.05, 1.4, .6, 1.1]].slice(0, S.braid ? 1 : 2)) for (const R of spaced(all, D)) {
      if (hid(R.r) || ((S.knot || S.knots) && R.r[1] < 7.05 && R.r[2] > -.25)) continue
      const k = flows(R.r), L = S.L(R.r) * (S.hem === undefined && !S.knot && !S.knots ? 1 - .55 * ss(.55, .75, R.r[2]) * ss(7.75, 7.45, R.r[1]) : 1), g = grow(R, { L, flow: k, lay: lay * (.9 + .2 * r()) * (.25 + .75 * dep(R.r)), lift: r(), hem: hemY + (r() - .5) * f.hh * (S.rag || .07), to: S.knot || S.knots ? k(null, null, [0, 0, 0]) : null }); if (!g || crossesFace(g, R.r, R.p)) continue
      const tone = .78 + .40 * r(); if (S.braid) { twist(m, g, S.W, grown(R, g), tone); continue } lock(m, g.pts, g.nn, W * (.70 + .65 * r()), { body: (S.body ?? .34) * (.8 + .7 * r()), tip: S.knot || S.knots ? .95 : S.tip, far: g.fade ? .78 : 1, edge: grown(R, g), ao: t => tone * (a0 + (a1 - a0) * ss(0, .45, t)) })
    }
  }
  // чёлка: растёт вперёд от темени и срезана над бровями
  if (S.bang) { const B = S.bang, hem = f.chin + f.hh * B.hem, area = c => c[2] > .52 && Math.abs(c[0]) < B.x && c[1] > 7.9 ? hairline(c) : 0, b = roots(P, N, A, area, 5 / .11 ** 2, r); for (const [D, W, lay, a0, a1] of [[.11, .20, .7, .6, .85], [.15, .17, 1.1, .7, 1]]) for (const R of spaced(b, D)) { const g = grow(R, { L: 1.05, flow: u => [B.sweep * (1 + u[2]) + u[0] * .35, -.55, 1.3 * ss(.92, .6, u[2])], lay: lay * (.9 + .2 * r()), lift: r(), hem: hem + .07 + (r() - .5) * (B.rag || .05) * (B.rag ? f.hh * .9 : 1) - (B.sweep ? .10 * R.r[0] * Math.sign(B.sweep) : 0), bang: 1 }); if (g) lock(m, g.pts, g.nn, W * (B.W || 1) * (.85 + .3 * r()), { tip: .45, ao: t => a0 + (a1 - a0) * ss(0, .45, t) }) } }
  // у собранных волос — выпущенные пряди у висков
  if (f.loose && (S.knot || S.knots)) for (const sd of f.loose > 1 ? [1, -1] : [f.side || 1]) { const b = roots(P, N, A, c => c[0] * sd > .50 && c[2] > .62 && c[1] > 7.45 && c[1] < 7.85 ? hairline(c) : 0, 700, r).slice(0, 40), hem = f.chin + f.hh * (.02 + .16 * r()); for (const R of spaced(b, .07).slice(0, 4)) { const g = grow(R, { L: 1.5, flow: (u, q, c) => [sd * (.10 + .10 * Math.sin(c[1] * 5 + s0)), -1, .04 + .10 * Math.cos(c[1] * 5 + s0)], lay: 1.1, lift: r(), hem: hem + (r() - .5) * .12, bang: 1, free: 1, to: null }); if (g) lock(m, g.pts, g.nn, .075 + .05 * r(), { tip: .4, ao: t => .6 + .45 * ss(0, .4, t) }) } }
  if (S.knot) { const k = [S.knot[0], S.knot[1] + H.C[1] - 7.42, S.knot[2]]; if (S.bun) knot(m, k, S.bun, r); if (S.tail) tail(m, k, H, f, r) }
  return m
}
/** Мелкая косичка: две прядки, обвитые друг вокруг друга */
function twist(m, g, W, edge, tone) {
  const P = g.pts, L = P.slice(1).reduce((s, p, i) => s + len(add(p, P[i], -1)), 0), n = Math.round(L / .045), l = P.length - 1, a0 = P[0][0] * 40
  for (const o of [0, Math.PI]) { const pts = [], nn = []; for (let j = 0; j <= n; j++) { const q = j / n * l, i = Math.min(l - 1, q | 0), c = mix(P[i], P[i + 1], q - i), T = nrm(add(P[i + 1], P[i], -1)), N = flat(g.nn[i], T), a = a0 + o + j * .045 * 20; pts.push(add(add(c, cross(T, N), Math.cos(a) * W * .36), N, Math.sin(a) * W * .28)); nn.push(N) } lock(m, pts, nn, W * .78, { body: .8, tip: .97, edge, ao: () => tone }) }
}
/** Пучок: пряди намотаны на шар витками */
function knot(m, k, R, r) {
  const ax = nrm([0, .35, -1]), X = nrm(cross(ax, [1, 0, 0])), Y = cross(ax, X), c0 = add(k, ax, R * .55)
  for (let i = 0; i < 26; i++) { const z = -.75 + 1.7 * (i % 13) / 12, a0 = i * 2.4, pts = [], nn = [], W = R * (.42 + .2 * r()); for (let j = 0; j <= 10; j++) { const t = j / 10, a = a0 + t * 3.0, y = Math.max(-1, Math.min(1, z + .28 * (t - .5))), q = Math.sqrt(1 - y * y), n = nrm(add(add(X.map(v => v * Math.cos(a) * q), Y, Math.sin(a) * q), ax, y)); nn.push(n); pts.push(add(c0, n, R * (.86 + .10 * Math.sin(t * 3.14) + .04 * (i % 3)))) } const tone = .8 + .25 * r(); lock(m, pts, nn, W, { tip: .72, root: .3, ao: t => tone * (.55 + .45 * Math.sin(t * 3.14)) }) }
}
/** Хвост: пучок прядей из одной точки, книзу сходится */
function tail(m, k, H, f, r) {
  for (let i = 0; i < 34; i++) { const a = i * 2.4, q = Math.sqrt((i + .5) / 34), x = Math.cos(a) * q, y = Math.sin(a) * q, pts = [], nn = [], L = 1.75 * (.8 + .35 * r()), K = 14; for (let j = 0; j <= K; j++) { const t = j / K, fat = .06 + .20 * Math.sin(Math.min(1, t * 1.15 + .1) * 2.6), c = [k[0] + x * fat + .05 * Math.sin(t * 5), k[1] + .10 * Math.sin(Math.min(1, t * 4) * 3.14) - L * t * t * .35 - L * .65 * t + y * .07 * (1 - t), k[2] - .10 - .42 * ss(0, .3, t) + .30 * ss(.3, 1, t) + y * fat * .7]; pts.push(H.push(c, .06)); nn.push(nrm([x, .25 * (1 - t), y - .35])) } const tone = .72 + .3 * q; lock(m, pts, nn, .16 + .06 * r(), { tip: .5, ao: t => tone * (.6 + .4 * ss(0, .2, t)) }) }
  const pts = [], nn = []; for (let j = 0; j <= 14; j++) { const a = j / 14 * 6.6; pts.push([k[0] + Math.cos(a) * .10, k[1] + Math.sin(a) * .10, k[2] - .10]); nn.push([Math.cos(a), Math.sin(a), -.3]) } lock(m, pts, nn, .10, { tip: 2, root: 1, ao: () => .5 })
}
/** Борода и усы */
export function whiskers(P, N, A, kind, seed) {
  const B = BEARDS[kind], r = rnd(seed * 77 + 5), m = poly(), long = B.len(0), s0 = r() * 6, tiny = long <= .4, D = B.D || (long > .8 ? .088 : tiny ? .038 : .058), W0 = B.W || (long > .8 ? .16 : tiny ? .044 : .085)
  // единая масса: на шею не лезет, к краю щёк и губ сходит на нет
  const lips = (x, y) => x < .30 && y > 6.47 && y < 6.70, grows = c => { const x = Math.abs(c[0]), y = c[1]; return (y < 6.15 + .40 * ss(.18, .60, x) || lips(x, y)) ? 0 : B.area(x, y, c[2]) }, moust = c => (B.mous ? mous(Math.abs(c[0]), c[1], c[2]) : 0)
  const depth = c => { let k = 0, m = 0; for (const d of [.025, .055, .09]) for (const [x, y] of [[0, 1], [.8, .4], [-.8, .4]]) { const q = [c[0] + x * d, c[1] + y * d, c[2]]; k += grows(q) || moust(q) ? 1 : 0; m++ } return k / m }
  const all = roots(P, N, A, grows, 5 / D ** 2, r)
  for (const [k, w, a0, a1, up] of [[1.0, 1.25, .38, .60, .0], [1.05, 1, .5, .95, .02]]) for (const { p, n, r: q } of spaced(all, D * k)) {
    const x = Math.abs(q[0]), sd = Math.sign(q[0]) || 1, edge = ss(0, .30, 6.52 + .36 * ss(.36, .66, x) + .30 * ss(.665, .70, x) - q[1]), L = B.len(x) * (tiny ? 1.35 : 1) * (.8 + .4 * r()) * (.42 + .58 * edge), K = Math.max(3, Math.min(14, Math.round(L / .08))), sway = drift(q, s0) * .16 + (r() - .5) * .10, pts = [add(p, n, -.012)], nn = [n]; let c = pts[0], d = nrm([n[0] * (tiny ? .16 : .35) + sd * .02 + (r() - .5) * .3, -.9, n[2] * (tiny ? .16 : .38) + .06])
    for (let i = 1; i <= K; i++) { const t = i / K; d = nrm(add(d, [-c[0] * .60 * Math.min(1, L) * t + sway, -.40, long > .8 ? .08 - .20 * t : -.06], .7)); c = add(c, d, L / K); pts.push(c); nn.push(nrm([c[0] * 1.2, n[1] * (1 - t) * .5 + .05, n[2] * (1 - t) + .8 * ss(.4, 1.1, c[2] + .4)])) }
    for (let i = 1; i <= K; i++) pts[i] = add(pts[i], nn[i], up + .02 * ss(0, .4, i / K)); const tone = .88 + .22 * r(); const e0 = depth(q); lock(m, pts, nn, W0 * w * (.8 + .4 * r()) * (.55 + .45 * edge), { edge: t => Math.min(1, e0 + t * L * 1.6), body: tiny ? .16 : .26, tip: .35, root: .35, across: 3, ao: t => tone * (a0 + (a1 - a0) * ss(0, .5, t)) })
  }
  if (B.mous) for (const { p, n, r: q } of spaced(roots(P, N, A, c => mous(Math.abs(c[0]), c[1], c[2]), B.D ? 6000 : 2600, r), B.D ? .017 : .030)) {
    const x = Math.abs(q[0]), s = Math.sign(q[0]) || 1, L = B.mous * .95 * (.60 + .75 * ss(.02, .25, x)) * (.88 + .24 * r()); let d = nrm([s * (.42 + 1.3 * x), -.75, .30]), c = add(p, n, -.008); const pts = [c], nn = [nrm(add(n, [0, .1, .4]))]
    for (let i = 1; i <= 5; i++) { d = nrm(add(d, B.curl ? [s * .22, -.40 + i * .17, -.26] : [s * .10, -.34, -.16], .8)); c = add(c, d, L / 5); pts.push(add(c, n, .012)); nn.push(nn[0]) } const tone = .72 + .28 * r(); lock(m, pts, nn, (B.D ? .024 : .058) * (.8 + .4 * r()), { body: .24, tip: .4, root: .25, across: 3, ao: t => tone * (.62 + .38 * t) })
  }
  return m
}
/** Коса: три толстые пряди, перекинутые друг через друга; path — ось, w — толщина */
export function plait(path, w, seed) {
  const m = poly(), r = rnd(seed * 7 + 3), at = t => { const k = t * (path.length - 1), i = Math.min(path.length - 2, Math.floor(k)), u = k - i, a = path[Math.max(0, i - 1)], b = path[i], c = path[i + 1], d = path[Math.min(path.length - 1, i + 2)]; return [0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u)) }
  const L = path.slice(1).reduce((s, p, i) => s + len(add(p, path[i], -1)), 0), turns = L / w / 2.6
  const frame = t => { const p = at(t), T = nrm(add(at(Math.min(1, t + .01)), at(Math.max(0, t - .01)), -1)), Z = flat([p[0] * .9, .1, 1], T); return { p, T, Z, X: cross(T, Z) } }
  // три непрерывные пряди ходят восьмёркой: где одна выходит наружу, другая ныряет под неё
  const n = Math.round(L / w * 9), turn = L * 6.283 / (w * 2.5)
  for (let i = 0; i < 3; i++) { const pts = [], nn = [], up = []; for (let j = 0; j <= n; j++) { const t = j / n * .95, f = frame(t), k = w * (1 - .34 * t), a = t * turn + i * 2.0944, z = Math.sin(2 * a); pts.push(add(add(f.p, f.X, Math.sin(a) * k * .43), f.Z, z * k * .21)); nn.push(nrm(add(f.Z, f.X, Math.sin(a) * .55))); up.push(.5 + .5 * Math.cos(a) ** 2) } lock(m, pts, nn, w * .56, { body: .62, tip: 1.2, ao: t => .62 + .5 * up[Math.round(t * n)] }) }
  const e = frame(.95), q = w * .62; for (let i = 0; i < 9; i++) { const a = i * 2.4, d = add(e.X.map(v => v * Math.cos(a) * q * .4), e.Z, Math.sin(a) * q * .4), pts = [0, 1, 2, 3, 4].map(j => add(add(e.p, e.T, j * .085), d, .5 + j * .28 - j * j * .05)); lock(m, pts, pts.map(() => nrm(d)), q * .7, { tip: .4, ao: t => .6 + .4 * t }) }
  const pts = [], nn = []; for (let j = 0; j <= 12; j++) { const a = j / 12 * 6.6, d = add(e.X.map(v => v * Math.cos(a)), e.Z, Math.sin(a)); pts.push(add(e.p, d, q * .62)); nn.push(d) } lock(m, pts, nn, .09, { tip: 2, root: 1, ao: () => .4 }); return m
}
