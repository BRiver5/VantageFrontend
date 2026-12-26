/** Лицо НИП: смесь двух-трёх целых людей из likeness.data.mjs. У живого лица глаз, бровь, кость под ней, нос и губы связаны, поэтому берутся связками с одного человека и складываются с такими же связками другого.
 *  Главный человек даёт чуть больше половины, поэтому лицо остаётся лицом, а не средним. Мелочи (морщины, родинки, волоски) не смешиваются: их рисует flesh.mjs по номеру НИП.
 *  Веку форму не задают: её делает край бровной кожи (lid.mjs). Кожа, свет и макияж ни с кого не сняты — это правила ниже. */
import { rnd } from './grow.mjs'
import { PEOPLE, SLIDES } from './likeness.data.mjs'
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = c => '#' + c.map(v => cl(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join(''), blend = (a, b, t) => hex(rgb(a).map((v, i) => mix(v, rgb(b)[i], t))), luma = h => { const c = rgb(h); return c[0] * .3 + c[1] * .59 + c[2] * .11 }
/** Где у глаза и брови лежат точки: x от середины яблока к виску, сотые */
const LOW = [.18, .34, .5, .66, .82], SKIN = [-13, -10, -6.5, -3, .5, 5, 9.5, 13.5, 17], T9 = Array.from({ length: 9 }, (_, i) => i / 8)
export const FW = 37, FH = 46, FRAME = { x0: -.784, y1: 8.044, s: .044, w: FW, h: FH }
/** Какие числа в точках носа и губ парные: правая сторона, левая */
const PAIR = [1, 1, 1, 1, 1, 1, 0, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0]
const open = new Map(), read = i => {
  if (open.has(i)) return open.get(i)
  const [sex, age, kin, g, l, eyes, brows, pins, deep] = PEOPLE[i], m = {}; for (let j = 0; j < l.length; j += 2) m[SLIDES[l[j]]] = l[j + 1] / 100
  const b = atob(deep), form = new Float32Array(FW * FH); for (let j = 0; j < form.length; j++) form[j] = (b.charCodeAt(j) << 24 >> 24) * 2
  const q = { sex, age, kin, g: g.map(v => v / 100), m, eyes: eyes.map(e => e.map(v => v / 10)), brows: brows.map(e => e.map(v => v / 10)), pins: pins.map(v => v / 10), form }; open.set(i, q); return q
}
const swap = k => k.endsWith(':l') ? k.slice(0, -1) + 'r' : k.endsWith(':r') ? k.slice(0, -1) + 'l' : k
/** Тот же человек в зеркале */
const mirror = q => {
  const m = {}; for (const k in q.m) { const v = /asym|askew|crook/.test(k) ? -q.m[k] : q.m[k]; m[swap(k)] = v }
  const pins = []; let j = 0; for (const p of PAIR) { const n = p ? 4 : 2, v = q.pins.slice(j, j + n); if (p) pins.push(-v[2], v[3], -v[0], v[1]); else pins.push(-v[0], v[1]); j += n }
  const form = new Float32Array(FW * FH); for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) form[y * FW + x] = q.form[y * FW + FW - 1 - x]
  return { ...q, m, pins, form, eyes: [q.eyes[1], q.eyes[0]], brows: [q.brows[1], q.brows[0]] }
}
/** Какие народы библиотеки годятся для происхождения НИП. N север и запад Европы, S юг и Ближний Восток, I Индия, A и H Африка, E Дальний Восток, C степь, P острова и юго-восток, M Америка */
export const KIN = {
  north: { N: 1 }, west: { N: 1, S: .12 }, slavic: { N: 1, C: .05 }, highland: { N: 1, S: .6 }, south: { S: 1, N: .15 }, desert: { S: 1, I: .35, H: .1 }, india: { I: 1, S: .25, H: .15 },
  steppe: { C: 1, E: .5, P: .2 }, east: { E: 1, C: .25 }, southeast: { P: 1, E: .5, C: .3 }, africa: { A: 1, H: .45 }, horn: { H: 1, A: .3, I: .2 }, americas: { M: 1, P: .7, C: .3 }, islands: { P: 1, H: .4, M: .3 },
}
/** Возраст людей рядом с нужным: [молодому, зрелому, старому] */
const NEAR = [[1, .22, 0], [.25, 1, .06], [0, .25, 1]]
/** Кто сложится в это лицо: [номер, доля, зеркально] */
export function cast(seed, sex, age, kin) {
  const r = rnd(seed * 113 + 29), out = []; let pool = PEOPLE.map((q, i) => [i, q[0] === sex && q[2] !== 'x' ? (kin[q[2]] || 0) * NEAR[age][q[1]] : 0]).filter(q => q[1] > 0)
  if (pool.length < 3) pool = PEOPLE.map((q, i) => [i, q[0] === sex && q[2] !== 'x' ? (kin[q[2]] || 0) + 1e-4 : 0]).filter(q => q[1] > 0) // ровесников своего народа мало: берём любой возраст
  for (let n = 0; n < 3 && pool.length; n++) { let t = r() * pool.reduce((s, q) => s + q[1], 0), j = 0; while (j < pool.length - 1 && (t -= pool[j][1]) > 0) j++; out.push(pool.splice(j, 1)[0][0]) }
  const a = .54 + .14 * r(), b = (1 - a) * (.55 + .25 * r()); return out.map((i, n) => [i, [a, b, 1 - a - b][n], r() < .5 ? 1 : 0])
}
/** Нос и губы ровнее: перекос рта на снимке — чаще поворот головы, а не черта */
const level = (p, t) => { const o = p.slice(); let j = 0; for (const two of PAIR) { if (two) { const x = (p[j + 2] - p[j]) / 2, y = (p[j + 1] + p[j + 3]) / 2; o[j] = mix(p[j], -x, t); o[j + 2] = mix(p[j + 2], x, t); o[j + 1] = mix(p[j + 1], y, t); o[j + 3] = mix(p[j + 3], y, t) } else o[j] = p[j] * (1 - t); j += two ? 4 : 2 } return o }
const mean = {}
const middle = sex => mean[sex] ||= (() => { const L = PEOPLE.map((q, i) => i).filter(i => PEOPLE[i][0] === sex && PEOPLE[i][2] !== 'x').map(read), m = {}, avg = f => f(L[0]).map((_, j) => L.reduce((s, q) => s + f(q)[j], 0) / L.length); for (const q of L) for (const k in q.m) m[k] = (m[k] || 0) + q.m[k] / L.length; return { m, pins: avg(q => q.pins), eyes: [0, 1].map(s => avg(q => q.eyes[s])), brows: [0, 1].map(s => avg(q => q.brows[s])) } })()
/** Размах крупных форм (челюсть, овал, рот, лоб): с ним смеси отличаются друг от друга так же, как живые люди библиотеки. Замер: разброс челюсти у людей 7,8 %, у смесей без него 5,3 % */
const WIDE = 1.55
/** Складывает людей. gain возвращает лицу то, что съедает среднее: смесь троих всегда ближе к середине, чем каждый из них */
export function stir(who, gain = 1.22) {
  const L = who.map(([i, w, z]) => [z ? mirror(read(i)) : read(i), w]), M = middle(L[0][0].sex), sum = f => L.reduce((s, [q, w]) => s + f(q) * w, 0), push = (f, c) => c.map((c, j) => c + (sum(q => f(q)[j]) - c) * gain)
  const m = {}; for (const k of new Set([...Object.keys(M.m), ...L.flatMap(([q]) => Object.keys(q.m))])) { const c = M.m[k] || 0, v = c + (sum(q => q.m[k] || 0) - c) * (gain === 1 || /nose|alae|dorsum|wing/.test(k) ? gain : WIDE); if (Math.abs(v) > .01) m[k] = /asym|askew|crook/.test(k) ? v * .25 : /:[lr]$/.test(k) ? v * .4 : v }
  const form = new Float32Array(FW * FH), k = Math.min(1.25, 1 / Math.sqrt(who.reduce((s, q) => s + q[1] ** 2, 0))); for (const [q, w] of L) for (let j = 0; j < form.length; j++) form[j] += q.form[j] * w * k
  // стороны лица у смеси похожи больше, чем у снимка: часть разницы там — поворот головы
  const calm = (a, t) => [0, 1].map(s => a[s].map((v, j) => mix(v, (a[0][j] + a[1][j]) / 2, t)))
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW >> 1; x++) { const a = y * FW + x, b = y * FW + FW - 1 - x, c = (form[a] + form[b]) / 2; form[a] = mix(form[a], c, .7); form[b] = mix(form[b], c, .7) }
  return { m, form, pins: level(push(q => q.pins, M.pins), .82), eyes: calm([0, 1].map(s => push(q => q.eyes[s], M.eyes[s])), .5), brows: calm([0, 1].map(s => push(q => q.brows[s], M.brows[s])), .45), g: L[0][0].g.map((_, j) => sum(q => q.g[j])) }
}
/** Три постановки света: мягкий боковой, высокий, вечерний с контровым. side — с какой стороны главный */
const LIGHTS = [
  { key: [.62, .52, .72, .62], fill: [-.70, .18, .75, .11], rim: [-.80, .35, -.50, .20], sky: .17 },
  { key: [.30, .74, .62, .58], fill: [-.55, .02, .85, .13], rim: [.85, .30, -.45, .16], sky: .19 },
  { key: [.78, .36, .55, .60], fill: [-.60, .30, .75, .09], rim: [-.88, .40, -.25, .30], sky: .15 },
]
export function lamps(n, side) {
  const Q = LIGHTS[n % LIGHTS.length], L = [], put = ([x, y, z, w], spread, k) => { for (let i = 0; i < k; i++) { const a = i / k * 6.2832; L.push([(x + spread * Math.cos(a)) * side, y + spread * Math.sin(a), z, w / k]) } }
  put(Q.key, .20, 6); put(Q.fill, .25, 4); put(Q.rim, .08, 2); for (let i = 0; i < 12; i++) { const y = .85 - i * .10, h = Math.sqrt(1 - y * y), a = i * 2.4; L.push([Math.cos(a) * h, y, Math.abs(Math.sin(a)) * h + .2, Q.sky / 12]) }
  return { light: L, sun: [Q.key[0] * side, Q.key[1], Q.key[2]] }
}
/** Кожа по возрасту: o 0..1; складки и обвисание растут не ровно, а к старости быстрее */
const flesh = (r, o, f, { thin, fat, dark, sun }) => {
  const q = o ** 1.5, j = (a, b) => a + (b - a) * r()
  return { age: o, sag: q * j(.4, .75), fat: cl(.35 + fat * .5, 0, 1), thin: cl(.12 + thin * .45, 0, 1), sun: sun ?? j(.05, .35) + .2 * o, dry: q * .6, brow: .05 + q * j(.35, .95), frown: .03 + q * j(.1, .55), joy: .04 + q * j(.3, .9), bags: .06 + q * j(.3, .7), fold: j(.06, .20) + q * j(.35, .65), foldOut: j(.1, .45), foldLen: q * j(.2, .8), mario: q * j(.2, .6), lipline: q * j(.2, .7), jowl: q * j(.15, .5) + fat * .1, neck: q * .5, wattle: q * .3,
    moles: j(0, .22), spots: o > .75 ? j(.1, .4) : 0, veins: 0, blush: j(.25, .5) * (dark ? .6 : 1), dark: j(.30, .55) + .15 * o, pores: f ? .28 : .42, shine: j(.25, .42) * (dark ? .5 : 1), ala: .24, nostril: .35, crease: 1, hood: 1, liner: .3, mass: (f ? .30 : .70) + .15 * q, massIn: f ? .15 : .45, massOut: f ? .15 : .35, socket: f ? .34 : .55 }
}
/** Женский и мужской румянец по местам лица (tone.mjs): лоб желтее, нос и щёки теплее, челюсть холоднее */
const tones = (r, f, dark) => { const k = (dark ? .55 : 1) * (.7 + .6 * r()), z = (...c) => c.map(v => 1 + (v - 1) * k); return { forehead: z(1.0, 1.02, .99), temple: z(.97, .98, .99), lid: z(.90, .82, .84), nose: z(1.07, .95, .93), cheek: z(1.08, .96, .95), lip: f ? z(.99, .96, .97) : z(.92, .92, .95), chin: f ? z(1.02, .97, .95) : z(.94, .92, .93), jaw: f ? z(.99, .98, .97) : z(.87, .90, .93), neck: z(.95, .94, .92) } }
/** Губы своего цвета кожи: светлее и розовее у светлых, темнее и теплее у тёмных */
const lipOf = (skin, f, dark, r) => { const s = rgb(skin), k = dark ? [.88, .62, .66] : f ? [.92, .55, .58] : [.88, .62, .62], t = .85 + .3 * r(); return hex(s.map((v, i) => v * (1 + (k[i] - 1) * t))) }
/** Общая поправка сборки: наши кадры спереди прогнаны через тот же распознаватель точек, что и снимки (portrait-bench/lab/pxe.py), и средний сдвиг пропорций обращён в ползунки */
const FIX = { f: { 'v-chin': -.36, 'v-gon': .10, 'v-wide1': .38, 'v-wide2': .45, 'v-long': .10 }, m: { 'v-chin': -.36, 'v-gon': .28, 'v-wide1': .30, 'v-wide2': .42, 'v-long': -.30 } }
/** Кожа людей на снимках розовее, чем на палитре народов: синего больше, а не красного меньше */
const rosy = c => { const [r, g, b] = rgb(c), l = luma(c), k = cl((l - 60) / 90, 0, 1); return hex([mix(r, g * 1.29, .45 * k), g, mix(b, g * .87, .30 + .30 * k)].map(v => v * (1 - .05 * k))) }
/** Что мимика делает с глазом: [открытие, на сколько щека поднимает нижнее веко] */
const SQUINT = { smile: [.94, .5], grin: [.86, 1.1], laugh: [.76, 1.5], smirk: [.92, .4], scowl: [.90, .5], tired: [.80, 0], squint: [.72, 1], sneer: [.84, .6], haughty: [.82, 0], wide: [1.18, -.2], stern: [.94, .2], sad: [.95, 0] }
/** Лицо вместо собранного из ползунков. d — описание портрета, m — его ползунки (на них смотрит и people.mjs), folk — черты народа поверх человека */
export function alike(d, m, { seed, f, age, kin, thin = 0, fat = 0, dark, odd, folk = {}, side = 1, mood, who = cast(seed, f ? 'f' : 'm', age, kin) }) {
  const r = rnd(seed * 457 + 91), q = stir(who, who.length > 1 ? 1.22 : 1), own = d.weight, o = [[.08, .18], [.34, .56], [.80, 1]][age], old = o[0] + (o[1] - o[0]) * r()
  for (const k in m) if (!/^(ear-|neck-)/.test(k)) delete m[k]; for (const k in q.m) if (!(k in m)) m[k] = q.m[k]; for (const x of [FIX[f ? 'f' : 'm'], folk]) for (const k in x) m[k] = (m[k] || 0) + x[k]; if (!odd) d.skinColor = rosy(d.skinColor)
  if (thin) m['cheek-inner'] = (m['cheek-inner'] || 0) - .3 * thin, m['v-hollow'] = (m['v-hollow'] || 0) + .12 * thin
  const [sex, years, r0, r1, r2, weight, muscle] = q.g, heavy = f ? [.10, .16, .24].map(v => v + .12 * r() + .12 * old) : [0, 1, 2].map(i => [.40, .62, .66][i] + (r() - .4) * .4 + .1 * old), lash = f ? .60 + .35 * r() : .14, mass = heavy.map(v => cl(v, 0, 1))
  const eye = e => { const [ix, iy, ox, oy, op] = e, [down, up] = SQUINT[mood] || [1, 0], y = cl(op - (f ? 0 : .2) - .4 * old, 3.6, 9.2) * down; return { I: [ix, iy], O: [ox, oy], open: y, W: LOW.map((t, i) => [ix + (ox - ix) * t, e[5 + i] + up * Math.sin(Math.PI * t) ** .7]), skin: SKIN.map((x, i) => [x, e[10 + i]]), iris: [cl(e[19], -1.5, 1.5) * .5, e[20], cl(e[21], 5.6, 6.2)], tail: [ox + e[22] * (f ? .55 : .35), oy + e[23] * .7], mass, fill: f ? .42 - .25 * old : .08 } }
  const trace = b => { const lo = i => b[2 + i], hi = i => Math.max(b[2 + i] + .3, b[11 + i]); return T9.map((t, i) => { const m = (lo(i) + hi(i)) / 2, h = (hi(i) - lo(i)) / 2 * (1 + .35 * cl((t - .6) / .25, 0, 1)) + .25 * cl((t - .7) / .2, 0, 1); return [b[0] + (b[1] - b[0]) * t, m - h, m + h] }) }, skin = d.skinColor, hair = d.browColor || d.hairColor, pale = cl((luma(hair) - 70) / 90, 0, 1), deep = rgb(skin).reduce((a, b) => a + b) < 270
  const E = q.eyes.map(eye), shift = (r() - .5) * .8 * (1 - pale); for (const k of ['canvas', 'oils', 'face', 'spots', 'sat', 'brow', 'lash', 'rest', 'deep', 'tone', 'flush', 'rosy', 'under']) if (!(odd && /deep|tone/.test(k))) delete d[k]
  Object.assign(d, {
    m, who, sex, age: years, race: [r0, r1, r2], muscle, weight: weight + (own - .5) * .6, even: 1, flush: 0, rosy: 0, under: 0, calm: 1, level: 0, grain: 0,
    form: { ...FRAME, c: q.form }, formK: .92 - .25 * old, eyes: { r: E[0], l: E[1] }, pins: tight(Array.from({ length: q.pins.length / 2 }, (_, i) => [q.pins[i * 2], q.pins[i * 2 + 1]]), /grin|laugh/.test(mood) ? .30 : mood === 'smile' ? .10 : 0).map((p, i) => { const [k, y] = HOLE[i] || [1, 0]; return HALF.has(i) ? [null, p[1] + y] : [p[0] * k, p[1] + y] }), bone: f ? 2.5 : .6, sink: f ? 5 : 2,
    profile: { sex: f ? 'f' : 'm', tip: gauss(r) * 1.1 + (r2 > .5 ? -1 : 0) + (r1 > .5 ? -.8 : 0), hump: gauss(r) * 1.1 + (r2 > .5 || r1 > .5 ? -.4 : .2), root: gauss(r) * .7 - (r2 > .5 ? .6 : 0), lift: gauss(r) * .7 - (f ? .7 : 0) - .4 * old, ul: gauss(r) * .7 + (r1 > .5 ? 1.7 : r2 > .5 ? .7 : 0) - .9 * old, ll: gauss(r) * .6 + (r1 > .5 ? 1.7 : r2 > .5 ? .7 : 0) - .6 * old, chin: gauss(r) * .8 + .3 * old, glab: gauss(r) * .6, fore: gauss(r) * .8, cheek: gauss(r) * .6 + (r2 > .5 ? .8 : 0) - .4 * old },
    plump: (f ? .003 : .012) + .014 * thin,
    skull: { long: gauss(r) * 9 - (r2 > .5 ? 14 : 2), slope: gauss(r) * 3 + (f ? 0 : 3), nape: 3 + gauss(r) * 4 },
    tones: odd ? undefined : tones(r, f, dark), lipColor: odd ? d.lipColor || blend(skin, '#5a3036', .40) : lipOf(skin, f, deep, r), lipstick: 1.6, gloss: f ? .24 : .14, shine: deep ? .34 : .6, lashes: lash, lashK: 1, eyeColor: odd ? d.eyeColor : blend(d.eyeColor || '#5a4630', '#6b6a5c', .34), eyeWhite: d.eyeWhite || (deep ? '#b3a496' : '#c6b7ab'), eyeOut: undefined, noBrow: d.noBrow,
    browColor: pale > 0 ? blend(hair, grey(hair) ? '#5f5b57' : '#4a3626', .30 + .25 * pale) : hair, brows: { deep: mix(f ? .58 : .70, .42, pale), full: f ? .8 : .95, wild: f ? .05 : .12 + .15 * old, neat: f ? 1 - .5 * old : 0, trace: { r: trace(q.brows[0]).map(([x, a, b]) => [x, a + shift, b + shift]), l: trace(q.brows[1]).map(([x, a, b]) => [x, a - shift, b - shift]) }, y: [1, 2, 3, 3, 1], w: [24, 27, 26, 22, 11], thick: 1 },
    lines: { lash: f ? .42 : .55, crease: f ? .75 : .95, fold: old > .7 ? .4 : 0, rim: .42, bag: .28 + .25 * old }, flesh: flesh(r, old, f, { thin, fat, dark }),
  })
  d.brow = 'traced'; if (!f && !d.beard) d.stubble = Math.max((d.stubble || 0) * 1.1, [.04, .14, .12][age] + .16 * r() * (r1 > .5 ? .4 : 1)), d.stubbleColor ||= d.browColor; d.skin = d.skin.replace(/^\w+/, 'light')
  Object.assign(d.cam, lamps(Math.floor(r() * 3), side), { fill: .85, dusk: .3 }); if (deep) for (const l of d.cam.light) l[3] *= 1.28 // тёмную кожу снимают с большим светом, иначе черты уходят в тень
}
/** Белые и седые волосы: брови к ним серые, а не рыжеватые */
const grey = h => { const c = rgb(h); return Math.max(...c) - Math.min(...c) < 34 }
const gauss = r => (r() + r() + r() - 1.5) / 1.5
/** Улыбка растягивает губы: чем шире, тем они тоньше. Каждая точка каймы подходит к линии смыкания, k — на какую долю */
const LIPS = { 16: 21, 17: 22, 18: 23, 19: 24, 20: 25, 26: 21, 27: 22, 28: 23, 29: 24, 30: 23, 31: 24, 32: 25 }
const tight = (p, k) => k ? p.map((q, i) => LIPS[i] === undefined ? q : [q[0], q[1] + (p[LIPS[i]][1] - q[1]) * k]) : p
/** У этих точек держится только высота: верх ноздрей и низ кончика */
const HALF = new Set([10, 11, 13])
/** Распознаватель ставит край ноздри по краю крыла: само отверстие уже и ниже, крыло подворачивается под него. [доля ширины, сдвиг высоты] */
const HOLE = { 4: [1, -.7], 5: [1, -.7], 6: [1.18, -.2], 7: [1.18, -.2], 8: [.84, -1.6], 9: [.84, -1.6], 10: [1, -1.4], 11: [1, -1.4], 13: [1, -.6] }
