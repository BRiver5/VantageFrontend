/** Брови и ресницы по волоску. Каждый волос — узкая лента, корень сидит на коже этого лица, поэтому бровь едет за мышцами,
 *  а ресницы — за веком. Форма брови общая с росписью кожи: там под волосками лежит мягкая тень (skin.mjs). */
import { rnd } from './grow.mjs'
import { LOW, STRIDE, UP } from './geom.mjs'
import { brow } from './lines.mjs'
const ss = (a, c, v) => { const t = Math.max(0, Math.min(1, (v - a) / (c - a))); return t * t * (3 - 2 * t) }
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l) }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
/** Плавная кривая по пяти опорным точкам, t 0..1 */
const along = (l, t) => { if (!l) return 0; const k = Math.max(0, Math.min(.9999, t)) * 4, i = k | 0, u = k - i, w = u * u * (3 - 2 * u); return l[i] * (1 - w) + l[i + 1] * w }
/** То же без ступенек: касательные общие у соседних участков */
const flow = (l, t) => { const k = Math.max(0, Math.min(.9999, t)) * 4, i = k | 0, u = k - i, p = l[Math.max(0, i - 1)], a = l[i], b = l[i + 1], c = l[Math.min(4, i + 2)]; return .5 * (2 * a + (b - p) * u + (2 * p - 5 * a + 4 * b - c) * u * u + (3 * a - p - 3 * b + c) * u * u * u) }
/** Форма брови, исходные места. line — подъём линии в пяти местах от носа к виску; thick — толщина (1 обычная), gap — раздвинуть,
 *  tilt — внешний край выше, arch — излом, tail — длина хвоста. y и w — готовая форма из paints.mjs: высота и полутолщина в пяти местах */
export function browShape(d) {
  const b = d.brows, f = d.sex < .5, x0 = .118 + (b.gap || 0), len = .400 * (b.tail ?? 1), sink = b.line ? Math.max(0, -.026 - Math.min(...b.line)) : 0 // ниже начинается складка века: кожа там тянется, и бровь расплывается
  const mid = t => 7.440 + (.019 + (b.arch || 0)) * Math.sin(Math.PI / 2 * Math.min(1, (t + .1) / .72)) - (.024 + (b.arch || 0) * .9) * ss(.50, 1.1, t) + (b.tilt || 0) * (t - .4) + along(b.line, t) + sink - .026 * ss(.72, 1.05, t)
  const half = t => (f ? .033 : .047) * (b.thick ?? 1) * (.90 + .10 * ss(0, .28, t)) * (1 - .72 * ss(.52, 1.03, t))
  if (b.y) return { ...b, x0: .112 + (b.gap || 0), len: .425 * (b.tail ?? 1), f, mid: t => 7.412 + (f ? .010 : 0) + flow(b.y, t) / 100 + (b.tilt || 0) * .5 * (t - .4), half: t => flow(b.w, t) / 1000 * (f ? 1.30 : 1.26) * (.55 + .45 * (b.thick ?? 1)) }
  return { x0, len, mid, half, f, ...b }
}
/** Точка исходного лица → место и нормаль на этом лице; ищем треугольник спереди */
function seat(P, N, A, [xa, xb, ya, yb]) {
  const R = A.pos, F = A.idx, T = []
  for (let t = 0; t < F.length; t += 3) { const q = [0, 1, 2].map(k => A.vi[F[t + k]] * 3), xs = q.map(i => R[i]), ys = q.map(i => R[i + 1]); if (Math.min(...q.map(i => R[i + 2])) < .7 || Math.max(...xs) < xa || Math.min(...xs) > xb || Math.max(...ys) < ya || Math.min(...ys) > yb) continue; const D = (ys[1] - ys[2]) * (xs[0] - xs[2]) + (xs[2] - xs[1]) * (ys[0] - ys[2]); if (Math.abs(D) > 1e-7) T.push([q, xs, ys, D]) }
  // точек тысячи, поэтому треугольники разложены по клеткам: каждая точка проверяет только соседей
  const C = .04, G = new Map(), cell = (v, a) => Math.floor((v - a) / C)
  for (const e of T) for (let i = cell(Math.min(...e[1]) - .002, xa); i <= cell(Math.max(...e[1]) + .002, xa); i++) for (let j = cell(Math.min(...e[2]) - .002, ya); j <= cell(Math.max(...e[2]) + .002, ya); j++) { const k = j * 4096 + i; G.has(k) ? G.get(k).push(e) : G.set(k, [e]) }
  return (x, y) => {
    let hit; for (const [q, xs, ys, D] of G.get(cell(y, ya) * 4096 + cell(x, xa)) || []) { const a = ((ys[1] - ys[2]) * (x - xs[2]) + (xs[2] - xs[1]) * (y - ys[2])) / D, b = ((ys[2] - ys[0]) * (x - xs[2]) + (xs[0] - xs[2]) * (y - ys[2])) / D, c = 1 - a - b; if (a < -.001 || b < -.001 || c < -.001) continue; const w = [a, b, c], z = q.reduce((s, i, k) => s + R[i + 2] * w[k], 0); if (!hit || z > hit.z) hit = { z, q, w } }
    if (!hit) return null; const mix = B => [0, 1, 2].map(j => hit.q.reduce((s, i, k) => s + B[i + j] * hit.w[k], 0)); return { p: mix(P), n: unit(mix(N)) }
  }
}
/** Лента вдоль точек: ширина w(t), лицом туда, куда смотрит up. uv: оттенок и место вдоль; rest: плотность и место поперёк */
const strip = (B, pts, up, w, shade, a) => {
  const n = pts.length, v0 = B.V.length / STRIDE
  pts.forEach((p, i) => { const T = unit(pts[Math.min(n - 1, i + 1)].map((x, k) => x - pts[Math.max(0, i - 1)][k])), u = typeof up === 'function' ? up(i) : up, S = unit(cross(T, u)), t = i / (n - 1), h = w(t) / 2; for (const k of [-1, 1]) B.V.push(p[0] + S[0] * h * k, p[1] + S[1] * h * k, p[2] + S[2] * h * k, ...u, shade, t, a(t), k, 0, 1); if (i) { const q = v0 + i * 2; B.I.push(q - 2, q - 1, q, q, q - 1, q + 1) } })
}
const done = B => ({ V: new Float32Array(B.V), idx: new Uint32Array(B.I) })
/** full — густота, wild — растрёпанность, mono — волоски на переносице 0..1 */
/** Волосок не растёт из рубца и не перекидывается через него */
const cutOff = (d, a, b) => d.gone && [0, .33, .67, 1].some(t => d.gone(a.map((v, k) => v + (b[k] - v) * t)))
export function browHairs(P, N, A, d, seed, Fs) {
  if (Fs && d.brows.trace) return traced(P, N, A, d, seed, Fs)
  const o = browShape(d), r = rnd(seed * 71 + 5), at = seat(P, N, A, [-.75, .75, 7.2, 7.95]), B = { V: [], I: [] }, th = o.thick ?? 1
  const hair = (x, y, ang, L, w, a, side) => { const c = at(x * side, y), e = at((x + Math.cos(ang) * L) * side, y + Math.sin(ang) * L); if (!c || !e || cutOff(d, c.p, e.p)) return; const D = e.p.map((v, k) => v - c.p[k]), sag = L * .10 * (r() - .3), rise = .002 + .006 * r(), pts = [0, .33, .67, 1].map(t => D.map((v, k) => c.p[k] + v * t + c.n[k] * (.0015 + rise * Math.sin(t * 2.3)) + (k === 1 ? sag * t * t : 0))); strip(B, pts, c.n, t => w * (1.15 - .85 * t), r(), t => a * (.55 + .45 * Math.min(1, t * 4)) * (1 - .6 * t * t)) }
  // Подняли бровь мышцами — кожа под ней растянулась. Толщина брови от этого меняться не должна
  const tall = Math.max(.75, Math.min(2.2, [.15, .45, .75].reduce((q, t) => { const x = o.x0 + o.len * t, a = at(x, o.mid(t) + .035), b = at(x, o.mid(t) - .035); return q + (a && b ? (a.p[1] - b.p[1]) / .07 : 1) / 3 }, 0)))
  for (const s of [1, -1]) {
    // Бровь читается сплошной мягкой полосой: волоски тонкие и частые, к началу редеют и бледнеют, концы не торчат за край формы
    const n = Math.round((o.f ? 760 : 1000) * (.50 + .50 * th) * (o.full ?? 1)), off = s > 0 ? 0 : (r() - .5) * .007
    for (let i = 0; i < n; i++) {
      const t = r() ** .95, v = Math.max(-1.1, Math.min(1.1, (r() + r() + r() - 1.5) * 1.1)), head = ss(-.02, .26, t); if (r() > .16 + .84 * head) continue
      const slope = Math.atan2(o.mid(Math.min(1, t + .08)) - o.mid(Math.max(0, t - .08)), .16 * o.len), lean = 1.12 * (1 - ss(0, .30, t)) + .30 * ss(0, .30, t) - .20 * ss(.6, 1, t), meet = -v * .42 * ss(.06, .36, t), ang = slope + lean + meet + (r() - .5) * (.24 + .8 * (o.wild || 0)), L = (.044 + .026 * r()) * (.72 + .28 * head) * (1 - .55 * ss(.55, 1, t)) * (o.f ? .84 : 1.02) * (.72 + .28 * th)
      const x = o.x0 + .012 + (o.len - .016) * t - Math.cos(ang) * L * .5, y = o.mid(t) + o.half(t) * v * .86 / tall + off - Math.sin(ang) * L * .5; hair(x, y, ang, L, (o.f ? .0040 : .0046) * (.7 + .6 * r()), (.56 + .38 * r()) * (.45 + .55 * head) * (1 - .35 * Math.abs(v)), s)
    }
    for (let i = 0; i < 90 * (o.mono || 0); i++) { const x = r() * (o.x0 + .02), y = o.mid(0) + (r() - .55) * o.half(.2) * 1.7; hair(x, y, (o.y ? .30 : 1.1) + (r() - .5) * .7, .034 + .022 * r(), o.y ? .0042 : .0065, (.35 + .4 * r()) * (o.y ? .75 : 1), s) }
  }
  return done(B)
}
/** Бровь по обводке: у каждой стороны свои края, в сотых от середины глаза (lines.mjs). Волоски садятся на готовое лицо и не вылезают за край */
function traced(P, N, A, d, seed, Fs) {
  const r = rnd(seed * 71 + 5), at = seat(P, N, { ...A, pos: P }, [-.8, .8, Fs[0].c[1] - .1, Fs[0].c[1] + .45]), B = { V: [], I: [] }, q = d.brows, full = q.full ?? 1, wild = q.wild || 0, neat = q.neat || 0
  for (const F of Fs) {
    const b = brow(q.trace[F.side > 0 ? 'l' : 'r']), len = b.x1 - b.x0, on = (x, y) => at(F.c[0] + F.side * x / 100, F.c[1] + y / 100), mid = x => (b.lo(x) + b.hi(x)) / 2, half = x => Math.max(.25, (b.hi(x) - b.lo(x)) / 2)
    const n = Math.round(1150 * full)
    for (let i = 0; i < n; i++) {
      const t = r() ** .95, x = b.x0 + len * t, hf = half(x), v = Math.max(-1, Math.min(1, (r() + r() + r() - 1.5) * 1.05)), head = ss(-.02, .22 - .14 * neat, t); if (r() > .18 + .82 * head) continue
      const slope = Math.atan2(mid(x + 1.5) - mid(x - 1.5), 3), lean = (1.05 - .55 * neat) * (1 - ss(0, .30, t)) + .26 * ss(0, .30, t) - .16 * ss(.6, 1, t), ang = slope + lean - v * .40 * ss(.06, .36, t) + (r() - .5) * (.22 + .9 * wild), L = (2.1 + 2.6 * r()) * Math.min(1.15, .45 + hf / 4.2) * (1 - .40 * ss(.6, 1, t))
      const cx = x - Math.cos(ang) * L * .5, cy = mid(x) + v * hf * .92 - Math.sin(ang) * L * .5, ex = cx + Math.cos(ang) * L, ey = cy + Math.sin(ang) * L, c = on(cx, cy), e = on(ex, ey); if (!c || !e || cutOff(d, c.p, e.p)) continue
      const out = Math.max(0, ey - b.hi(Math.min(b.x1, ex)), b.lo(Math.min(b.x1, ex)) - ey) / hf, a = (.58 + .38 * r()) * (.45 + .55 * head) * (.5 + .5 * Math.min(1, hf / 1.6)) * (1 - .30 * Math.abs(v)) * (1 - Math.min(.85, out * (1 + neat) * (1 - wild)))
      const D = e.p.map((w, k) => w - c.p[k]), rise = .002 + .005 * r(), pts = [0, .33, .67, 1].map(t => D.map((w, k) => c.p[k] + w * t + c.n[k] * (.0015 + rise * Math.sin(t * 2.3)))), w = .0042 * (.7 + .6 * r()); strip(B, pts, c.n, t => w * (1.15 - .85 * t), r(), t => a * (.55 + .45 * Math.min(1, t * 4)) * (1 - .6 * t * t))
    }
  }
  return done(B)
}
/** Ресницы и тёмный край века. k — длина и густота верхних, 1 — обычные женские; cover — насколько веко спрятано: под складкой наружных ресниц не видно */
export function lashHairs(P, A, seed, k = 1, cover = 0, line = 1) { return lashesOn(s => { const v = i => { const j = (s > 0 ? i : i - 2596) * 3; return [P[j], P[j + 1], P[j + 2]] }; return [UP.map(v), LOW.map(v).reverse()] }, seed, k, cover, line) }
/** edges(сторона) → [край верхнего века, край нижнего], по 8 точек от носа к виску */
export function lashesOn(edges, seed, k = 1, cover = 0, line = 1, long = 1, thin = 1) { // thin — толщина сплошной кромки: где линия уже нарисована (lines.mjs), нужна только нитка
  const r = rnd(seed * 37 + 11), B = { V: [], I: [] }
  for (const s of [1, -1]) {
    const [up, low] = edges(s), end = up[7].map((x, j) => (x + low[7][j]) / 2 + [.010 * s, .002, -.010][j]); up.push(end); low.push(end)
    const c = [0, 1, 2].map(j => [...up, ...low].reduce((q, p) => q + p[j], 0) / 18); c[2] -= .20
    const on = (l, u) => { const q = Math.max(0, Math.min(.9999, u)) * (l.length - 1), i = q | 0, f = q - i, a = l[Math.max(0, i - 1)], b = l[i], e = l[i + 1], g = l[Math.min(l.length - 1, i + 2)]; return b.map((_, j) => .5 * (2 * b[j] + (e[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * e[j] - g[j]) * f * f + (3 * b[j] - a[j] - 3 * e[j] + g[j]) * f * f * f)) }
    // край века: корни ресниц сливаются в мягкую тёмную линию, к внешнему уголку толще
    const edge = (l, w, a, dy) => strip(B, Array.from({ length: 25 }, (_, i) => { const p = on(l, i / 24), n = unit(p.map((x, j) => x - c[j])); return p.map((x, j) => x + n[j] * .008 + (j === 1 ? dy : 0)) }), [Math.sin(.35) * s, 0, .94], w, .05, a)
    edge(up, t => thin * .022 + thin * .016 * ss(.1, .85, t) * (.5 + .5 * k), t => (.55 + .40 * ss(.05, .45, t)) * (.78 + .22 * k) * line * (line < 1 ? ss(1.02, .80, t) : 1), -.012); edge(low, t => thin * .012, t => .38 * ss(.10, .6, t) * (.6 + .4 * k) * line, .001)
    const lash = (l, u, L, dir, w, a) => { const p = on(l, u), n = unit(p.map((x, j) => x - c[j])), j = q => (r() - .5) * q, D = unit([n[0] * .75 + s * (u - .30) * .85 + j(.35), dir > 0 ? -.22 + j(.14) : -.55 + j(.2), n[2]]), pts = [0, .25, .5, .75, 1].map(t => [p[0] + D[0] * L * t, p[1] + D[1] * L * t + dir * L * (dir > 0 ? .62 : .2) * t * t, p[2] + D[2] * L * (t - .35 * t * t) + .004]); strip(B, pts, [.25 * s, -.2 * dir, .95], t => w * (1.1 - .9 * t), .05 + .25 * r(), t => a * (1 - .5 * t * t)) }
    const n = Math.round(60 + 60 * k); const hid = ss(.80, 1.1, cover); for (let i = 0; i < n; i++) { const u = .04 + .96 * (i + r()) / n, z = hid * ss(.35, .65, u); if (z > .5) { r(); continue } lash(up, u, long * (.030 + .022 * k) * (.55 + .55 * ss(0, .8, u)) * (.75 + .4 * r()), 1, .0056, .85) }
    const m = Math.round((26 + 26 * k) * long * long); for (let i = 0; i < m; i++) { const u = .14 + .84 * (i + r()) / m; lash(low, u, long * (.014 + .010 * k) * (.7 + .5 * r()), -1, .0040, .45) }
  }
  return done(B)
}
