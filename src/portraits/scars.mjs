/** Шрамы живой кожи: не рисунок и не валик, а рубцовая ткань. Она тоньше и бледнее кожи вокруг, без пор и с блеском, дно неровное, края приподняты, и она стягивает лицо к себе:
 *  переносица проседает, край губы задирается, половинки брови расходятся по высоте. Старые рубцы чаще запавшие и плоские, у челюсти и рта — выпуклые.
 *  Точки — на исходной голове спереди, для стороны +x; side разворачивает. Высоты в единицах головы, как в flesh.mjs */
import { rnd } from './grow.mjs'
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t) }, G = v => Math.exp(-v * v)
const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v }
const curve = (p, n = 9) => { const o = [], m = p.length - 1; for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) { const u = k / n, A = p[Math.max(0, i - 1)], B = p[i], C = p[i + 1], D = p[Math.min(m, i + 2)]; o.push([0, 1].map(j => .5 * (2 * B[j] + (C[j] - A[j]) * u + (2 * A[j] - 5 * B[j] + 4 * C[j] - D[j]) * u * u + (3 * B[j] - A[j] - 3 * C[j] + D[j]) * u * u * u))) } o.push(p[m]); return o }
/** cuts: p — путь, w — полуширина, d — глубина, k — от −1 (запавший) до 1 (выпуклый), fork — ответвления, sew — следы швов, bald — ширина полосы без волос
 *  moves: сдвиг кожи [где x, y · размах x, y · куда x, y, z · только выше/ниже линии рта] */
export const SCARS = {
  nose: { cuts: [{ p: [[-.37, 7.005], [-.19, 7.095], [0, 7.140], [.17, 7.070], [.38, 6.930]], w: .0125, d: .017, k: -.7, fork: 1 }], moves: [[0, 7.140, .10, .050, 0, 0, -.055], [.01, 6.970, .15, .12, .038, -.008, 0]] },
  lip: { cuts: [{ p: [[.150, 6.900], [.118, 6.800], [.104, 6.705], [.112, 6.612]], w: .0115, d: .018, k: -.7 }], moves: [[.108, 6.705, .046, .062, -.004, .044, .004, 1], [.170, 6.690, .05, .04, 0, -.008, 0, 1]] },
  lips: { cuts: [{ p: [[.075, 6.890], [.112, 6.790], [.120, 6.700], [.112, 6.612]], w: .011, d: .018, k: -.6 }, { p: [[.110, 6.598], [.088, 6.520], [.112, 6.430], [.080, 6.330], [.100, 6.250]], w: .012, d: .017, k: -.2, fork: 1 }], moves: [[.118, 6.702, .046, .060, 0, .040, .004, 1], [.092, 6.510, .036, .050, 0, -.040, -.008, -1]] },
  brow: { cuts: [{ p: [[.500, 7.720], [.455, 7.590], [.420, 7.480], [.395, 7.395]], w: .0120, d: .014, k: -.5, bald: .030 }], moves: [[.540, 7.500, .080, .09, .004, -.046, 0], [.350, 7.510, .06, .07, 0, .020, 0]] },
  eye: { cuts: [{ p: [[.285, 7.880], [.330, 7.700], [.345, 7.540], [.352, 7.400]], w: .0125, d: .015, k: -.6, bald: .024, fork: 1 }, { p: [[.365, 7.215], [.392, 7.080], [.380, 6.940], [.425, 6.780]], w: .0135, d: .016, k: -.5, fork: 1 }], moves: [[.440, 7.500, .08, .07, 0, -.030, 0], [.370, 7.120, .06, .07, 0, -.012, -.012]] },
  cheek: { cuts: [{ p: [[.640, 7.180], [.530, 7.040], [.450, 6.900], [.360, 6.770], [.305, 6.650]], w: .0155, d: .018, k: -.1, fork: 1 }], moves: [[.265, 6.612, .10, .07, .022, .040, 0], [.450, 6.900, .11, .11, 0, 0, -.022]] },
  smile: { both: 1, cuts: [{ p: [[.262, 6.606], [.350, 6.645], [.455, 6.740], [.540, 6.880]], w: .0125, d: .017, k: .15, sew: .8 }], moves: [[.262, 6.606, .08, .05, .030, .016, -.004]] },
  claw: { cuts: [0, 1, 2, 3].map(i => ({ p: [[.10 + i * .135, 7.84 - i * .075], [.17 + i * .120, 7.52 - i * .06], [.19 + i * .118, 7.10 - i * .03], [.12 + i * .115, 6.74 - i * .02 + (i === 1 ? -.12 : 0)]].map(([x, y], j) => [x, y + (i === 3 && j === 3 ? .10 : 0)]), w: [.0085, .0130, .0120, .0075][i], d: [.012, .018, .017, .011][i], k: -.6, bald: .017 })), moves: [[.36, 6.98, .16, .14, 0, 0, -.018], [.262, 6.612, .09, .06, .004, .014, 0]], skip: [.345, 7.300, .175, .085] },
  slash: { cuts: [{ p: [[-.380, 7.960], [-.230, 7.660], [-.090, 7.360], [.060, 7.120], [.250, 6.930], [.410, 6.720], [.500, 6.520]], w: .0135, d: .017, k: -.5, fork: 2, bald: .022 }], moves: [[.03, 7.150, .10, .05, 0, 0, -.048], [.02, 6.970, .14, .10, .018, 0, 0], [-.150, 7.500, .07, .06, 0, .014, 0], [.265, 6.612, .09, .06, .012, .030, 0]] },
  jaw: { cuts: [{ p: [[.580, 6.780], [.485, 6.610], [.390, 6.480], [.250, 6.340], [.140, 6.290]], w: .0150, d: .014, k: .8, bald: .026 }], moves: [[.390, 6.480, .09, .08, 0, 0, -.014]] },
  chin: { cuts: [{ p: [[.020, 6.455], [.050, 6.360], [.020, 6.260], [.070, 6.150]], w: .0130, d: .017, k: -.3, bald: .022 }], moves: [[.04, 6.300, .05, .10, 0, 0, -.014]] },
  forehead: { cuts: [{ p: [[.200, 8.040], [.140, 7.900], [.185, 7.760], [.120, 7.580]], w: .0145, d: .013, k: -.9, fork: 2, bald: .020 }], moves: [[.15, 7.80, .08, .16, 0, 0, -.008]] },
  sewn: { cuts: [{ p: [[-.300, 7.640], [-.100, 7.735], [.150, 7.745], [.370, 7.850]], w: .0100, d: .013, k: .2, sew: 1 }], moves: [[-.250, 7.510, .10, .06, 0, .012, 0]] },
  burn: { cuts: [], zone: [.430, 7.080, .400, .640], hair: [.420, 7.470, .30], moves: [[.265, 6.612, .10, .08, .026, .034, 0], [.460, 7.490, .16, .10, .004, -.040, -.014], [.480, 6.950, .16, .20, 0, 0, -.030], [.190, 6.900, .05, .06, .010, .026, -.004]] },
  cross: { cuts: [{ p: [[.340, 7.040], [.420, 6.950], [.510, 6.835]], w: .0125, d: .012, k: .6 }, { p: [[.505, 7.035], [.425, 6.945], [.345, 6.840]], w: .0125, d: .012, k: .6 }], moves: [] },
}
/** d.scars — ['nose', ...] или [{ kind, side, fresh, deep }]. Возвращает готовые линии и сдвиги; seed чуть меняет путь, поэтому двух одинаковых шрамов нет */
export function wounds(d) {
  const list = (d.scars || (d.scar || d.burn ? [d.scar, d.burn && 'burn'].filter(Boolean) : [])).map(s => typeof s === 'string' ? { kind: s } : s).filter(s => SCARS[s.kind]); if (!list.length) return null
  const r = rnd((d.seed || 1) * 131 + 7), cuts = [], moves = [], skip = [], zones = []
  for (const s of list) {
    const S = SCARS[s.kind], fresh = s.fresh ?? .12 + .25 * r() ** 2, deep = s.deep ?? .9 + .35 * r()
    for (const side of S.both ? [1, -1] : [s.side ?? 1]) {
      for (const c of S.cuts) {
        const J = () => (r() - .5) * .022, k = r() * 99, raw = c.p.map(([x, y], i) => [side * (x + (i && i < c.p.length - 1 ? J() : J() * .3)), y + (i && i < c.p.length - 1 ? J() : J() * .3)]), base = curve(raw), n = base.length - 1
        const p = base.map(([x, y], i) => { const u = i / n, e = Math.sin(Math.PI * u); return [x + ((noise(u * 5 + k, 1) - .5) * .020 + (noise(u * 17, k) - .5) * .007) * e, y + ((noise(u * 5, k + 3) - .5) * .014 + (noise(u * 17 + k, 9) - .5) * .005) * e] })
        const one = { ...c, p, key: k, fresh, w: c.w * 1.45, d: c.d * deep * .85, bald: c.bald ?? c.w * 2 }; cuts.push(one)
        for (let f = 0; f < (c.fork || 0); f++) { const i = Math.round(n * (.18 + .64 * r())), [ax, ay] = p[i], [bx, by] = p[Math.min(n, i + 2)], a = Math.atan2(by - ay, bx - ax) + (r() < .5 ? 1 : -1) * (.45 + .5 * r()), l = .060 + .060 * r(); cuts.push({ ...one, sew: 0, fork: 0, w: c.w * .60, d: one.d * .7, key: k + f + 5, tail: 1, p: curve([[ax, ay], [ax + Math.cos(a) * l * .5, ay + Math.sin(a) * l * .5 + J() * .3], [ax + Math.cos(a) * l, ay + Math.sin(a) * l]], 6) }) }
      }
      for (const [x, y, rx, ry, dx, dy, dz, lip = 0] of S.moves) moves.push([x * side, y, rx, ry, dx * side * deep, dy * deep, dz * deep, lip]); if (S.zone) zones.push({ at: [S.zone[0] * side, ...S.zone.slice(1)], hair: [S.hair[0] * side, S.hair[1], S.hair[2]], key: r() * 99, fresh, deep }); if (S.skip) skip.push([S.skip[0] * side, ...S.skip.slice(1)])
    }
  }
  return { cuts, moves, skip, zones }
}
/** Вписывает рубцы в карты кожи: высота, кровь, пигмент. Ткань помечена пигментом ниже −1 (до −4): шейдер по нему красит её, гасит поры и даёт блеск */
export function scarify({ cuts, skip, zones }, H, B, M, RW, RH, PX) {
  for (const { at: [a, e, rx, ry], key, fresh, deep } of zones) for (let j = Math.max(0, Math.floor((8.6 - e - ry * 1.4) * PX)); j < Math.min(RH, (8.6 - e + ry * 1.4) * PX); j++) for (let i = 0; i < RW; i++) { // ожог: стянутая ткань жгутами и сеткой, край рваный
    const x = (i + .5) / PX - 1, y = 8.6 - (j + .5) / PX, q = ((x - a) / rx) ** 2 + ((y - e) / ry) ** 2; if (q > 1.9) continue
    const n1 = noise(x * 6 + key, y * 6) * .6 + noise(x * 15, y * 15 + key) * .4, m = ss(.0, .32, 1 - q + (n1 - .5) * 1.3) * ss(1.0, 1.35, Math.hypot((x - Math.sign(a) * .345) / .150, (y - 7.290) / .062)) * (Math.abs(x) < .27 && y > 6.50 && y < 6.70 ? .35 : 1); if (m < .01) continue
    const wx = x + (noise(x * 9 + key, y * 9) - .5) * .11, wy = y + (noise(x * 9, y * 9 + key) - .5) * .11, web = f => 1 - Math.abs(noise(wx * f * .75 + key, wy * f) * 2 - 1), rope = web(13) ** 3 * .65 + web(27) ** 3 * .35, o = j * RW + i, T = m * (.56 + .42 * ss(.12, .6, rope)); H[o] = H[o] * (1 - .8 * m) + m * deep * (.0165 * rope - .0085)
    B[o] = B[o] * (1 - .6 * m) + m * (.55 + 1.3 * fresh + 1.1 * (1 - rope) * n1); M[o] = Math.min(M[o], M[o] * (1 - T) + .55 * m * (1 - rope) * noise(x * 11 + key, y * 11) - 4 * T)
  }
  for (const c of cuts) {
    const p = c.p, n = p.length - 1, R = c.w * 5 + .03, l = p.reduce((s, q, i) => i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0, 0), xs = p.map(a => a[0]), ys = p.map(a => a[1]), i0 = Math.max(0, Math.floor((Math.min(...xs) - R + 1) * PX)), i1 = Math.min(RW - 1, Math.ceil((Math.max(...xs) + R + 1) * PX)), j0 = Math.max(0, Math.floor((8.6 - Math.max(...ys) - R) * PX)), j1 = Math.min(RH - 1, Math.ceil((8.6 - Math.min(...ys) + R) * PX))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = (i + .5) / PX - 1, y = 8.6 - (j + .5) / PX; let b = 9, u = 0, sd = 1; for (let k = 0; k < n; k++) { const A = p[k], C = p[k + 1], ex = C[0] - A[0], ey = C[1] - A[1], t = cl(((x - A[0]) * ex + (y - A[1]) * ey) / (ex * ex + ey * ey + 1e-9)), dx = x - A[0] - ex * t, dy = y - A[1] - ey * t, q = dx * dx + dy * dy; if (q < b) b = q, u = (k + t) / n, sd = ex * dy - ey * dx > 0 ? 1 : -1 }
      const D = Math.sqrt(b); if (D > R) continue; let on = 1; for (const [a, e, rx, ry] of skip) on *= ss(.75, 1.05, Math.hypot((x - a) / rx, (y - e) / ry)); if (on < .01) continue
      const L = u * l, ends = (c.tail ? 1 : ss(0, .16, u)) * ss(1, .80, u), w = c.w * (.45 + 1.05 * noise(L * 15 + c.key, 3)) * (.30 + .70 * ends) * (1 + .22 * (noise(x * 95 + c.key, y * 95) - .5)), s = D / w, e = on * (.25 + .75 * ends) * ss(0, .03, u + (c.tail ? 1 : 0)) * ss(1, .97, u), core = 1 - ss(.60, 1.18, s), mode = cl(c.k + 1.0 * (noise(L * 11, c.key) - .5), -1, 1)
      let h = mode < 0 ? mode * core : mode * Math.sqrt(Math.max(0, 1 - (s / 1.15) ** 2)); h -= (1 - Math.abs(mode)) * .45 * core // дно
      h += .30 * G((s - 1.50) / .48) + .42 * core * (noise(L * 95 + c.key, s * 1.3 * sd) - .5) - .20 * G(D / .0040) * ss(.35, .6, noise(L * 24, c.key + 2)) // приподнятый край, поперечные стяжки, шов по дну
      h += .26 * (noise(L * 62 + c.key * 3, sd) - .5) * G(D / (c.w * 3.4)) * ss(1.0, 1.7, s) + .16 * sd * G(D / (c.w * 2.6)) // кожа рядом собрана складочками, один край чуть выше другого
      const o = j * RW + i, T = core * e * (.80 + .20 * noise(x * 60, y * 60 + c.key)); H[o] = H[o] * (1 - .85 * T) + c.d * h * e
      B[o] = B[o] * (1 - T) + T * (.12 + 1.9 * c.fresh) + e * (.20 + 1.1 * c.fresh) * G((s - 1.25) / .75) * (.6 + .8 * noise(x * 38, y * 38)); if (M[o] > -1) M[o] += .30 * e * G((s - 1.5) / .55); M[o] = Math.min(M[o], M[o] * (1 - T) - 4 * T)
    }
    if (c.sew) { // следы иглы: ямки по обе стороны и бледная перемычка
      const m = Math.round(l / .040); for (let q = 0; q < m; q++) { const t = (q + .5 + (hash(q, c.key) - .5) * .4) / m * n, i = Math.min(n - 1, t | 0), f = t - i, x = p[i][0] + (p[i + 1][0] - p[i][0]) * f, y = p[i][1] + (p[i + 1][1] - p[i][1]) * f, a = Math.atan2(p[i + 1][1] - p[i][1], p[i + 1][0] - p[i][0]) + Math.PI / 2 + (hash(q, c.key + 4) - .5) * .5, r0 = c.w + .013 + .006 * hash(q, c.key + 8), X = Math.cos(a), Y = Math.sin(a)
        for (let j = Math.floor((8.6 - y - .05) * PX); j <= (8.6 - y + .05) * PX; j++) for (let i = Math.floor((x - .05 + 1) * PX); i <= (x + .05 + 1) * PX; i++) { if (i < 0 || j < 0 || i >= RW || j >= RH) continue; const dx = (i + .5) / PX - 1 - x, dy = 8.6 - (j + .5) / PX - y, along = Math.abs(dx * X + dy * Y), off = Math.abs(dx * Y - dy * X), dot = G(Math.hypot(along - r0, off) / .0048) * c.sew, bar = G(off / .0036) * ss(r0 + .002, r0 - .004, along) * c.sew, o = j * RW + i; H[o] -= .0058 * dot + .0030 * bar; B[o] += .55 * dot; if (M[o] > -1) M[o] = M[o] * (1 - .6 * bar) - 2.2 * bar + .4 * dot } }
    }
  }
}
/** Куда рубец стянул кожу: сдвиг точки исходной головы */
export const drag = ({ moves }) => (x, y, z) => { const o = [0, 0, 0]; if (z < .3) return o; for (const [a, b, rx, ry, dx, dy, dz, lip] of moves) { let w = Math.exp(-(((x - a) / rx) ** 2) - ((y - b) / ry) ** 2) * ss(.3, .7, z); if (w < .003) continue; if (lip) w *= lip > 0 ? ss(6.607, 6.650, y) : ss(6.604, 6.560, y); o[0] += dx * w; o[1] += dy * w; o[2] += dz * w } return o }
/** Полоса без волос: линии рубцов в пространстве готовой головы. V — частая сетка по 12 чисел, 8..10 — место на исходной голове */
export function bare({ cuts, skip, zones }, V) {
  const near = (x, y) => { let b = 9, o = 0; for (let i = 0; i < V.length; i += 12) { if (V[i + 10] < .45) continue; const e = (V[i + 8] - x) ** 2 + (V[i + 9] - y) ** 2 - .002 * V[i + 10]; if (e < b) b = e, o = i } return [V[o], V[o + 1], V[o + 2]] }, spots = zones.map(z => ({ p: near(z.hair[0], z.hair[1]), R: z.hair[2], key: z.key }))
  const all = cuts.map(c => { const q = c.p.filter((_, i) => i % 3 === 0 || i === c.p.length - 1); return { w: c.bald, key: c.key, p: q.filter(([x, y]) => !skip.some(([a, e, rx, ry]) => Math.hypot((x - a) / rx, (y - e) / ry) < .9)).map(([x, y]) => near(x, y)) } })
  return P => { for (const { p, R, key } of spots) if (Math.hypot(P[0] - p[0], P[1] - p[1], P[2] - p[2]) < R * (.55 + .7 * noise(P[0] * 16 + key, P[1] * 16))) return true; for (const { p, w, key } of all) for (let i = 0; i < p.length - 1; i++) { const A = p[i], e = [0, 1, 2].map(k => p[i + 1][k] - A[k]), l = e[0] ** 2 + e[1] ** 2 + e[2] ** 2; if (l > .09) continue; const t = cl(((P[0] - A[0]) * e[0] + (P[1] - A[1]) * e[1] + (P[2] - A[2]) * e[2]) / (l + 1e-9)), D = Math.hypot(P[0] - A[0] - e[0] * t, P[1] - A[1] - e[1] * t, P[2] - A[2] - e[2] * t); if (D < w * (.75 + .5 * noise(P[1] * 60 + key, P[0] * 60))) return true } return false }
}
