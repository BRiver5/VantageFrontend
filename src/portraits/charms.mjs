/** Украшения на шее орков: шнурок с когтями или нитки бус. Ложатся на общую поверхность шеи и груди */
import { rnd, tube } from './grow.mjs'
import { join } from './bits.mjs'
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l) }
/** skin(x, y, z) — расстояние до тела, cover — закрыто ли место одеждой: под глухим воротом украшения не видно, и нитка не рисуется. Возвращает [сетка, цвет, металл?] */
export function charms(kind, skin, cover, seed) {
  const r = rnd(seed * 29 + 5), out = []
  /** Точка на теле: угол от лица и высота; h — над кожей */
  const at = (a, y, h) => { let l = 2; for (let i = 0; i < 50; i++) { const v = skin(Math.sin(a) * l, y, Math.cos(a) * l - .05); if (v < .004) break; l -= v * .7 } l += h; return [Math.sin(a) * l, y, Math.cos(a) * l - .05] }
  const loop = (y0, dip, h) => { const f = a => y0 - dip * Math.cos(a / 2) ** 6, p = Array.from({ length: 61 }, (_, i) => { const a = (i / 60 * 2 - 1) * 2.5; return at(a, f(a), h) }); for (let k = 0; k < 4; k++) for (let i = 1; i < 60; i++) p[i] = p[i].map((v, c) => v * .5 + (p[i - 1][c] + p[i + 1][c]) * .25); return p }
  const bare = p => [-.22, 0, .22].every(a => cover(...on(p, a)) < .06)
  const on = (p, a) => { const t = (a / 2.5 + 1) * 30, i = Math.max(0, Math.min(59, t | 0)), u = t - i; return p[i].map((v, c) => v + (p[i + 1][c] - v) * u) }
  if (kind === 'claws') {
    const p = loop(5.80, .20, .035), claws = [], caps = []; if (!bare(p)) return out; out.push([join([tube(p, () => .020, { nu: 8, n: 120 })]), '#2c1d14'])
    for (const [a, L] of r() < .5 ? [[0, .34], [.30, .22], [-.30, .22]] : [[0, .36], [.36, .30], [-.36, .30]]) { const c = on(p, a), o = unit([c[0], 0, c[2]]), q = [[0, .02], [L * .5, .075], [L, .035]].map(([d, f]) => [c[0] + o[0] * f + a * d * .3, c[1] - d, c[2] + o[2] * f]); claws.push(tube(q, t => .062 * (1 - t ** 1.6) + .004, { n: 26, nu: 14 })); caps.push(tube([[c[0], c[1] + .045, c[2]], [c[0] + o[0] * .02, c[1] - .055, c[2] + o[2] * .02]], () => .068, { n: 6, nu: 14 })) }
    out.push([join(claws), '#c8b48c'], [join(caps), '#6a5136'])
    const b = []; for (let i = 0; i < 16; i++) { const a = .55 + i * .085; for (const s of [1, -1]) { const c = on(p, a * s), e = on(p, a * s + .03); b.push(tube([c.map((v, k) => v * 1.6 - e[k] * .6), e], () => .036 + .010 * r(), { n: 5, nu: 9 })) } } out.push([join(b), ['#5f6a58', '#7a4a34', '#8a8274'][Math.floor(r() * 3)]])
  } else for (const [y, dip, col] of [[5.98, .10, '#6a3526'], [5.90, .16, '#94866a'], [5.80, .22, '#54392a']]) {
    const p = loop(y, dip, .030), b = [], big = []; if (!bare(p)) continue; for (let a = -1.9; a < 1.9; a += .062) { const c = on(p, a), e = on(p, a + .040), R = .020 + .014 * r(), v = tube([c, c.map((q, k) => (q + e[k]) / 2), e], t => R * (.72 + .28 * Math.sin(t * 3.14)), { n: 6, nu: 9 }); (r() < .22 ? big : b).push(v) }
    out.push([tube(p, () => .010, { nu: 6, n: 100 }), '#2c1d14'], [join(b), col], [join(big), '#b9ab8c'])
  }
  return out
}
