/** Лицо человека — смесь двух-трёх целых людей из библиотеки (sitters.data.mjs). У живого лица нос, веки, челюсть и тени связаны между собой: собранные по отдельности из случайных чисел они человека не дают.
 *  Поэтому форма (ползунки) и кожа (public/portraits/faces) берутся у одних и тех же людей. Один человек всегда главный, но целиком не повторяется никто. */
import { rnd } from './grow.mjs'
import { SITTERS, SLIDES } from './sitters.data.mjs'
export const FW = 420, FH = 546
/** Человек из библиотеки: { m — ползунки, g — основа головы } */
const open = new Map(), read = i => { if (!open.has(i)) { const [sex, , , iris, g, l] = SITTERS[i], m = {}; for (let j = 0; j < l.length; j += 2) m[SLIDES[l[j]]] = l[j + 1] / 100; open.set(i, { sex, iris: iris / 100, g: g.map(v => v / 100), m }) } return open.get(i) }
const mean = {}
/** Среднее лицо по полу: от него считается, чем человек особенный */
const middle = sex => { if (mean[sex]) return mean[sex]; const L = SITTERS.map((_, i) => i).filter(i => SITTERS[i][0] === sex).map(read), m = {}; for (const q of L) for (const k in q.m) m[k] = (m[k] || 0) + q.m[k] / L.length; return mean[sex] = m }
/** Сколько людей соседнего возраста пускать к [молодому, зрелому, старому] */
const NEAR = [[1, .10, 0], [.30, 1, .03], [0, .05, 1]]
/** Кто позирует: [номер, доля, зеркально]. Главный почти всегда ровесник. age 0 молодой, 1 зрелый, 2 старый. clear — без прыщей, шрамов и пятен */
export function cast(seed, sex, age, dark, clear) {
  const r = rnd(seed * 113 + 29), pool = SITTERS.map((q, i) => [i, q]).filter(([, q]) => q[0] === sex).map(([i, q]) => [i, (clear && q[6] ? .02 : 1) * (q[2] === (dark ? 1 : 0) ? 1 : .002) * (q[1] === age ? 1 : NEAR[age][q[1]])])
  const out = []; for (let n = 0; n < 3 && pool.length; n++) { const w = ([i, v]) => n || SITTERS[i][1] === age ? v : v * .1; let t = r() * pool.reduce((s, q) => s + w(q), 0), j = 0; while (j < pool.length - 1 && (t -= w(pool[j])) > 0) j++; out.push(pool.splice(j, 1)[0][0]) }
  const a = .52 + .16 * r(), b = (1 - a) * (.55 + .25 * r()); return out.map((i, n) => [i, [a, b, 1 - a - b][n], r() < .5 ? 1 : 0])
}
const flip = k => k.endsWith(':l') ? k.slice(0, -1) + 'r' : k.endsWith(':r') ? k.slice(0, -1) + 'l' : k
/** Смесь форм. gain — насколько человек дальше от среднего, чем простая смесь */
export function sit(who, gain = 1.12) {
  const L = who.map(([i, w, z]) => { const q = read(i); if (!z) return [q, w]; const m = {}; for (const k in q.m) m[flip(k)] = /asym|askew|crook/.test(k) ? -q.m[k] : q.m[k]; return [{ ...q, m }, w] }), M = middle(L[0][0].sex), m = {}, sum = f => L.reduce((s, [q, w]) => s + f(q) * w, 0)
  for (const k of new Set([...Object.keys(M), ...L.flatMap(([q]) => Object.keys(q.m))])) { const c = M[k] || 0, v = c + (sum(q => q.m[k] || 0) - c) * gain; if (Math.abs(v) > .01) m[k] = /:[lr]$|asym/.test(k) ? v * .7 : v }
  const [sex, age, r0, r1, r2, weight, muscle] = L[0][0].g.map((_, j) => sum(q => q.g[j])); return { m, iris: sum(q => q.iris), sex, age, race: [r0, r1, r2], weight, muscle }
}
const blur = (A, R) => { let S = A; for (let p = 0; p < 2; p++) { const B = new Float32Array(A.length), C = new Float32Array(A.length), w = 1 / (2 * R + 1), lim = (v, n) => v < 0 ? 0 : v > n ? n : v; for (let c = 0; c < 3; c++) { for (let j = 0; j < FH; j++) { let s = 0; const o = j * FW; for (let i = -R; i <= R; i++) s += S[(o + lim(i, FW - 1)) * 3 + c]; for (let i = 0; i < FW; i++) { B[(o + i) * 3 + c] = s * w; s += S[(o + lim(i + R + 1, FW - 1)) * 3 + c] - S[(o + lim(i - R, FW - 1)) * 3 + c] } } for (let i = 0; i < FW; i++) { let s = 0; for (let j = -R; j <= R; j++) s += B[(lim(j, FH - 1) * FW + i) * 3 + c]; for (let j = 0; j < FH; j++) { C[(j * FW + i) * 3 + c] = s * w; s += B[(lim(j + R + 1, FH - 1) * FW + i) * 3 + c] - B[(lim(j - R, FH - 1) * FW + i) * 3 + c] } } } S = C } return S }
const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Кожа смеси, холст для oil.mjs. Крупный тон общий, а поры, морщинки и волоски бровей — только главного: иначе они двоятся. pix — картинки [Uint8 RGBA], brow — насколько брови темнее кожи, dye — их оттенок */
export function skinOf(who, pix, { brow = .7, dye = [0, 0, 0] } = {}) {
  const n = FW * FH, all = pix.map((P, k) => { const T = new Float32Array(n * 3), z = who[k][2]; for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) { const o = (j * FW + i) * 3, p = (j * FW + (z ? FW - 1 - i : i)) * 4; for (let c = 0; c < 3; c++) T[o + c] = P[p + c] / 255 * 2.9 - 2.2 } return T })
  const mix = new Float32Array(n * 3); all.forEach((T, k) => { const w = who[k][1]; for (let i = 0; i < T.length; i++) mix[i] += T[i] * w })
  const own = blur(all[0], 5), low = blur(mix, 5), t = new Float32Array(n * 3); for (let i = 0; i < t.length; i++) t[i] = low[i] + all[0][i] - own[i]
  // брови: у натурщика они могут быть белёсыми или чёрными, сила приводится к brow (темнота волоса, логарифм)
  const wide = blur(t, 26), D = new Float32Array(n), Z = new Float32Array(n), all0 = []
  for (let j = 0; j < FH; j++) { const y = 8.6 - (j + .5) / FH * 2.6, v = ss(7.36, 7.42, y) * ss(7.72, 7.62, y); if (v) for (let i = 0; i < FW; i++) { const a = Math.abs((i + .5) / FW * 2 - 1), o = j * FW + i; Z[o] = v * ss(.04, .10, a) * ss(.72, .62, a); D[o] = [0, 1, 2].reduce((s, c) => s + wide[o * 3 + c] - t[o * 3 + c], 0) / 3; if (Z[o] > .9 && a > .15 && a < .55) all0.push(D[o]) } }
  const has = Math.max(.12, all0.sort((a, b) => a - b)[all0.length * .93 | 0] || 0), k = Math.max(.45, Math.min(3, brow / has))
  for (let o = 0; o < n; o++) if (Z[o]) { const q = Z[o] * ss(has * .25, has * .8, D[o]); for (let c = 0; c < 3; c++) t[o * 3 + c] += q * ((k - 1) * (t[o * 3 + c] - wide[o * 3 + c]) + dye[c]) }
  for (let i = 0; i < t.length; i++) t[i] *= 100; return { w: FW, h: FH, t }
}
/** Дневной ровный свет и гладкая кожа, при которых роспись снималась с людей: с другими она врёт */
const LOOK = { noBrow: 1, lashes: 0, lipstick: -1, calm: 1, flush: 0, rosy: 0, under: 0, stubble: 0, brush: .10, grain: .35, pores: .1, shine: .25, warts: 0, blot: 0, eyeOut: .03, eyeClear: .8, eyeWide: 1, glint: [.085, .10, 1, .3], pupilR: .33, eyeWhite: '#c9b6aa', toothColor: '#d8c8bc', skinSat: .85, skinCon: 1 }
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
/** Под дневным светом кожа из палитры желтит, бледная выгорает, а цветная слишком ярка */
const tame = (h, dark, odd) => { const c = rgb(h), k = Math.min(1, 158 / (c[0] * .3 + c[1] * .59 + c[2] * .11)), g = (c[0] + c[1] + c[2]) / 3; return hex(odd ? c.map(v => (v + (g - v) * .16) * .92) : c.map((v, i) => v * k * (dark ? 1 : [1, .955, Math.min(1.05, .74 * c[0] / c[2])][i]))) }
/** НИП с лицом из библиотеки. m — ползунки d.m, их ссылку держит people.mjs. folk — черты народа поверх человека, odd — кожа не человеческого цвета */
export function sitLook(d, m, { seed, f, age, dark, thin = 0, folk = {}, odd, clear }) {
  const who = cast(seed, f ? 'f' : 'm', age, dark, clear), q = sit(who), own = d.weight
  for (const k in m) if (!/^(ear-|neck-)/.test(k)) delete m[k]; for (const k in q.m) if (!(k in m)) m[k] = q.m[k]; for (const k in folk) m[k] = (m[k] || 0) + folk[k]
  if (thin) m['cheek-inner'] = (m['cheek-inner'] || 0) - .3 * thin, m['v-hollow'] = (m['v-hollow'] || 0) + .12 * thin
  if (d.smile) for (const k in m) if (/^a-asym-(mouth|jaw|cheek)|:[lr]$/.test(k)) m[k] *= .25 // смеются обеими сторонами рта
  d.skinColor = tame(d.skinColor, dark, odd); const night = rgb(d.skinColor).reduce((a, b) => a + b) < 270 // у тёмной кожи белок глаза не светится
  Object.assign(d, LOOK, night ? { eyeWhite: '#a8978a' } : {}, d.eyeWhite && { eyeWhite: d.eyeWhite }, odd && { skinSat: d.skinSat, skinCon: d.skinCon }, { m, iris: q.iris, sex: q.sex, age: q.age, race: q.race, muscle: q.muscle, weight: q.weight + (own - .5) * .6 })
  for (const k in d.oils) if (typeof d.oils[k] === 'number') d.oils[k] = 0
  d.skin = d.skin.replace(/^\w+/, 'light'); delete d.brows; delete d.rest; delete d.stubble; d.cam.fill = .85; d.cam.dusk = .3
  const hc = rgb(d.browColor || d.hairColor), lum = hc.reduce((a, b) => a + b) / 765, sk = rgb(d.skinColor), g = c => Math.log((c[0] + c[1] + c[2]) / 3 + 8), dye = hc.map((v, i) => .7 * ((Math.log(v + 8) - g(hc)) - (Math.log(sk[i] + 8) - g(sk)))) // оттенок волос вместо оттенка кожи
  d.sat = { who, brow: Math.max(.32, Math.min(1.45, (f ? .92 : 1) * (1.75 - lum * 2.2))), dye }
}
