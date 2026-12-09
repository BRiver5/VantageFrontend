import { describe, expect, it } from 'vitest'
import { heroSpellSlots, spellSlotsAt } from './dnd5e'

describe('ячейки мультикласса', () => {
  it('2014: Монах 5 / Следопыт 1 — без ячеек', () => {
    expect(heroSpellSlots([{ kind: 'none', level: 5 }, { kind: 'half', level: 1, edition: '2014' }])).toEqual({})
  })

  it('2024: Следопыт 1 колдует с первого уровня — 2 ячейки', () => {
    expect(spellSlotsAt('half', 1, '2024')).toEqual({ '1': 2 })
    expect(heroSpellSlots([{ kind: 'none', level: 5 }, { kind: 'half', level: 1, edition: '2024' }])).toEqual({ '1': 2 })
  })

  it('несколько заклинателей — общий уровень по таблице полного', () => {
    // Волшебник 3 + Паладин 2 (2014): 3 + 1 = 4 → 4/3
    expect(heroSpellSlots([{ kind: 'full', level: 3 }, { kind: 'half', level: 2, edition: '2014' }])).toEqual({ '1': 4, '2': 3 })
    // Волшебник 3 + Следопыт 1 (2014): 3 + 0 = 3 → 4/2
    expect(heroSpellSlots([{ kind: 'full', level: 3 }, { kind: 'half', level: 1, edition: '2014' }])).toEqual({ '1': 4, '2': 2 })
  })

  it('договор колдуна не смешивается с остальными', () => {
    expect(heroSpellSlots([{ kind: 'pact', level: 3 }, { kind: 'full', level: 1 }])).toEqual({ '1': 2 })
  })
})
