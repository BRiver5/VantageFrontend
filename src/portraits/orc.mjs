/** Орк. Череп свой: узкое темя, тяжёлое надбровье, короткий широкий нос, рот и нижняя челюсть вынесены вперёд, клыки растут из нижней губы.
 *  Четыре склада (KINDS) задают размеры числами, поэтому любые два можно смешать. Ось x — вбок (≥ 0), y — вверх, z — вперёд */
import { ell, eye, noise, path, rod, smax, smin } from './sculpt.mjs'
import { rnd, ss, tube } from './grow.mjs'
import { STRIDE } from './geom.mjs'
import { field, heap, layer, packed, wisps } from './folds.mjs'
const mix = (a, b, t) => a + (b - a) * t
/** T, W, J — полуширина висков, скул, челюсти; cw, cy, cz — подбородок; by, bz, br — надбровье; lobe — валики над переносицей; nw, nz, ny, up — нос: ширина, вынос, высота кончика, вздёрнутость;
 *  my, mw, mz — рот: высота, полуширина, вынос; corner — уголки вниз; bow — изгиб к углам; open — раскрыт; lip, over — толщина нижней губы и насколько она выступает; jowl — брыли; ex, ey, er, eh — глаз; tk, tx, tr — клыки: длина, место, толщина; tk2 — внутренняя пара; row — нижние зубы */
const KINDS = {
  chief: { T: .570, W: .625, J: .610, cw: .22, cy: 6.15, cz: 1.13, by: 7.325, bz: 1.005, br: .104, lobe: .55, nw: 1.0, nz: 1.26, ny: 6.99, up: 0, my: 6.615, mw: .44, mz: 1.09, corner: -.03, bow: 0, open: .012, lip: .85, over: .035, jowl: .02, ex: .285, ey: 7.205, er: .114, eh: .27, tk: .36, tx: .86, tr: .074, tk2: .22, row: 1, len: 0, bone: 0 },
  fighter: { T: .545, W: .620, J: .600, cw: .22, cy: 6.17, cz: 1.15, by: 7.310, bz: 1.010, br: .115, lobe: 1.05, nw: 1.30, nz: 1.13, ny: 7.030, up: .048, my: 6.790, mw: .47, mz: 1.21, corner: -.19, bow: .015, open: .165, lip: 1.15, over: .070, jowl: .03, ex: .270, ey: 7.205, er: .110, eh: .27, tk: .36, tx: .92, tr: .100, tk2: .15, row: 2, len: 0, bone: 0 },
  boulder: { T: .600, W: .660, J: .725, cw: .17, cy: 6.20, cz: 1.10, by: 7.290, bz: .985, br: .104, lobe: .70, nw: .95, nz: 1.21, ny: 6.970, up: -.015, my: 6.650, mw: .36, mz: 1.06, corner: -.05, bow: .04, open: 0, lip: .95, over: .030, jowl: .10, ex: .265, ey: 7.165, er: .108, eh: .25, tk: .36, tx: 1.36, tr: .086, tk2: .22, row: 0, len: 0, bone: 1 },
  elder: { T: .590, W: .655, J: .610, cw: .19, cy: 6.17, cz: 1.19, by: 7.335, bz: 1.020, br: .105, lobe: 1.45, nw: 1.25, nz: 1.31, ny: 6.995, up: .010, my: 6.590, mw: .46, mz: 1.13, corner: -.13, bow: .05, open: 0, lip: 1.45, over: .085, jowl: .03, ex: .290, ey: 7.200, er: .118, eh: .31, tk: .46, tx: .84, tr: .096, tk2: .17, row: 0, len: .03, bone: 0 },
}
export const ORCS = Object.keys(KINDS)
/** Насколько размеры гуляют внутри склада */
const LOOSE = { T: .020, W: .025, J: .035, cw: .035, cy: .030, cz: .040, by: .015, bz: .020, br: .012, lobe: .25, nw: .14, nz: .045, ny: .015, up: .018, my: .015, mw: .025, mz: .030, corner: .025, lip: .18, over: .015, jowl: .02, ex: .012, ey: .010, er: .008, eh: .06, tk: .045, tr: .006, tk2: .025, len: .03 }
/** Женский череп: легче надбровье и челюсть, крупнее глаза, полнее губы, короче клыки */
const FEMALE = { T: -.030, W: -.045, J: -.165, cw: -.105, cy: .075, cz: -.075, br: -.050, bz: -.055, by: .045, lobe: -2, nw: -.36, nz: -.065, ny: .010, mw: -.130, mz: -.095, corner: .05, over: -.030, jowl: -.10, er: .018, eh: .22, tk: -.19, tr: -.036, tk2: -.09, len: -.05 }
/** Размеры одного орка: главный склад, немного второго и личные отличия. who — имя склада, если задан */
export function orcShape(seed, f, who) {
  const r = rnd(seed * 73 + 11), a = who || ORCS[Math.floor(r() * 4)], b = ORCS[(ORCS.indexOf(a) + 1 + Math.floor(r() * 3)) % 4], t = who ? 0 : r() * .38, q = {}, g = () => (r() + r() + r() - 1.5) / 1.5
  for (const k in KINDS[a]) q[k] = mix(KINDS[a][k], KINDS[b][k], k === 'open' || k === 'bone' || k === 'tx' || k === 'row' ? 0 : t) + (LOOSE[k] || 0) * g() * (who ? .3 : 1) + (f ? FEMALE[k] || 0 : 0)
  if (f) q.row = 0, q.open *= .35, q.tx = Math.min(q.tx, .84), q.lip = Math.max(1.15, q.lip), q.fem = 1
  q.eh = Math.max(.19, q.eh); q.tk = Math.max(.11, q.tk); q.tr = Math.max(.030, q.tr); q.lobe = Math.max(0, q.lobe); q.tk2 = Math.max(0, q.tk2); q.kind = a; q.scowl = f ? .45 * r() : .55 + .45 * r(); q.nk = (f ? .70 : 1) * (1 + .06 * g()); if (f) q.bone = 0
  return q
}
/** Выпуклости складываются плавно; те, что далеко, не считаются */
const sum = l => { const n = l.length, F = l.map(o => o[0]), K = l.map(o => o[1]), C = l.map(o => o[2]), R = l.map(o => o[3]); return (d, x, y, z) => { for (let i = 0; i < n; i++) { const c = C[i], a = x - c[0], b = y - c[1], e = z - c[2], m = d + K[i] + R[i]; if (m < 0 || a * a + b * b + e * e > m * m) continue; d = smin(d, F[i](x, y, z), K[i]) } return d } }
const E_ = (c, r, k, p) => [ell(c, r, p), k, c, Math.max(...r) * 1.02], P_ = (pts, r, k) => { const c = [0, 1, 2].map(i => pts.reduce((a, p) => a + p[i], 0) / pts.length); return [path(pts, r), k, c, Math.max(...pts.map((p, i) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) + (Array.isArray(r) ? r[i] : r)))] }
/** Борозды на лице: считаются по виду спереди. [точки, ширина, глубина] */
const furrows = L => { const G = L.map(([p, w, a]) => ({ p, w, a, x0: Math.min(...p.map(q => q[0])) - w * 4, x1: Math.max(...p.map(q => q[0])) + w * 4, y0: Math.min(...p.map(q => q[1])) - w * 4, y1: Math.max(...p.map(q => q[1])) + w * 4 })); return (x, y) => { let s = 0; for (const g of G) { if (x < g.x0 || x > g.x1 || y < g.y0 || y > g.y1) continue; let e = 9, u = 0; const n = g.p.length - 1; for (let i = 0; i < n; i++) { const a = g.p[i], b = g.p[i + 1], X = b[0] - a[0], Y = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * X + (y - a[1]) * Y) / (X * X + Y * Y))), h = Math.hypot(x - a[0] - X * t, y - a[1] - Y * t); if (h < e) e = h, u = (i + t) / n } const k = g.a * Math.min(1, Math.min(u, 1 - u) * 5 + .12), q = e / g.w; s += k * (Math.exp(-q * q) - .55 * Math.exp(-((q - 2) ** 2))) } return s } }
export const ORC = {
  hide: 8, neck: 1.22, view: [.14, .62], frame: [[0, 6.92, .45], 3.35], iris: .42, end: 1.4, skin: 1, own: 1, cup: { b: [.60, 7.10, .00], t: [1.10, 7.42, -.20], w: .185, d: .09, skin: 1 }, body: { k: 1.10, w: 1.06, slope: -.02, lift: .14, back: .06 },
  make(s) {
    const q = s.T ? s : { ...orcShape(1), ...s }, old = s.fold ?? .5, dy = q.len, my = q.my - dy, cy = q.cy - dy - q.open * .75, by = q.by, sc = q.scowl, J = q.J, jy = 6.60 - dy * .5
    const skull = sum([
      E_([0, 7.42, -.04], [q.T + .015, .52, .74], .10), E_([0, 7.44, .42], [q.T - .10, .30, .42], .16),
      P_([[0, by - .035 - .02 * sc, q.bz - q.br - .010], [.18, by - .020 - .03 * sc, q.bz - q.br + .010], [.38, by + .010, q.bz - q.br - .09], [q.T - .05, by - .06, q.bz - .50]], [q.br * .9, q.br, q.br * .92, q.br * .75], .12),
      P_([[.24, 7.02, .80], [.42, 7.035, .70], [q.W - .115, 7.10, .42], [q.W - .10, 7.18, .06]], [.105, .125, .115, .09], .13),
      E_([0, 6.96, .60], [.45, .36, .40], .16), E_([.33, 6.90, .76], [.13, .15, .13], .14), E_([0, my + .10, q.mz - .36], [q.mw + .05, .27, .37], .16),
      P_([[J - .11, 7.02, .06], [J - .14, jy, .20], [J - .19, cy + .13, .60], [q.cw * .9, cy + .05, q.cz - .22], [0, cy + .05, q.cz - .19]], [.10, .145, .150, .155, .160], .16),
      E_([0, 6.50 - dy, .55], [J - .10, .30, .50], .18), E_([J - .125 + q.jowl * .05, 6.72 - q.jowl * 1.6, .42], [.13 + q.jowl * .7, .30 + q.jowl * .6, .27 + q.jowl * .5], .16),
      E_([q.cw * .35, cy + .025, q.cz - .135], [q.cw * .85 + .06, .150, .150], .12),
      ...(q.lobe > .1 ? [E_([.110, by + .035, q.bz - .045], [.070 + .018 * q.lobe, .080 + .025 * q.lobe, .045 + .035 * q.lobe], .055, -.35)] : []),
    ])
    const base = (x, y, z) => skull(9, x, y, z), front = (x, y, h = 0) => { let z = 2.2; for (let i = 0; i < 60; i++) { const v = base(x, y, z); if (v < .0015) break; z -= v * .85; if (z < -.5) break } return [x, y, z + h] }
    // рот: верхний край и нижний край, между ними провал; нижняя губа толще и выступает
    let w = q.mw; const T = [0, .2, .4, .6, .8, 1], top = t => my + q.corner * t * t + q.bow * Math.sin(Math.min(1, t) * Math.PI), gap = t => .016 + q.open * (1 - Math.min(1, t) ** 3), low = t => top(t) - gap(t), zl = T.map(t => front(w * t, top(t))[2]), zs = t => { const u = Math.max(0, Math.min(4.999, t * 5)), i = u | 0; return zl[i] + (zl[i + 1] - zl[i]) * (u - i) }
    const upper = path(T.map((t, i) => [w * t, top(t) + .040, zl[i] - .028]), T.map(t => (q.fem ? .058 : .050) * (1 - .45 * t * t))), lr = .064 * q.lip, lower = path(T.map((t, i) => [w * t * 1.02, low(t) - lr * .80, zl[i] - .035 + q.over * (1 - .35 * t * t)]), T.map(t => lr * (1 - .30 * t * t)))
    const lipB = [[0, my, 1], .62], cut = (x, y, z) => { const t = x / w; return Math.max(y - top(t), low(t) - y, (x - w) * .7, zs(t) - (q.open > .05 ? .30 : .05) - z) }
    // нос: спинка, широкий кончик, крылья; ноздри смотрят вперёд, если нос вздёрнут
    const n = q.nw, ny = q.ny, nz = q.nz, nb = front(0, 7.20)[2], zc = front(.15 * n, ny - .03)[2], nose = sum([
      P_([[0, 7.235, nb - .055], [0, (7.235 + ny) / 2 + .03, mix(nb, nz, .45) - .055], [0, ny + .005, nz - .095]], [.058 + .016 * n, .062 + .026 * n, .080 * n ** .5], .065),
      E_([0, ny - .030 + q.up * .4, nz - .085], [.092 * n, .066, .086], .06), E_([.140 * n, ny - .035 + q.up * .4, (zc + nz) / 2 - .045], [.058 * n, .062, .098], .042), E_([.085 * n, ny - .02, zc - .02], [.13 * n, .09, .09], .07),
    ]), hole = ell([.082 * n, ny - .084 + q.up * .85, mix(zc, nz, .55) + .010 + q.up * .5], [.042 * n, .036 + q.up * .22, .060], -.3)
    // глаз сидит глубоко под бровью
    const ez = front(q.ex, by)[2] - .218, eye0 = eye({ c: [q.ex, q.ey, ez], r: q.er, dir: [.17, -.02, 1], w: 1.05, h: q.eh * (.86 - .20 * sc), tilt: .15 + .16 * sc, lid: .24, k: .075, sharp: .38 }), pit = ell([q.ex - .01, q.ey + .015, ez + .16], [.175, .105, .13])
    const hood = path([[.110, q.ey + .032 + .042 * (1 - sc), q.bz - .055], [.25, q.ey + .066 + .022 * (1 - sc), q.bz - .040], [.43, q.ey + .092, q.bz - .172]], [.052, .062, .050])
    const a = .12 + 1.1 * old, G = furrows([
      [[[.125 * n + .05, ny + .06], [.27, ny - .06], [w + .035, top(1) + .10], [w + .075, top(1) - .06], [w + .03, low(1) - .20]], .042, .034 * a], [[[.33, ny - .02], [w + .10, top(1) + .10], [w + .145, top(1) - .08], [w + .09, low(1) - .24]], .030, .016 * a],
      [[[.034, by - .03], [.044, by + .08], [.062, by + .15]], .034, .020 * (.5 + .5 * sc)], [[[-.05, by - .125], [.055, by - .110], [.105, by - .075]], .020, .018 * (.4 + .6 * sc)],
      [[[-.1, by + .185], [.10, by + .195], [.24, by + .215], [.38, by + .175], [.48, by + .11]], .024, .017 * a], [[[-.1, by + .270], [.12, by + .280], [.26, by + .290], [.34, by + .262]], .020, .012 * a], [[[.04, by + .352], [.14, by + .372], [.30, by + .345]], .016, .008 * a],
      [[[q.ex - .125, q.ey - .055], [q.ex - .03, q.ey - .125], [q.ex + .08, q.ey - .115], [q.ex + .15, q.ey - .055]], .015, .020 * a], [[[q.ex - .11, q.ey - .11], [q.ex, q.ey - .175], [q.ex + .13, q.ey - .150]], .017, .008 * a],
      [[[q.ex + .135, q.ey + .005], [q.ex + .24, q.ey + .035]], .012, .013 * a], [[[q.ex + .135, q.ey - .025], [q.ex + .25, q.ey - .035]], .012, .013 * a], [[[q.ex + .125, q.ey - .055], [q.ex + .22, q.ey - .10]], .012, .011 * a],
      [[[-.05, low(0) - lr * 2.1 - .015], [.16, low(.4) - lr * 2.1 - .010], [.32, low(.8) - lr * 1.9 - .02]], .030, .024], [[[0, cy + .10], [0, cy - .06]], .022, .016], [[[.028, my + .075], [.034, ny - .13]], .014, -.010],
    ])
    const tx = w * q.tx, tt = Math.min(1, q.tx), pouch = q.tx > 1.05, tb = front(tx, pouch ? my - .10 : low(tt) - .03), sack = q.tk > .02 && (pouch ? ell([tx, tb[1] - .035, tb[2] - .010], [q.tr + .055, .085, .080]) : ell([tx * 1.02, tb[1] - .045, tb[2] - .010 + q.over * .4], [q.tr + .040, .070, .075]))
    const neck = sum([P_([[0, 6.75, -.06], [0, 5.95, .02]], [.52 * q.nk, .60 * q.nk], .2), P_([[0, 5.95, .02], [0, 5.0, -.02]], [.60 * q.nk, .70 * q.nk], .2), P_([[.22, 6.35, -.26], [1.0, 5.72, -.22]], [.28 * q.nk, .20 * q.nk], .3), P_([[J - .20, 6.62, -.02], [.30, 6.05, .34], [.10, 5.50, .52]], [.10, .105, .08], .12)]), throat = (x, y, z) => neck(9, x, y, z)
    const f = (x, y, z) => {
      let d = skull(9, x, y, z)
      if (z > .3 && y > 5.9 && y < 8 && d < .35) {
        d = smin(d, hood(x, y, z), .05); d = smax(d, -pit(x, y, z), .07); d = nose(d, x, y, z); d = eye0(d, x, y, z)
        const l = Math.hypot(x, y - my, z - 1); if (l < .85) { d = smin(d, upper(x, y, z), .055); d = smin(d, lower(x, y, z), .045); if (sack) d = smin(d, sack(x, y, z), .05); d = smax(d, -cut(x, y, z), .018); d = smax(d, -hole(x, y, z), .022) }
        if (Math.abs(d) < .12) d += G(x, y) * ss(.30, .60, z) * ss(.0, .05, Math.abs(cut(x, y, z)))
      }
      return smin(d, neck(9, x, y, z), .16)
    }
    const tip = (x, y, z, L, r, o, b) => ({ p: [x, y, z], L, r, out: o, back: b }), teeth = []
    if (q.tk > .02) teeth.push({ ...tip(tx, tb[1] - .02, tb[2] - .015 + q.over * .5, q.tk, q.tr, pouch ? .04 : .30, .10), main: 1 })
    const at2 = pouch ? .80 : .56; if (q.tk2 > .03) teeth.push(tip(w * at2, low(at2) - .01, zs(at2) - .012 + q.over * .4, q.tk2, q.tr * .66, .22, .05))
    if (q.row > .5) for (let i = 0; i < 4; i++) { const t = .06 + i * .115; teeth.push({ p: [w * t, low(t) - .016, zs(t) + (q.row < 1.5 ? -.012 : -.030) + q.over * .3], L: (q.row < 1.5 ? .078 : .070) + .020 * ((i * 7 + (q.lobe * 50 | 0)) % 3), r: (q.row < 1.5 ? .027 : .031) + .005 * ((i * 5 + (q.nw * 90 | 0)) % 3), flat: q.row < 1.5 ? 1 : 0, out: .02 * i, back: q.row < 1.5 ? .07 : .02 }) }
    if (q.bone > .5) teeth.push({ p: [.105, cy - .010, q.cz - .015], L: -.40, r: .092, out: .16, back: .12, main: 2 })
    if (q.open > .08) for (let i = 0; i < 6; i++) { const t = .10 + i * .15; teeth.push({ p: [w * t, top(t) + .015, zs(t) - .06], L: -(i === 3 ? .10 : .055), r: i === 3 ? .026 : .020, out: 0, back: .05 }) }
    return Object.assign(f, { quick: 1, eye: eye0, line: cut, lips: (x, y, z) => Math.min(upper(x, y, z), lower(x, y, z)), nose: (x, y, z) => nose(9, x, y, z), throat, back: (x, y, z) => [x, y, z], furrow: G, mouth: { line: T.map((t, i) => [w * t, top(t), zl[i]]), w, y: t => (top(t) + low(t)) / 2, front }, teeth, chin: cy - .13, q })
  },
  /** [складки, краснота, провал рта, губы, щетина и волосы] */
  paint: (f, d) => { const G = f.furrow, E = f.eye, w = f.mouth.w; return (x, y, z, n) => {
    const e = Math.hypot(x - E.c[0], y - E.c[1], z - E.c[2]) - E.r, face = ss(.35, .65, z) * ss(5.95, 6.1, y), lip = ss(.020, -.012, f.lips(x, y, z)) * ss(1.1, .9, x / w) * face, nose = ss(.03, -.03, f.nose(x, y, z)) * ss(7.22, 7.0, y) * face, s = f.scalp ? f.scalp(x, y, z) : 0
    const beard = (d.stubble || 0) * face * ss(6.86, 6.70, y - .10 * ss(.35, .6, x)) * ss(.03, .10, f.lips(x, y, z))
    return [face * Math.max(0, Math.min(1, Math.max(G(x, y) * 34, f.q.fem ? 0 : .55 * ss(.085, .0, e)))), Math.max(ss(.10, .0, e) * .75, nose * .55, lip * .6), f.line(x, y, z) < .004 ? 1 : 0, lip, Math.max(s, beard * (d.beard && d.beard !== 'goatee' ? 1.1 : .45))] } },
}
/** Клык: изогнут, у корня темнее. Вершины — как у рога (kind 12) */
export function fang(t, s, cut, seed) {
  const L = Math.abs(t.L) * (cut || 1), dn = t.L < 0 ? -1 : 1, [x, y, z] = t.p, o = t.out, P = [[x * .94, y - dn * .035, z - .09], [x, y, z], [x + o * L * .55, y + dn * L * .48, z + L * .14], [x + o * L * (t.flat ? 1 : .62), y + dn * L, z + L * (.14 - t.back * 2)]].map(p => [p[0] * s, p[1], p[2]])
  const m = tube(P, k => t.flat ? t.r * (k > .97 ? .55 : 1 - .15 * k) : t.r * Math.max(.02, 1.05 - Math.max(0, k - .15) ** (cut ? 3 : 1.35) * (cut ? .3 : 1.28)), { n: t.main ? 40 : 16, nu: t.main ? 18 : 10, flat: t.flat ? .8 : 1 }), n = m.V.length / STRIDE, nu = (t.main ? 18 : 10) + 1
  for (let i = 0; i < n; i++) { const v = m.V, j = i * STRIDE, k = Math.floor(i / nu) / Math.max(1, Math.floor((n - 1) / nu)); v[j + 6] = (i % nu) / (nu - 1); v[j + 7] = k; v[j + 8] = .8; v[j + 9] = 0; v[j + 10] = 0; v[j + 11] = .45 + .55 * ss(.12, .45, k) }
  return m
}
/** Борода: пряди растут под губой и вдоль челюсти, ложатся по лицу и свисают с подбородка. L — длина, half — докуда к ушам */
const BEARDS = { short: { L: .16, half: 1.75 }, full: { L: .62, half: 1.75 }, goatee: { L: .55, half: .46 } }
export function whiskers(f, kind, seed) {
  const B = BEARDS[kind] || BEARDS.short, r = rnd(seed * 19 + 3), m = heap(), N = 30, q = f.q, y0 = f.mouth.y(0) - .11 * q.lip - q.open * .5, reach = (a, y) => { let l = 1.6; const X = Math.abs(Math.sin(a)), Z = Math.cos(a); for (let i = 0; i < 14; i++) { const v = f(X * l, y, .2 + Z * l); if (v < .006) break; l -= v * .9 } return l }
  const line = s => {
    const a = s * B.half, k = Math.abs(a), top = B.half < 1 ? y0 - .10 * (k / B.half) ** 2 : y0 + (6.98 - y0) * ss(.50, 1.20, k), end = B.half < 1 ? f.chin - B.L * (1 - .45 * (k / B.half) ** 2) : f.chin + .02 - B.L * (1 - .55 * ss(.25, 1.1, k)) + .22 * ss(.8, 1.6, k), p = [], n = [], K = 18; let l = 0; const pts = []
    for (let i = 0; i <= K; i++) { const t = i / K, y = top + (end - top) * t, w = reach(a, y); l = i ? Math.max(w, l - .022 - .02 * t) : w; pts.push([Math.sin(a) * (l + .012 + .035 * Math.min(1, t * 3)) * (1 - (B.L > .3 ? .25 : .05) * t * t), y, .2 + Math.cos(a) * (l + .012 + .035 * Math.min(1, t * 3))]) }
    for (let i = 0; i <= N; i++) { const t = i / N * K, j = Math.min(K - 1, t | 0), u = t - j; p.push([0, 1, 2].map(c => pts[j][c] * (1 - u) + pts[j + 1][c] * u)); const L = Math.hypot(1, .3); n.push([Math.sin(a) / L, -.3 / L, Math.cos(a) / L]) } return { p, n, len: Math.max(.05, top - end) }
  }
  const F = field(line, -1, 1, 72, N), o = { seed: seed % 53, both: 1, lap: .05 }
  layer(m, F, -1, 1, r, { ...o, n: Math.max(5, Math.round(F.arc / .10)), b: .90, relief: .018, sway: .05, rag: .10, taperAt: .7, tip: .7, dim: .7 })
  wisps(m, F, -1, 1, r, { ...o, n: Math.round(F.arc * 260), w: [.018, .045], len: [.35, .6], a: [0, .55], up: .035, lock: .16, clump: .65, hook: .6, flip: .10, rag: .22, stray: .06, wave: [.022, 1.6, .4, .2] })
  return packed(m)
}
