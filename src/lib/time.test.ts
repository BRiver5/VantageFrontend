import { describe, expect, it } from 'vitest'
import { ago, DATE_SHORT, serverMs } from './time'

describe('serverMs', () => {
  it('reads an ISO string without a zone as UTC', () => {
    expect(serverMs('2026-12-11T09:30:00')).toBe(Date.UTC(2026, 11, 11, 9, 30))
    expect(serverMs('2026-12-11T09:30:00.123456')).toBe(Date.UTC(2026, 11, 11, 9, 30, 0, 123))
  })
  it('keeps an explicit zone', () => {
    expect(serverMs('2026-12-11T09:30:00Z')).toBe(Date.UTC(2026, 11, 11, 9, 30))
    expect(serverMs('2026-12-11T09:30:00+02:00')).toBe(Date.UTC(2026, 11, 11, 7, 30))
  })
  it('returns NaN for empty input', () => {
    expect(serverMs(null)).toBeNaN()
  })
})

describe('ago', () => {
  const now = Date.UTC(2026, 11, 16, 12, 0)
  it('считает минуты, часы и дни', () => {
    expect(ago('2026-12-16T11:59:30', undefined, now)).toBe('только что')
    expect(ago('2026-12-16T11:55:00', undefined, now)).toBe('5 мин назад')
    expect(ago('2026-12-16T09:00:00', undefined, now)).toBe('3 ч назад')
    expect(ago('2026-12-14T12:00:00', undefined, now)).toBe('2 дн назад')
  })
  it('старше недели — датой', () => {
    expect(ago('2026-12-01T12:00:00', undefined, now)).toMatch(/^1 декабря$/)
    expect(ago('2026-12-01T12:00:00', DATE_SHORT, now)).toMatch(/^1 дек\. 2026/)
  })
  it('пусто — пустая строка', () => {
    expect(ago(null)).toBe('')
  })
})
