/** Гоблин и полуорк: человекоподобные лица, перелепленные по опорным точкам. Звериные черепа — в creatures.mjs. Здесь же общие детали: уши-чаши, зубы, гребни, панцирь.
    Опорные точки — в координатах исходной головы, значения в народах — сдвиги, те же ползунки */
import { STRIDE } from './geom.mjs'
import { rnd, ribbon, tube, ss } from './grow.mjs'
const LM = {
  crown: [0, 8.49, .5], fore: [0, 8.01, 1.39], brow: [0, 7.56, 1.53], nas: [0, 7.32, 1.51], bridge: [0, 7.13, 1.57], tip: [0, 6.94, 1.68], subn: [0, 6.80, 1.56], lipU: [0, 6.67, 1.6], mouth: [0, 6.60, 1.53], lipL: [0, 6.54, 1.56], sulc: [0, 6.43, 1.49], chin: [0, 6.27, 1.48], chinB: [0, 6.16, 1.25], throat: [0, 6.17, .95],
  alar: [.15, 6.90, 1.52], corner: [.30, 6.61, 1.30], padU: [.16, 6.68, 1.54], padL: [.16, 6.53, 1.49], cheekF: [.34, 6.88, 1.36], cheekB: [.61, 6.97, 1.15], jawM: [.40, 6.36, 1.12], jawA: [.55, 6.60, .78], browM: [.20, 7.54, 1.50], browO: [.50, 7.52, 1.28], temple: [.68, 7.52, .92], side: [.74, 7.72, .45], earB: [.66, 7.1, .5], topS: [.50, 8.30, .5], topF: [.45, 8.15, .98], topB: [.45, 8.12, -.05], foreS: [.40, 8.0, 1.2], back: [0, 7.6, -.39],
}
const STILL = [[.5, 6.1, .12], [0, 5.85, .7], [0, 6.0, -.18], [.8, 5.8, .1], [1.8, 5.6, .1], [0, 4.6, .9], [1.2, 4.6, .8], [0, 4.6, -.8], [1.4, 4.6, -.4]]
const EYE = [.31, 7.28, 1.30]
export const BEASTS = {
  goblin: { eye: { d: [.05, -.03, .02], s: 1.5, tilt: .16, o: 1.15 }, iris: .62, lm: { crown: [0, -.2, -.06], fore: [0, -.3, -.2], foreS: [.10, -.25, -.15], topS: [.02, -.22, -.05], brow: [0, -.10, .05], browM: [.0, -.07, .13], browO: [.08, .02, .10], nas: [0, -.06, .02], bridge: [0, -.02, .28], tip: [0, -.26, .42], subn: [0, -.10, .12], alar: [.06, -.10, .16], lipU: [0, -.02, .10], mouth: [0, -.03, .10], lipL: [0, -.03, .16], padU: [.08, .0, .06], padL: [.10, -.02, .10], corner: [.20, .10, -.12], sulc: [0, -.04, .10], chin: [0, -.16, .22], chinB: [0, -.10, .10], jawM: [.0, .02, .0], jawA: [.02, .04, .0], cheekF: [.05, .02, .02], cheekB: [.14, .06, .06], temple: [.0, -.04, -.04], side: [.04, -.1, 0], earB: [.02, 0, 0], back: [0, -.1, .05] }, fangs: [[.04, -1, .08], [.10, -1, .13], [.16, 1, .15], [.21, -1, .10], [.27, 1, .11], [.08, 1, .08]] },
  orc: { eye: { d: [.02, -.02, -.05], s: .92, tilt: .04 }, lm: { crown: [0, -.12, -.06], fore: [0, -.12, -.16], foreS: [.03, -.1, -.1], brow: [0, -.03, .10], browM: [.03, -.05, .16], browO: [.08, -.03, .10], nas: [0, -.02, .02], bridge: [0, .02, -.02], tip: [0, .06, -.02], alar: [.09, .06, -.01], subn: [0, .05, .04], lipU: [0, .03, .08], mouth: [0, .02, .10], lipL: [0, .03, .20], padU: [.03, .02, .08], padL: [.05, .03, .19], corner: [.09, -.01, .02], sulc: [0, 0, .19], chin: [0, -.05, .18], chinB: [0, -.06, .10], jawM: [.13, -.06, .08], jawA: [.13, -.02, .02], cheekF: [.05, 0, .02], cheekB: [.09, .02, .04], temple: [.04, 0, 0], side: [.06, 0, 0], earB: [.05, 0, 0] } },
}
/** Сдвиг всей головы по опорным точкам: гладкая интерполяция между ними */
export function warp(P, A, B, k = 1) {
  const near = p => { let b = 9, q = 0; for (const v of A.vi) { const i = v * 3, e = (A.pos[i] - p[0]) ** 2 + (A.pos[i + 1] - p[1]) ** 2 + (A.pos[i + 2] - p[2]) ** 2; if (e < b) b = e, q = i } return [A.pos[q], A.pos[q + 1], A.pos[q + 2]] }
  const C = [], add = (p, d) => { C.push([p, d]); if (Math.abs(p[0]) > .02) C.push([[-p[0], p[1], p[2]], [-d[0], d[1], d[2]]]) }
  // темя круглится само: углы черепа идут за макушкой
  const cy = B.lm.crown[1] - .04, L = { ...B.lm }; if (!B.bar) { const t = L.topS || [0, 0, 0]; L.topS = [t[0] - .10, Math.min(t[1], cy) + .02, t[2]]; L.crown = [0, cy, L.crown[2]]; L.topF = [-.05, cy - .06, -.06]; L.topB = [-.08, cy, .06] }
  for (const n in L) add(near(LM[n]), L[n].map(v => v * k)); for (const p of STILL) add(p, [0, 0, 0])
  const E = B.eye, ct = Math.cos(E.tilt * k), st = Math.sin(E.tilt * k), s = 1 + (E.s - 1) * k, o = 1 + ((E.o || 1) - 1) * k; for (const [r, h] of [[.15, 0], [.24, .1]]) for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832 + h, x = Math.cos(a) * r, y = Math.sin(a) * r, z = r > .2 ? -.08 : 0; const S = r > .2 ? 1 + (s - 1) * .8 : s, yo = y * (r > .2 ? 1 + (o - 1) * .5 : o); add([EYE[0] + x, EYE[1] + y, EYE[2] + z], [E.d[0] * k + (x * ct - yo * st) * S - x, E.d[1] * k + (x * st + yo * ct) * S - y, E.d[2] * k + z * (S - 1)]) }
  const n = C.length, m = n + 4, f = (a, b) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 + .012), M = Array.from({ length: m }, (_, i) => { const r = new Float64Array(m + 3); if (i < n) { for (let j = 0; j < n; j++) r[j] = f(C[i][0], C[j][0]) - (i === j ? .02 : 0); r[n] = 1; for (let c = 0; c < 3; c++) r[n + 1 + c] = C[i][0][c], r[m + c] = C[i][1][c] } else for (let j = 0; j < n; j++) r[j] = i === n ? 1 : C[j][0][i - n - 1]; return r })
  for (let c = 0; c < m; c++) { let p = c; for (let i = c + 1; i < m; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i;[M[c], M[p]] = [M[p], M[c]]; for (let i = c + 1; i < m; i++) { const q = M[i][c] / M[c][c]; if (q) for (let j = c; j < m + 3; j++) M[i][j] -= q * M[c][j] } }
  const W = Array.from({ length: m }, () => [0, 0, 0]); for (let i = m - 1; i >= 0; i--) for (let c = 0; c < 3; c++) { let v = M[i][m + c]; for (let j = i + 1; j < m; j++) v -= M[i][j] * W[j][c]; W[i][c] = v / M[i][i] }
  const O = new Float32Array(P), done = new Uint8Array(P.length / 3)
  for (let i = 0; i < P.length; i += 3) { const p = [A.pos[i], A.pos[i + 1], A.pos[i + 2]]; if (p[1] < 5.5) continue; const fade = ss(5.5, 6.0, p[1]); for (let c = 0; c < 3; c++) { let v = W[n][c] + p[0] * W[n + 1][c] + p[1] * W[n + 2][c] + p[2] * W[n + 3][c]; for (let j = 0; j < n; j++) v += W[j][c] * f(p, C[j][0]); O[i + c] += v * fade } }
  return O
}
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l) }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
/** Ухо-чаша: снаружи шкура, внутри розовая впадина */
export function cup(at, c, s) {
  const shape = t => c.w * (1 - Math.min(1, t) ** (c.e || 2.1)) ** (c.g || .85)
  const b = [c.b[0] * s, c.b[1], c.b[2]], base = at(...b), e = c.t.map((v, i) => v * (i ? 1 : s) - b[i]), h = Math.hypot(...e), u = unit(e), fwd = unit([s * .38, .05, 1]), side = unit(cr(u, fwd)), nor = unit(cr(side, u)), make = inn => {
    const V = [], I = [], nu = 18, nv = 14; for (let j = 0; j <= nu; j++) for (let i = 0; i <= nv; i++) { const t = j / nu, v = i / nv * 2 - 1, w = shape(t) * (1 + .25 * t * (1 - t) * 4 * .5), cv = (1 - v * v) * w, dp = -cv * (c.d / c.w * 2.4) * (inn ? .86 : 1.12) + (inn ? .0 : -.012); V.push(...base.map((o, k) => o + u[k] * (h * t - .10) + side[k] * v * w + nor[k] * (dp + .05 * t)), ...unit(nor.map((x, k) => (inn ? 1 : -1) * x + side[k] * v * (inn ? -1.1 : 1.1))), 0, 0, 0, 0, 0, inn ? .30 + .7 * Math.min(1, t * 1.2 + Math.abs(v) * .4) : 1); if (j < nu && i < nv) { const q = j * (nv + 1) + i; I.push(q, q + nv + 1, q + 1, q + 1, q + nv + 1, q + nv + 2) } }
    return { V: new Float32Array(V), idx: new Uint16Array(I) } }
  // пучки по краю чаши и снаружи
  const m = { V: [], I: [] }, r = rnd(7 + s); for (let i = 0; i < 300; i++) { const out = i > 90, t = r() * (out ? .97 : .55), sd = r() < .5 ? -1 : 1, v = out ? r() * 2 - 1 : sd * (.75 + .25 * r()), w = shape(t) * (1 + .5 * t * (1 - t)), dp = -(1 - v * v) * w * (c.d / c.w * 2.4) * (out ? 1.14 : .9), p = base.map((o, k) => o + u[k] * (h * t - .10) + side[k] * v * w + nor[k] * (dp + .05 * t + (out ? -.01 : .01))), n = unit(nor.map((x, k) => (out ? -x : x) + side[k] * v * (out ? 1 : -.6))), d = out ? unit(u.map((x, k) => x + n[k] * .14 + side[k] * v * .3)) : unit(u.map((x, k) => x * .8 - side[k] * sd * .75 + nor[k] * .35)), L = (out ? .12 : .30) * (.7 + .6 * r()), a = r() * .86
    ribbon(m, [0, .5, 1].map(q => p.map((x, k) => x + d[k] * L * q)), q => .055 * (1 + .2 * q - q * q), () => n, a, a + .07, .3, .965, () => .75 + .25 * r(), .1, out ? [0, 0, 0] : [1, 0, 0]) }
  // кисточка на кончике, как у рыси
  if (c.tuft) for (let i = 0; i < 70; i++) { const p = base.map((o, k) => o + u[k] * (h * (.90 + .09 * r()) - .10) + side[k] * (r() - .5) * c.w * .22), d = unit(u.map((x, k) => x + side[k] * (r() - .5) * .35 - nor[k] * .15 * r())), L = c.tuft * (.5 + .6 * r()), a = r() * .86; ribbon(m, [0, .5, 1].map(q => p.map((x, k) => x + d[k] * L * q)), q => .040 * (1 + .2 * q - q * q), () => nor.map(x => -x), a, a + .07, .3, .965, () => .75 + .25 * r(), .1, [0, 1, 0]) }
  return { out: make(0), inn: make(1), fur: { V: new Float32Array(m.V), idx: new Uint16Array(m.I) } }
}
/** Конус: зуб, шип */
export const cone = (p, d, L, r, bend = [0, 0, 0], o) => tube([p.map((v, i) => v - d[i] * L * .3), p, p.map((v, i) => v + d[i] * L * .55 + bend[i] * L * .4), p.map((v, i) => v + d[i] * L + bend[i] * L)], t => r * Math.max(.02, 1.04 - Math.max(0, t - .25) ** 1.15 * 1.4), { n: 14, nu: 10, ...o })
export const join = l => { const V = [], I = []; for (const m of l) { const b = V.length / STRIDE; for (const v of m.V) V.push(v); for (const i of m.idx) I.push(i + b) } return { V: new Float32Array(V), idx: new Uint32Array(I) } }
/** Перепонка с лучами: гребень вдоль головы или веер у челюсти. pts — корни, dirs — концы лучей */
export function web(pts, dirs) {
  const V = [], I = [], nv = 6, n = pts.length, sub = 6, at = (l, t) => { const i = Math.min(n - 2, Math.floor(t)), u = t - i; return l[i].map((v, k) => v + (l[i + 1][k] - v) * u) }, nu = (n - 1) * sub
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const t = i / sub, v = j / nv, p = at(pts, t), d = at(dirs, t), sc = 1 - .22 * Math.sin((t % 1) * Math.PI) * v, a = at(pts, Math.min(n - 1, t + .1)), b = at(pts, Math.max(0, t - .1)), N = unit(cr(unit(a.map((x, k) => x - b[k])), unit(d))); V.push(...p.map((x, k) => x + d[k] * v * sc - (j ? 0 : d[k] * .15)), ...N, t / 5.4 * Math.PI * 5.4 / 17, v, ...p, .6 + .4 * v); if (j < nv && i < nu) { const q = j * (nu + 1) + i; I.push(q, q + nu + 1, q + 1, q + 1, q + nu + 1, q + nu + 2) } }
  return { V: new Float32Array(V), idx: new Uint16Array(I) }
}
/** Тело вращения со сплющиванием: шляпка гриба, панцирь */
export function lathe(c, prof, { nu = 72, sx = 1, sz = 1, wob = 0, seed = 0, tilt = 0 } = {}) {
  const V = [], I = [], n = prof.length - 1; for (let j = 0; j <= n; j++) for (let i = 0; i <= nu; i++) { const a = i / nu * 6.28319, [R, y] = prof[j], w = 1 + wob * R * (Math.sin(a * 3 + seed) * .6 + Math.sin(a * 5 + seed * 2) * .4), p0 = prof[Math.max(0, j - 1)], p1 = prof[Math.min(n, j + 1)], tn = unit([p1[1] - p0[1], -(p1[0] - p0[0])]), x = Math.sin(a) * R * w * sx, z = Math.cos(a) * R * w * sz, yy = y + wob * R * .35 * Math.sin(a * 2 + seed); const N = unit([Math.sin(a) * -tn[0] / sx, -tn[1], Math.cos(a) * -tn[0] / sz]), T = (y1, z1) => [y1 * Math.cos(tilt) - z1 * Math.sin(tilt), y1 * Math.sin(tilt) + z1 * Math.cos(tilt)], [py, pz] = T(yy, z), [ny, nz] = T(N[1], N[2]); V.push(c[0] + x, c[1] + py, c[2] + pz, N[0], ny, nz, a, j / n, x, y, z, 1); if (j < n && i < nu) { const q = j * (nu + 1) + i; I.push(q, q + nu + 1, q + 1, q + 1, q + nu + 1, q + nu + 2) } }
  return { V: new Float32Array(V), idx: new Uint16Array(I) }
}
