/**
 * «Залить низину»: вода из точки щелчка заполняет впадину до уровня, где перельётся через край к морю.
 * Рельеф не меняется — меняется только маска: вода там, где впадина ниже уровня перелива.
 * Вложенные ложбины наполняются вместе — как настоящая вода, пока не найдёт выход.
 */
import { flood } from './hydrology'

export interface Basin {
  /** клетки озера (индексы в сетке высот) */
  cells: number[]
  /** уровень воды, м — высота порога, через который вода уйдёт дальше */
  level: number
  /** клетка озера ближе всего к его середине (для подписи), в клетках сетки */
  center: [number, number]
}

export type BasinResult = Basin | { error: string }

/** Мельче этого — не озеро, а лужа в неровностях */
const MIN_DEPTH = 1.5

export function fillBasin(z: Float32Array, w: number, h: number, x: number, y: number, opts: { maxShare?: number; minCells?: number } = {}): BasinResult {
  const maxCells = Math.max(16, Math.round(w * h * (opts.maxShare ?? 0.03)))
  const minCells = opts.minCells ?? 4
  const cx = Math.min(w - 1, Math.max(0, Math.floor(x)))
  const cy = Math.min(h - 1, Math.max(0, Math.floor(y)))
  let start = cy * w + cx
  if (z[start] <= 0) return { error: 'Здесь уже вода — щёлкните по суше в низине' }
  const { filled } = flood(z, w, h)
  const wet = (i: number) => z[i] > 0 && filled[i] - z[i] > 0.01
  if (!wet(start)) {
    // промах на склоне: ближайшая залитая клетка рядом (радиус 3)
    let best = -1
    let bd = Infinity
    for (let oy = -3; oy <= 3; oy++) {
      for (let ox = -3; ox <= 3; ox++) {
        const nx = cx + ox
        const ny = cy + oy
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
        const j = ny * w + nx
        if (wet(j) && ox * ox + oy * oy < bd) {
          bd = ox * ox + oy * oy
          best = j
        }
      }
    }
    if (best < 0) return { error: 'Тут не низина — вода стечёт вниз. Щёлкните в ложбине между холмами' }
    start = best
  }
  const level = filled[start]
  // вся впадина с этим уровнем: в ровных местах заливка даёт уклон по 1 мм на клетку — допуск в метр
  const cells: number[] = [start]
  const seen = new Uint8Array(w * h)
  seen[start] = 1
  let deepest = 0
  for (let k = 0; k < cells.length; k++) {
    const c = cells[k]
    deepest = Math.max(deepest, filled[c] - z[c])
    if (cells.length > maxCells) return { error: 'Низина слишком велика — эту воду лучше нарисовать кистью «Море»' }
    const px = c % w
    const py = (c - px) / w
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const nx = px + ox
        const ny = py + oy
        if ((!ox && !oy) || nx < 0 || ny < 0 || nx >= w || ny >= h) continue
        const j = ny * w + nx
        if (seen[j] || !wet(j) || Math.abs(filled[j] - level) > 1) continue
        seen[j] = 1
        cells.push(j)
      }
    }
  }
  if (cells.length < minCells || deepest < MIN_DEPTH) return { error: 'Впадина здесь совсем мелкая — щёлкните в ложбине поглубже' }
  return { cells, level, center: centerOf(cells, w) }
}

/** Клетка ближе всего к средней точке — у озера-подковы средняя точка может оказаться на суше */
function centerOf(cells: number[], w: number): [number, number] {
  let sx = 0
  let sy = 0
  for (const c of cells) {
    sx += c % w
    sy += Math.floor(c / w)
  }
  const mx = sx / cells.length
  const my = sy / cells.length
  let best = cells[0]
  let bd = Infinity
  for (const c of cells) {
    const d = ((c % w) - mx) ** 2 + (Math.floor(c / w) - my) ** 2
    if (d < bd) {
      bd = d
      best = c
    }
  }
  return [(best % w) + 0.5, Math.floor(best / w) + 0.5]
}
