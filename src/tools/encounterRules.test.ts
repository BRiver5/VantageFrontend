import { describe, expect, it } from 'vitest'
import { partyBudgets2024, rate2024, rateMeter } from './encounterRules'

describe('partyBudgets2024', () => {
  it('складывает бюджеты смешанной партии', () => {
    // 3 + 3 + 5 + 7
    expect(partyBudgets2024([3, 3, 5, 7])).toEqual({
      low: 150 + 150 + 500 + 750,
      moderate: 225 + 225 + 750 + 1300,
      high: 400 + 400 + 1100 + 1700,
    })
  })

  it('уровни за пределами 1–20 прижимаются к краям', () => {
    expect(partyBudgets2024([0, 25])).toEqual({ low: 50 + 6400, moderate: 75 + 13200, high: 100 + 22000 })
  })

  it('пустая партия — нулевой бюджет', () => {
    expect(partyBudgets2024([])).toEqual({ low: 0, moderate: 0, high: 0 })
  })
})

describe('rate2024', () => {
  // 4 героя 3-го уровня: 600 / 900 / 1600
  const party = [3, 3, 3, 3]

  it('границы сложности: бюджет — потолок', () => {
    expect(rate2024(party, [2, 1 / 2, 1 / 4]).totalXp).toBe(600)
    expect(rate2024(party, [2, 1 / 2, 1 / 4]).difficulty).toBe('low') // ровно 600
    expect(rate2024(party, [3]).difficulty).toBe('moderate') // 700
    expect(rate2024(party, [2, 2]).difficulty).toBe('moderate') // 900 ровно
    expect(rate2024(party, [2, 2, 0]).difficulty).toBe('high') // 910
    expect(rate2024(party, [2, 2, 3]).difficulty).toBe('high') // 1600 ровно
    expect(rate2024(party, [2, 2, 3, 0]).difficulty).toBe('beyond') // 1610
  })

  it('без множителя за число противников', () => {
    const r = rate2024(party, Array(12).fill('1/4'))
    expect(r.totalXp).toBe(600)
    expect(r.difficulty).toBe('low')
  })

  it('дробные ПО: строки и числа', () => {
    expect(rate2024(party, ['1/8', '1/4', '1/2', 0.125, 0.25, 0.5]).totalXp).toBe(25 + 50 + 100 + 25 + 50 + 100)
  })

  it('без противников и без героев — «ниже низкой»', () => {
    expect(rate2024(party, []).difficulty).toBe('below')
    expect(rate2024([], [5]).difficulty).toBe('below')
    expect(rate2024([], [5]).label).toBe('Ниже низкой')
    expect(rate2024([], [5]).budgets).toEqual({ low: 0, moderate: 0, high: 0 })
  })
})

describe('rateMeter', () => {
  it('2014: опыт с множителем, пороги по возрастанию, доля дня', () => {
    const m = rateMeter('2014', [3, 3, 3, 3], ['1/4', '1/4', '1/4', '1/4'])
    expect(m.baseXp).toBe(200)
    expect(m.multiplier).toBe(2)
    expect(m.xp).toBe(400)
    expect(m.ticks.map((t) => t.xp)).toEqual([300, 600, 900, 1600])
    expect(m.difficulty).toBe('easy')
    expect(m.label).toBe('Лёгкая')
    expect(m.tone).toBe(1)
    expect(m.reached).toBe(1)
    expect(m.dayBudget).toBe(4800)
    expect(m.dayShare).toBeCloseTo(400 / 4800)
  })

  it('2024: тот же бой, без множителя', () => {
    const m = rateMeter('2024', [3, 3, 3, 3], ['1/4', '1/4', '1/4', '1/4'])
    expect(m.xp).toBe(200)
    expect(m.multiplier).toBeNull()
    expect(m.dayShare).toBeNull()
    expect(m.ticks.map((t) => t.xp)).toEqual([600, 900, 1600])
    expect(m.difficulty).toBe('low')
    expect(m.tone).toBe(1)
    expect(m.reached).toBe(0)
    expect(m.segments.at(-1)).toMatchObject({ from: 1600, to: null, tone: 4 })
  })

  it('шкала вмещает и пороги, и опыт боя', () => {
    const m = rateMeter('2024', [1], [10])
    expect(m.difficulty).toBe('beyond')
    expect(m.scaleMax).toBeGreaterThan(m.xp)
    const empty = rateMeter('2024', [], [])
    expect(empty.scaleMax).toBeGreaterThan(0)
    expect(empty.tone).toBe(0)
  })
})
