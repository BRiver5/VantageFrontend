/** Верхние зубы: каждый — своя выпуклая пластинка на дуге, над ними десна зубчиками. Нижний ряд при улыбке не виден.
 *  Вершина: vUV — [поперёк зуба −1..1, вдоль 0 у десны .. 1 край], «исходное место» — [место на дуге, −1 у десны, 0] */
import { rnd } from './grow.mjs'
import { STRIDE } from './geom.mjs'
/** [ширина, высота] от середины: резцы, клык, премоляры, моляры */
const SET = [[.088, .108], [.068, .094], [.076, .106], [.070, .088], [.068, .080], [.090, .072], [.090, .066]]
const A = .315, B = .44 // полуоси дуги
/** at — [высота десны, перед дуги]; gap — щель между резцами, crook — неровность, size — размер, wide — растянуть дугу вслед за улыбкой, tall — высота, fang — длинные клыки */
export function teeth(at, seed, { gap = 0, crook = .3, size = 1, wide = 1, fang = 0, tall = 1 } = {}) {
  const r = rnd(seed * 91 + 3), V = [], I = [], a = A * wide, arc = th => [a * Math.sin(th), B * (Math.cos(th) - 1)], n = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l] }
  const grid = (nu, nv, f) => {
    const P = [], v0 = V.length / STRIDE; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu * 2 - 1, j / nv))
    const id = (i, j) => P[Math.max(0, Math.min(nv, j)) * (nu + 1) + Math.max(0, Math.min(nu, i))].p
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = P[j * (nu + 1) + i], x = id(i + 1, j).map((v, k) => v - id(i - 1, j)[k]), y = id(i, j - 1).map((v, k) => v - id(i, j + 1)[k]); V.push(...q.p, ...n(x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]), i / nu * 2 - 1, j / nv, ...q.r, 1); if (i < nu && j < nv) { const b = v0 + j * (nu + 1) + i; I.push(b, b + nu + 1, b + 1, b + 1, b + nu + 1, b + nu + 2) } }
  }
  const necks = []
  for (const s of [1, -1]) {
    let th = gap * .06
    SET.forEach(([w0, h0], k) => {
      const w = w0 * size * (1 + (r() - .5) * .10 * crook), h = h0 * size * tall * (1 + (r() - .5) * .16 * crook) * (k === 2 ? 1 + fang : 1), sp = Math.hypot(a * Math.cos(th + .1), B * Math.sin(th + .1)), d = w / sp, c = th + d / 2, turn = (r() - .5) * .22 * crook, push = (r() - .5) * .014 * crook, drop = (k === 1 ? .010 : k > 2 ? .006 * (k - 2) : 0) * size; th += d * .985
      const [cx, cz] = arc(c), T = n(a * Math.cos(c), 0, -B * Math.sin(c)), ct = Math.cos(turn), st = Math.sin(turn), X = [T[0] * ct + T[2] * st, 0, T[2] * ct - T[0] * st], N = [-X[2], 0, X[0]]
      necks.push([s * c, d / 2])
      grid(8, 9, (u, v) => {
        const taper = (k === 2 && fang ? 1 - .8 * fang * Math.max(0, v - .55) : 1) * (.90 + .10 * Math.sin(Math.min(1, v * 1.35) * 1.57)) * (1 - .10 * Math.max(0, v - .88) / .12), round = Math.sqrt(Math.max(0, 1 - (Math.abs(u) ** 5))), top = .22 * u * u * (1 - v), tip = k === 2 ? .20 * Math.abs(u) ** 1.2 : .05 * Math.abs(u) ** 3, y = v * (1 - tip * v) + top * .6
        const e = u * w / 2 * taper * .985, out = .030 * size * (1 - .75 * u * u) * round * (1 - .55 * (v - .30) ** 2) - .012 * v * v + push - .020 * (Math.abs(u) > .98 ? 1 : 0)
        return { p: [s * (cx + X[0] * e + N[0] * out), at[0] - drop * .4 - y * h, at[1] + cz + X[2] * e + N[2] * out], r: [c, 1, k] }
      })
    })
  }
  // десна: полоса с зубчиками между шейками
  const end = 1.25; grid(96, 5, (u, v) => { const th = u * end; let k = 1; for (const [c, d] of necks) { const q = Math.abs(th - c) / d; if (q < 1) k = Math.min(k, q * q) } const [x, z] = arc(Math.abs(th)), fall = .006 + .030 * k, y = .085 * (1 - v) - (fall - .012) * v; return { p: [Math.sign(th) * x * 1.0, at[0] + y, at[1] + z + .010 + .022 * Math.sin(Math.min(1, v * 1.2) * 2.6)], r: [Math.abs(th), -1, 0] } })
  // половины с обратной стороны вывернуты: рисуются обе стороны, а нормаль всегда наружу
  for (let i = 0; i < V.length; i += STRIDE) { const c = Math.abs(V[i + 8]), nx = Math.sign(V[i] || 1) * Math.sin(c), nz = Math.cos(c); if (V[i + 3] * nx + V[i + 5] * nz < 0) for (let k = 3; k < 6; k++) V[i + k] *= -1 }
  return { V: new Float32Array(V), idx: new Uint16Array(I) }
}
