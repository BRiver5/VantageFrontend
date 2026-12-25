/** Причёска по выкройке. Линии волос идут по голове одним из трёх способов: от пробора вниз, ото лба назад, от макушки во все стороны.
 *  По линиям натягивается сплошной блок, на него черепицей ложатся крупные локоны (tress.mjs), а у кожи лежит тонкая шапочка с мягким краем.
 *  Высоты среза и силуэта — в долях головы: 0 подбородок, 1 макушка. Ширины — в единицах сетки: голова у висков около 0,75 */
import { edge, rnd, skull, ss } from './grow.mjs'
import { knot, plait } from './locks.mjs'
import { field, heap, layer, packed, wisps } from './folds.mjs'
import { bend } from './tress.mjs'
import { cards } from './cards.mjs'
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = v => Math.sqrt(dot(v, v)), nrm = v => { const l = len(v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix = (a, b, t) => a + (b - a) * t, dir = (az, el) => [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)]
const slerp = (a, b, t) => { const o = Math.acos(Math.max(-1, Math.min(1, dot(a, b)))); if (o < 1e-3) return a; const s = Math.sin(o), x = Math.sin((1 - t) * o) / s, y = Math.sin(t * o) / s; return [a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y] }
/** Плавная кривая по точкам [x, y, …]: возвращает столбец k */
const curve = (L, x, k = 1) => { if (x <= L[0][0]) return L[0][k]; for (let i = 1; i < L.length; i++) if (x <= L[i][0]) return mix(L[i - 1][k], L[i][k], ss(L[i - 1][0], L[i][0], x)); return L.at(-1)[k] }
const N = 30
const bow = (p, i, u) => { const a = p[Math.max(0, i - 1)], b = p[i], c = p[Math.min(p.length - 1, i + 1)], d = p[Math.min(p.length - 1, i + 2)]; return [0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u)) }

/** Насколько точка исходной головы выше края роста волос: + внутри, − снаружи */
export const depth = (c, burn = 7.2, line, round = 0) => {
  const x = Math.abs(c[0]), [, y, z] = c, front0 = edge(Math.min(x, .66)) + (line ? line[1] + line[0] * ss(.08, .32, x) * ss(.64, .48, x) : 0), front = round ? mix(front0, 7.955 + (line?.[1] || 0) - 1.05 * x ** 2.6, round) : front0, side = mix(6.60, burn, ss(0, .60, z)), g = y - mix(side, front, x < .5 ? ss(.4, .7, z) : ss(.76, .92, z))
  return Math.min(g, Math.hypot((y - 7.10) / 1.08, (z - .36) * (z < .36 ? 1.35 : 1.02)) - .305 * ss(.46, .60, x)) // вокруг уха — дуга
}

export function hair(P, Nn, A, S, seed, f) {
  const r = rnd(seed * 131 + 17), H = skull(P, A, 1, f.wide), C = H.C, Y = q => f.chin + f.hh * q, fr = y => (y - f.chin) / f.hh, on = (d, h) => add(C, d, H.at(d) + h), burn = S.burn ?? f.burn ?? 7.25, dep = d => depth(H.rest(d), burn, S.line, S.round), L = [], blocks = [], cuffs = []
  if (S.lean) S = { ...S, part: S.part * (f.side || 1) } // пробор сдвинут к зрителю, волосы падают на дальнюю сторону
  /** Кольца и обмотка на косе: g.cuff — [место, толщина, длина, обмотка тканью] */
  const cuff = (p, g) => { for (const [t, w = 1, L = .10, cloth] of g.cuff || []) { const at = t => { const k = Math.min(.999, t) * (p.length - 1), i = k | 0; return bow(p, i, k - i) }, c = at(t), d = nrm(add(at(t + .03), at(t - .03), -1)); cuffs.push({ p: c, d, r: g.w * .60 * w, L, cloth }) } }
  // линия не должна заходить на лоб: поднимаем её до края роста
  const keep = (d, m) => { for (let i = 0; i < 14 && d[2] > .1 && dep(d) < m; i++) d = nrm(add(d, [0, 1, -.15], .045)); return d }
  const calm = (p, n) => { for (; n--;) for (let i = 1, a = p[0]; i < p.length - 1; i++) { const b = p[i]; p[i] = [0, 1, 2].map(j => (a[j] + 2 * b[j] + p[i + 1][j]) / 4); a = b } return p }
  /** Готовая линия: равные шаги и нормали наружу */
  const done = (p, soft = 3) => {
    p = calm(p, soft); const l = [0]; for (let i = 1; i < p.length; i++) l.push(l[i - 1] + len(add(p[i], p[i - 1], -1))); const T = l.at(-1), q = []; for (let i = 0, j = 0; i <= N; i++) { const s = T * i / N; while (j < p.length - 2 && l[j + 1] < s) j++; const u = (s - l[j]) / (l[j + 1] - l[j] || 1); q.push([0, 1, 2].map(k => mix(p[j][k], p[j + 1][k], u))) }
    const nn = q.map((c, i) => { const d = nrm(add(q[Math.min(N, i + 1)], q[Math.max(0, i - 1)], -1)), low = ss(C[1] + .1, C[1] - .5, c[1]), o = nrm([c[0], (c[1] - C[1]) * (1 - low), c[2] - mix(C[2], .1, low)]); return nrm(add(o, d, -dot(o, d))) }); return { p: q, n: nn, len: T }
  }

  const front = x => { let t = .2; while (t < 1.2 && dep(nrm([x / 1.05, Math.sin(t), Math.cos(t)])) < .02) t += .02; return t }
  // — от всего края роста к узлу: хвост, пучок —
  const gather = S => { const k0 = nrm(S.knot); return s => { const k = S.pair ? [Math.abs(k0[0]) * (Math.sign(s) || 1), k0[1], k0[2]] : k0; const az = s * Math.PI; let el = Math.abs(az) > 1.9 ? -.75 : S.lay.some(o => o.kind === 'knot') && Math.abs(az) > .95 ? .10 : -.3; while (el < 1.2 && dep(dir(az, el)) < .012) el += .03; const a = dir(az, el), p = [], K = 24; for (let i = 0; i <= K; i++) { const t = i / K; p.push(on(slerp(a, k, t * .97), curve(S.lift || [[0, .015], [.4, .06], [1, .07]], t))) } return done(p, 2) } }
  // — от пробора: по черепу до кольца над ушами, дальше висит по силуэту —
  const parted = (S, side) => {
    const px = S.part || 0, TK = S.tuck || (f.ear && S.hang !== 0 ? 2 : 0), ring = S.ring ?? .12, tuck = TK && (TK === 2 || TK === side), a0 = tuck ? 1.95 : S.open ?? .80, sil = S.sil, one = side === (px > 0 ? -1 : 1) ? 1 : 0 // куда перекинута большая часть
    return s => {
      const th = mix(S.t0 ?? front(px), S.t1 ?? 2.45, s ** .9), root = nrm([px / 1.05, Math.sin(th), Math.cos(th)]), phi = side * mix(a0, 3.05, s ** (tuck ? 1 : .85)), top = dir(phi, ring), h0 = (S.h ?? [.03, .11, .10]).map(v => v * .72), p = [], K = 14
      for (let i = 0; i <= K; i++) { const t = i / K; let d = slerp(root, top, t); if (s < .5) d = keep(d, .02 + .08 * s); p.push(on(d, mix(mix(h0[0], h0[1], ss(0, .35, t)), h0[2], ss(.4, 1, t)) * (one ? 1.12 : 1) * mix(.18, 1, ss(0, .13, s)))) }
      if (S.hang === 0) return done(p, 2)
      const e = p.at(-1), y0 = fr(e[1]), y1 = curve(S.hem, s) + (S.skew || 0) * side * (1 - s), r0 = Math.hypot(e[0], e[2] - .15), a = Math.atan2(e[0], e[2] - .15), M = 22
      for (let i = 1; i <= M; i++) {
        const t = i / M, q = mix(y0, y1, t), k = ss(0, .30, y0 - q), wx = mix(.76, curve(sil, q, 1), .62), wz = mix(.84, curve(sil, q, 2), .70), al = a + side * (S.drift || 0) * t + (tuck ? side * .12 * t : 0), R = 1 / Math.hypot(Math.sin(al) / wx, Math.cos(al) / wz)
        const c = [Math.sin(al) * mix(r0, R, k), Y(q), .15 + Math.cos(al) * mix(r0, R, k)], w = S.wave ? S.wave * ss(.05, .35, t) : 0, ph = q * (S.freq ?? 9) + (S.phase || 0) + s * 1.2; if (w) { const o = Math.sin(ph) * w; c[0] += Math.sin(al) * o; c[2] += Math.cos(al) * o; const z = Math.cos(ph) * w * .7 * side; c[0] += Math.cos(al) * z; c[2] -= Math.sin(al) * z }
        p.push(H.push(c, .04))
      }
      return done(p, 4)
    }
  }
  // — ото лба назад: x — где начинается, поперечный отвод спрямляется к затылку —
  const back = S => s => {
    const x0 = s * (S.wide ?? .62), K = 34, p = [], t0 = S.t0 ?? .45, t1 = S.t1 ?? 2.9
    for (let i = 0; i <= K; i++) { const t = i / K, th = mix(t0, t1, t), x = (x0 + (S.sweep || 0) * ss(.0, .8, t)) * mix(1, S.pinch ?? .75, t); let d = nrm([x, Math.sin(th), Math.cos(th)]); d = keep(d, .015); const e = on(d, curve(S.lift, t) * (1 - (S.round ?? .55) * s * s)); if (S.over) e[2] += S.over * Math.exp(-(((t - .10) / .10) ** 2)); p.push(e) }
    return done(p, 2)
  }
  // — от макушки во все стороны; low — где кончается линия: спереди, у виска, сзади —
  const crown = S => s => {
    const az = s * Math.PI, k = Math.abs(az), O = nrm(S.whorl || [.12, .92, -.38]), el = curve(S.low, k), K = 26, p = [], to = dir(az + (S.swirl || 0) * (1 - k / 3.2), el)
    for (let i = 0; i <= K; i++) { const t = i / K; let d = slerp(O, to, t * .97 + .03); if (S.clear) d = keep(d, .02); const pf = S.puff ?? 1, hug = pf === 1 ? 1 : pf * mix(1, .40, ss(.5, 1, t)), side = hug * S.taper ? 1 - S.taper * ss(.8, 1.5, k) * ss(.25, 1, t) : 1; p.push(on(d, curve(S.lift, t) * side * (1 + (S.fore || 0) * Math.exp(-((k / .9) ** 2)) * ss(.3, .7, t)))) }
    return done(p, 2)
  }
  /** Точка на коже по углу az и высоте y; h — над кожей */
  const at = (az, y, h) => { let el = Math.asin(Math.max(-.95, Math.min(.98, (y - C[1]) / .95))); for (let i = 0; i < 7; i++) el = Math.asin(Math.max(-.97, Math.min(.985, (y - C[1]) / (H.at(dir(az, el)) + h)))); return dir(az, el) }
  /** Свисание: от точки e вниз до высоты y1 по коже, а ниже челюсти — отвесно. nape — насколько прижаты к шее */
  const drop = (p, az, y1, h, S) => { const e = p.at(-1), y0 = e[1], M = 20; if (y1 > y0 - .03) return; const r0 = Math.hypot(e[0], e[2] - .1); let far = r0
    for (let i = 1; i <= M; i++) { const t = i / M, y = mix(y0, y1, t), d = at(az, Math.max(y, H.neck + .05), h), sk = (H.at(d) + h) * Math.cos(Math.asin(d[1])), cl = (S.nape ?? 0) * ss(1.7, 2.6, Math.abs(az)), out = (S.out ?? 0) * ss(0, 1, t); far = Math.max(far * (1 - .02 * cl), sk); const R = mix(far, sk, cl * .8) + out, a = az + (S.turn || 0) * Math.sign(az) * t; p.push(H.push([Math.sin(a) * R, y, mix(.1, C[2], ss(H.neck, C[1], y)) + Math.cos(a) * R], .05)) } }
  /** — падают от макушки (или пробора) во все стороны и свисают; hem — срез [угол от лица, высота], h — [у корня, середина, низ] — */
  const fall = S => s => {
    const az = s * Math.PI, k = Math.abs(az), sg = Math.sign(az) || 1, wp = S.whorl || [0, -.42], O = nrm([wp[0] + (S.ridge ? 0 : .10 * Math.sin(az)), 1, mix(wp[1], S.fore ?? .10, ss(1.9, .2, k))]), y1 = Y(curve(S.hem, k) + (S.skew || 0) * Math.sin(az) * ss(1.6, .3, k)), ring = on(dir(az, S.ring ?? .05), 0)[1], hh = (S.h || [.02, .15, .10]).map((v, i) => v * (i === 2 ? mix(S.brow ?? .35, 1, ss(.7, 1.2, k)) : i ? 1 - .35 * ss(1.7, 2.6, k) : 1)).map((v, i, a) => i ? v : Math.max(v, S.h[1] * .72)), side = 1 - (S.slim || 0) * ss(.7, 1.4, k), aim = az + (S.sweep || 0) * ss(1.5, .2, k) + (S.splay || 0) * sg * ss(1.3, .1, k) * ss(0, .05, k), end = at(aim, Math.max(ring, y1), hh[2]), p = [], K = 22
    for (let i = 0; i <= K; i++) { const t = i / K, w = Math.sin(Math.min(1, t * 1.15) * Math.PI) * (S.arc || 0) * ss(1.7, .3, k), d = nrm(add(slerp(O, end, t), [w, 0, 0])); p.push(on(d, mix(mix(hh[0], hh[1], ss(0, .45, t)), hh[2], ss(.5, 1, t)) * side)) }
    drop(p, aim, y1, hh[2] * side, S); return done(p, 3)
  }
  /** — от линии пробора в стороны и вниз; s от 0 у лба до 1 на затылке, open — где у лица падает первая прядь — */
  const ridge = (S, side) => s => {
    const px = S.part || 0, th = mix(front(px) + (S.back || 0), 2.35, s ** .85), O = nrm([px / 1.05, Math.sin(th), Math.cos(th)]), one = side === (px > 0 ? -1 : 1), az = side * mix(S.open?.[one ? 1 : 0] ?? S.open ?? .6, 3.12, s ** .9), k = Math.abs(az), y1 = Y(curve(S.hem, k)), ring = on(dir(az, S.ring ?? .05), 0)[1], dip = S.cards ? mix(S.dip ?? .035, S.h[1] * .8, ss(.45, .85, s)) : 0, hh = [dip || mix(S.h[0], S.h[1] * .8, ss(0, .25, s)), S.h[1], S.h[2]], end = at(az, Math.max(ring, y1), hh[2]), p = [], K = 22
    for (let i = 0; i <= K; i++) { const t = i / K; let d = slerp(O, end, t); if (s < .35) d = keep(d, (S.edge ?? .015) * (one || S.back ? 1 : 0) + .10 * s); p.push(on(d, mix(mix(hh[0], hh[1], dip ? ss(-.05, .30, t) : ss(0, .40, t)), hh[2], ss(.5, 1, t)) * mix(.55, 1, ss(0, .25, s)))) }
    drop(p, az, y1, hh[2], S); return done(p, 3)
  }
  /** — от пробора к узлу за ухом: две косы или два хвоста; s от 0 у лба до 1 на затылке — */
  const split = (S, side) => s => {
    const px = S.part || 0, th = mix(front(px) - .03, 2.9, s), O = nrm([px / 1.05, Math.sin(th), Math.cos(th)]), k = nrm([Math.abs(S.knot[0]) * side, S.knot[1], S.knot[2]]), p = []
    for (let i = 0; i <= 24; i++) { const t = i / 24, d = keep(slerp(O, k, t), .012); p.push(on(d, curve(S.lift || [[0, .015], [.35, .075], [1, .07]], t))) } return done(p, 2)
  }
  /** — корни вдоль самого края роста, от пробора (s = 0) до уха (1): уходят назад под основную массу и свисают с ней. Без них виден голый висок с щетиной — */
  const rim = (S, side) => s => {
    const px = S.part || 0, one = side === (px > 0 ? -1 : 1), a0 = Math.asin(Math.max(-.9, Math.min(.9, px / 1.05))), az = mix(a0, side * (S.ear ?? 1.20), s ** .9), e0 = S.open?.[one ? 1 : 0] ?? S.open ?? .6, az1 = side * mix(e0, S.tail ?? 1.9, s), y1 = Y(curve(S.hem, Math.abs(az1))); let el = -.25; while (el < 1.2 && dep(dir(az, el)) < .010) el += .015
    const a = dir(az, el), ring = on(dir(az1, S.ring ?? .05), 0)[1], hh = [.004, S.h[1] * mix(.45, .62, s), S.h[2] * .72], e = at(az1, Math.max(ring - .10 * s, y1), hh[2]), mid = nrm(add([(a[0] + e[0]) / 2, (a[1] + e[1]) / 2, (a[2] + e[2]) / 2], [0, 1, -.45], S.back ?? .16)), p = [], K = 22
    for (let i = 0; i <= K; i++) { const t = i / K, d = keep(slerp(slerp(a, mid, t), slerp(mid, e, t), t), .006 + .05 * ss(0, .35, t) * ss(1, .6, t)); p.push(on(d, mix(mix(hh[0], hh[1], ss(0, .55, t)), hh[2], ss(.5, 1, t)))) }
    drop(p, az1, y1, hh[2], S); return done(p, 2)
  }
  /** — ото лба и висков назад одним полем; s от −1 (висок) через 0 (середина лба) до 1. to — куда приходят [затылок, висок], lift — подъём вдоль линии, hem — срез, если свисают,
   *  part — где верх расходится, sweep — насколько верх переброшен на другую сторону, split — расходится от пробора в обе стороны — */
  const comb = S => s => {
    const k = Math.abs(s), sg = Math.sign(s) || 1, az = s * (S.reach ?? 1.42), T = S.to || [3.14, 2.4], pt = S.part || 0, sw = (S.sweep || 0) * (pt ? ss(.02, .22, (pt - s) * Math.sign(pt)) * ss(1, .45, k) : 1 - k * k) + (S.split || 0) * Math.sign(s - pt) * ss(.01, .20, Math.abs(s - pt)) * ss(1, .30, k); let el = -.2; while (el < 1.2 && dep(dir(az, el)) < .008) el += .02
    const a = dir(az, el), eaz = sg * mix(3.1416, T[1], k ** .9), hem = S.hem ? Y(curve(S.hem, Math.abs(eaz))) : -9, el1 = S.hem ? (S.ring ?? -.05) : mix(S.low?.[0] ?? -.62, S.low?.[1] ?? -.78, k), e = dir(eaz, el1), mid = nrm([(a[0] + e[0]) / 2 + sw, (a[1] + e[1]) / 2 + mix(.75, S.rise ?? .10, k), (a[2] + e[2]) / 2]), p = [], K = 30, thin = mix(1, S.slim ?? .15, ss(.35, .80, k)), dip = pt ? 1 - .75 * Math.exp(-(((s - pt) / .06) ** 2)) : 1
    for (let i = 0; i <= K; i++) { const t = i / K; let d = slerp(slerp(a, mid, t), slerp(mid, e, t), t); d = keep(d, .008); p.push(on(d, curve(S.lift, t) * thin * mix(dip, 1, ss(.3, .7, t)))) }
    if (S.hem) drop(p, eaz, hem, curve(S.lift, 1) * thin, S); return done(p, 3)
  }

  /** — к узлу: пучок. Нити обвивают шар и прячутся у вершины — */
  const ball = B => { const k = nrm(B.knot || S.knot), q = B.size, c = on(k, q * .62), X = nrm(cross([.2, .1, 1], k)), Z = cross(k, X); return s => { const p = [], n = []; for (let i = 0; i <= N; i++) { const t = i / N, f = mix(2.7, .25, t), a = s * Math.PI + t * (B.twist ?? 2.2), v = nrm(add(add(add([0, 0, 0], X, Math.cos(a) * Math.sin(f)), Z, Math.sin(a) * Math.sin(f)), k, Math.cos(f) * .92)); p.push(add(c, v, q * (1 + .09 * Math.sin(s * 9 + t * 4)))); n.push(v) } return { p, n, len: q * 3 } } }
  /** — хвост из узла: пряди выходят пучком, перегибаются и падают; fat — толщина пучка, y1 — докуда, out — насколько отходит от спины — */
  const stream = B => { const k = nrm(B.knot || S.knot), c = on(k, B.root ?? .07), X = nrm(cross([.02, 1, .1], k)), Z = cross(k, X), y1 = Y(B.y1 ?? -.55), sd = B.to ?? 0; return s => { const a = s * Math.PI, ca = Math.cos(a), sa = Math.sin(a), p = [], K = 28; for (let i = 0; i <= K; i++) { const t = i / K, w = (B.fat ?? .17) * (.45 + 1.0 * Math.sin(Math.min(1, t * 1.25 + .06) * 2.3)), up = (B.rise ?? .16) * Math.sin(Math.min(1, t * 3.2) * Math.PI), o = (B.out ?? .26) * ss(0, .25, t) - .14 * ss(.35, 1, t); const q = [c[0] + k[0] * o + X[0] * ca * w + sd * t, c[1] + up + Z[1] * sa * w * (1 - ss(.1, .5, t)) + (y1 - c[1]) * t ** 1.35, c[2] + k[2] * o + sa * w * .8 * ss(0, .4, t)]; p.push(H.push(q, .05)) } return done(p, 2) } }
  /** — пряди надо лбом: корни x[0]..x[1] вдоль края, концы to[0]..to[1] на высоте y; back — насколько корни дальше от края — */
  const fore = B => s => {
    const x = mix(B.x[0], B.x[1], s), th = front(x) + (B.back ?? .25), a = nrm([x / 1.05, Math.sin(th), Math.cos(th)]), y = Y(mix(B.y[0], B.y[1], s)), e = at(Math.asin(Math.max(-.95, Math.min(.95, mix(B.to[0], B.to[1], s)))), y, B.h[2]), p = []
    for (let i = 0; i <= 22; i++) { const t = i / 22; p.push(on(slerp(a, e, t), mix(mix(B.h[0], B.h[1], ss(0, .4, t)), B.h[2], ss(.4, 1, t)))) } return done(p, 2)
  }
  /** — прядь, выпавшая у лица: az — угол от лица, y — [откуда, докуда] — */
  const hang = B => s => { const az = B.az + (s - .5) * (B.wide ?? .08), p = [on(at(az, Y(B.y[0]), .03), .03)]; for (let i = 1; i <= 4; i++) p.push(on(at(az, Y(B.y[0] - .02 * i), .05), .05)); drop(p, az, Y(B.y[1]), .05, { out: B.out ?? .02 }); return done(p, 2) }

  /** — нарисованный локон: lines — направляющие от корня к концу, готовыми точками; между ними пряди ложатся сами, fat — выпуклость поперёк — */
  const drawn = B => {
    const K = 26, G = B.lines.map(l => { const d = [0]; for (let i = 1; i < l.length; i++) d.push(d[i - 1] + len(add(l[i], l[i - 1], -1))); return Array.from({ length: K + 1 }, (_, i) => { const q = d.at(-1) * i / K; let j = 0; while (j < l.length - 2 && d[j + 1] < q) j++; return bow(l, j, (q - d[j]) / (d[j + 1] - d[j] || 1)) }) })
    return s => { const q = Math.max(0, Math.min(1, s)) * (G.length - 1), i = Math.min(G.length - 2, q | 0), u = q - i, o = done(G[i].map((_, k) => bow(G.map(g => g[k]), i, u)), 1), h = (B.fat || 0) * (1 - (2 * s - 1) ** 2); if (h) o.p = o.p.map((p, k) => add(p, o.n[k], h * ss(0, .3, k / N))); return o }
  }

  /** Чёлка: s от −1 до 1; y(s) — срез, x — разлёт, h — над лбом */
  const bang = B => s => {
    const a = nrm([s * (B.root ?? .34) + (B.from || 0), 1, B.z ?? .42]), K = 22, p = [], x = s * (B.x ?? .56) + (B.sweep || 0), y = Y(curve(B.y, B.lean ? s : Math.abs(s))); let z = 1.1, d; for (let i = 0; i < 6; i++) { d = nrm([x - C[0], y - C[1], z - C[2]]); z = C[2] + d[2] * H.at(d) }
    for (let i = 0; i <= K; i++) { const t = i / K; p.push(on(slerp(a, d, t), curve(B.h || [[0, .08], [.5, .15], [1, .09]], t))) } return done(p, 2)
  }

  /** Слои по семейству линий: верхние короче и лежат на нижних. [конец, подъём, доля свободных прядей] */
  const LAYERS = { part: [[1.02, .0, .10], [.80, .035, .06], [.58, .065, 0]], crown: [[1.02, .0, .16], [.84, .028, .10], [.64, .052, .06], [.42, .07, 0]], back: [[1.02, 0, .12], [.74, .03, .10], [.46, .055, 0]], gather: [[1.02, 0, 0]], bang: [[1.03, .0, .10], [.84, .03, 0]] }
  const mass = heap(), deck = heap(), cast = []
  /** Короткие волосы не отходят от головы дальше max, у концов дальше end. Прижим плавный: порядок слоёв и рельеф сохраняются */
  const hugged = (max, end = .055) => (p, t) => { const o = H.over(p), q = mix(max, end, ss(.45, 1, t)); if (o <= .02 || p[1] < H.neck) return p; const k = .02 + (q - .02) * (1 - Math.exp(-(o - .02) / (q - .02))) - o, d = nrm(add(p, C, -1)); return add(p, d, k) }
  const lay = (line, o) => {
    if (!o.rope && !(o.coil && !o.layers)) { // мелкие кудри — отдельными завитками поверх блока
      const { s0 = 0, s1 = 1 } = o, wrap = o.kind === 'crown' || o.kind === 'gather' && s1 - s0 > 1.9, F = field(line, s0, s1, wrap ? 72 : 36, N, wrap), rows = o.layers || LAYERS[o.kind], pf = o.puff ?? 1, hang = o.kind === 'part' && o.hem !== null && (o.long ?? S.hem?.[0]?.[1] < .25), fold = o.fold ?? (o.coil ? .16 : hang ? .27 : o.kind === 'crown' ? .145 : .17)
      rows.forEach(([b, h, loose], i) => layer(mass, F, s0, s1, r, { n: Math.max(3, Math.round(F.arc / fold * (1 + .12 * i))), b, h: h * pf + (o.up ?? 0), relief: (o.relief ?? .042) * (pf < 1 ? .72 : 1), tip: o.tip >= 1 ? 1 : o.taperAt ?? (hang ? .74 : .62), roll: o.roll ?? S.roll ?? (hang ? .085 : 0), rolls: o.rolls ?? S.rolls, both: o.kind === 'back' || o.kind === 'bang', rag: (o.rag ?? .12) * .8, sway: o.sway ?? .10, flip: (o.flip || 0) * (pf < 1 ? pf * .4 : o.kind === 'part' ? .30 : 1), hook: o.hook || 0, hookTo: o.hookTo, side: o.side || 1, from: o.from ?? .55, under: rows[i + 1]?.[0], curl: o.coil ? o.coil * (i ? 1 : 0) : 0, turns: o.turns, loose, wrap, seed: seed % 97 + i * 3.7, hug: (o.thick ?? S.thick ?? (o.kind === 'crown' || o.kind === 'back' || S.hang === 0 && o.kind === 'part' ? .18 : 0)) ? hugged(o.thick ?? S.thick ?? .18, S.end) : null, dim: rows.length > 1 ? .72 + .28 * i / (rows.length - 1) : 1 }))
      return
    }
    const thin = o.rope || o.coil || o.tip >= 1 || o.blend ? 1 : 1.55, { s0 = 0, s1 = 1, rows = [[0, .7], [.18, 1.03]], seedless } = o, cols = (o.cols ?? 8) * thin, W = (o.W ?? .30) / (1 + (thin - 1) * .62), wrap = o.kind === 'crown' || o.kind === 'gather' && s1 - s0 > 1.9, M = Math.max(8, Math.round((o.cols ?? 8) * 2.5)), grid = []; for (let i = 0; i <= M; i++) grid.push(line(mix(s0, s1, i / M))); if (!seedless) if (o.block !== 0) blocks.push({ grid, to: o.to ?? .86, sink: o.sink ?? .035, s: [s0, s1], fade: o.fade })
    const cut = (g, a, b) => { const p = [], n = [], k = 14; for (let i = 0; i <= k; i++) { const q = mix(a, b, i / k) * N, j = Math.max(0, Math.min(N - 1, q | 0)), u = q - j; p.push([0, 1, 2].map(e => mix(g.p[j][e], g.p[j + 1][e], u))); n.push(nrm([0, 1, 2].map(e => mix(g.n[j][e], g.n[j + 1][e], u)))) } return [p, n] }
    rows.forEach(([a, b, up = 0, w = 1], ri) => { const n = Math.max(1, Math.round(cols * (o.dens?.[ri] ?? 1))); for (let i = 0; i < n; i++) {
      const j = o.jit ?? .35, q = (i + (s0 < 0 ? .5 : .28) + (ri % 2 ? .5 : 0) * (n > 2 ? 1 : 0) + (r() - .5) * j) / n; if (q > 1.02 && !wrap) continue
      const s = mix(s0, s1, wrap ? q % 1 : Math.min(1, q)), g = line(s), da = (r() - .5) * (o.rag ?? .12), db = (r() - .5) * (o.rag ?? .12); let [p, nn] = cut(g, Math.max(0, a + da * (a > 0 ? 1 : 0)), b + db)
      const lift = (o.up ?? .012) + up + r() * (o.up === undefined ? .02 : .008); p = p.map((c, k) => add(c, nn[k], lift * ss(0, .3, k / 14) + (o.pop || 0) * r() * ss(.3, 1, k / 14)))
      if (thin > 1) { const a = (r() - .5) * .34, b = (r() - .5) * .05; p = p.map((c, k) => { const t = k / 14, d = nrm(add(p[Math.min(14, k + 1)], p[Math.max(0, k - 1)], -1)); return add(c, cross(d, nn[k]), g.len * (b - a) * .30 * t * t + b * Math.sin(t * 5)) }) }
      if (o.coil) { const X0 = o.coil * (.8 + .4 * r()), T = o.turns * (b - a) * g.len, ph = r() * 6.28, m = Math.round(Math.max(14, T * 9)), Pp = [], Nq = []; for (let k = 0; k <= m; k++) { const t = k / m * 14, i0 = Math.min(13, t | 0), u = t - i0, c = [0, 1, 2].map(e => mix(p[i0][e], p[i0 + 1][e], u)), nv = nn[i0], d = nrm(add(p[i0 + 1], p[i0], -1)), X = cross(d, nv), an = ph + k / m * T * 6.283, e = X0 * ss(0, .15, k / m), v = add(X.map(z => z * Math.cos(an)), nv, Math.sin(an)); Pp.push(add(add(c, v, e), nv, e * .6)); Nq.push(nrm(add(v, nv, .7))) } p = Pp; nn = Nq }
      else if (o.flip || o.hook) { const sd = o.hookTo ? o.hookTo * (s < 0 ? -1 : 1) * (o.side || 1) : r() < .5 ? 1 : -1;[p, nn] = bend(p, nn, { flip: (o.flip || 0) * (.55 + .9 * r()), hook: (o.hook || 0) * sd * (.4 + r()), from: o.from ?? .6 }) }
      if (o.rope) { L.push({ pts: p, nor: nn, W: W * w, rope: 1, body: .5, tip: 1.1, seg: 34, bead: o.bead, ao: t => .9 }); continue }
      const tone = .84 + .32 * r(), base = a > .02 ? .55 : .75; L.push({ pts: p, nor: nn, W: W * w * (.75 + .5 * r()), blend: o.blend ?? .35, body: (o.body ?? .26) * (thin > 1 ? .62 : 1), root: o.root, tip: o.tip ?? .5, seg: p.length > 20 ? p.length * 2 : 20, ao: t => tone * mix(base, 1, ss(0, .3, t)) })
    } })
  }
  /** Подложка и тонкие пряди по одному полю линий */
  const fine = (line, o, G) => {
    const { s0, s1 } = o, wrap = /fall|knot|ball|stream/.test(o.kind) && s1 - s0 > 1.95, F = field(line, s0, s1, wrap ? 96 : 72, N, wrap), k = seed % 89 + (o.side || 0) * 5 + (o.salt || 0)
    if (!o.bare) layer(mass, F, o.kind === 'ridge' ? s0 + .05 : s0, s1, r, { n: Math.max(4, Math.round(F.arc / (o.fold ?? .085))), b: (o.cards && G.hem ? .80 : 1) * (o.end ?? 1) * ((o.kind === 'fall' ? .92 : .96) - .7 * (o.rag ?? .06)), relief: o.relief ?? (o.cards ? .010 : .015), sway: o.sway ?? .06, rag: .05, h: -(o.sunk ?? (o.cards ? .026 : 0)), taperAt: .8, tip: .86, both: !wrap, lap: .04, dim: o.under ?? .74, wrap, seed: k, loose: 0 })
    if (o.cards && !o.bare && G.hem) cards(deck, F, s0, s1, r, { ...o, dens: 1, wrap, seed: k + 3, dim: .42, shade: 1, body: 0, rows: [{ n: 13, w: [.12, .20], a: [.38, .46], len: [.88, 1], up: -.03, fill: .9 }] }) // изнанка: видна у шеи
    if (o.cards) return cards(deck, F, s0, s1, r, { ...o, dens: o.cards, wrap, seed: k, cut: o.kind === 'fringe' ? .74 : .42, cast: o.kind === 'fringe' || o.kind === 'rim' ? cast : null })
    wisps(mass, F, s0, s1, r, { ...o, n: Math.round(F.arc * (o.dens ?? 90)), wrap, seed: k })
    if (G.hem && Math.min(...G.hem.map(q => q[1])) < .05) wisps(mass, F, s0, s1, r, { ...o, n: Math.round(F.arc * (o.dens ?? 90) * .5), a: [.45, .6], inner: 1, dim: .85, wrap, seed: k + 3 }) // изнанка длинных волос видна у лица
  }
  const free = (pts, W, o = {}) => { const m = new Array(pts.length).fill(0), n = pts.map((c, i) => { const d = nrm(add(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)], -1)), v = nrm([c[0], .1, c[2] - .1]); return nrm(add(v, d, -dot(v, d))) }); L.push({ pts, nor: n, W, seg: 26, body: .3, ...o }) }
  for (const g of S.lay) {
    const o = { ...g }, G = { ...S, ...g }
    if (g.kind === 'part') for (const side of g.side ? [g.side] : [1, -1]) lay(parted(G, side), { ...o, side })
    else if (g.kind === 'fall') fine(fall(G), { s0: -1, s1: 1, ...o }, G)
    else if (g.kind === 'ridge') for (const side of S.lean ? [-(f.side || 1)] : [1, -1]) fine(ridge(G, side), { s0: 0, s1: 1, ...o, side }, G)
    else if (g.kind === 'rim') for (const side of [1, -1]) fine(rim(G, side), { s0: 0, s1: 1, bare: 1, ...o, side: side * 1.5 }, G)
    else if (g.kind === 'split') for (const side of [1, -1]) fine(split(G, side), { s0: 0, s1: 1, ...o, side }, {})
    else if (g.kind === 'comb') fine(comb(G), { s0: -1, s1: 1, ...o }, G)
    else if (g.kind === 'knot') fine(gather(G), { s0: -1, s1: 1, ...o }, {})
    else if (g.kind === 'ball') fine(ball(g), { s0: -1, s1: 1, ...o }, {})
    else if (g.kind === 'stream') fine(stream(g), { s0: -1, s1: 1, ...o }, {})
    else if (g.kind === 'fore') fine(fore(g), { s0: 0, s1: 1, bare: 1, ...o }, {})
    else if (g.kind === 'drawn') fine(drawn(g), { s0: 0, s1: 1, ...o }, {})
    else if (g.kind === 'hang') fine(hang(g), { s0: 0, s1: 1, bare: 1, ...o }, {})
    else if (g.kind === 'strand') free(Array.from({ length: 48 }, (_, i) => { const q = i / 47 * (g.pts.length - 1), j = Math.min(g.pts.length - 2, q | 0); return bow(g.pts, j, q - j) }), g.w, { tip: g.tip ?? .7, body: .5, seg: 60, ao: () => g.dim ?? .8 })
    else if (g.kind === 'back') lay(back(G), { s0: -1, s1: 1, ...o })
    else if (g.kind === 'crown') { // волосы от макушки лежат на голове: подъём линии, ступени слоёв и загиб складываются, поэтому прижаты все вместе
      const puff = g.puff ?? S.puff ?? (g.coil && !g.layers ? 1 : .5); lay(crown({ ...G, puff }), { s0: -1, s1: 1, ...o, puff })
    }
    else if (g.kind === 'gather') lay(gather(G), { s0: -1, s1: 1, ...o })
    else if (g.kind === 'fringe') fine(bang(g), { s0: -.96, s1: .96, bare: 1, ...o, side: 2.3 }, {})
    else if (g.kind === 'bang') lay(bang(g), { s0: -.94, s1: .94, to: .8, fade: .25, ...o })
    else if (g.kind === 'bun') { const k = nrm(g.knot || S.knot), m = { G: [] }; knot(m, on(k, .02), g.size || .3, r, k); for (const q of m.G) L.push({ ...q, nor: q.nor, W: q.W * .9, tip: .6, body: .3 }) }
    else if (g.kind === 'tail') { const k = on(nrm(g.knot || S.knot), .05), sd = f.side || 1; for (let i = 0; i < g.cols; i++) { const a = i * 2.4, q = Math.sqrt((i + .5) / g.cols), x = Math.cos(a) * q, y = Math.sin(a) * q, p = [], K = 16, len0 = g.len * (.8 + .3 * r()), to = g.to || [.25 * sd, -.4, 0]; for (let j = 0; j <= K; j++) { const t = j / K, fat = (g.fat ?? .24) * (.3 + Math.sin(Math.min(1, t * 1.1 + .1) * 2.7)), c = [k[0] + x * fat + to[0] * t + (g.wave || 0) * Math.sin(t * 8 + i * .3), k[1] + (g.rise ?? .16) * Math.sin(Math.min(1, t * 3.4) * Math.PI) - len0 * t ** 1.35, k[2] - (g.out ?? .30) * ss(0, .3, t) + (.30 + to[2]) * ss(.3, 1, t) + y * fat]; p.push(H.push(c, .08)) } free(p, g.W || .22, { rope: g.rope, tip: g.rope ? 1.1 : .5, body: g.rope ? .5 : .3, ao: () => .75 + .4 * q * r(), bead: g.bead }) } }
    else if (g.kind === 'plait') { const p = g.path(Y, on, f.side || 1); cuff(p, g); for (const q of plait(p, g.w, seed + (g.salt || 0)).G) L.push({ ...q, seg: Math.min(200, q.pts.length), body: Math.min(.5, q.body) }) }
    else if (g.kind === 'dreads') for (const [n, el0, k0, mid0] of g.rows) for (let i = 0; i < n; i++) { // толстые жгуты: ото лба вверх и назад, дальше падают по обе стороны лица
      const s = (i + .5 + (r() - .5) * .5) / n * 2 - 1, sg = s < 0 ? -1 : 1, k = Math.abs(s), az = s * 2.1; let el = -.1; while (el < 1.2 && dep(dir(az, el)) < .010) el += .02; el = Math.min(1.35, el + el0)
      const q = r(), a = dir(az, el), e = dir(sg * mix(1.75, 2.35, q), mix(.35, .12, k)), mid = nrm(add(add(a, e), [0, .55 * (1 - k) + .15, 0])), h = k0 + .06 * r(), x = mix(.74, 1.0, r()), z = mix(-.30, .42, r()), y1 = Y(mix(-.32, -.62, r())), p = [on(a, .0), on(slerp(a, mid, .35), h * .75), on(slerp(a, mid, .8), h), on(slerp(mid, e, .5), h), on(e, h * .9), [x * sg, Y(.28), z * .5 - .05], [(x + .02) * sg, Y(-.05), z], [(x - .06) * sg, y1, z + .22]]
      if (mid0) { const b = s * .55, top = dir(s * 1.5, 1.42), dn = dir(sg * (2.75 - .5 * k), .55); let e0 = -.1; while (e0 < 1.2 && dep(dir(b, e0)) < .010) e0 += .02; const a0 = dir(b, e0 + el0), h1 = k0 + .05 * r(); p.splice(0, p.length, on(a0, 0), on(nrm(add(a0, [0, .35, 0])), h1 * .8), on(top, h1), on(nrm(add(top, dn)), h1), on(dn, h1), [sg * (.35 + .4 * k), Y(.05), -.75], [sg * (.45 + .45 * k), Y(-.4), -.65]) } // ряд поверх темени: закрывает пробор
      const pts = Array.from({ length: 40 }, (_, j) => { const u = j / 39 * (p.length - 1.001), i = u | 0; return bow(p, i, u - i) }), w = g.w * mix(.85, 1.2, r()); for (const q of plait(pts, w, seed + i * 7 + n).G) L.push({ ...q, seg: Math.min(120, q.pts.length), body: Math.min(.6, q.body) }); if (r() < g.cuffs && !mid0) cuff(p, { w: w * 1.25, cuff: [[mix(.58, .80, r()), 1, .13]] }); if (r() < g.cuffs * .6 && !mid0) cuff(p, { w: w * 1.22, cuff: [[mix(.62, .78, r()), .95, .24, 1]] })
    }
    else if (g.kind === 'wisp') for (const sd of [1, -1]) for (let i = 0; i < g.cols; i++) { const p = [], x0 = .60 + .03 * i, L0 = g.len * (.7 + .5 * r()); for (let j = 0; j <= 14; j++) { const t = j / 14, a = t * 5 + i; p.push(H.push([sd * (x0 + .10 * ss(0, .4, t) + .05 * Math.sin(a) * t), Y(.62) - L0 * t, .98 - .10 * i + .06 * Math.cos(a) * t], .025 + .02 * t, 1)) } free(p, g.W || .06, { tip: .3 }) }
  }
  return { L, cuffs, mass: mass.I.length ? packed(mass) : null, deck: deck.I.length || cast.length ? { ...packed({ ...deck, I: cast.concat(deck.I) }), cast: cast.length } : null, block: sheet(blocks), cap: S.cap > .2 || !(S.fade || S.bare) ? shell(H, dep, S) : null }
}

/** Блок: лист по линиям; край у начала линий мягкий, изнанку темнит шейдер */
function sheet(blocks) {
  const V = [], T = [], I = []
  for (const { grid, to, sink, fade } of blocks) {
    const o = V.length / 12, m = grid.length - 1, K = 26, at = (g, t) => { const q = t * to * N, j = Math.min(N - 1, q | 0), u = q - j; return [0, 1, 2].map(e => mix(g.p[j][e], g.p[j + 1][e], u) - (sink + .05 * ss(.5, 1, t)) * mix(g.n[j][e], g.n[j + 1][e], u) * ss(0, .2, t)) }, X = grid.map(g => Array.from({ length: K + 1 }, (_, j) => at(g, j / K)))
    for (let i = 0; i <= m; i++) for (let j = 0; j <= K; j++) { const a = X[Math.max(0, i - 1)][j], b = X[Math.min(m, i + 1)][j], c = X[i][Math.max(0, j - 1)], d = X[i][Math.min(K, j + 1)], t = nrm(add(d, c, -1)); let n = nrm(cross(t, nrm(add(b, a, -1)))); if (dot(n, grid[i].n[Math.round(j / K * to * N)]) < 0) n = n.map(v => -v); V.push(...X[i][j], ...n, fade ? ss(0, fade, j / K) : ss(-.02, .10, j / K) * .9 + .1, j / K, 0, 0, 0, .55 + .25 * ss(0, .3, j / K)); T.push(...t) }
    for (let i = 0; i < m; i++) for (let j = 0; j < K; j++) { const a = o + i * (K + 1) + j, b = a + K + 1; I.push(a, b, a + 1, b, b + 1, a + 1) }
  }
  return { V: new Float32Array(V), T: new Float32Array(T), idx: V.length / 12 > 65000 ? new Uint32Array(I) : new Uint16Array(I) }
}
/** Шапочка у самой кожи: мягкий край роста, виски, затылок; fade — [где кончается выбритое, где полная длина] */
function shell(H, dep, S) {
  const V = [], T = [], I = [], nu = 120, nv = 70, e0 = -1.0, e1 = 1.5706, th = S.cap > .2 ? S.cap : .03, knot = S.knot && nrm(S.knot), X = []
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const d = dir(i / nu * 6.28319, mix(e0, e1, j / nv)), c = H.rest(d), g = dep(d); let e = ss(.05, .20, g); if (c[2] > .0 && c[2] < .95 && Math.abs(c[0]) > .55) e *= ss(7.46, 7.62, c[1]); const w = add(H.C, d, H.at(d) + th * ss(0, .7, e) - .012); X.push([w, d, e]) }
  X.forEach(([w, d, e], q) => { const i = q % (nu + 1), j = q / (nu + 1) | 0, a = X[j * (nu + 1) + (i + 1) % nu][0], b = X[j * (nu + 1) + (i + nu - 1) % nu][0], c = X[Math.min(nv, j + 1) * (nu + 1) + i][0], g = X[Math.max(0, j - 1) * (nu + 1) + i][0]; let n = nrm(cross(add(a, b, -1), add(c, g, -1))); if (!(dot(n, d) > 0)) n = d; const flow = knot ? add(knot, d, -1) : [0, -.6, -.9], t = nrm(add(flow, n, -dot(flow, n))); V.push(...w, ...n, e, .35, 0, 0, 0, S.cap > .2 ? .55 : .66); T.push(...t) })
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; if (Math.max(X[a][2], X[a + 1][2], X[b][2], X[b + 1][2]) <= .01) continue; I.push(a, a + 1, b, b, a + 1, b + 1) }
  return { V: new Float32Array(V), T: new Float32Array(T), idx: new Uint16Array(I) }
}
