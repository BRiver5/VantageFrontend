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
function pull(P, A, L, hold, on) {
  const all = [...L, ...hold.map(p => [p, 0, 0])].map(([p, dx, dy, dz = 0]) => { const s = seat(A, p); return [p[0], p[1], p[2] ?? s.z, dx, dy, dz] }), n = all.length, M = new Float64Array(n * n), b = new Float64Array(n * 3), R = A.pos
  const phi = (x, y, z) => Math.sqrt(x * x + y * y + z * z * .5 + 1e-4)
  for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) M[i * n + j] = phi(all[i][0] - all[j][0], all[i][1] - all[j][1], all[i][2] - all[j][2]) - (i === j ? .0005 : 0); for (let k = 0; k < 3; k++) b[i * 3 + k] = all[i][3 + k] }
  solve(M, b, n, 3)
  for (let i = 0; i < R.length; i += 3) { const k = on(R[i], R[i + 1], R[i + 2]); if (!k) continue; let x = 0, y = 0, z = 0; for (let j = 0; j < n; j++) { const f = phi(R[i] - all[j][0], R[i + 1] - all[j][1], R[i + 2] - all[j][2]); x += f * b[j * 3]; y += f * b[j * 3 + 1]; z += f * b[j * 3 + 2] } P[i] += x * k; P[i + 1] += y * k; P[i + 2] += z * k }
}
/** Укладывает готовую голову P. eyes — середины глазных яблок [левый, правый], под бровь */
export function mold(P, A, d, eyes, keep = []) {
  const still = keep.map(E => [...E].map(i => [i, P[i * 3], P[i * 3 + 1]]))
  if (d.pins) { const ox = P[BASE * 3], oy = P[BASE * 3 + 1], L = []; PINS.forEach((p, i) => { const q = d.pins[i]; if (!q) return; const s = seat(A, p), x = at(P, s, 0), y = at(P, s, 1); L.push([p, q[0] == null ? 0 : ox + q[0] * .01 - x, q[1] == null ? 0 : oy + q[1] * .01 - y]) })
    pull(P, A, L, HOLD, (x, y, z) => ss(6.22, 6.32, y) * ss(7.14, 7.06, y) * ss(.46, .38, Math.abs(x)) * ss(1.0, 1.2, z)) }
  const T = d.brows?.trace; if (T && d.bone !== undefined && eyes) { const L = []; for (const [e, s, t] of [[eyes[0], 1, T.l], [eyes[1], -1, T.r]]) for (const bx of BROW) { const p = [bx * s, 7.452], q = seat(A, p), x = at(P, q, 0), y = at(P, q, 1), u = (x - e[0]) * s * 100; let k = 0; while (k < t.length - 2 && u > t[k + 1][0]) k++; const f = Math.max(0, Math.min(1, (u - t[k][0]) / (t[k + 1][0] - t[k][0]))), m = t[k][1] * .65 + t[k][2] * .35, n = t[k + 1][1] * .65 + t[k + 1][2] * .35; L.push([p, 0, e[1] + (m + (n - m) * f - d.bone) * .01 - y, -(d.sink || 0) * .01]) }
    pull(P, A, L, BHOLD, (x, y, z) => ss(7.32, 7.42, y) * ss(7.86, 7.72, y) * ss(.72, .62, Math.abs(x)) * ss(.6, .9, z)) }
  // профиль: исходная сетка вся уходит вперёд ко рту, а подбородок отстаёт. С одного снимка спереди этого не видно, поэтому задаётся по анатомии: [кончик носа, рот, подбородок, спинка носа], сотые вперёд
  if (d.profile) { const R = A.pos, g = v => Math.exp(-v * v), [n, m, c, b = 0] = d.profile; for (let i = 0; i < R.length; i += 3) { const x = R[i], y = R[i + 1], z = R[i + 2], k = ss(.55, 1.05, z); if (k && y > 5.9 && y < 7.4) P[i + 2] += .01 * k * (b * g(x / .12) * g((y - 7.14) / .11) + n * g(x / .13) * g((y - 6.93) / .10) + m * g(x / .34) * g((y - 6.72) / .19) + c * g(x / .30) * g((y - 6.28) / .17)) } }
  // череп: спереди его длину и наклон лба не видно, поэтому у всех была одна и та же голова. Числа — сотые, размах взят с 2524 измеренных черепов (docs/PORTRAITS_FACES.md)
  if (d.skull) { const R = A.pos, g = v => Math.exp(-v * v), { long = 0, slope = 0, ridge = 0, nape = 0, cheek = 0, root = 0 } = d.skull; for (let i = 0; i < R.length; i += 3) { const x = Math.abs(R[i]), y = R[i + 1], z = R[i + 2]; if (y < 6.2) continue
    P[i + 2] += .01 * (-long * ss(.95, -.35, z) * ss(6.3, 7.1, y) - nape * ss(.05, -.40, z) * g((y - 7.25) / .38) * ss(6.3, 6.8, y) - slope * ss(7.50, 8.45, y) * ss(.1, .9, z) + ss(.5, .95, z) * (ridge * g(x / .20) * g((y - 7.47) / .085) + cheek * g((x - .47) / .17) * g((y - 7.04) / .15) + root * g(x / .11) * g((y - 7.30) / .11))) } }
  for (const E of still) for (const [i, x, y] of E) P[i * 3] = x, P[i * 3 + 1] = y // глазные яблоки остаются на месте
  return P
}
