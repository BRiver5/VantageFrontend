import { describe, expect, it } from 'vitest'
import type { SheetSlot } from '../../../types/character'
import { poolsOf, slotsOf, STATE_CHOICES, stateOf } from './heroView'

describe('состояния', () => {
  it('у каждого русское название, свой значок и пояснение', () => {
    for (const s of STATE_CHOICES) {
      expect(s.label).toMatch(/^[А-ЯЁ]/)
      expect(s.icon).toBeTruthy()
    }
    expect(new Set(STATE_CHOICES.map((s) => s.code)).size).toBe(STATE_CHOICES.length)
  })
  it('раунды показаны, пока они есть', () => {
    expect(stateOf({ label: 'Отравлен', code: 'poisoned', rounds_left: 3 }).rounds).toBe(3)
    expect(stateOf({ label: 'Отравлен', code: 'poisoned', rounds_left: 0 }).rounds).toBeUndefined()
  })
})

it('ячейки одного круга складываются, пустые круги пропущены', () => {
  const slot = (level: number, max: number, current: number) => ({ level, max, current }) as SheetSlot
  expect(slotsOf([slot(1, 4, 2), slot(1, 2, 2), slot(2, 0, 0)])).toEqual([{ level: 1, max: 6, left: 4 }])
})

it('умение без зарядов в панель не попадает', () => {
  const res = [
    { key: 'a', label: 'Ярость', max: 3, current: 1 },
    { key: 'b', label: 'Пусто', max: 0, current: 0 },
  ]
  expect(poolsOf({ resources: res } as Parameters<typeof poolsOf>[0]).map((p) => [p.title, p.left, p.max])).toEqual([['Ярость', 1, 3]])
})
