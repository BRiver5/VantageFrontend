/** Нос и губы по обводке. Глаз кладёт lid.mjs, а здесь тот же приём для нижней половины лица и бровной кости: у набора точек кожи задано, где им стоять, остальная кожа тянется за ними плавно.
 *  Ползунки дают общий размер, обводка — форму: ширину крыльев, ноздри, изгиб верхней губы, полноту нижней.
 *  d.pins: [[x, y], …] по порядку PINS, сотые доли единицы головы, начало — кожа под носом (BASE), x к левому уху. null на месте x или y — не держать
 *  d.bone — на сколько кость ниже обведённой брови, d.sink — на сколько она уходит вглубь: у женщин бровь лежит почти вровень с веком */
/** Точка исходной кожи: номер вершины или [x, y] спереди. Первые семь пар — нос, правая сторона, потом левая */
const pair = (r, l) => [r, l], mir = p => [[-p[0], p[1]], p]
const BASE = 312
export const NAMES = ['крыло', 'верх крыла', 'низ крыла', 'ноздря внутри', 'ноздря снаружи', 'ноздря верх', 'основание', 'низ кончика', 'уголок', 'верх губы бок', 'пик', 'ложбинка', 'линия бок', 'линия', 'линия середина', 'низ бок', 'низ', 'низ у середины', 'низ середина']
const REST = [
  [.173, 6.894, 1.489], [.158, 6.977, 1.485], [.151, 6.856, 1.523], [.070, 6.861, 1.608], [.138, 6.864, 1.558], [.098, 6.872, 1.601], [0, 6.805, 1.573], [0, 6.881, 1.668],
  [.256, 6.613], [.170, 6.682], [.080, 6.711], [0, 6.682], [.190, 6.607], [.100, 6.606], [0, 6.605], [.205, 6.562], [.150, 6.529], [.080, 6.502], [0, 6.495],
]
/** Порядок чисел в d.pins: у парных сначала правая сторона (x < 0), потом левая */
export const PINS = REST.flatMap(p => p[0] ? [[-p[0], ...p.slice(1)], p] : [p])
/** Кольцо вокруг: здесь кожа стоит на месте */
const HOLD = [[0, 7.10], [.10, 7.10], [.20, 7.08], [.30, 6.98], [.36, 6.86], [.40, 6.72], [.42, 6.58], [.40, 6.44], [.32, 6.33], [.20, 6.27], [0, 6.25], [.12, 6.27]].flatMap(p => p[0] ? mir(p) : [p])
const BROW = [.18, .26, .345, .43, .51], BHOLD = [[0, 7.45], [0, 7.62], [.12, 7.70], [.28, 7.80], [.46, 7.80], [.62, 7.70], [.70, 7.50], [.66, 7.34], [.50, 7.34], [.345, 7.36], [.20, 7.34], [.07, 7.36], [.07, 7.2]].flatMap(p => p[0] ? mir(p) : [p])
/** Решение системы с частичным выбором; b — несколько правых частей подряд */
function solve(A, b, n, m) {
  for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r * n + c]) > Math.abs(A[p * n + c])) p = r; if (p !== c) { for (let k = 0; k < n; k++) [A[c * n + k], A[p * n + k]] = [A[p * n + k], A[c * n + k]]; for (let k = 0; k < m; k++) [b[c * m + k], b[p * m + k]] = [b[p * m + k], b[c * m + k]] }
    for (let r = c + 1; r < n; r++) { const f = A[r * n + c] / A[c * n + c]; if (!f) continue; for (let k = c; k < n; k++) A[r * n + k] -= f * A[c * n + k]; for (let k = 0; k < m; k++) b[r * m + k] -= f * b[c * m + k] } }
  for (let c = n - 1; c >= 0; c--) for (let k = 0; k < m; k++) { let v = b[c * m + k]; for (let r = c + 1; r < n; r++) v -= A[c * n + r] * b[r * m + k]; b[c * m + k] = v / A[c * n + c] }
  return b
}
const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
const seats = new WeakMap()
/** Где на исходной голове сидит точка: треугольник и доли. Берётся передний из всех */
function seat(A, p) {
  let S = seats.get(A); if (!S) seats.set(A, S = new Map()); const key = p.join(); if (S.has(key)) return S.get(key)
  const R = A.pos, idx = A.idx, vi = A.vi; let best = null, far = 1e9
  for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [vi[idx[t]], vi[idx[t + 1]], vi[idx[t + 2]]], ax = R[a * 3], ay = R[a * 3 + 1], bx = R[b * 3], by = R[b * 3 + 1], cx = R[c * 3], cy = R[c * 3 + 1]; if (Math.abs(ax - p[0]) > .12 || Math.abs(ay - p[1]) > .12) continue; const D = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(D) < 1e-10) continue
    const u = ((by - cy) * (p[0] - cx) + (cx - bx) * (p[1] - cy)) / D, v = ((cy - ay) * (p[0] - cx) + (ax - cx) * (p[1] - cy)) / D, w = 1 - u - v; if (u < -.02 || v < -.02 || w < -.02) continue; const z = u * R[a * 3 + 2] + v * R[b * 3 + 2] + w * R[c * 3 + 2], d = p.length > 2 ? Math.abs(z - p[2]) : 9 - z; if (d < far) far = d, best = { t: [a, b, c], w: [u, v, w], z } }
  if (!best) { let q = 0; for (let i = 0; i < R.length; i += 3) { const d = Math.hypot(R[i] - p[0], R[i + 1] - p[1], p.length > 2 ? R[i + 2] - p[2] : 0) - (p.length > 2 ? 0 : R[i + 2] * .05); if (d < far) far = d, q = i / 3 } best = { t: [q, q, q], w: [1, 0, 0], z: R[q * 3 + 2] } }
  S.set(key, best); return best
}
const at = (P, s, k) => s.w.reduce((o, w, i) => o + w * P[s.t[i] * 3 + k], 0)
/** Тянет кожу: пары [место на исходной голове, сдвиг x, сдвиг y], hold — где сдвига нет, box — где вообще двигать */
function pull(P, A, L, hold, on, soft = 1e-4) {
  const all = [...L, ...hold.map(p => [p, 0, 0])].map(([p, dx, dy, dz = 0]) => { const s = seat(A, p); return [p[0], p[1], p[2] ?? s.z, dx, dy, dz] }), n = all.length, M = new Float64Array(n * n), b = new Float64Array(n * 3), R = A.pos
  const phi = (x, y, z) => Math.sqrt(x * x + y * y + z * z * .5 + soft)
  for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) M[i * n + j] = phi(all[i][0] - all[j][0], all[i][1] - all[j][1], all[i][2] - all[j][2]) - (i === j ? .0005 : 0); for (let k = 0; k < 3; k++) b[i * 3 + k] = all[i][3 + k] }
  solve(M, b, n, 3)
  for (let i = 0; i < R.length; i += 3) { const k = on(R[i], R[i + 1], R[i + 2]); if (!k) continue; let x = 0, y = 0, z = 0; for (let j = 0; j < n; j++) { const f = phi(R[i] - all[j][0], R[i + 1] - all[j][1], R[i + 2] - all[j][2]); x += f * b[j * 3]; y += f * b[j * 3 + 1]; z += f * b[j * 3 + 2] } P[i] += x * k; P[i + 1] += y * k; P[i + 2] += z * k }
}
/** Профиль по измерениям мягких тканей (Arnett et al., 1999, 26 женщин и 20 мужчин): насколько точка впереди или позади основания носа, сотые доли головы (1 = 1,17 мм), рядом обычный разброс.
 *  Чего в той таблице нет — переносица, лоб, высота кончика, роговица — поставлено по пропорциям, это не замер */
const NORM = {
  f: { hair: [-15, 3], fore: [-7.4, 2], glab: [-7.3, 2], root: [-11, 1.7], tip: [13.7, 1.2], lift: [9.5, 1.5], ul: [3.2, 1], ll: [1.6, 1.2], b: [-4.5, 1.3], chin: [-2.2, 1.6], eye: [-17, 1.5], rim: [-16, 1.7], cheek: [-18, 2], under: [-12.7, 1.8], ala: [-11, 1], tail: [-23, 2], hump: [-.8, 1], mouth: [-16, 1.3], lip: [-8.6, .9] },
  m: { hair: [-19, 3], fore: [-10.5, 2], glab: [-6.8, 2.1], root: [-11.5, 1.7], tip: [14.9, 1.5], lift: [8.8, 1.5], ul: [2.8, 1.5], ll: [.9, 1.9], b: [-6.1, 1.4], chin: [-3, 1.5], eye: [-19, 1.7], rim: [-19.2, 2.3], cheek: [-21.5, 3], under: [-15.7, 1.6], ala: [-12.8, 1.4], tail: [-22.5, 2], hump: [0, 1], mouth: [-17.5, 1.4], lip: [-9.6, 1] },
}
/** Числа одного человека: { sex, tip: 1, chin: -.5, … } — отличия в долях разброса */
export const profileOf = q => { const N = NORM[q.sex === 'f' ? 'f' : 'm']; return Object.fromEntries(Object.entries(N).map(([k, [m, s]]) => [k, m + s * (q[k] || 0)])) }
/** Плавная кривая через точки [y, z] без перелётов между ними */
function curve(p) {
  p = [...p].sort((a, b) => a[0] - b[0]); const n = p.length, h = [], m = [], t = []; for (let i = 0; i < n - 1; i++) { h[i] = Math.max(1e-6, p[i + 1][0] - p[i][0]); m[i] = (p[i + 1][1] - p[i][1]) / h[i] }
  t[0] = m[0]; t[n - 1] = m[n - 2]; for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : 3 * (h[i - 1] + h[i]) / ((2 * h[i] + h[i - 1]) / m[i - 1] + (h[i] + 2 * h[i - 1]) / m[i])
  return y => { if (y <= p[0][0]) return p[0][1]; if (y >= p[n - 1][0]) return p[n - 1][1]; let i = 0; while (y > p[i + 1][0]) i++; const u = (y - p[i][0]) / h[i], v = 1 - u; return v * v * (1 + 2 * u) * p[i][1] + u * v * v * h[i] * t[i] + u * u * (3 - 2 * u) * p[i + 1][1] - u * u * v * h[i] * t[i + 1] }
}
/** Насколько вширь расходится сдвиг середины: нос узкий, губы и подбородок широкие */
const SPAN = curve([[6.15, .34], [6.33, .34], [6.45, .36], [6.6, .40], [6.72, .34], [6.80, .22], [6.86, .14], [6.93, .13], [7.03, .11], [7.2, .10], [7.34, .13], [7.46, .30], [7.66, .50], [7.9, .60]])
const SIDE = [['rim', .32, 7.16], ['cheek', .50, 7.06], ['under', .30, 7.0], ['ala', .205, 6.85], ['tail', .48, 7.46]]
/** Ставит профиль и середину лица на глубину по числам человека. Спереди этого не видно, поэтому со снимка глубина не берётся */
function side(P, A, q, eyes, Z = P) {
  const R = A.pos, N = profileOf(q), oy = P[BASE * 3 + 1], oz = P[BASE * 3 + 2], M = []
  for (let i = 0; i < R.length; i += 3) { const y = R[i + 1], z = R[i + 2]; if (Math.abs(R[i]) < .004 && y > 6.2 && y < 7.95 && z > (y > 6.5 && y < 7.02 ? 1.53 : 1.36)) M.push([y, (P[i + 1] - oy) * 100, (P[i + 2] - oz) * 100]) }
  if (M.length < 9) return
  const E = eyes.flatMap(e => [...e]); let ez = -9; for (const i of E) ez = Math.max(ez, P[i * 3 + 2]); const de = E.length ? N.eye * .01 - (ez - oz) : 0, ball = E.map(i => P[i * 3 + 2] + de)
  M.sort((a, b) => a[0] - b[0]); const at = y => M.reduce((a, b) => Math.abs(b[0] - y) < Math.abs(a[0] - y) ? b : a), Y = y => at(y)[1], hi = Y(7.34), up = N.lift, line = f => N.root + (N.tip - N.root) * f
  // лоб, переносица, спинка, кончик, основание
  const top = curve([[0, 0], [up * .14, N.tip * .32], [up * .36, N.tip * .66], [up * .56, N.tip * .86], [up * .76, N.tip * .965], [up, N.tip], [up + 2.6, N.tip * .965], [up + 6.5, line(1 - 6.5 / (hi - up)) + .5 + N.hump * .3], [(hi + up) / 2 + 3, line(.5 - 3 / (hi - up)) + N.hump], [hi, N.root], [Math.max(hi + 6, Y(7.466)), N.glab], [Math.max(hi + 22, Y(7.62)), (N.glab * .4 + N.fore * .6)], [Math.max(hi + 34, Y(7.72)), N.fore], [Math.max(hi + 50, Y(7.86)), N.hair]])
  const low = curve([[Y(6.327) - 4, N.chin - .4], [Y(6.327), N.chin], [Y(6.45), N.b], [Y(6.535), N.ll - 1.6]]), lip = curve([[Y(6.68), N.ul - .6], [Y(6.74), .3], [Y(6.79), -.5], [0, 0]])
  const du = N.ul - at(6.68)[2], dl = N.ll - at(6.545)[2]
  const D = M.map(([y, a, z]) => { const lips = dl + (du - dl) * ss(6.545, 6.68, y), t = y >= 6.82 ? top(a) - z : y > 6.70 ? lip(a) - z : y < 6.49 ? y < 6.3 ? N.chin - at(6.327)[2] - 3 * ss(6.29, 6.2, y) : low(a) - z : lips; return [y, t] })
  for (let k = 0; k < 2; k++) D.forEach((v, i) => { if (i && i < D.length - 1 && (v[0] > 7.05 || v[0] > 6.50 && v[0] < 6.80)) v[1] = v[1] * .5 + (D[i - 1][1] + D[i + 1][1]) * .25 }) // без ступенек между соседними точками
  const mid = y => { if (y <= D[0][0]) return D[0][1]; let i = D.length - 1; if (y >= D[i][0]) return D[i][1]; i = 0; while (y > D[i + 1][0]) i++; return D[i][1] + (D[i + 1][1] - D[i][1]) * (y - D[i][0]) / Math.max(1e-6, D[i + 1][0] - D[i][0]) }
  for (let i = 0; i < R.length; i += 3) { const y = R[i + 1], k = ss(.55, 1.05, R[i + 2]) * ss(5.95, 6.22, y) * ss(8.40, 7.92, y); if (k) P[i + 2] += .01 * k * mid(y) * Math.exp(-((R[i] / SPAN(y)) ** 2)) }
  // глазница, скула, щека под зрачком и у крыла: пара сторон сдвигается вместе, перекос лица остаётся
  const L = SIDE.flatMap(([k, x, y]) => { const a = seat(A, [x, y]), b = seat(A, [-x, y]), dz = N[k] * .01 - ((at3(P, a) + at3(P, b)) / 2 - oz); return [[[x, y], 0, 0, dz], [[-x, y], 0, 0, dz]] }); for (const s of [1, -1]) L.push([[.32 * s, 7.30], 0, 0, de])
  // уголок рта и бок губы: рот огибает зубы дугой, а не выступает клювом. Мерка по спокойному лицу, улыбка прибавляется сверху
  for (const [k, x, y] of [['mouth', .256, 6.613], ['lip', .165, 6.606]]) for (const s of [1, -1]) { const w = seat(A, [x * s, y]); L.push([[x * s, y], 0, 0, N[k] * .01 - (at3(Z, w) - Z[BASE * 3 + 2])]) }
  const calm = [6.3, 6.45, 6.6, 6.72, 6.83, 6.93, 7.05, 7.2, 7.34, 7.47, 7.65].map(y => [0, y]).concat([[.13, 6.93], [.20, 7.47], [.34, 7.70], [.40, 6.42], [.72, 7.30], [.72, 6.95], [.62, 6.62]].flatMap(mir))
  pull(P, A, L, calm, (x, y, z) => ss(6.3, 6.5, y) * ss(7.8, 7.55, y) * ss(.80, .66, Math.abs(x)) * ss(.6, 1.0, z), .004)
  E.forEach((i, k) => { P[i * 3 + 2] = ball[k] }) // яблоко твёрдое: сдвигается целиком
}
const at3 = (P, s) => at(P, s, 2)
/** На сколько мимика подняла бровь: обведённая линия брови едет вместе с кожей. P — голова с мимикой, Z — без неё */
export function raise(P, Z, A, trace, eyes) {
  const o = {}; for (const [e, s, k] of [[eyes[0], 1, 'l'], [eyes[1], -1, 'r']]) { const D = BROW.map(bx => { const q = seat(A, [bx * s, 7.452]); return [(at(Z, q, 0) - e[0]) * s * 100, (at(P, q, 1) - at(Z, q, 1)) * 100, (at(P, q, 0) - at(Z, q, 0)) * s * 100] }), f = (x, j) => { if (x <= D[0][0]) return D[0][j]; let i = 0; while (i < D.length - 1 && x > D[i + 1][0]) i++; if (i === D.length - 1) return D[i][j]; return D[i][j] + (D[i + 1][j] - D[i][j]) * (x - D[i][0]) / (D[i + 1][0] - D[i][0]) }; o[k] = trace[k].map(([x, a, b]) => [x + f(x, 2), a + f(x, 1), b + f(x, 1)]) }
  return o
}
/** Щека в три четверти: от скулы к челюсти контур идёт плавно. Сумма честных ползунков (скулы шире, щека худее, рот глубже) вместе даёт вмятину у рта, какой у людей нет.
 *  Берётся выпуклая огибающая контура, и всё, что запало глубже tol, выходит наружу */
const skins = new WeakMap()
function plump(P, A, tol) {
  let K = skins.get(A); if (!K) { K = new Uint8Array(A.pos.length); for (const i of A.idx) K[A.vi[i] * 3] = 1; skins.set(A, K) }
  const R = A.pos, n = 26, y0 = P[BASE * 3 + 1] - .53, h = .032, on = i => K[i] && R[i + 2] > .55 && R[i + 1] > 6.15 && R[i + 1] < 7.25
  for (const s of [1, -1]) for (const a of [.32, .46, .60]) {
    const c = Math.cos(a), q = Math.sin(a), C = Array(n).fill(-9)
    for (let i = 0; i < R.length; i += 3) { if (R[i] * s < (R[i + 1] > 6.74 ? .30 : 0) || !on(i)) continue; const b = (P[i + 1] - y0) / h, v = P[i] * s * c + P[i + 2] * q; for (let j = Math.max(0, Math.ceil(b - 1.1)); j <= Math.min(n - 1, b + 1.1); j++) C[j] = Math.max(C[j], v) }
    const D = C.map((v, j) => { let e = v; for (let l = 0; l < j; l++) for (let r = j + 1; r < n; r++) if (C[l] > -9 && C[r] > -9) e = Math.max(e, C[l] + (C[r] - C[l]) * (j - l) / (r - l)); return v > -9 ? Math.max(0, e - v - tol) : 0 }), F = D.map((_, j) => { let o = 0, w = 0; for (let k = -3; k <= 3; k++) { const g = Math.exp(-k * k / 4); o += g * (D[j + k] ?? 0); w += g } return o / w })
    for (let i = 0; i < R.length; i += 3) { const x = R[i] * s, k = ss(.24, .42, x) * ss(.10, .75, R[i + 2]) * ss(.86, .70, x); if (!k || R[i + 1] < 6.1 || R[i + 1] > 7.3) continue; const b = Math.max(0, Math.min(n - 1.001, (P[i + 1] - y0) / h)), j = Math.floor(b), v = (F[j] + (F[j + 1] - F[j]) * (b - j)) * k; P[i] += v * c * s; P[i + 2] += v * q }
  }
}
/** Укладывает готовую голову P. eyes — середины глазных яблок [левый, правый], под бровь */
export function mold(P, A, d, eyes, keep = []) {
  const still = keep.map(E => [...E].map(i => [i, P[i * 3], P[i * 3 + 1]]))
  if (d.pins) { const Z = d.still || P, ox = Z[BASE * 3], oy = Z[BASE * 3 + 1], L = []; PINS.forEach((p, i) => { const q = d.pins[i]; if (!q) return; const s = seat(A, p), x = at(Z, s, 0), y = at(Z, s, 1); L.push([p, q[0] == null ? 0 : ox + q[0] * .01 - x, q[1] == null ? 0 : oy + q[1] * .01 - y]) }) // d.still — то же лицо без мимики: точки сняты со спокойного, а улыбка прибавляется сверху
    pull(P, A, L, HOLD, (x, y, z) => ss(6.22, 6.32, y) * ss(7.14, 7.06, y) * ss(.46, .38, Math.abs(x)) * ss(1.0, 1.2, z)) }
  const T = d.brows?.trace; if (T && d.bone !== undefined && eyes) { const L = []; for (const [e, s, t] of [[eyes[0], 1, T.l], [eyes[1], -1, T.r]]) for (const bx of BROW) { const p = [bx * s, 7.452], q = seat(A, p), x = at(P, q, 0), y = at(P, q, 1), u = (x - e[0]) * s * 100; let k = 0; while (k < t.length - 2 && u > t[k + 1][0]) k++; const f = Math.max(0, Math.min(1, (u - t[k][0]) / (t[k + 1][0] - t[k][0]))), m = t[k][1] * .65 + t[k][2] * .35, n = t[k + 1][1] * .65 + t[k + 1][2] * .35; L.push([p, 0, e[1] + (m + (n - m) * f - d.bone) * .01 - y, -(d.sink || 0) * .01]) }
    pull(P, A, L, BHOLD, (x, y, z) => ss(7.32, 7.42, y) * ss(7.86, 7.72, y) * ss(.72, .62, Math.abs(x)) * ss(.6, .9, z)) }
  if (d.profile) { side(P, A, d.profile, keep, d.still); if (d.plump != null) plump(P, A, d.plump) }
  // череп: спереди его длину и наклон лба не видно, поэтому у всех была одна и та же голова. Числа — сотые, размах взят с 2524 измеренных черепов (docs/PORTRAITS_FACES.md)
  if (d.skull) { const R = A.pos, g = v => Math.exp(-v * v), { long = 0, slope = 0, ridge = 0, nape = 0, cheek = 0, root = 0 } = d.skull; for (let i = 0; i < R.length; i += 3) { const x = Math.abs(R[i]), y = R[i + 1], z = R[i + 2]; if (y < 6.2) continue
    P[i + 2] += .01 * (-long * ss(.95, -.35, z) * ss(6.3, 7.1, y) - nape * ss(.05, -.40, z) * g((y - 7.25) / .38) * ss(6.3, 6.8, y) - slope * ss(7.50, 8.45, y) * ss(.1, .9, z) + ss(.5, .95, z) * (ridge * g(x / .20) * g((y - 7.47) / .085) + cheek * g((x - .47) / .17) * g((y - 7.04) / .15) + root * g(x / .11) * g((y - 7.30) / .11))) } }
  for (const E of still) for (const [i, x, y] of E) P[i * 3] = x, P[i * 3 + 1] = y // глазные яблоки остаются на месте
  return P
}
