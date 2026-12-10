import { describe, expect, it } from 'vitest'
import { parseDieHead, parseRange, parseRollTable, rowForValue } from './core'

describe('таблицы случайностей', () => {
  it('кость в заголовке', () => {
    expect(parseDieHead('к10')).toBe(10)
    expect(parseDieHead('К8')).toBe(8)
    expect(parseDieHead('1к100')).toBe(100)
    expect(parseDieHead(' d6 ')).toBe(6)
    expect(parseDieHead('Уровень')).toBeNull()
    expect(parseDieHead('к1')).toBeNull()
  })

  it('диапазоны строк, 00 у к100 — это 100', () => {
    expect(parseRange('7', 10)).toEqual([7, 7])
    expect(parseRange('2–3', 6)).toEqual([2, 3])
    expect(parseRange('01-05', 100)).toEqual([1, 5])
    expect(parseRange('96–00', 100)).toEqual([96, 100])
    expect(parseRange('00', 100)).toEqual([100, 100])
    expect(parseRange('Акробат', 10)).toBeNull()
  })

  it('таблица бросается, только если все строки — числа', () => {
    expect(parseRollTable('к4', ['1', '2', '3', '4'])?.sides).toBe(4)
    expect(parseRollTable('к4', ['1', '—', '3'])).toBeNull()
    expect(parseRollTable('к4', ['1'])).toBeNull()
    expect(parseRollTable('Имя', ['1', '2'])).toBeNull()
  })

  it('строка по выпавшему числу', () => {
    const t = parseRollTable('к100', ['01–50', '51–99', '00'])!
    expect(rowForValue(t.ranges, 1)).toBe(0)
    expect(rowForValue(t.ranges, 75)).toBe(1)
    expect(rowForValue(t.ranges, 100)).toBe(2)
    expect(rowForValue(t.ranges, 0)).toBe(-1)
  })
})
