/** Крупные локоны поверх общей массы: каждый — цельная заострённая форма с загнутым концом.
 *  Их немного, поэтому причёска читается блоком; прядки на локоне рисует шейдер (вид 7).
 *  Вершина: vUV = [номер локона + поперёк 0..1, вдоль 0..1], T — вдоль локона */
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = v => Math.sqrt(dot(v, v)), nrm = v => { const l = len(v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Поворот v вокруг единичной оси k */
const spin = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), d = dot(k, v) * (1 - c), x = cross(k, v); return [0, 1, 2].map(i => v[i] * c + x[i] * s + k[i] * d) }

/** Загнуть конец: flip — наружу (+) или внутрь (−), hook — вбок, в радианах на самом кончике; from — с какого места */
export function bend(pts, nor, { flip = 0, hook = 0, from = .55 } = {}) {
  const n = pts.length - 1, i0 = Math.max(1, Math.round(n * from)), P = pts.slice(0, i0 + 1), N = nor.slice(0, i0 + 1); let a0 = 0, b0 = 0
  for (let i = i0; i < n; i++) {
    const k = ((i - i0 + 1) / (n - i0)) ** 1.3, a = flip * k, b = hook * k, e = add(pts[i + 1], pts[i], -1), l = len(e); let d = nrm(e), m = nrm(add(nor[i + 1], d, -dot(nor[i + 1], d)))
    const X = cross(m, d); d = spin(d, X, -a); m = spin(m, X, -a); d = spin(d, m, b); P.push(add(P[i], d, l)); N.push(m); a0 = a; b0 = b
  }
  return [P, N, a0, b0]
}
const F = [[-1, 0], [-.72, .62], [-.28, .96], [.28, .96], [.72, .62], [1, 0], [.45, -.30], [-.45, -.30]]
/** L — локоны {pts, nor, W, body — высота в долях ширины, ao(t), tone} */
export function tress(L) {
  const V = [], T = [], I = [], m = F.length
  L.forEach((g, id) => {
    const seg = g.seg || 20
    const n0 = g.pts.length - 1, at = (A, t) => { const q = t * n0, i = Math.min(n0 - 1, q | 0), u = q - i, a = A[Math.max(0, i - 1)], b = A[i], c = A[i + 1], d = A[Math.min(n0, i + 2)]; return [0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u)) }
    const o = V.length / 12, long = g.rope ? g.pts.reduce((s, p, i) => i ? s + len(add(p, g.pts[i - 1], -1)) : 0, 0) / g.W : 0, w = t => g.W / 2 * (g.rope || g.tip >= 1 ? (1 - .25 * t) * ((g.root ?? 1) + (1 - (g.root ?? 1)) * ss(0, .15, t)) : ((g.root ?? .35) + (1 - (g.root ?? .35)) * ss(0, .28, t)) * Math.max(.015, 1 - ss(g.tip ?? .45, 1.02, t) ** 1.15)), h = g.body ?? .30
    for (let j = 0; j <= seg; j++) {
      const t = j / seg, p = at(g.pts, t), d = nrm(add(at(g.pts, Math.min(1, t + .02)), at(g.pts, Math.max(0, t - .02)), -1)), q = at(g.nor, t), N = nrm(add(q, d, -dot(q, d))), X = cross(d, N), k = w(t), hh = k * 2 * h, ao = g.ao ? g.ao(t) : 1
      for (const [x, y] of F) { const nn = nrm(add(X.map(v => v * x * (y > 0 ? h * 2.2 : .3)), N, y > 0 ? y + .15 : y === 0 ? .1 : -1)); V.push(...add(add(p, X, x * k), N, y * hh), ...nn, id * 2 + (y >= 0 ? (x + 1) / 2 : .5), t, long, g.blend || 0, 0, ao * (y < 0 ? .35 : 1)); T.push(...d) }
      if (j < seg) for (let i = 0; i < m; i++) { const a = o + j * m + i, b = o + j * m + (i + 1) % m; I.push(a, b, a + m, b, b + m, a + m) }
    }
  })
  return { V: new Float32Array(V), T: new Float32Array(T), idx: V.length / 12 > 65000 ? new Uint32Array(I) : new Uint16Array(I) }
}
