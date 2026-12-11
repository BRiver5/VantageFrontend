import { describe, expect, it } from 'vitest'
import { serverMs } from './time'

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
