/** Формы мужского лица: чем костяк отличается от среднего. Это типажи, собранные по многим фотографиям, а не лица людей:
 *  каждая форма добавляется к смеси наборов (stock.mjs) вполсилы вместе со второй, поэтому портрета чьего-то лица не выходит.
 *  Строка: [надбавка к густоте бровей, ползунки] */
export const MOLDS = {
  'длинное': [.12, { 'head-scale-vert': .32, 'v-face': -.22, 'v-side': -.24, 'v-long': .22, 'nose-scale-vert': .28, 'chin-height': .22, 'mouth-lowerlip-height': .28, 'v-lower': .18, 'v-cover': .12 }],
  'скуластое': [.20, { 'cheek-bones': .35, 'v-bone': .48, 'v-jaw': -.22, 'v-hollow': .26, 'head-invertedtriangular': .28, 'v-ridge': .16, 'eye-corner2:up': .16, 'eyebrows-angle:up': .12, 'chin-width': -.15 }],
  'квадратное': [.10, { 'head-square': .55, 'v-jaw': .34, 'chin-width': .36, 'chin-bones': .30, 'v-chin': .24, 'cheek-bones': .14, 'v-side': .10, 'chin-prominent': .15 }],
  'массивное': [-.05, { 'head-fat': .28, 'v-face': .18, 'v-jaw': .46, 'neck-scale-horiz': .32, 'v-eyes': -.14, 'v-cover': .15, 'nose-scale-horiz': .16, 'nose-volume': .15, 'mouth-upperlip-height': -.16, 'v-mouth': -.08 }],
  'резкое': [-.08, { 'v-hollow': .55, 'v-bone': .52, 'cheek-bones': .25, 'v-side': -.18, 'nose-scale-horiz': -.14, 'mouth-upperlip-height': -.24, 'mouth-lowerlip-height': -.16, 'v-mouth': .10, 'v-cover': .16, 'v-ridge': .16 }],
  'обветренное': [-.12, { 'v-hollow': .42, 'head-scale-vert': .24, 'v-jaw': .16, 'chin-height': .14, 'v-long': .16, 'nose-hump': .22, 'v-cover': .20, 'v-mass': .15, 'v-corner': -.10, 'v-ridge': .12 }],
  'сухое': [-.15, { 'v-long': .30, 'nose-scale-vert': .30, 'v-hump': .28, 'v-face': -.18, 'v-jaw': -.20, 'nose-point-width': -.15, 'mouth-upperlip-height': -.30, 'mouth-lowerlip-height': -.18, 'v-cover': .18, 'forehead-scale-vert': .20 }],
  'широкое': [.05, { 'v-face': .28, 'v-side': .20, 'head-round': .22, 'v-eyes': -.12, 'v-cover': .22, 'v-mass': .16, 'chin-width': .10, 'v-tip': .16, 'v-long': -.12 }],
  'крупные черты': [.22, { 'v-lips': .18, 'nose-width3': .24, 'nose-scale-horiz': .20, 'v-jaw': .14, 'v-side': .08, 'v-eyes': .10, 'mouth-scale-horiz': .15, 'chin-width': .12 }],
  'глубокие глаза': [.14, { 'v-ridge': .34, 'eye-push1:out': -.22, 'v-cover': .26, 'v-mass': .22, 'eyebrows-trans:up': -.22, 'v-brow': -.24, 'v-bone': .15 }],
  'ясное': [0, { 'v-eyes': .28, 'v-bone': .24, 'head-oval': .30, 'mouth-lowerlip-height': .26, 'v-full': .20, 'nose-scale-vert': -.10, 'v-chin': .10, 'v-jaw': .04 }],
}
const NAMES = Object.keys(MOLDS), part = (s, k) => ((s * k) % 1 + 1) % 1
/** Две формы на лицо: главная почти целиком, вторая слабее. Берётся из номера лица и не трогает общий ряд случайных чисел */
export const moldOf = (seed, name) => {
  const a = name ? NAMES.indexOf(name) : Math.floor(part(seed, .5698403) * NAMES.length), b = (a + 1 + Math.floor(part(seed, .3819660) * (NAMES.length - 1))) % NAMES.length, wa = .75 + .35 * part(seed, .7244920), wb = .25 + .25 * part(seed, .2451223), m = {}
  for (const [i, w] of [[a, wa], [b, wb]]) for (const [k, v] of Object.entries(MOLDS[NAMES[i]][1])) m[k] = (m[k] || 0) + v * w
  return { m, thick: MOLDS[NAMES[a]][0] * wa + MOLDS[NAMES[b]][0] * wb }
}
/** Насколько открыто верхнее веко: 0 — спрятано под массой брови, 1 — видно целиком со складкой. Не зависит от формы лица: у любой бывают оба.
 *  Форма только сдвигает шансы: глубоким глазам и тяжёлой брови чаще достаётся спрятанное. `t.lids` задаёт явно */
const LIDS = { 'скрытые': 0, 'приоткрытые': .55, 'открытые': 1 }, HEAVY = { 'глубокие глаза': .20, 'обветренное': .10, 'массивное': .10, 'широкое': .05, 'ясное': -.20, 'скуластое': -.10, 'длинное': -.05 }
export const lidOf = (seed, name, want) => {
  if (want in LIDS) return LIDS[want]
  const q = part(seed, .8812714) - (HEAVY[name || NAMES[Math.floor(part(seed, .5698403) * NAMES.length)]] || 0)
  return q < .42 ? 0 : q < .62 ? .55 : 1
}
