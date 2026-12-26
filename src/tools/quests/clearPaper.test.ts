import { describe, expect, it } from 'vitest'
import { clearPaper } from './clearPaper'

/** рисунок из чисел: яркость точки */
const sheet = (rows: number[][]) => {
  const data = new Uint8ClampedArray(rows.flat().flatMap((v) => [v, v, v, 255]))
  return { data, width: rows[0].length, height: rows.length }
}
const alpha = (s: { data: Uint8ClampedArray; width: number }, x: number, y: number) => s.data[(y * s.width + x) * 4 + 3]

describe('белая бумага вокруг портрета', () => {
  it('от краёв прозрачная, а блик внутри фигуры остаётся', () => {
    // лист 30×30, фигура от 5 до 25, в середине одна белая точка
    const inside = (v: number) => v >= 5 && v < 25
    const s = sheet(Array.from({ length: 30 }, (_, y) => Array.from({ length: 30 }, (_, x) => (inside(x) && inside(y) && !(x === 10 && y === 10) ? 40 : 255))))
    clearPaper(s)
    expect(alpha(s, 0, 0)).toBe(0)
    expect(alpha(s, 5, 5)).toBe(255)
    expect(alpha(s, 10, 10)).toBe(255)
  })
  it('рисунок во весь лист не меняется', () => {
    const s = sheet([
      [90, 90, 255],
      [90, 90, 90],
      [90, 90, 90],
    ])
    clearPaper(s)
    expect(alpha(s, 2, 0)).toBe(255)
  })
})
