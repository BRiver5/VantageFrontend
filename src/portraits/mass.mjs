/** Волосы единой массой. Пряди из locks.mjs здесь — только направляющие: каждая заполняет собой объём, соседние сплавляются,
 *  и по общему объёму натягивается одна поверхность. Крупные волны и концы дают форму, мелкие волоски рисует шейдер вдоль роста.
 *  Вершина: vUV = [насколько глубоко от края роста 0..1, вдоль пряди 0..1]; T — направление роста */
import { STRIDE } from './geom.mjs'

/** G — пряди {pts, nor, W, tip, body, ao, edge(t), far — докуда прядь доросла: 1 — до среза}; cell — шаг сетки; soft — насколько мягко сплавляются соседи; min — наименьшая полуширина */
export function mass(G, { cell = .040, soft = .011, min = .055, thick = .045, blur = 1, calm = blur * 8 } = {}) {
  const lo = [9, 9, 9], hi = [-9, -9, -9], pad = .22
  for (const g of G) for (const p of g.pts) for (let k = 0; k < 3; k++) { if (p[k] < lo[k]) lo[k] = p[k]; if (p[k] > hi[k]) hi[k] = p[k] }
  for (let k = 0; k < 3; k++) lo[k] -= pad, hi[k] += pad
  const [nx, ny, nz] = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / cell) + 1), sy = nx, sz = nx * ny, n = sz * nz
  const F = new Float32Array(n), Q = Array.from({ length: 6 }, () => new Float32Array(n)), [TX, TY, TZ, E, V, O] = Q
  for (const g of G) {
    const P = g.pts, m = P.length - 1; let L = 0; for (let i = 1; i <= m; i++) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2])
    const far = g.far ?? 1, K = Math.max(2, Math.ceil(L / (cell * 1.25))), half = L / K / 2
    for (let s = 0; s <= K; s++) {
      const t = s / K, q = t * m, i = Math.min(m - 1, q | 0), u = q - i, a = P[i], b = P[i + 1], na = g.nor[i], nb = g.nor[i + 1], e = g.edge ? g.edge(t) : 1
      const cx = a[0] + (b[0] - a[0]) * u, cy = a[1] + (b[1] - a[1]) * u, cz = a[2] + (b[2] - a[2]) * u
      const p0 = P[Math.max(0, i - (u < .5 ? 1 : 0))], p1 = P[Math.min(m, i + (u < .5 ? 1 : 2))]; let tx = p1[0] - p0[0], ty = p1[1] - p0[1], tz = p1[2] - p0[2], l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l
      let x = na[0] + (nb[0] - na[0]) * u, y = na[1] + (nb[1] - na[1]) * u, z = na[2] + (nb[2] - na[2]) * u; const d = x * tx + y * ty + z * tz; x -= d * tx; y -= d * ty; z -= d * tz; l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l
      const sx = ty * z - tz * y, syy = tz * x - tx * z, szz = tx * y - ty * x, k = Math.max(0, (t - g.tip) / (1.02 - g.tip)), taper = g.tip >= 1 ? 1 : Math.sqrt(Math.max(.02, 1 - k * k)), open = .6 + .4 * Math.min(1, t * 5)
      const w = Math.max(min * (taper < 1 ? .2 + .8 * taper : 1), g.W / 2 * open * taper) * (.55 + .45 * e), th = Math.max(thick * (.25 + .75 * taper), g.W * (g.body ?? .34) * taper * .8) * (.26 + .74 * e), small = Math.min(w, th), R = w + 3 * soft, tone = g.ao(t)
      const i0 = Math.max(0, Math.ceil((cx - R - lo[0]) / cell)), i1 = Math.min(nx - 1, Math.floor((cx + R - lo[0]) / cell)), j0 = Math.max(0, Math.ceil((cy - R - lo[1]) / cell)), j1 = Math.min(ny - 1, Math.floor((cy + R - lo[1]) / cell)), k0 = Math.max(0, Math.ceil((cz - R - lo[2]) / cell)), k1 = Math.min(nz - 1, Math.floor((cz + R - lo[2]) / cell)), rmax = 1 + 3 * soft / small, r2 = rmax * rmax
      for (let kz = k0; kz <= k1; kz++) for (let jy = j0; jy <= j1; jy++) {
        const dy = lo[1] + jy * cell - cy, dz = lo[2] + kz * cell - cz; let o = kz * sz + jy * sy + i0
        for (let ix = i0; ix <= i1; ix++, o++) {
          const dx = lo[0] + ix * cell - cx, B = (dx * x + dy * y + dz * z) / th, b2 = B * B; if (b2 > r2) continue
          const A = (dx * sx + dy * syy + dz * szz) / w; let C = Math.abs(dx * tx + dy * ty + dz * tz) - half; C = C > 0 ? C / small : 0; const rr = A * A + b2 + C * C; if (rr > r2 || F[o] > 2000) continue // глубоко внутри уже всё заполнено
          const f = Math.exp((1 - Math.sqrt(rr)) * small / soft); F[o] += f; TX[o] += f * tx; TY[o] += f * ty; TZ[o] += f * tz; E[o] += f * e; V[o] += f * t * far; O[o] += f * tone
        }
      }
    }
  }
  // поле: ноль на поверхности, внутри больше нуля
  for (let i = 0; i < n; i++) { const f = F[i]; if (f > 1e-4) { const k = 1 / f; for (const q of Q) q[i] *= k; F[i] = Math.min(.12, soft * Math.log(f)) } else F[i] = -4 * soft }
  // лёгкое размытие убирает ступеньки сетки и чешую от отдельных прядей
  if (blur) for (const [d, m, a, b] of [[1, nx, sy, sz], [sy, ny, 1, sz], [sz, nz, 1, sy]]) { const ma = a === 1 ? nx : ny, mb = b === sy ? ny : nz; for (let j = 0; j < mb; j++) for (let i = 0; i < ma; i++) { let o = j * b + i * a, p = F[o]; for (let k = 1; k < m - 1; k++) { o += d; const c = F[o]; F[o] = p * .25 + c * .5 + F[o + d] * .25; p = c } } }
  const at = (B, x, y, z) => { x = Math.max(0, Math.min(nx - 1.001, x)); y = Math.max(0, Math.min(ny - 1.001, y)); z = Math.max(0, Math.min(nz - 1.001, z)); const i = x | 0, j = y | 0, k = z | 0, u = x - i, v = y - j, w = z - k, o = k * sz + j * sy + i, m = q => (B[q] * (1 - u) + B[q + 1] * u) * (1 - v) + (B[q + sy] * (1 - u) + B[q + sy + 1] * u) * v; return m(o) * (1 - w) + m(o + sz) * w }
  // по одной вершине на клетку, через которую проходит поверхность
  const id = new Int32Array(n).fill(-1), W = [], TT = [], I = [], C8 = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1], EG = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  let cnt = 0
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = k * sz + j * sy + i; let m = 0; for (let c = 0; c < 8; c++) if (F[o + C8[c]] > 0) m |= 1 << c; if (!m || m === 255) continue
    let x = 0, y = 0, z = 0, c = 0; for (const [a, b] of EG) if ((m >> a & 1) !== (m >> b & 1)) { const fa = F[o + C8[a]], fb = F[o + C8[b]], t = fa / (fa - fb); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; c++ }
    x = i + x / c; y = j + y / c; z = k + z / c; id[o] = cnt++
    let gx = at(F, x - .8, y, z) - at(F, x + .8, y, z), gy = at(F, x, y - .8, z) - at(F, x, y + .8, z), gz = at(F, x, y, z - .8) - at(F, x, y, z + .8), l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l
    // ямки между прядями темнее: смотрим, много ли волос над поверхностью; атрибуты берутся чуть изнутри, где их задают сами пряди
    const over = (d, r) => Math.max(0, at(F, x + gx * d, y + gy * d, z + gz * d) / r + 1), ao = Math.max(.25, 1 - .60 * over(1.8, 4 * soft) - .40 * over(4.2, 4 * soft)), X = x - gx * .5, Y = y - gy * .5, Z = z - gz * .5
    const tx = at(TX, X, Y, Z), ty = at(TY, X, Y, Z), tz = at(TZ, X, Y, Z), q = Math.hypot(tx, ty, tz) || 1
    W.push(lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell, gx, gy, gz, at(E, X, Y, Z), at(V, X, Y, Z), 0, 0, 0, ao * (.5 + .5 * at(O, X, Y, Z))); TT.push(tx / q, ty / q, tz / q)
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c) }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = k * sz + j * sy + i, s = F[o] > 0; if (s !== F[o + 1] > 0) quad(id[o - sy - sz], id[o - sz], id[o], id[o - sy], s); if (s !== F[o + sy] > 0) quad(id[o - 1 - sz], id[o - 1], id[o], id[o - sz], s); if (s !== F[o + sz] > 0) quad(id[o - 1 - sy], id[o - sy], id[o], id[o - 1], s) }
  // оторванные комочки не нужны: остаются только крупные куски
  const up = Int32Array.from({ length: cnt }, (_, i) => i), top = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }, size = new Int32Array(cnt); for (let i = 0; i < I.length; i += 3) { const a = top(I[i]); up[top(I[i + 1])] = a; up[top(I[i + 2])] = a } for (let i = 0; i < cnt; i++) size[top(i)]++
  let big = 0; for (const s of size) big = Math.max(big, s); const keep = []; for (let i = 0; i < I.length; i += 3) if (size[top(I[i])] > Math.min(900, big * .5)) keep.push(I[i], I[i + 1], I[i + 2]); I.length = 0; for (const i of keep) I.push(i)
  // соседние вершины договариваются: направление, глубина и тон меняются плавно, а тонкий край ложится ровной линией
  for (let n = calm; n--;) {
    const A = new Float32Array(cnt * 8); for (let i = 0; i < I.length; i += 3) for (let e = 0; e < 3; e++) { const a = I[i + e], b = I[i + (e + 1) % 3], o = a * 8, q = b * STRIDE; A[o] += TT[b * 3]; A[o + 1] += TT[b * 3 + 1]; A[o + 2] += TT[b * 3 + 2]; A[o + 3] += W[q + 7]; A[o + 4] += W[q]; A[o + 5] += W[q + 1]; A[o + 6] += W[q + 2]; A[o + 7]++ }
    for (let i = 0; i < cnt; i++) { const o = i * 8, c = A[o + 7]; if (!c) continue; const q = i * STRIDE, k = .5 * Math.max(0, 1 - W[q + 6] * 1.2); for (let j = 0; j < 3; j++) { TT[i * 3 + j] = TT[i * 3 + j] * .4 + A[o + j] / c * .6; W[q + j] += (A[o + 4 + j] / c - W[q + j]) * k } W[q + 7] = W[q + 7] * .4 + A[o + 3] / c * .6 }
  }
  return { V: new Float32Array(W), T: new Float32Array(TT), idx: cnt > 65000 ? new Uint32Array(I) : new Uint16Array(I) }
}
