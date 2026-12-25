/** Чёткие линии вокруг глаз и макияж. Картинка лежит на готовой коже в координатах самого глаза (lid.mjs), поэтому линия идёт ровно по краю века, а не примерно рядом.
 *  Природное — у всех: линия ресниц с хвостом за уголок, складка, вторая складка у виска, светлый кант нижнего века. Макияж — аксессуар, ложится сверху и снимается целиком.
 *  d.lines: { lash, crease, fold, rim, bag } — сила природных линий 0..1
 *  d.makeup: { liner, wing, linerColor · smoke, smokeColor · shadow, shadowColor · light · mascara · pencil · lips, lipColor, gloss · blush, blushColor · base } — сила 0..1, wing — длина стрелки в сотых
 *  Размеры в сотых долях единицы головы, x к виску, y вверх от середины глаза */
import { curve } from './lid.mjs'
export const WIN = [-30, 42, -20, 30.6]
const W = 1024, H = 720, K = W / (WIN[1] - WIN[0]), w = 256, h = 180, cl = v => v < 0 ? 0 : v > 1 ? 1 : v, ss = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t) }, G = v => Math.exp(-v * v), mix = (a, b, t) => a + (b - a) * t
export const LINES = { lash: .75, crease: .7, fold: 0, rim: .4, bag: .25 }
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), dim = (c, k) => c.map((v, i) => Math.min(255, v * k[i])), css = (c, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`
const X = x => (x - WIN[0]) * K, Y = y => (WIN[3] - y) * K
/** Лента переменной толщины: at(t) → [x, низ, верх]; края чуть мягче середины */
function ribbon(g, at, col, a, soft = .16, n = 72) { for (const [e, k] of [[soft, .35], [0, .5], [-soft, .6]]) { const T = [], B = []; for (let i = 0; i <= n; i++) { const [x, lo, hi] = at(i / n), m = (lo + hi) / 2, q = Math.max(0, (hi - lo) / 2 + Math.min(e, (hi - lo) * .5)); T.push([x, m + q]); B.push([x, m - q]) } g.fillStyle = css(col, a * k); g.beginPath(); T.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); B.reverse().forEach(([x, y]) => g.lineTo(X(x), Y(y))); g.closePath(); g.fill() } }
/** Обведённая бровь: точки [x, низ, верх] от носа к виску → края как функции */
export function brow(p) { const lo = curve(p.map(q => [q[0], q[1]])), hi = curve(p.map(q => [q[0], q[2]])); return { x0: p[0][0], x1: p[p.length - 1][0], lo, hi } }
function eye(g, F, d, M, L, top) {
  const q = F.q, u = 100, [ix, iy] = q.I, [ox, oy] = q.O, lid = x => F.lid(x / u) * u, low = x => F.low(x / u) * u, skin = x => F.skin(x / u) * u, end = q.skin[q.skin.length - 1][0], S = hex(d.skinColor || '#d9a888'), deep = dim(S, [.34, .22, .19]), warm = dim(S, [.62, .47, .43]), lite = dim(S, [1.10, 1.03, .98]), ink = hex(M.linerColor || '#0d0807')
  const tail = q.tail || [ox + 2.6, oy - .5], wing = M.liner ? [ox + (M.wing ?? 3), oy + (M.wing ?? 3) * (M.rise ?? .42)] : tail
  const edge = x => x <= ox ? lid(x) : mix(oy, (M.liner ? wing : tail)[1], (x - ox) / Math.max(.1, (M.liner ? wing : tail)[0] - ox)), b = d.brows?.trace && brow(d.brows.trace[F.side > 0 ? 'l' : 'r'])
  // мягкое: тени, дымка, полутень складки
  const I = new ImageData(w, h), D = I.data, sh = hex(M.shadowColor || '#6b4a3c'), sm = hex(M.smokeColor || '#120c0b'), bc = hex(d.browColor || d.hairColor || '#3a281c')
  for (let j = 0; j < h; j++) { const y = WIN[3] - (j + .5) / h * (WIN[3] - WIN[2]); for (let i = 0; i < w; i++) {
    const x = WIN[0] + (i + .5) / w * (WIN[1] - WIN[0]); let r = 0, v = 0, e = 0, a = 0; const put = (c, k) => { if (k <= .002) return; k = cl(k); r = mix(r, c[0], k); v = mix(v, c[1], k); e = mix(e, c[2], k); a = a + (1 - a) * k }
    const s = skin(Math.min(x, end)) - Math.max(0, x - end) * .5, l = edge(x), across = ss(ix - 3, ix + 3, x) * ss(end + 1.5, end - 3, x), out = ss(-3, ox, x)
    put(warm, L.crease * across * (y > s ? .42 * G((y - s) / 1.5) : .50 * G((s - y) / .9)))
    if (y > l) put(warm, L.lash * .45 * G((y - l) / .9) * ss(ix, ix + 5, x) * ss(ox + 2.5, ox, x))
    const n = low(Math.max(ix, Math.min(ox, x))), in0 = ss(ix, ix + 4, x) * ss(ox + .5, ox - 3, x)
    if (y < n) { put(warm, L.bag * .75 * G((y - n + 5.2 + .012 * x * x) / 1.1) * ss(ix + 1, ix + 9, x) * ss(ox + 2, ox - 5, x)); put(lite, L.rim * in0 * ss(.1, -.15, y - n) * ss(-1.7, -.9, y - n)); put(warm, L.rim * .7 * in0 * G((y - n + 1.9) / .55)) }
    if (M.light) put(dim(S, [1.18, 1.12, 1.04]), M.light * .5 * (G((x - ix + 1.2) / 2.2) * G((y - iy - .4) / 1.9) + (b ? ss(b.x0, b.x0 + 9, x) * ss(b.x1, b.x1 - 7, x) * ss(b.lo(x) + .4, b.lo(x) - .8, y) * ss(s + .8, s + 3.2, y) : 0)))
    if (M.shadow) put(sh, M.shadow * ss(l - .4, l + .3, y) * ss(s + 5.5, s + .5, y) * ss(ix - 2, ix + 6, x) * ss(ox + 9, ox + 1, x))
    if (M.smoke) { const up = y > l - .5 ? Math.exp(-(((y - l) / (1.1 + 2.9 * ss(ix + 2, ox - 2, x))) ** 2)) * ss(ix + 1, ix + 14, x) : 0, dn = y < n + .4 ? G((y - n) / (.7 + 1.5 * out)) * ss(-4, ox - 2, x) * .85 : 0, core = G(Math.max(0, Math.hypot((x - ox + .5) / 5.2, (y - oy - 1.0) / 3.2) - .35)); put(sm, M.smoke * Math.max(up * ss(ox + 6, ox + .5, x), dn * ss(ox + 5, ox, x), core * ss(ox - 6, ox + 1, x))) }
    if (b) { const t = (x - b.x0) / (b.x1 - b.x0), z = Math.max(.4, (b.hi(x) - b.lo(x)) / 2), m = (b.hi(x) + b.lo(x)) / 2, f = .5; put(bc, (d.brows.deep ?? .6) * ss(-.02, .16 - .10 * (M.pencil || 0), t) * ss(1.01, .93, t) * ss(1 + f / z, 1 - (f + .5) / z, Math.abs(y - m) / z)) }
    const o = (j * w + i) * 4; if (a > 0) { D[o] = r / a; D[o + 1] = v / a; D[o + 2] = e / a; D[o + 3] = a * 255 }
  } }
  const c = new OffscreenCanvas(w, h); c.getContext('2d').putImageData(I, 0, 0); g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, W, H)
  // резкое: складка, вторая складка, ресничная линия, нижняя кромка
  const cr = L.crease; if (cr) ribbon(g, t => { const x = mix(ix - 1.5, end, t), y = skin(x), k = (.34 + .34 * ss(.45, .80, t)) * ss(-.04, .22, t) * ss(1.01, .84, t); return [x, y - k * 1.3, y + k] }, deep, .85 * cr)
  if (L.fold) ribbon(g, t => { const x = mix(3, end + 1, t), y = skin(Math.min(x, end)) - Math.max(0, x - end) * .7 + mix(1.0, 2.5, t), k = .50 * ss(0, .45, t) * ss(1, .80, t); return [x, y - k, y + k] }, deep, .75 * L.fold)
  const T = M.liner ? wing : tail, fat = .70 + .75 * L.lash + 1.25 * (M.liner || 0), n0 = T[0]
  ribbon(g, t => { const x = mix(ix + .6, n0, t), y = edge(x), f = ss(ix, ix + 9, x) * (.55 + .45 * ss(ix + 6, ox - 3, x)), k = x <= ox ? f : (1 - (x - ox) / Math.max(.1, n0 - ox)) ** .6; return [x, y - .25 - (x > ox ? .35 * k : 0), y - .25 + (fat * f + .25) * (x > ox ? k : 1)] }, M.liner ? ink : dim(deep, [.55, .5, .5]), cl(.35 + .65 * L.lash + (M.liner || 0)))
  ribbon(g, t => { const x = mix(ix + 6, ox + .3, t), y = low(Math.min(ox - .1, x)) - 1.0 * ss(ox + .3, ox - 4, x), k = (.18 + .22 * (M.liner || 0)) * ss(0, .6, t); return [x, y - k, y + k] }, M.liner ? ink : deep, .26 * L.lash + .34 * (M.liner || 0))
  g.restore()
}
/** Тональная основа — тоже макияж: прячет родинки, пятна и красноту, выравнивает тон. Меняет только цвет, складки остаются */
export function cover(q, M) { const b = 1 - (M?.base || 0), o = { ...q }; if (b < 1) { for (const k of ['moles', 'freckles', 'spots', 'dark', 'veins', 'drink']) if (o[k]) o[k] *= b; o.blush = (o.blush ?? .4) * (.35 + .65 * b); o.pores = (o.pores ?? .4) * (.5 + .5 * b); o.even = 1 - b } return o }
/** Обе развёртки одна под другой: сверху левый глаз (x > 0), снизу правый */
export function eyeArt(Fs, d) { const c = new OffscreenCanvas(W, H * 2), g = c.getContext('2d'), M = typeof d.makeup === 'object' && d.makeup || {}, L = { ...LINES, ...d.lines }; for (const F of Fs) { g.save(); g.translate(0, F.side > 0 ? 0 : H); eye(g, F, d, M, L); g.restore() } return c }
