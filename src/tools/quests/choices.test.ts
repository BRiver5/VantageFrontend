import { describe, expect, it } from 'vitest'
import type { CampaignDecision } from '../../api/questCampaigns'
import { cleanChosen, fits } from './choices'

const decisions: CampaignDecision[] = [
  {
    id: 'rival',
    act: 1,
    question: '',
    options: [
      { id: 'ally', label: '' },
      { id: 'enemy', label: '' },
    ],
  },
]

describe('решения кампании', () => {
  it('отбрасывает чужие ключи и ответы, которых больше нет', () => {
    expect(cleanChosen({ rival: 'ally', gone: 'x' }, decisions)).toEqual({ rival: 'ally' })
    expect(cleanChosen({ rival: 'dead' }, decisions)).toEqual({})
    expect(cleanChosen('мусор', decisions)).toEqual({})
  })

  it('пока решения нет, подходят оба ответа, потом только выбранный', () => {
    const ally = { decision: 'rival', option: 'ally' }
    expect(fits(ally, {})).toBe(true)
    expect(fits(ally, { rival: 'ally' })).toBe(true)
    expect(fits(ally, { rival: 'enemy' })).toBe(false)
    expect(fits(null, { rival: 'enemy' })).toBe(true)
  })
})
