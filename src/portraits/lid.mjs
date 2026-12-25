/** Глаз по схеме «кожа брови давит на веко». Веко само по себе — ровная дуга по глазному яблоку, у неё одна ручка: открытие. Над ним лежит подушка бровной массы;
 *  её нижний край — линия skin. Где край опускается на дугу, он прижимает веко, и получается полка, спуск к виску или прикрытый уголок. Форму век руками не задают.
 *  d.eyes: { l, r } или одно на оба глаза. Размеры в сотых долях единицы головы, x — от середины глазного яблока к виску, y вверх:
 *    I, O — внутренний и внешний уголки · open — открытие · peak — куда сдвинута вершина дуги (1 посередине, больше — к виску) · W — нижнее веко, точки
 *    skin — край бровной кожи, точки от носа к виску · mass — толщина подушки [у носа, посередине, у виска] · fill — полнота под бровью без нависания: место между бровью и складкой светлое · iris — [x, y, радиус] */
import { eyeball } from './geom.mjs'
const S = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }, mix = (a, b, t) => a + (b - a) * t
/** Тоньше этой полоски (сотые) кожа веко не прижимает */
const PRESS = .9
/** Плавная линия через точки, за краями — прямо */
export function curve(p) {
  const n = p.length, m = p.map((_, i) => i && i < n - 1 ? (p[i + 1][1] - p[i - 1][1]) / (p[i + 1][0] - p[i - 1][0]) : i ? (p[i][1] - p[i - 1][1]) / (p[i][0] - p[i - 1][0]) : (p[1][1] - p[0][1]) / (p[1][0] - p[0][0]))
  return x => { if (x <= p[0][0]) return p[0][1] + (x - p[0][0]) * m[0]; if (x >= p[n - 1][0]) return p[n - 1][1] + (x - p[n - 1][0]) * m[n - 1]; let i = 0; while (x > p[i + 1][0]) i++; const h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h, a = t * t, b = a * t; return p[i][1] * (2 * b - 3 * a + 1) + m[i] * h * (b - 2 * a + t) + p[i + 1][1] * (3 * a - 2 * b) + m[i + 1] * h * (b - a) }
}
const smin = (a, b, k) => { const h = Math.max(0, Math.min(1, .5 + .5 * (b - a) / k)); return mix(b, a, h) - k * h * (1 - h) }
// край век и складка исходной сетки: от них отсчитывается, какая точка кожи куда ложится
const RI = .203, RO = .435, UPR = curve([[.203, 7.2745], [.209, 7.281], [.219, 7.295], [.235, 7.310], [.272, 7.324], [.311, 7.332], [.349, 7.332], [.381, 7.325], [.407, 7.316], [.424, 7.309], [.430, 7.301], [.435, 7.287]]), LWR = curve([[.203, 7.2745], [.211, 7.262], [.227, 7.254], [.244, 7.250], [.276, 7.244], [.311, 7.241], [.350, 7.243], [.381, 7.249], [.401, 7.258], [.420, 7.268], [.432, 7.275], [.435, 7.287]]), RIMZ = curve([[.203, 1.367], [.235, 1.385], [.272, 1.396], [.311, 1.397], [.349, 1.389], [.381, 1.376], [.407, 1.360], [.435, 1.339]])
const FOLD = x => 7.386 - ((x - .345) / .19) ** 2 * .072, TOP = 7.485, BOTTOM = 7.120
/** Линии одного глаза на готовой голове. e — шар */
function frame(e, q, side) {
  const [cx, cy, cz] = e.c, r = e.r, k = .01, I = q.I, O = q.O, sk = curve(q.skin), low = curve([I, ...q.W, O]), p = q.peak ?? 1.07, m = q.mass || [.3, .3, .3], fill = q.fill || 0
  const arc = x => { const u = Math.max(0, Math.min(1, (x - I[0]) / (O[0] - I[0]))); return mix(I[1], O[1], u) + q.open * Math.sin(Math.PI * u ** p) ** 1.04 }
  const lid = x => { const n = x < I[0] ? I[1] : x > O[0] ? O[1] : arc(x), v = smin(n, sk(x) - PRESS, .5); return x > I[0] && x < O[0] ? Math.max(v, low(x) + .25) : v }
  // глаз — шар, а к уголкам белок не загибается назад, а уходит полого: там конъюнктива и слёзное мясцо
  const r0 = r * .707, ball = (x, y) => { const d = Math.hypot(x, y); return d < r0 ? Math.sqrt(r * r - d * d) : r0 - (d - r0) * .92 }
  return { side, fill, c: e.c, r, q, lid: x => lid(x / k) * k, low: x => (x < I[0] * k ? lid(x / k) : x > O[0] * k ? lid(x / k) : Math.min(low(x / k), lid(x / k) - .25)) * k, skin: x => Math.max(sk(x / k), lid(x / k) + .35) * k, I: I.map(v => v * k), O: O.map(v => v * k), ball, z: (x, y) => cz + ball(x, y), mass: x => { const u = (x / k - I[0]) / (O[0] - I[0]); return u < .5 ? mix(m[0], m[1], S(0, .5, u)) : mix(m[1], m[2], S(.5, 1, u)) }, at: (x, y, t = 0) => [cx + side * x, cy + y, cz + ball(x, y) + t] }
}
export function frames(P, A, eyes, out = 0) { return ['l', 'r'].map(s => frame(eyeball(P, A['eye_' + s], out), eyes[s] || eyes, s === 'l' ? 1 : -1)) }
/** Белок с уголками вместо голого шара; vR — направление от середины, как у eyeball */
export function globe(F) {
  const nu = 48, nv = 26, V = [], idx = [], R = Math.max(-F.I[0], F.O[0]) + .035, [cx, cy, cz] = F.c, at = (d, a) => { const x = Math.cos(a) * d, y = Math.sin(a) * d; const u = x * F.side; let z = F.ball(x, y) - .9 * Math.max(0, y - F.lid(u) - .012, F.low(u) - .012 - y, F.I[0] - .012 - u, u - F.O[0] - .012); const ex = (x * F.side - F.I[0] - .017) / .015, ey = (y - F.I[1] - .001) / .010; z += .010 * Math.exp(-ex * ex - ey * ey); return [x, y, z] }
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i / nu * 6.28319, d = R * j / nv, p = at(d, a), h = .003, px = at(Math.hypot(p[0] + h, p[1]), Math.atan2(p[1], p[0] + h)), py = at(Math.hypot(p[0], p[1] + h), Math.atan2(p[1] + h, p[0])), n = [-(px[2] - p[2]) / h, -(py[2] - p[2]) / h, 1], l = Math.hypot(...n), q = Math.hypot(...p); V.push(cx + p[0], cy + p[1], cz + p[2], ...n.map(v => v / l), 0, 0, ...p.map(v => v / q), 1); if (j < nv && i < nu) { const o = j * (nu + 1) + i; idx.push(o, o + nu + 1, o + 1, o + 1, o + nu + 1, o + nu + 2) } }
  return { V: new Float32Array(V), idx: new Uint16Array(idx), c: F.c, r: F.r }
}
/** По 8 точек края век от носа к виску: на них ресницы и тени */
export function edges(F) { const n = [.05, .16, .30, .44, .58, .72, .86, .96], X = u => mix(F.I[0], F.O[0], u); return [n.map(u => F.at(X(u), F.lid(X(u)), .010)), n.map(u => F.at(X(u), F.low(X(u)), .008))] }
export const near = (x, y, z) => z > .85 && y > 7.08 && y < 7.52 && Math.abs(x) > .10 && Math.abs(x) < .62
/** Изнанка век больше не нужна: белок закрывает глаз до уголков. Номера треугольников, которые остаются */
export function open(V, idx, inner) { const cut = i => inner[i] && near(V[i * 12 + 8], V[i * 12 + 9], 1), o = []; for (let t = 0; t < idx.length; t += 3) if (!cut(idx[t]) && !cut(idx[t + 1]) && !cut(idx[t + 2])) o.push(idx[t], idx[t + 1], idx[t + 2]); return new idx.constructor(o) }
/** Готовая частая кожа вокруг бровей как [места, нормали, сетка]: брови садятся на неё, а не на редкую исходную */
export function ground({ V, idx }) { const n = V.length / 12, P = new Float32Array(n * 3), N = new Float32Array(n * 3), pos = new Float32Array(n * 3), I = [], ok = i => V[i * 12 + 9] > 7.15 && V[i * 12 + 9] < 8 && V[i * 12 + 10] > .6; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { P[i * 3 + k] = V[i * 12 + k]; N[i * 3 + k] = V[i * 12 + 3 + k]; pos[i * 3 + k] = V[i * 12 + 8 + k] } for (let t = 0; t < idx.length; t += 3) if (ok(idx[t]) && ok(idx[t + 1]) && ok(idx[t + 2])) I.push(idx[t], idx[t + 1], idx[t + 2]); return [P, N, { pos, idx: I, vi: Uint32Array.from({ length: n }, (_, i) => i) }] }
/** Уложить кожу вокруг глаз. X — исходные места (по 3), P — готовые (правятся), H — рельеф по нормали, on — какие точки трогать. Возвращает, насколько каждая точка уложена */
export function lay(X, P, H, on, Fs) {
  const n = X.length / 3, w = new Float32Array(n)
  for (const F of Fs) {
    const s = F.side, L = []; for (let i = 0; i < n; i++) if (on[i] && X[i * 3] * s > .06 && near(X[i * 3], X[i * 3 + 1], X[i * 3 + 2])) L.push(i)
    // где сейчас стоят бровь и щека: к ним кожа приходит сверху и снизу
    const line = (y0, dy) => { const T = Array.from({ length: 29 }, (_, k) => { const x = .08 + k * .02; let a = 0, b = 0, c = 0, e = 1e-9; for (const i of L) { const g = Math.exp(-(((X[i * 3] * s - x) / .022) ** 2) - ((X[i * 3 + 1] - y0) / dy) ** 2); e += g; a += g * ((P[i * 3] - F.c[0]) * s - X[i * 3] * s); b += g * (P[i * 3 + 1] - X[i * 3 + 1]); c += g * P[i * 3 + 2] } return [x + a / e, y0 + b / e, c / e] }); return x => { const t = Math.max(0, Math.min(27.999, (x - .08) / .02)), k = t | 0; return T[k].map((v, j) => mix(v, T[k + 1][j], t - k)) } }
    const top = line(TOP, .014), bot = line(BOTTOM, .016), [ix] = F.I, [ox] = F.O
    // по ширине: внутри глаза — по уголкам, снаружи сдвиг сходит на нет
    const mid = x => { const a = top(x)[0], b = bot(x)[0]; return (a + b) / 2 }, di = ix - mid(RI), dq = ox - mid(RO), wide = x => x < RI ? mid(x) + di * S(.085, RI, x) : x > RO ? mid(x) + dq * S(.60, RO, x) : mix(ix, ox, (x - RI) / (RO - RI))
    for (const i of L) {
      const x = X[i * 3] * s, y = X[i * 3 + 1], z = X[i * 3 + 2], k = S(.105, .185, x) * S(.605, .49, x) * S(7.09, 7.17, y) * S(TOP + .006, TOP - .035, y); if (!k) continue
      const u = wide(x), cu = Math.max(RI, Math.min(RO, x)), hi = UPR(cu), lo = LWR(cu), up = y >= (hi + lo) / 2, rim = Math.max(0, Math.min(1, (z - RIMZ(cu)) / .017)); let X1 = u, Y1, Z1
      if (up) {
        const f = FOLD(x), a = F.lid(u), b = F.skin(u), m = F.mass(u), T = top(x)
        if (y < f - .003) { const v = Math.max(0, (y - hi) / (f - hi)); Y1 = mix(a, b + .006, v); Z1 = F.z(u, Y1) + mix(.002 + .010 * rim, .013, S(0, .18, v)) - .010 * S(.72, 1, v) } // само веко, верх уходит под складку
        else { const v = Math.min(1, Math.max(0, (y - f) / (TOP - f))), e = .014 + .022 * m + .030 * F.fill; X1 = mix(u, T[0], v * v); Y1 = mix(b, T[1] - F.c[1], v); const z0 = F.z(u, b) + .012; Z1 = mix(z0 + e * Math.sqrt(S(0, .11, v)), T[2], S(0, 1, v) * .45 + v * .55) + (.018 + .056 * m) * Math.sin(Math.PI * v ** .85) * (1 - .35 * v) + .030 * F.fill * Math.sin(Math.PI * v ** .6) } // подушка: от края кожи до брови
      } else { const v = Math.min(1, Math.max(0, (lo - y) / (lo - BOTTOM))), B = bot(x), a = F.low(u); X1 = mix(u, B[0], v * v); Y1 = mix(a, B[1] - F.c[1], v); Z1 = mix(F.z(u, a) + .002 + .008 * rim + .006 * S(0, .12, v), B[2], S(0, 1, v) * .5 + v * .5) + .012 * Math.sin(Math.PI * Math.min(1, v * 2.2)) * (v < .4545 ? 1 : 0) }
      w[i] = k; const Q = [F.c[0] + s * X1, F.c[1] + Y1, Z1 + H[i]]; for (let j = 0; j < 3; j++) P[i * 3 + j] = mix(P[i * 3 + j], Q[j], k)
    }
  }
  return w
}
