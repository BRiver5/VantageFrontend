/** Цвет кожи по девяти местам лица. У живого человека лоб желтее, нос и щёки краснее, веки темнее, челюсть холоднее: один общий тон читается как пластик.
 *  d.tones: { имя места: [r, g, b] } — во сколько раз место отличается от общего тона skinColor в линейном цвете. Чего нет, то равно единице. Обе половины лица одинаковы: разница сторон — это свет снимка, а не кожа */
const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Место на исходной голове: [x, y, полуширина, полувысота] */
export const ZONES = { forehead: [0, 7.86, .40, .20], temple: [.60, 7.56, .13, .26], lid: [.345, 7.31, .17, .085], nose: [0, 7.02, .13, .20], cheek: [.42, 6.96, .17, .17], lip: [0, 6.77, .20, .055], chin: [0, 6.32, .18, .13], jaw: [.46, 6.48, .16, .22], neck: [0, 5.70, .50, .30] }
export const TW = 64, TH = 104, TOP = 8.6, LOW = 5.35
/** Доли мест в точке, вместе единица */
export function shares(x, y) {
  const a = Math.abs(x), w = Object.values(ZONES).map(([cx, cy, rx, ry]) => { const u = (a - cx) / rx, v = (y - cy) / ry, d = Math.sqrt(u * u + v * v); return 1 / (.04 + d * d * d * d) }); const s = w.reduce((p, v) => p + v, 0); return w.map(v => v / s)
}
/** Картинка TW × TH: множитель цвета, x −1…1, y от TOP до LOW */
export function toneMap(T) {
  const D = new Float32Array(TW * TH * 4), C = Object.keys(ZONES).map(k => T[k] || [1, 1, 1])
  for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) { const x = (i + .5) / TW * 2 - 1, y = TOP - (j + .5) / TH * (TOP - LOW), w = shares(x, y), k = ss(.98, .80, Math.abs(x)), o = (j * TW + i) * 4; for (let c = 0; c < 3; c++) D[o + c] = 1 + (w.reduce((s, v, z) => s + v * C[z][c], 0) - 1) * k; D[o + 3] = 1 }
  return D
}
