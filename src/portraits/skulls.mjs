/** Формы черепа. Лицо и череп независимы: одно и то же лицо бывает с покатым и с отвесным лбом, с плоским и с длинным затылком.
 *  Середина и разброс — по замерам живых: лоб отклонён от отвеса у мужчин примерно на 16–19°, у женщин на 12–17°, разброс около 5° */
export const SKULLS = {
  'круглый': { 'k-back': -.45, 'k-wide': .55, 'k-boss': .25, 'k-slope': .20, 'k-top': .10 },
  'длинный': { 'k-back': .75, 'k-wide': -.45, 'k-bun': .30, 'k-slope': -.15 },
  'высокий': { 'k-top': .85, 'k-slope': .45, 'k-fore': .25, 'k-back': -.25, 'k-front': .10 },
  'плоское темя': { 'k-flat': .75, 'k-top': -.05, 'k-wide': .40, 'k-front': .45, 'k-slope': .25 },
  'покатый лоб': { 'k-slope': -.75, 'k-boss': -.35, 'v-ridge': .28, 'k-high': .55, 'k-fore': -.45 },
  'отвесный лоб': { 'k-slope': .95, 'k-front': .40, 'k-fore': .30, 'k-boss': -.10 },
  'лобастый': { 'k-boss': 1.0, 'k-slope': .65, 'k-front': .55, 'k-top': .25, 'v-ridge': -.25 },
  'плоский затылок': { 'k-back': -.95, 'k-high': .35, 'k-top': .35, 'k-wide': .45 },
  'затылок бугром': { 'k-bun': .95, 'k-back': .30, 'k-high': -.45, 'k-top': -.10 },
  'конусом': { 'k-flat': -.90, 'k-top': .35, 'k-front': -.50, 'k-wide': -.15, 'k-slope': -.25 },
  'низкий': { 'k-top': -.80, 'k-wide': .50, 'k-front': .30, 'k-back': .15, 'k-slope': -.10 },
}
/** Костяк лица спереди: скулы, виски, верх лба, угол челюсти, подбородок. Выбирается отдельно от черепа */
export const OVALS = {
  'брусок': { 'v-wide1': -.10, 'v-wide2': .40, 'v-wide3': .40, 'v-gon': .55, 'v-chinw': .40, 'v-chinc': .20 },
  'сердце': { 'v-wide3': .60, 'v-wide2': .45, 'v-gon': -.50, 'v-chinw': -.35, 'v-line': -.30 },
  'груша': { 'v-wide3': -.55, 'v-wide2': -.40, 'v-gon': .65, 'v-chinw': .30, 'v-line': .35 },
  'ромб': { 'v-wide1': .70, 'v-wide2': -.40, 'v-wide3': -.50, 'v-gon': -.30, 'v-chinw': -.30 },
  'круг': { 'v-wide1': .45, 'v-gon': .20, 'v-line': .55, 'v-chinc': -.50, 'v-chinw': .10 },
  'узкое': { 'v-wide1': -.60, 'v-wide2': -.45, 'v-wide3': -.20, 'v-gon': -.25 },
  'угловатое': { 'v-gon': .80, 'v-gon:up': -.35, 'v-chinw': .60, 'v-chinc': .60, 'v-line': -.15 },
  'клин': { 'v-gon': -.35, 'v-gon:up': .50, 'v-line': -.55, 'v-chinw': -.45, 'v-chinc': .20 },
  'ровный овал': {},
}
const NAMES = Object.keys(SKULLS), FACES = Object.keys(OVALS), KEYS = ['k-slope', 'k-boss', 'k-top', 'k-fore', 'k-flat', 'k-back', 'k-bun', 'k-high', 'k-wide', 'k-front']
/** Череп по номеру лица: главная форма, немного второй и своя мелочь в каждом ползунке. Общий ряд случайных чисел не трогает */
export function skullOf(seed, f, name) {
  let s = Math.imul(seed ^ 0x5bd1e995, 0x9e3779b1) >>> 0; const r = () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const a = name in SKULLS ? NAMES.indexOf(name) : r() * NAMES.length | 0, b = (a + 1 + (r() * (NAMES.length - 1) | 0)) % NAMES.length, wa = .65 + .30 * r(), wb = .20 + .20 * r(), m = f ? { 'k-slope': .72, 'k-boss': .10, 'k-back': -.10, 'k-wide': .10 } : { 'k-slope': .34, 'k-back': -.28, 'k-wide': .22 }
  for (const [n, w] of [[a, wa], [b, wb]]) for (const [k, v] of Object.entries(SKULLS[NAMES[n]])) m[k] = (m[k] || 0) + v * w * (f && k === 'v-ridge' && v > 0 ? .3 : 1)
  for (const k of KEYS) m[k] = Math.max(-1.15, Math.min(1.35, (m[k] || 0) + (r() + r() - 1) * .38))
  const o = FACES[r() * FACES.length | 0], e = (.75 + .4 * r()) * (f ? .6 : 1); for (const k in OVALS[o]) m[k] = (m[k] || 0) + OVALS[o][k] * e
  if (f) for (const k of ['v-wide2', 'v-wide3', 'k-front']) if (m[k] > .18) m[k] = .18 // широкий верх лба у женщин выглядит залысиной
  return m
}
