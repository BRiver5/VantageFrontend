/** Эльфы и тифлинги: у народа свой типаж, а не человек с приставленными ушами. Черты лица стягиваются к типажу, от человека остаётся KEEP.
 *  Всё случайное берётся из номера лица и не трогает общий ряд, поэтому остальные народы не меняются */
import { KINDS } from './horns.mjs'
const KEEP = .36, part = (s, k) => ((s * k) % 1 + 1) % 1
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')
/** Число или пара [женское, мужское] */
const ELF = { 'cheek-bones': .06, 'v-bone': [-.34, -.24], 'cheek-inner': 0, 'v-hollow': [-.42, -.26], 'forehead-temple': .34, 'nose-point:up': [.22, .10], 'nose-base:up': .05, 'nose-septumangle': 0, 'v-base': .20, 'nose-curve': [-.10, 0], 'nose-scale-depth': -.24, 'nose-trans:up': .1, 'cheek-volume': 0, 'head-scale-horiz': [-.22, -.16], 'head-invertedtriangular': .22, 'head-scale-vert': .02, 'nose-scale-vert': [-.12, .02], 'nose-scale-horiz': [-.34, -.26], 'v-nose': [-.45, -.30], 'nose-volume': -.12, 'nose-hump': 0, 'v-hump': 0, 'v-long': 0, 'v-tip': [0, -.05], 'nose-width3': -.18, 'nose-flaring': -.2, 'eye-scale': .10, 'v-eyes': [.92, .66], 'eye-corner2:up': .55, 'eye-corner1:up': -.16, 'v-wing': .45, 'eyebrows-angle:up': [.35, .42], 'v-cover': [.32, .48], 'v-mass': [.05, .16], 'v-lid2': [.05, .16], 'v-jaw': [-.36, -.16], 'chin-width': [-.28, -.14], 'v-chin': [-.05, .08], 'neck-scale-horiz': [-.28, -.10], 'neck-scale-vert': .08, 'v-face': 0, 'v-side': [-.16, -.10], 'eye-bag': -.2, 'v-ridge': [-.05, .10] }
const FIEND = { 'cheek-bones': .10, 'v-bone': [-.28, -.14], 'cheek-inner': 0, 'v-hollow': [-.36, -.14], 'forehead-temple': .28, 'nose-point:up': [.12, 0], 'nose-base:up': 0, 'nose-septumangle': -.1, 'v-base': .30, 'nose-scale-depth': -.16, 'nose-trans:up': .1, 'cheek-volume': 0, 'head-scale-horiz': -.08, 'head-invertedtriangular': .22, 'chin-triangle': [.28, .15], 'nose-scale-vert': [-.05, .05], 'nose-scale-horiz': [-.24, -.14], 'v-nose': [-.36, -.18], 'nose-volume': -.05, 'v-long': 0, 'nose-width3': -.06, 'eye-scale': .04, 'v-eyes': [.84, .58], 'eye-corner2:up': .42, 'eye-corner1:up': -.12, 'v-wing': .35, 'eyebrows-angle:up': [.40, .50], 'v-cover': [.40, .72], 'v-mass': [.08, .28], 'v-jaw': [-.28, .06], 'chin-width': [-.24, 0], 'v-chin': .06, 'neck-scale-horiz': [-.22, .05], 'neck-scale-vert': .02, 'v-side': -.08, 'eye-bag': 0, 'v-ridge': [.02, .28] }
/** Внутри народа лица тоже разные: добавка к типажу */
const TYPES = {
  elf: [
    { 'head-oval': .2, 'v-long': .12, 'head-scale-vert': .12, 'forehead-scale-vert': .15 }, // высокий и тонкий
    { 'v-face': .10, 'head-oval': .35, 'v-lips': .16, 'v-eyes': .10, 'v-jaw': .10, 'eyebrows-angle:up': -.25 }, // мягкий
    { 'v-bone': .16, 'cheek-bones': .14, 'eye-corner2:up': .20, 'eye-trans:out': .22, 'nose-scale-vert': -.12, 'v-jaw': -.10, 'v-chin': -.08 }, // дикий
    { 'nose-hump': .28, 'v-long': .10, 'chin-prominent': .25, 'v-ridge': .15, 'v-lips': -.10, 'v-hollow': .10 }], // гордый
  fiend: [
    { 'chin-triangle': .22, 'v-hollow': .14, 'nose-hump': .22, 'v-jaw': -.14, 'v-long': .10 }, // острый
    { 'v-jaw': .30, 'chin-width': .25, 'v-ridge': .22, 'nose-scale-horiz': .22, 'neck-scale-horiz': .20, 'head-square': .25 }, // тяжёлый
    { 'head-oval': .30, 'v-eyes': .10, 'v-lips': .14, 'v-bone': -.08, 'v-hollow': -.12 }, // мягкий
    { 'eye-corner2:up': .22, 'eyebrows-angle:up': .15, 'nose-scale-vert': -.12, 'nose-point:up': .15, 'v-bone': .12, 'eye-trans:out': .15 }], // хищный
}
/** [цвет, глубокий тон, румянец, пятна] — цвет тёмный: свет в портрете поднимает его примерно на треть */
const SKINS = {
  'красная': ['#7d4238', '#2c0c10', .25, .7], 'багровая': ['#5c2b30', '#1d070d', .20, .7], 'лиловая': ['#6d5c76', '#2a1840', .30, .7], 'синяя': ['#465a77', '#141d3c', .15, .7], 'серая': ['#767273', '#2e2833', .25, .6],
  'белая': ['#b9bcc0', '#7c7f96', .35, .25], 'голубоватая': ['#9fb0bd', '#5b6c8c', .30, .3], 'голубая': ['#6f93a3', '#2f5068', .10, .5], 'зеленоватая': ['#7f9f8c', '#38594f', .10, .5],
  'чёрная': ['#3f3d49', '#15131f', .15, .4], 'тёмно-серая': ['#575865', '#25232f', .15, .4], 'тёмно-лиловая': ['#51435c', '#211530', .20, .4],
}
const EARS = { elf: { len: .98, up: .58, back: .50, out: .36, slim: .84, curl: .10 }, half: { len: .42, up: .55, back: .40, out: .16, slim: .62 }, fiend: { len: .62, up: .42, back: .60, out: .26, slim: .80, curl: 0 } }
export const kinOf = p => /тифлинг/.test(p) ? 'fiend' : /полуэльф/.test(p) ? 'half' : /эльф|дроу/.test(p) ? 'elf' : null
/** Лицо: m — ползунки, уже собранные как у человека */
export function kinFace(m, kind, f, seed, old, own = KEEP) {
  const i = f ? 0 : 1, val = v => Array.isArray(v) ? v[i] : v, half = kind === 'half', base = kind === 'fiend' ? FIEND : ELF, T = TYPES[kind === 'fiend' ? 'fiend' : 'elf'][Math.floor(part(seed, .6180339) * 4)], keep = half ? Math.max(.72, own) : own, G = {}
  for (const k in base) G[k] = val(base[k]); for (const k in T) G[k] = (G[k] || 0) + T[k]
  for (const k in G) m[k] = G[k] * (half ? .8 : 1) + ((m[k] || 0) - G[k] * (half ? .8 : 1)) * keep
  if (old && !half) m['v-cover'] = Math.min(.95, (m['v-cover'] || 0) + .25), m['v-hollow'] = (m['v-hollow'] || 0) + .12
  if (!f && !half) m['b-orb'] = Math.min(0, m['b-orb'] || 0), m['b-mid'] = (m['b-mid'] || 0) + .10
  m['ear-elf'] = 0; m['ear-scale'] = (m['ear-scale'] || 0) * .4; m['ear-wing'] = Math.min(.1, m['ear-wing'] || 0)
}
const EL = { long: ['elfPart', 'elfHalf', 'elfFrame', 'elfTail', 'elfSide', 'longStraight', 'elfFrame', 'elfBack', 'elfVeil'], braid: ['elfPlait', 'elfBraids', 'elfPlait'], curl: { f: ['elfWave', 'waveMane', 'elfSide', 'waveShag'], m: ['elfWave', 'curlBack', 'wavesBack', 'waveShag'] }, short: { f: ['elfCrop', 'elfBob', 'curtain', 'messyBack', 'elfCrop'], m: ['sweptGold', 'elfBob', 'messyBack', 'sleekPart', 'elfCrop', 'curtain', 'slickWet', 'backNape'] } }
/** Чёлка прятала бы рога, поэтому у тифлингов короткие волосы зачёсаны */
const SWEPT = { f: ['elfCrop', 'elfBob', 'elfCrop', 'sweptLight'], m: ['sweptGold', 'messyBack', 'elfBob', 'backNape', 'elfCrop', 'slickWet', 'brushUp'] }
const TAN = { 'медная': '#8d6049', 'бронзовая': '#8f6a50', 'смуглая': '#a37a5e' }
/** Кожа, уши, глаза, рога, волосы */
export function kinLook(d, kind, t, f, old) {
  const s = d.seed, q = k => part(s, k), one = (l, k) => l[Math.floor(q(k) * l.length)], fiend = kind === 'fiend'
  const E = EARS[kind], j = (v, k, a) => v * (1 + a * (2 * q(k) - 1)); d.ear = { len: j(E.len, .7320508, .22), up: j(E.up, .4142135, .22), back: j(E.back, .2360679, .25), out: j(E.out, .6457513, .35), slim: E.slim, curl: (E.curl || 0) * 2 * q(.3166247) }
  const S = SKINS[t.skin]; if (kind !== 'half' && TAN[t.skin]) d.skinColor = TAN[t.skin]
  if (/син|зел|бордов|бел|серебр|розов/.test(t.hair || '')) d.hairTip = undefined // выгоревшие концы бывают только у природных цветов
  if (S) { d.skinColor = S[0]; d.deep = S[1]; d.tone = [1, S[3], fiend && q(.8740320) < .38 ? .55 : !fiend && q(.8740320) < .15 ? .25 : 0, /красн|багр/.test(t.skin) ? .30 : .75]; d.rosy = S[2]; d.flush = S[2] * .8; d.under = .10; d.skinSat = .42; d.lipColor = mix(S[0], S[1], .52); d.lipstick = .80 }
  else if (kind !== 'half') d.deep = mix(d.skinColor, fiend ? '#4a1216' : '#6a3236', .62), d.tone = [fiend ? .62 : .32, .3, 0, .2]
  if (kind === 'elf') d.calm = .5, d.shine = 1.15, d.pores = .15, d.grain = f ? .5 : .65
  if (fiend) {
    const w = q(.5426406), c = t.eyes === 'чёрные' ? '#8a4a2c' : d.eyeColor; d.pupil = 1; d.slit = 0; d.eyeWhite = undefined; d.eyeColor = c
    if (t.eyes === 'чёрные') d.eyeWhite = '#1d1512', d.eyeLit = .9; else if (w < .42) d.eyeWhite = mix(c, '#0c0606', .74), d.eyeLit = .9; else if (w < .74) d.eyeWhite = '#171114', d.eyeLit = .7; else d.eyeLit = .35, d.slit = q(.1622776) < .5 ? 1 : 0
    const h = d.horns || 'short', shape = one(KINDS[h] || ['short'], .4641016), size = j(f ? .92 : 1.04, .2915026, .14), col = one([['#2b2422', '#15110f'], ['#6d5b47', '#b6a283'], ['#4a3a30', '#8d7860'], ['#3a2a26', '#1c1412'], ['#7d705e', '#3a2f28'], [mix(S ? S[1] : '#4a3a30', '#2a2220', .4), '#16100f']], .8309518)
    d.horn = { shape, size, thick: j(1, .1231056, .14), color: col[0], tip: col[1], ...(h === 'broken' ? { snap: .34 + .26 * q(.7445626), side: q(.0710678) < .5 ? 1 : -1 } : {}) }; d.horns = undefined; d.bite = { ...d.bite, fang: .35 + .30 * q(.3851648) }
  } else if (t.people === 'дроу' && !d.eyeWhite) d.eyeLit = .45
  if (d.hair && kind !== 'half' && d.hair !== 'fire') { const g = f ? 'f' : 'm', l = t.hair_style === 'коса' ? EL.braid : t.hair_style === 'длинные' ? EL.long : t.hair_style === 'кудри' ? EL.curl[g] : (fiend ? SWEPT : EL.short)[g]; d.hair = one(l, .9282032); d.loose = undefined }
  if (!f && kind !== 'half' && (!fiend || q(.2169905) < .6)) d.temples = 7.32
}
