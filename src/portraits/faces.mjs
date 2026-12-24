/** Черты и выражения. Лицо собирается из обычных частей — брови, глаза, нос, рот, овал, — и каждая лишь немного
 *  отходит от нормального лица: людей различают мелочи, а крупные отклонения дают карикатуру. Народ, возраст
 *  и полнота добавляются в people.mjs. Ползунки `v-…` — свои, плавные; значения −1..1, как у морфов MakeHuman. */
const S = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const bell = (x, c, w) => Math.exp(-(((x - c) / w) ** 2))
/** Высота складки верхнего века над точкой x, исходные места */
export const lidFold = x => 7.386 - ((x - .345) / .19) ** 2 * .072
/** Каждый: (исходное место, значение) → сдвиг [x, y, z]. x — модуль, сторона вернётся потом */
const OWN = {
  'v-jaw': (x, y, z, v) => [x * .20 * v * S(7.15, 6.62, y) * S(5.75, 6.15, y) * S(-.55, .1, z), 0, 0],
  'v-face': (x, y, z, v) => [x * .13 * v * bell(y, 7.0, .55) * S(-.8, .1, z), 0, 0],
  'v-chin': (x, y, z, v) => { const k = S(6.52, 6.2, y) * S(5.75, 6.05, y) * S(.3, .9, z); return [0, -.13 * v * k, .10 * v * k] },
  'v-mid': (x, y, z, v) => [0, -.11 * v * S(7.2, 6.8, y) * S(5.5, 6.1, y) * S(.1, .7, z), 0],
  'v-ridge': (x, y, z, v) => { const k = bell(y, 7.50, .13) * S(.72, .35, x) * S(.7, 1.1, z); return [0, -.035 * v * k, .085 * v * k] },
  'v-bone': (x, y, z, v) => { const k = bell(x, .56, .20) * bell(y, 7.0, .17) * S(.2, .7, z); return [.085 * v * k, 0, .05 * v * k] },
  'v-hollow': (x, y, z, v) => { const k = bell(x, .54, .20) * bell(y, 6.70, .22) * S(.2, .7, z); return [-.07 * v * k, 0, -.05 * v * k] },
  'v-nose': (x, y, z, v) => { const k = S(.30, .10, x) * S(6.76, 6.90, y) * S(7.42, 7.12, y) * S(1.2, 1.4, z); return [x * .30 * v * k, -.03 * v * k, (v > 0 ? .10 : .035) * v * k] },
  'v-bridge': (x, y, z, v) => { const k = S(.20, .04, x) * bell(y, 7.18, .13) * S(1.1, 1.3, z); return [0, 0, .085 * v * k] },
  'v-tip': (x, y, z, v) => { const k = S(.22, .06, x) * bell(y, 6.98, .10) * S(1.35, 1.5, z); return [0, .075 * v * k, .01 * v * k] },
  // глаз целиком, вместе с веками: растёт объёмно из своего центра, поэтому шар не вылезает из век
  'v-eyes': (x, y, z, v) => { const k = .20 * v * S(.36, .17, Math.hypot(x - .315, (y - 7.285) * 1.15)) * S(.5, .9, z) * S(.09, .20, x); return [(x - .315) * k, (y - 7.285) * k * 1.12, (z - 1.245) * k] },
  // живое нижнее веко: щека поджимает его вверх, под ресницами собирается мягкий валик, ниже — лёгкая ложбинка
  'v-lid': (x, y, z, v) => {
    const side = S(.13, .22, x) * S(.56, .42, x), f = S(1.27, 1.33, z), up = S(7.30, 7.255, y) * S(7.10, 7.22, y)
    return [0, .026 * v * up * side * f, v * side * f * (.004 * up + .012 * bell(y, 7.200, .030) - .004 * bell(y, 7.125, .030))]
  },
  'v-lips': (x, y, z, v) => { const k = S(.34, .16, x) * bell(y, 6.585, .085) * S(1.1, 1.35, z); return [0, (y - 6.585) * .42 * v * k, .018 * v * k] },
  'v-mouth': (x, y, z, v) => { const k = S(.55, .32, x) * bell(y, 6.59, .16) * S(.8, 1.2, z); return [x * .24 * v * k, 0, 0] },
  // улыбка: рот натягивается вширь почти по прямой, губы тоньше и прижаты к зубам, щёки приподняты; уголки вверх едва заметно
  'v-smile': (x, y, z, v) => {
    const g = S(.54, .33, x) * bell(y, 6.59, .17) * S(.75, 1.15, z), c = S(.12, .31, x) * S(.56, .35, x) * bell(y, 6.59, .15) * S(.75, 1.1, z), lip = S(.38, .22, x) * bell(y, 6.585, .12) * S(1.0, 1.3, z)
    const cheek = bell(x, .47, .17) * bell(y, 6.93, .16) * S(.45, .9, z)
    return [v * (x * .27 * g + .025 * cheek), v * (.034 * c - (y - 6.585) * .30 * lip + .045 * cheek), v * (-.030 * g - .034 * c + .075 * cheek)]
  },
  'v-corner': (x, y, z, v) => [0, .055 * v * S(.06, .31, x) * S(.52, .33, x) * bell(y, 6.59, .15) * S(.75, 1.1, z), 0],
  'v-brow': (x, y, z, v) => [0, .075 * v * bell(y, 7.50, .11) * S(.75, .5, x) * S(.6, 1., z), 0],
  // масса под бровью: складка кожи наплывает на веко, к внешнему краю сильнее; само веко уходит глубже
  'v-hood': (x, y, z, v) => {
    const t = y - lidFold(x), side = S(.10, .22, x) * S(.565, .43, x) * S(.85, 1.1, z), k = S(-.016, .018, t) * S(.080, .024, t) * side * (.8 + .35 * S(.30, .48, x)), lid = S(-.05, -.03, t) * S(.004, -.014, t) * side
    return [0, -.080 * v * k, .075 * v * k + .05 * v * S(-.01, .05, t) * S(.30, .10, t) * side - .018 * v * lid]
  },
  'v-crown': (x, y, z, v) => [0, .16 * v * S(7.6, 8.5, y), 0],
}
export const OWN_SLIDERS = Object.keys(OWN)
/** Сдвинуть вершины своими ползунками; R — исходные места */
export function warp(P, R, m = {}) {
  const on = OWN_SLIDERS.filter(k => m[k]); if (!on.length) return P
  for (let i = 0; i < P.length; i += 3) {
    const X = R[i], y = R[i + 1], z = R[i + 2]; if (y < 5.5) continue
    const x = Math.abs(X), s = X < 0 ? -1 : 1
    for (const k of on) { const d = OWN[k](x, y, z, m[k]); P[i] += d[0] * s; P[i + 1] += d[1]; P[i + 2] += d[2] }
  }
  return P
}

/** Те же вершины, но складка века не тянет их вниз: по ним садятся брови */
export function browSeat(P, R, m = {}) {
  const v = m['v-hood']; if (!v) return P
  const Q = new Float32Array(P)
  for (let i = 0; i < P.length; i += 3) if (R[i + 1] > 7.3 && R[i + 1] < 7.6 && R[i + 2] > .8) { const h = OWN['v-hood'](Math.abs(R[i]), R[i + 1], R[i + 2], v); Q[i + 1] -= h[1]; Q[i + 2] += .016 * Math.min(1, Math.abs(h[1]) * 40 + h[2] * 20) }
  return Q
}

/** Части лица. название → ползунки */
export const PARTS = {
  // посадка бровей
  brow: {
    'ровные': {}, 'низкие': { 'v-brow': -.4, 'v-ridge': .2 }, 'высокие': { 'v-brow': .45 }, 'дугой': { 'eyebrows-angle:up': .25, 'v-brow': .2 },
    'прямые': { 'eyebrows-angle:up': -.15, 'v-brow': -.15 }, 'домиком': { 'eyebrows-angle:up': .4 },
  },
  eyes: {
    'миндальные': { 'eye-corner2:up': .2 }, 'круглые': { 'eye-height1': .2, 'eye-height3': .2, 'v-eyes': .15 }, 'узкие': { 'eye-height2': -.35 }, 'лисьи': { 'eye-corner2:up': .45, 'eye-corner1:up': -.15 },
    'опущенные': { 'eye-corner2:up': -.35 }, 'тяжёлые веки': { 'v-hood': .3, 'eye-eyefold': .2 }, 'открытые веки': { 'v-hood': -.35 }, 'глубокие': { 'eye-push1:out': -.35, 'v-ridge': .2 }, 'широко посаженные': { 'eye-trans:out': .3 }, 'близко посаженные': { 'eye-trans:out': -.3 },
  },
  nose: {
    'прямой': { 'nose-greek': .2 }, 'длинный': { 'nose-scale-vert': .45 }, 'короткий': { 'nose-scale-vert': -.35, 'v-tip': .15 }, 'с горбинкой': { 'nose-hump': .4, 'v-bridge': .2 }, 'курносый': { 'v-tip': .4, 'nose-scale-vert': -.15 },
    'широкий': { 'nose-width1': .3, 'nose-width2': .3, 'v-nose': .15 }, 'узкий': { 'nose-scale-horiz': -.4 }, 'мясистый': { 'nose-point-width': .4, 'nose-volume': .3 }, 'с опущенным кончиком': { 'v-tip': -.25, 'nose-scale-vert': .2 },
  },
  mouth: {
    'обычный': {}, 'широкий': { 'mouth-scale-horiz': .4 }, 'маленький': { 'mouth-scale-horiz': -.3, 'v-lips': .1 }, 'полный': { 'v-lips': .5 }, 'тонкий': { 'v-lips': -.35 }, 'с полной нижней губой': { 'mouth-lowerlip-volume': .45 }, 'с изгибом': { 'mouth-cupidsbow': .5 },
  },
  oval: {
    'овальный': { 'head-oval': .35 }, 'круглый': { 'head-round': .35, 'cheek-volume': .15 }, 'с крепкой челюстью': { 'v-jaw': .35, 'chin-bones': .2 }, 'вытянутый': { 'v-mid': .3, 'v-face': -.2 }, 'скуластый': { 'v-bone': .4, 'v-hollow': .25 },
    'сердечком': { 'v-jaw': -.3, 'chin-triangle': .25 }, 'худой': { 'v-hollow': .4, 'v-face': -.15 }, 'с ямкой на подбородке': { 'chin-cleft': .5, 'v-jaw': .15 }, 'с мягким подбородком': { 'v-chin': -.35 },
  },
}
/** Случайное лицо: по одной части каждого вида */
export function faceOf(pick) {
  const name = {}, m = {}
  for (const k in PARTS) { name[k] = pick(Object.keys(PARTS[k])); const p = PARTS[k][name[k]]; for (const x in p) m[x] = (m[x] || 0) + p[x] }
  return { name, m }
}

const eyes = v => ({ 'x-eye-left-slit': v, 'x-eye-right-slit': v }), open = v => ({ 'x-eye-left-opened-up': v, 'x-eye-right-opened-up': v })
const brows = v => ({ 'x-eyebrows-left:up': v, 'x-eyebrows-right:up': v }), inner = v => ({ 'x-eyebrows-left-inner-up': v, 'x-eyebrows-right-inner-up': v })
/** Выражения: ползунки мимики, folds — какие складки рисовать на коже (smile, stern) */
export const MOODS = {
  calm: { 'v-smile': .15 },
  smile: { 'v-smile': .85, 'v-corner': .15, 'v-lid': .6, ...eyes(.05) },
  grin: { 'v-smile': .9, 'v-corner': .85, 'x-mouth-parling': .85, 'x-mouth-elevation': .18, 'x-mouth-open': .09, 'mouth-scale-horiz': .2, 'v-lid': 1, ...eyes(.07) },
  smirk: { 'v-smile': .55, 'a-asym-mouth-1-l': .2, 'x-eyebrows-left-extern-up': .4, ...eyes(.12) },
  stern: { ...brows(-.4), 'eyebrows-angle:up': -.12, 'x-mouth-compression': .15 },
  scowl: { ...brows(-.6), 'eyebrows-angle:up': -.25, 'x-mouth-depression': .3, ...eyes(.12) },
  tired: { ...eyes(.3), ...inner(.2), 'eye-bag': .35, 'mouth-angles:up': -.15 },
  sad: { ...inner(.6), 'x-mouth-depression': .22, ...eyes(.1) },
  squint: { ...eyes(.35), ...brows(-.25), 'v-smile': .25 },
  sneer: { 'v-smile': .4, 'x-nose-left-elevation': .5, 'x-eyebrows-left-extern-up': .35, ...eyes(.2) },
  haughty: { ...brows(.25), 'mouth-angles:up': -.12, ...eyes(.25) },
  wide: { ...open(.3), ...brows(.5), 'x-mouth-parling': .15 },
}
export const FOLDS = { smile: 'smile', grin: 'smile', smirk: 'smile', stern: 'stern', scowl: 'stern', sneer: 'stern', squint: 'stern' }
export const moodOf = (t, pick) => MOODS[t.mood] ? t.mood : pick(['calm', 'calm', 'smile', 'smile', 'grin', 'smirk', 'smirk', 'stern', 'stern', 'scowl', 'tired', 'sad', 'squint', 'haughty', 'wide'])
