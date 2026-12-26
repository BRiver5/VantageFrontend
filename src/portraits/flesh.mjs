/** Живая кожа: складки, обвисание, поры и изъяны — рельеф, а цвет и тени получаются из него.
 *  Карта смотрит на исходную голову спереди (x −1..1, y 6..8.6), высота в единицах головы: 1 ≈ 9 см. Крупное сдвигает точки сетки (bend), мелкое наклоняет нормаль (gl.mjs, uRelief).
 *  q — ручки лица, все 0..1: age, sag, fat, thin, sun, dry, frown, joy, drink, acne, moles, veins, stubble… см. BLANK */
import { lay } from './lid.mjs'
import { rnd } from './grow.mjs'
import { drag, scarify } from './scars.mjs'
export const RW = 840, RH = 1092, PX = RW / 2
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t) }, G = v => Math.exp(-v * v)
export const BLANK = { age: .3, sag: 0, fat: .4, thin: .2, sun: .2, dry: .2, brow: 0, frown: 0, joy: 0, bags: 0, fold: 0, foldOut: 0, foldLen: 0, mario: 0, lipline: 0, jowl: 0, neck: 0, wattle: 0, drink: 0, acne: 0, pits: 0, moles: .3, freckles: 0, spots: 0, veins: 0, blush: .4, dark: .2, stubble: 0, pores: .4, shine: .4, socket: .3, liner: .3, shade: 0, crease: .6, hood: 0, even: 0, ala: .6, nostril: .6, mass: .3, massIn: 0, massOut: 0 }
const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
export const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v }
const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1 + 7, y * 2.1) * .28 + noise(x * 4.3 + 3, y * 4.3 + 9) * .17
/** Гладкая ломаная через точки: [x, y] */
const curve = (p, n = 7) => { const o = [], m = p.length - 1; for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) { const u = k / n, A = p[Math.max(0, i - 1)], B = p[i], C = p[i + 1], D = p[Math.min(m, i + 2)]; o.push([0, 1].map(j => .5 * (2 * B[j] + (C[j] - A[j]) * u + (2 * A[j] - 5 * B[j] + 4 * C[j] - D[j]) * u * u + (3 * B[j] - A[j] - 3 * C[j] + D[j]) * u * u * u))) } o.push(p[m]); return o }
/** Складка: p — точки, w — полуширина борозды, d — глубина, roll — валики по краям, pad/padW — нависающая подушка со стороны side, ends — плавность концов, gaps — разрывы */
export function creases(q, seed, fine0 = false) {
  const r = rnd(seed * 71 + 13), J = a => (r() - .5) * 2 * a, L = [], add = (p, o) => { if (o.d > .0002) L.push({ w: .010, roll: .35, ends: .22, gaps: .25, ...o, p, k: r() * 99 }) }
  const both = f => { for (const s of [1, -1]) f(s, (x, y, j = .010) => [s * (x + J(j)), y + J(j)], .82 + .36 * r()) }
  // лоб: валики кожи между бороздами, посередине линии провисают и рвутся
  const n = Math.round(2 + 3.4 * q.brow), top = 7.66 + J(.02)
  for (let i = 0; i < n; i++) { const y = top + i * (.27 / Math.max(1, n - .4)) + J(.012), W = (.53 - .05 * i) * (.8 + .3 * r()), k = q.brow * ss(.03, .32, q.brow) * (1 - .12 * i) * (.65 + .6 * r()), sag = .012 + .02 * r(), c = J(.05)
    add([-1, -.72, -.4, -.12, .12, .4, .72, 1].map(u => [c + u * W, y + .030 * Math.sin(Math.abs(u) * 2.6) - sag * G(u / .35) - .045 * u * u * u * u + J(.007)]), { d: .0088 * k, w: .0072, soft: 2.0, roll: .55, ends: .22, gaps: .42 }) }
  if (q.brow > 2) both((s, P) => { for (let i = 0; i < 2; i++) { const y = 7.60 + .05 * i + J(.01); add([P(.20, y), P(.32, y + .030), P(.46, y + .022), P(.56, y - .03)], { d: .0060 * q.brow, w: .008, gaps: .4 }) } })
  // межбровье и корень носа
  both((s, P, k) => { add([P(.058, 7.405, .004), P(.066, 7.48, .006), P(.074 + J(.01), 7.575 + J(.02), .008)], { d: .0130 * q.frown * k, w: .0085, soft: 2.0, roll: .7, ends: .3, gaps: .1 }); if (q.frown > .5) add([P(.105, 7.43, .005), P(.118, 7.50, .006), P(.115, 7.56, .01)], { d: .0060 * q.frown * k, w: .007 }) })
  if (q.frown > .25) for (let i = 0; i < 2; i++) add([[-.085, 7.325 + i * .04 + J(.004)], [0, 7.338 + i * .043], [.085, 7.325 + i * .04 + J(.004)]], { d: .0085 * q.frown * (i ? .6 : 1), w: .0085, roll: .6, ends: .35, gaps: 0 })
  both((s, P, k) => {
    // мешок: снизу его держит борозда от слёзника к скуле
    add([P(.185, 7.225, .004), P(.225, 7.150), P(.305, 7.092), P(.405, 7.085), P(.500, 7.130), P(.555, 7.185)], { d: .0120 * q.bags * ss(.05, .45, q.bags) * k, w: .011 + .010 * ss(.5, .2, q.age), soft: 2.6, roll: 0, pad: .020 * q.bags * k, padW: .062, side: 1, ends: .18, gaps: .05 })
    add([P(.180, 7.245, .003), P(.215, 7.185), P(.270, 7.125), P(.330, 7.060), P(.40, 7.01)], { d: .0085 * (.35 + .65 * q.bags) * (.12 + .88 * q.age) * k, w: .026 - .006 * q.age, roll: .1, ends: .3, gaps: 0 }) // слёзная борозда
    // нижнее веко: тонкие параллельные морщинки, гармошка
    const m = Math.round(1 + 3 * q.age); for (let i = 0; i < m; i++) { const y = 7.205 - i * .022 + J(.004), a = .24 + J(.03), b = .47 + J(.04); add([P(a, y + .004, .004), P((a * 2 + b) / 3, y - .014, .004), P((a + 2 * b) / 3, y - .010, .004), P(b, y + .022, .006)], { d: .0038 * (.08 + .92 * q.age * q.age) * (.6 + .6 * r()), w: .0058, roll: .3, gaps: .3 }) }
    // складка верхнего века: ровно там, где кожа брови ложится на веко (lidFold в faces.mjs)
if (q.crease) add([.205, .250, .300, .350, .400, .450, .490].map(x => P(x, 7.380 - ((x - .345) / .19) ** 2 * .072, 0)), { d: .0085 * q.crease, w: .0062, soft: 1.6, core: .55, roll: 0, ends: .16, gaps: 0 })
    // лучики
    const c = Math.round(2 + 4 * q.joy); for (let i = 0; i < c; i++) { const t = c < 2 ? .5 : i / (c - 1), a = .62 - 1.35 * t + J(.10), l = (.085 + .10 * q.joy) * (.75 + .5 * r()), x = .555, y = 7.300 - .050 * t, bow = -.018 + .03 * t; add([[s * x, y], [s * (x + Math.cos(a) * l * .5), y + Math.sin(a) * l * .5 + bow * .5], [s * (x + Math.cos(a) * l), y + Math.sin(a) * l + bow * -.6]].map(v => [v[0] + J(.004), v[1] + J(.004)]), { d: .0052 * q.joy * (.6 + .6 * r()), w: .0058, roll: .65, ends: .28, gaps: .2 }) }
    // ложбинка вокруг крыла носа
    if (fine0) add([P(.128, 6.998, .002), P(.153, 6.980, .002), P(.169, 6.940, .002), P(.172, 6.895, .002), P(.164, 6.856, .002)], { d: .0190 * q.ala * k, w: .0070, soft: 2.2, core: .65, roll: 0, pad: .014 * q.ala, padW: .050, side: -1, ends: .30, gaps: 0 })
    // носогубная: щека нависает над губой
    const f = q.fold, w = q.foldOut, low = 6.64 - .07 * q.sag - .13 * q.foldLen; add([P(.178, 7.010, .003), P(.222 + .020 * w, 6.950 + .010 * w, .004), P(.268 + .060 * w, 6.860 + .020 * w), P(.322 + .090 * w, 6.740 + .5 * (low - 6.64)), P(.352 + .080 * w, low, .008)], { d: .0230 * f * k, w: .0100, soft: 3.4, core: .38 * cl((f - .3) * 1.8), fade: .62, roll: 0, pad: .036 * f * k, padW: .135, side: 1, ends: .24, gaps: .12 })
    if (f > .45 && q.age > .4) add([P(.36, 6.90), P(.405, 6.79), P(.420, 6.66), P(.405, 6.56)], { d: .0070 * (f - .3) * k, w: .012, roll: .4, pad: .008 * f, padW: .07, side: 1, gaps: .3 }) // вторая дуга на щеке
    // от угла рта вниз
    add([P(.272, 6.592, .003), P(.300, 6.540), P(.326, 6.470), P(.346, 6.390, .010)], { d: .0150 * q.mario * k, w: .0095, soft: 2.8, core: .38 * cl((q.mario - .25) * 1.8), fade: .5, roll: 0, pad: .019 * q.mario * k, padW: .085, side: 1, ends: .30, gaps: .15 })
    // вертикальные морщинки у губ
    const v = Math.round(7 * q.lipline); for (let i = 0; i < v; i++) { const x = .025 + .205 * (i + .5) / v + J(.010); add([P(x, 6.700 + J(.004), .002), P(x * 1.06 + J(.006), 6.735, .003), P(x * 1.12 + J(.012), 6.770 + J(.015), .004)], { d: .0024 * q.lipline * (.5 + .8 * r()), w: .0050, roll: .5, gaps: .1 }); if (i % 2) add([P(x, 6.490, .002), P(x * 1.08, 6.450 + J(.01), .004)], { d: .0030 * q.lipline, w: .0050, roll: .4 }) }
    // сухая щека: длинные тонкие заломы вдоль провисания
    const e = Math.round(6 * q.dry * q.age); for (let i = 0; i < e; i++) { const x = .40 + .16 * r(), y = 6.98 - .30 * r(), l = .10 + .13 * r(); add([P(x, y + l * .5, .01), P(x + .012, y, .01), P(x - .012, y - l * .5, .012)], { d: .0034 * q.dry * (.5 + r()), w: .0060, roll: .45, ends: .35, gaps: .35 }) }
    // перед ухом и край челюсти
    if (q.sag > .3) add([P(.60, 7.02), P(.615, 6.88), P(.60, 6.74)], { d: .0055 * q.sag, w: .010, roll: .3 })
  })
  // под губой: поперечная ямка, у старых глубокая борозда
  const chin = Math.max(q.mario, .6 * q.age); add([[-.130, 6.428], [-.06, 6.430], [0, 6.430], [.06, 6.430], [.130, 6.428]].map(p => [p[0] + J(.006), p[1] + J(.004)]), { d: .0012 + .0130 * ss(.15, 1, chin), w: .017, soft: 1.8, core: .4 * ss(.4, 1, chin), roll: 0, ends: .42, gaps: 0 })
  return L
}
/** Высота в точках: складки ложатся по очереди, каждая со своим поперечным профилем */
function cut(H, L) {
  for (const f of L) {
    const p = curve(f.p), n = p.length - 1, R = Math.max(f.w * 5, (f.padW || 0) * 2.1), xs = p.map(a => a[0]), ys = p.map(a => a[1]), i0 = Math.max(0, Math.floor((Math.min(...xs) - R + 1) * PX)), i1 = Math.min(RW - 1, Math.ceil((Math.max(...xs) + R + 1) * PX)), j0 = Math.max(0, Math.floor((8.6 - Math.max(...ys) - R) * PX)), j1 = Math.min(RH - 1, Math.ceil((8.6 - Math.min(...ys) + R) * PX)), out = Math.sign((f.p[0][0] + f.p[f.p.length - 1][0]) || 1)
    const near = new Int32Array(n), XA = new Float64Array(n), XB = new Float64Array(n) // в строке нужны только куски линии, до которых не дальше R
    for (let j = j0; j <= j1; j++) { const y = 8.6 - (j + .5) / PX; let m = 0, xa = 9, xb = -9; for (let k = 0; k < n; k++) { const A = p[k], B = p[k + 1]; if (y < Math.min(A[1], B[1]) - R || y > Math.max(A[1], B[1]) + R) continue; const e = B[1] - A[1], g = Math.abs(e) < 1e-9 ? 0 : 1 / e, s = g ? cl((y - R - A[1]) * g) : 0, t = g ? cl((y + R - A[1]) * g) : 1, x0 = A[0] + (B[0] - A[0]) * s, x1 = A[0] + (B[0] - A[0]) * t; near[m] = k; XA[m] = Math.min(x0, x1) - R; XB[m] = Math.max(x0, x1) + R; xa = Math.min(xa, XA[m]); xb = Math.max(xb, XB[m++]) } if (!m) continue
    for (let i = Math.max(i0, Math.floor((xa + 1) * PX) - 1), i2 = Math.min(i1, Math.ceil((xb + 1) * PX)); i <= i2; i++) {
      const x = (i + .5) / PX - 1; let b = 9, u = 0, sd = 1; for (let c = 0; c < m; c++) { if (x < XA[c] || x > XB[c]) continue; const k = near[c], A = p[k], B = p[k + 1], ex = B[0] - A[0], ey = B[1] - A[1], t = cl(((x - A[0]) * ex + (y - A[1]) * ey) / (ex * ex + ey * ey + 1e-9)), dx = x - A[0] - ex * t, dy = y - A[1] - ey * t, d = dx * dx + dy * dy; if (d < b) b = d, u = (k + t) / n, sd = ex * dy - ey * dx > 0 ? 1 : -1 }
      if (b > R * R) continue; const D = Math.sqrt(b)
      const e = ss(0, f.ends, u) * ss(1, 1 - f.ends, u), br = 1 - f.gaps * ss(.45, .75, noise(u * 7 + f.k, f.k * 3)) * 1.6, w = f.w * (.75 + .5 * noise(u * 9 + f.k, 5)) * (.55 + .45 * e), s = D / w; const deep = f.fade ? 1 - f.fade * u : 1; let h = -f.d * deep * e * Math.max(0, br) * (f.soft ? (1 - (f.core ?? .38)) * G(s / f.soft) + (f.core ?? .38) * Math.exp(-(s ** 1.45)) : Math.exp(-(s ** 1.45))); if (f.roll) h += f.d * f.roll * e * Math.max(0, br) * G((s - 2.3) / 1.25)
      if (f.pad) { const side = sd * -out * f.side; if (side > 0) { const q = D / f.padW; h += f.pad * deep * e * ss(0, .55, q) * G(q / 1.15) } else h -= f.pad * .16 * e * ss(0, .35, D / f.padW) * G(D / (f.padW * .55)) }
      H[j * RW + i] += h
    } }
  }
}
const blur = (A, R) => { const n = RW * RH; let S = A; for (let p = 0; p < 2; p++) { const B = new Float32Array(n), C = new Float32Array(n), w = 1 / (2 * R + 1); for (let j = 0; j < RH; j++) { let s = 0; const o = j * RW; for (let i = -R; i <= R; i++) s += S[o + cl(i, 0, RW - 1)]; for (let i = 0; i < RW; i++) { B[o + i] = s * w; s += S[o + Math.min(RW - 1, i + R + 1)] - S[o + Math.max(0, i - R)] } } for (let i = 0; i < RW; i++) { let s = 0; for (let j = -R; j <= R; j++) s += B[cl(j, 0, RH - 1) * RW + i]; for (let j = 0; j < RH; j++) { C[j * RW + i] = s * w; s += B[Math.min(RH - 1, j + R + 1) * RW + i] - B[Math.max(0, j - R) * RW + i] } } S = C } return S }
/** Рельеф лица: { low — крупное для сетки, map — [мелкая высота, впадина, кровь, пигмент] на точку } */
/** Край верхнего и нижнего века на исходной голове */
const LIDS = [[[.219, 7.295], [.235, 7.310], [.272, 7.324], [.311, 7.332], [.349, 7.332], [.381, 7.325], [.407, 7.316], [.427, 7.306]], [[.420, 7.268], [.381, 7.249], [.350, 7.243], [.311, 7.241], [.276, 7.244], [.244, 7.250]]], off = (p, x, y) => { let m = 9; for (let i = 0; i < p.length - 1; i++) { const [a, b] = p[i], ex = p[i + 1][0] - a, ey = p[i + 1][1] - b, t = cl(((x - a) * ex + (y - b) * ey) / (ex * ex + ey * ey)); m = Math.min(m, Math.hypot(x - a - ex * t, y - b - ey * t)) } return m }
/** Сетка кожи и места румянца у всех одни и те же, поэтому считаются один раз */
let ground = null
const lay0 = () => {
  if (ground) return ground; const n = RW * RH, [warm, nose, cheek, lid, sun, fine, dry] = Array.from({ length: 7 }, () => new Float32Array(n))
  for (let j = 0; j < RH; j++) { const y = 8.6 - (j + .5) / PX; for (let i = 0; i < RW; i++) { const x = (i + .5) / PX - 1, a = Math.abs(x), o = j * RW + i, c = G((a - .41) / .19) * G((y - 6.98 - .1 * a) / .16), k = G(a / .13) * G((y - 6.955) / .11)
    cheek[o] = c; nose[o] = k; lid[o] = Math.exp(-((((a - .335) / .20) ** 2 + ((y - 7.30) / .105) ** 2) ** 2)); warm[o] = .85 * c + .75 * k + .7 * G((a - .185) / .05) * G((y - 6.92) / .06) + .30 * G(a / .16) * G((y - 6.30) / .10) + .25 * G(a / .10) * G((y - 7.47) / .10)
    sun[o] = .25 * ss(7.55, 7.9, y) + .15 * c; fine[o] = (noise(x * 62 + y * 21, y * 58 - x * 17) - .5) * .0009; dry[o] = (noise(x * 24, y * 66) - .5) * .0016 } }
  return ground = { warm, nose, cheek, lid, sun, fine, dry }
}
/** Крупные пятна: шум берётся через точку, между ними — среднее */
const blotch = (k, a, b) => { const o = new Float32Array(RW * RH); for (let j = 0; j < RH; j += 2) { const y = 8.6 - (j + .5) / PX, r = j * RW; for (let i = 0; i < RW; i += 2) o[r + i] = fbm(((i + .5) / PX - 1) * k + a, y * k + b); for (let i = 1; i < RW; i += 2) o[r + i] = i + 1 < RW ? (o[r + i - 1] + o[r + i + 1]) / 2 : o[r + i - 1] } for (let j = 1; j < RH; j += 2) { const r = j * RW, d = j + 1 < RH ? RW : -RW; for (let i = 0; i < RW; i++) o[r + i] = (o[r + i - RW] + o[r + i + d]) / 2 } return o }
export function relief(q0, seed, bs, fine = false, hurt = null) {
  const q = { ...BLANK, ...q0, ...(fine ? { crease: 0, liner: 0, shade: 0 } : {}) }, n = RW * RH, H = new Float32Array(n), B = new Float32Array(n), M = new Float32Array(n), r = rnd(seed * 37 + 5), vein = {}; cut(H, creases(q, seed, fine))
  const at = (x, y, R, f) => { for (let j = Math.max(0, Math.floor((8.6 - y - R) * PX)); j <= Math.min(RH - 1, (8.6 - y + R) * PX); j++) for (let i = Math.max(0, Math.floor((x - R + 1) * PX)); i <= Math.min(RW - 1, (x + R + 1) * PX); i++) { const X = (i + .5) / PX - 1 - x, Y = 8.6 - (j + .5) / PX - y; f(j * RW + i, X, Y, Math.hypot(X, Y)) } }
  const free = (x, y) => !(Math.abs(Math.abs(x) - .345) < .20 && y > 7.19 && y < 7.40) && !(Math.abs(x) < .29 && y > 6.47 && y < 6.73), place = f => { for (let k = 0; k < 40; k++) { const p = f(); if (free(...p)) return p } return [0, 7.8] }
  // кровь, пигмент, неровность — по всей коже
  const Z = lay0(), S1 = blotch(5, seed, 0), S2 = blotch(13, 5, seed)
  for (let j = 0; j < RH; j++) { const y = 8.6 - (j + .5) / PX, hot = .5 * ss(7.5, 7.8, y); for (let i = 0; i < RW; i++) {
    const x = (i + .5) / PX - 1, a = Math.abs(x), o = j * RW + i, m = S1[o], m2 = S2[o]
    const cheek = Z.cheek[o], nose = Z.nose[o], lid = Z.lid[o]
    B[o] = q.blush * Z.warm[o] * (.55 + .9 * m) + q.drink * (1.1 * nose + .8 * cheek * (.4 + m2)) + .28 * lid + q.sun * .35 * (.5 * nose + cheek + hot) + (m2 - .5) * (.22 + .3 * q.age) * (1 - .75 * q.even)
    M[o] = q.dark * lid * 1.1 + q.sun * Z.sun[o] + ((m - .5) * (.18 + .30 * q.age * (.4 + q.sun)) + (m2 - .5) * .10 * (1 + q.age)) * (1 - .75 * q.even)
    if (bs && !fine && a > .08 && a < .66 && y > 7.3 && y < 7.6) { const t = (a - bs.x0) / bs.len, v = Math.abs(y - bs.mid(cl(t))) / Math.max(.012, bs.half(cl(t))); M[o] += 1.15 * (bs.deep ?? 1) * ss(-.06, .22, t) * ss(1.10, .90, t) * ss(1.25, .35, v) } // корни бровей
    if (!fine && a > .17 && a < .52 && y > 7.19 && y < 7.45) { const u = off(LIDS[0], a, y), v = off(LIDS[1], a, y), out = .55 + .45 * ss(.24, .40, a); M[o] += q.liner * (1.6 + 6.4 * q.liner * q.liner) * out * Math.exp(-((u / .0088) ** 2)) + q.liner * .7 * out * Math.exp(-((v / .010) ** 2)) + (.16 + 1.1 * q.shade * ss(.24, .42, a)) * G((a - .345) / .15) * G((y - 7.352) / .034) + .5 * q.shade * G((a - .43) / .05) * G((y - 7.275) / .045) }; if (q.crease && a > .19 && a < .51) M[o] += (1.25 + .9 * q.hood) * q.crease * G((y - 7.379 - .008 * q.hood + ((a - .345) / .19) ** 2 * .072) / .0075) * ss(.19, .24, a) * ss(.51 + .07 * q.hood, .45 + .07 * q.hood, a) // кромка век, складка, тени макияжа
    // мелкая сетка кожи: у сухой и старой крупнее
    H[o] += Z.fine[o] * (.5 + q.dry) + Z.dry[o] * q.age * q.dry
  } }
  // сосуды: дерево капилляров на щеках и крыльях носа, вены на висках
  const thread = (x, y, a, l, w, k, up) => { const N = Math.ceil(l / .0045); for (let i = 0; i < N; i++) { a += (r() - .5) * .75; x += Math.cos(a) * .0045; y += Math.sin(a) * .0045; const t = 1 - i / N; if (free(x, y)) at(x, y, w * 3, (o, X, Y, d) => { const v = G(d / w) * k * (.4 + .6 * t); if (up) { H[o] = Math.max(H[o], H[o] + up * G(d / (w * 1.4)) * .22); M[o] += v * .10; B[o] -= v * .16 } else B[o] = Math.max(B[o], v) }); if (r() < .035 && l > .03) thread(x, y, a + (r() < .5 ? .8 : -.8), l * t * .6, w * .8, k * .9, up) } }
  const reds = Math.round(34 * q.drink + 8 * q.age * q.sun); for (let i = 0; i < reds; i++) { const s = r() < .5 ? 1 : -1, c = r() < .45; thread(s * (c ? .10 + .09 * r() : .30 + .24 * r()), c ? 6.90 + .10 * r() : 6.90 + .20 * r(), r() * 6.28, .03 + .05 * r(), .0026, 1.1 + .7 * r()) }
  if (q.veins) for (const s of [1, -1]) { // височная вена: плавная, с одним-двумя отростками
    const x = .535 + .03 * r(), y = 7.40 + .05 * r(), main = curve([[s * x, y], [s * (x + .030 - .02 * r()), y + .10], [s * (x - .015 - .03 * r()), y + .20], [s * (x - .02), y + .31]]), arm = curve([[s * (x + .02), y + .12], [s * (x - .05), y + .17], [s * (x - .13), y + .20 + .05 * r()]])
    for (const [p, k] of [[main, 1], [arm, .6]]) p.forEach(([X0, Y0], i) => { const [X1, Y1] = p[Math.min(p.length - 1, i + 1)], t = Math.sin(Math.PI * (i + .5) / p.length) ** .6 * k * q.veins; for (let u = 0; u < 1; u += .25) at(X0 + (X1 - X0) * u, Y0 + (Y1 - Y0) * u, .034, (o, a, b, d) => { const v = G(d / .011) * t; vein[o] = Math.max(vein[o] || 0, v) }) })
  }
  for (const o in vein) H[o] += vein[o] * .0055, M[o] += vein[o] * .05, B[o] -= vein[o] * .22
  // прыщи, следы от них, родинки, веснушки, старческие пятна
  for (let i = 0, k = Math.round(44 * q.acne); i < k; i++) { const t = r(), [x, y] = place(() => t < .35 ? [(r() - .5) * .8, 7.62 + .28 * r()] : t < .8 ? [(r() < .5 ? 1 : -1) * (.34 + .24 * r()), 6.62 + .46 * r()] : [(r() - .5) * .34, 6.22 + .18 * r()]), R = .008 + .011 * r() ** 2, ripe = r() < .28; at(x, y, R * 4, (o, X, Y, d) => { H[o] += R * .42 * G(d / R); B[o] += 1.5 * G(d / (R * 1.9)); if (ripe) B[o] -= 2.0 * G(d / (R * .55)), M[o] -= .15 * G(d / (R * .5)) }) }
  for (let i = 0, k = Math.round(210 * q.pits); i < k; i++) { const [x, y] = place(() => [(r() < .5 ? 1 : -1) * (.28 + .30 * r()), 6.55 + .52 * r()]), R = .0035 + .0065 * r() ** 1.6, u = .7 + .6 * r(), e = r() * 9; at(x, y, R * 3, (o, X, Y, d0) => { const d = Math.hypot(X, Y * u) * (.8 + .4 * noise(Math.atan2(Y, X) + e, e)); H[o] += -R * .34 * Math.exp(-((d / R) ** 2.4)); B[o] += .10 * G(d / R) }) }
  for (let i = 0, k = Math.round(9 * q.moles * (.5 + r())); i < k; i++) { const [x, y] = place(() => { const p = [(r() - .5) * 1.15, 6.25 + 1.6 * r()], c = Math.abs(p[0]); return fine && (c < .26 && p[1] > 6.70 && p[1] < 7.52 || c < .60 && p[1] > 7.10 && p[1] < 7.55) ? [.345, 7.3] : p }), R = .0045 + .0080 * r() ** 2.4, bump = r() < .4 ? .55 : .10, c = 1.5 + 1.2 * r(), e = r() * 9; at(x, y, R * 3, (o, X, Y, d) => { const v = d / (R * (.85 + .3 * noise(Math.atan2(Y, X) * 1.5 + e, e))); H[o] += R * bump * Math.sqrt(Math.max(0, 1 - v * v)); M[o] += c * ss(1.25, .75, v) }) }
  for (let i = 0, k = Math.round(520 * q.freckles); i < k; i++) { const x = (r() + r() - 1) * .62, y = 7.05 + (r() + r() - 1) * .32, R = .0035 + .0055 * r(), c = .35 + .55 * r(); if (free(x, y)) at(x, y, R * 2.4, (o, X, Y, d) => { M[o] += c * G(d / R) }) }
  for (let i = 0, k = Math.round(20 * q.spots); i < k; i++) { const s = r() < .5 ? 1 : -1, [x, y] = place(() => r() < .5 ? [s * (.36 + .28 * r()), 6.95 + .75 * r()] : [(r() - .5) * .9, 7.7 + .35 * r()]), R = .010 + .024 * r() ** 2, c = .35 + .45 * r(), e = r() * 9; at(x, y, R * 2, (o, X, Y, d) => { const v = d / R + (noise(X / R * 1.6 + e, Y / R * 1.6) - .5) * .9; M[o] += c * ss(1.1, .6, v); H[o] += .0008 * ss(1.1, .7, v) }) }
  if (hurt) scarify(hurt, H, B, M, RW, RH, PX)
  const low = blur(H, 5), wide = blur(H, 9), map = new Float32Array(n * 4); for (let i = 0; i < n; i++) { map[i * 4] = H[i] - low[i]; map[i * 4 + 1] = cl((wide[i] - H[i]) / .010, -.35, 1.3); map[i * 4 + 2] = B[i]; map[i * 4 + 3] = M[i] }
  return { low, map, q, bs, pull: hurt && drag(hurt) }
}
const pick = (A, x, y) => { const u = cl((x + 1) * PX - .5, 0, RW - 1.001), v = cl((8.6 - y) * PX - .5, 0, RH - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, o = j * RW + i; return (A[o] * (1 - f) + A[o + 1] * f) * (1 - g) + (A[o + RW] * (1 - f) + A[o + RW + 1] * f) * g }
/** Масса брови: валик кости идёт под самой бровью, поэтому волос лежит на объёме, а не на плоской коже. massIn — у носа, massOut — у виска, там кожа нависает над уголком глаза */
function ridge(q, bs, a, y, z) {
  if (!bs || y < 7.28 || y > 7.72 || z < .9 || a > .72) return 0
  const t = (a - bs.x0) / bs.len, c = cl(t), v = y - bs.mid(c), end = ss(-.24, .20, t) * ss(1.34, .92, t), k = Math.max(0, q.mass + q.massIn * ss(.42, .0, t) + q.massOut * ss(.48, .9, t))
  return k * (.032 * end * (v > 0 ? G(v / .100) : G(v / .055)) + .007 * ss(.40, .78, t) * ss(1.40, .95, t) * G((v + .055) / .055) + .005 * G((t - .10) / .20) * G((v + .030) / .070)) * ss(.9, 1.15, z)
}
/** Те же сдвиги для точек исходной сетки: на них сидят волоски бровей, иначе валик их накроет */
export function lift(P, N, X, live) {
  const o = P.slice(); for (let i = 0; i < X.length; i += 3) { const x = X[i], y = X[i + 1], z = X[i + 2]; if (y < 7.2 || y > 7.95 || z < .7) continue; const h = pick(live.low, x, y) * ss(.56, .80, z) + ridge(live.q, live.bs, Math.abs(x), y, z) + .004; for (let k = 0; k < 3; k++) o[i + k] += N[i + k] * h } return o
}
/** Обвисание: сдвиг точки исходной головы [наружу по нормали, вниз]. Место задано в трёх измерениях, поэтому видно и в профиль */
function sag(q, x, y, z, s, k) {
  const a = Math.abs(x), g = (cx, cy, cz, rx, ry, rz) => Math.exp(-(((a - cx) / rx) ** 2) - ((y - cy) / ry) ** 2 - ((z - cz) / rz) ** 2); let o = 0, d = 0
  const j = q.jowl * k; o += .085 * j * g(.46, 6.37, .92, .13, .13, .34) - .026 * j * g(.31, 6.29, 1.16, .055, .09, .22); d += .085 * j * g(.45, 6.42, .92, .17, .20, .40) // брыли и впадина перед ними
  o -= .050 * q.socket * g(.175, 7.36, 1.25, .055, .075, .40); o -= .060 * q.thin * g(.50, 6.80, .95, .13, .17, .35); o -= .045 * q.thin * g(.62, 7.50, .75, .12, .18, .40); d += .040 * q.sag * g(.40, 6.86, 1.15, .18, .18, .40)
  if (y < 6.45 && z > .1) { // под челюстью: второй подбородок, дряблая кожа, тяжи и кольца шеи
    const front = ss(.25, .75, z), lowr = ss(6.40, 6.10, y)
    o += .13 * q.fat ** 2 * Math.exp(-((a / .46) ** 4)) * G((y - 6.09) / .20) * front; d += .05 * q.fat ** 2 * G(a / .44) * G((y - 6.10) / .16) * front; const w = q.wattle; o += .125 * w * G(a / .14) * G((y - 6.07) / .19) * front; d += .11 * w * G(a / .20) * G((y - 6.10) / .17) * front
    const band = .115 + .10 * ss(6.05, 5.5, y); o += .040 * w * G((a - band) / .040) * lowr * ss(5.45, 5.85, y) * front * (.7 + .6 * s)
    for (const [cy, t] of [[5.90, 1], [5.70, .8], [5.52, .6]]) { const yy = cy + .035 * Math.cos(a * 5) + (noise(x * 3 + cy, cy * 7) - .5) * .05; o += q.neck * t * (-.020 * G((y - yy) / .020) + .010 * G((y - yy - .055) / .035)) * ss(.0, .3, z) * ss(.70, .40, a) }
  }
  return [o, d]
}
/** Ноздря: вытянутая ямка снизу носа, подъём точки. Те же числа в шейдере кожи (gl.mjs) */
const nostril = (x, y, z) => { const a = Math.abs(x) - .104, b = z - 1.548, u = a * .80 + b * .60, v = -a * .60 + b * .80, d = (u / .028) ** 2 + (v / .058) ** 2 + ((y - 6.858) / .026) ** 2; return .034 * (d > 2 ? 0 : ss(1.5, .3, d)) + .021 * G((v - .042) / .040) * G((u - .026) / .028) * G((y - 6.872) / .030) } // ямка и приподнятый край крыла: без него отверстия спереди не видно
/** Сдвигает точки частой сетки (V по STRIDE 12) и поворачивает нормали ровно на вклад складок: гладкость исходной головы сохраняется. weld — какие точки совпадают поверх шва */
export function bend({ V, idx }, R, seed, { weld, count, seam, inner }, eyes = [], form = null, formK = 1, lids = null) {
  const S = 12, n = V.length / S, r = rnd(seed * 17 + 3), ks = [.85 + .3 * r(), .85 + .3 * r()], P0 = new Float32Array(count * 3), P1 = new Float32Array(count * 3), done = new Uint8Array(count), X = lids && new Float32Array(count * 3), H = lids && new Float32Array(count), on = lids && new Uint8Array(count)
  for (let i = 0; i < n; i++) { const j = weld[i]; if (done[j]) continue; done[j] = 1; const o = i * S, x = V[o + 8], y = V[o + 9], z = V[o + 10], fr = (y > 6.9 ? ss(.56, .80, z) : R.pull ? ss(.72, .92, z + .55 * ss(.54, .64, Math.abs(x))) : ss(.14, .45, z)) * ss(6.0, 6.10, y) * ss(.70, .64, Math.abs(x)), hem = ss(5.36, 5.62, y) * ss(.62, .52, Math.abs(x)) * ss(.12, .24, z); let h = fr ? pick(R.low, x, y) * fr : 0, d = 0; if (y > 5 && z > -.3) { const q = sag(R.q, x, y, z, noise(y * 6, x > 0 ? 3 : 8), ks[x > 0 ? 0 : 1]); const e = y < 6.2 ? hem : ss(.12, .30, z); h += q[0] * e + ridge(R.q, R.bs, Math.abs(x), y, z); d = q[1] * e } if (lids) { X[j * 3] = x; X[j * 3 + 1] = y; X[j * 3 + 2] = z; H[j] = .4 * (fr ? pick(R.low, x, y) * fr : 0); on[j] = inner[i] ? 0 : 1 } for (let k = 0; k < 3; k++) { P0[j * 3 + k] = V[o + k]; P1[j * 3 + k] = V[o + k] + V[o + 3 + k] * h } P1[j * 3 + 1] -= d; if (lids && y > 6.80 && y < 6.92) P1[j * 3 + 1] += 1.4 * R.q.nostril * nostril(x, y, z); if (form) P1[j * 3 + 2] += rise(form, x, y, z) * formK; if (lids && y < 6.55 && y > 6.1 && z > .9 && V[o + 6] > .63 && V[o + 7] > .36 && V[o + 7] < .47) P1[j * 3 + 2] -= .14 * ss(6.55, 6.47, y) } // стенка рта изнутри не должна проткнуть подбородок
  for (const [i, a, b, w] of seam) for (let k = 0; k < 3; k++) P1[i * 3 + k] = P1[a * 3 + k] * w + P1[b * 3 + k] * (1 - w) // на границе с редкой сеткой точки лежат ровно на её ребре, иначе щель
  // веко лежит на глазном яблоке: где кожа ушла внутрь него, она выталкивается наружу
  const laid = lids && lay(X, P1, H, on, lids); if (!lids) for (let i = 0; i < n; i++) { const o = i * S, y = V[o + 9], x = Math.abs(V[o + 8]); if (V[o + 10] < 1.05 || y < 7.10 || y > 7.42 || x < .16 || x > .54) continue; const j = weld[i] * 3; for (const [cx, cy, cz, R0] of eyes) { const a = P1[j] - cx, b = P1[j + 1] - cy, c = P1[j + 2] - cz, l = Math.hypot(a, b, c), m = R0 + .010; if (l < m && c > 0) { P1[j] += a / l * (m - l); P1[j + 1] += b / l * (m - l); P1[j + 2] += c / l * (m - l) } } }
  if (R.pull) { const was = new Uint8Array(count); for (let i = 0; i < n; i++) { const j = weld[i], o = i * S; if (was[j]) continue; was[j] = 1; const m = R.pull(V[o + 8], V[o + 9], V[o + 10]); for (let k = 0; k < 3; k++) P1[j * 3 + k] += m[k] } } // рубец стягивает кожу
  const face = P => { const N = new Float32Array(count * 3); for (let t = 0; t < idx.length; t += 3) { const a = weld[idx[t]] * 3, b = weld[idx[t + 1]] * 3, c = weld[idx[t + 2]] * 3, e0 = P[b] - P[a], e1 = P[b + 1] - P[a + 1], e2 = P[b + 2] - P[a + 2], f0 = P[c] - P[a], f1 = P[c + 1] - P[a + 1], f2 = P[c + 2] - P[a + 2], x = e1 * f2 - e2 * f1, y = e2 * f0 - e0 * f2, z = e0 * f1 - e1 * f0; N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z } for (let i = 0; i < N.length; i += 3) { const l = Math.sqrt(N[i] * N[i] + N[i + 1] * N[i + 1] + N[i + 2] * N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l } return N }
  const N0 = face(P0), N1 = face(P1); for (let i = 0; i < n; i++) { const o = i * S, j = weld[i] * 3; let l = 0; for (let k = 0; k < 3; k++) { V[o + k] = P1[j + k]; const q = laid ? Math.min(1, laid[weld[i]] * 1.5) : 0, v = V[o + 3 + k] = (V[o + 3 + k] + N1[j + k] - N0[j + k]) * (1 - q) + N1[j + k] * q; l += v * v } l = Math.sqrt(l) || 1; for (let k = 0; k < 3; k++) V[o + 3 + k] /= l }
  return { V, idx }
}
/** Глубина лица: сетка сдвигов вперёд-назад на исходной голове (кубические сплайны, тысячные доли). Ширины и высоты держат ползунки, а она — спинку носа, глазницы, скулы и губы. f: { x0, y1, s, w, h, c }, k — сила */
const B3 = t => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6]
function rise(f, x, y, z) {
  const u = (x - f.x0) / f.s - 1, v = (f.y1 - y) / f.s - 1; if (z < .15 || u < 0 || v < 0 || u > f.w - 1 || v > f.h - 1) return 0
  const a = Math.floor(u), b = Math.floor(v), A = B3(u - a), B = B3(v - b); let d = 0; for (let j = 0; j < 4; j++) for (let e = 0; e < 4; e++) if (a + e < f.w && b + j < f.h) d += A[e] * B[j] * f.c[(b + j) * f.w + a + e]
  return d * .001 * ss(.15, .55, z)
}
/** На редкой сетке: по ней садятся глаза, волосы и очки. Кожу двигает bend, уже частую. Возвращает сдвиги */
export function deepen(P, R, f, k = 1, eyes = []) { const o = new Float32Array(P.length), whole = new Map(); for (const E of eyes) { let x = 0; for (const i of E) x += R[i * 3] / E.length; const at = y => [-.09, 0, .09].reduce((s, q) => s + rise(f, x + q, y, 1.3) / 3, 0), d = Math.min(at(7.225), at(7.345), at(7.285)) * k; for (const i of E) whole.set(i * 3, d) } // глаз уходит вглубь целиком, вместе со всем вокруг
  for (let i = 0; i < P.length; i += 3) P[i + 2] += o[i + 2] = whole.get(i) ?? rise(f, R[i], R[i + 1], R[i + 2]) * k; return o }
