import { describe, expect, it } from 'vitest'
import type { BattleMap, MapToken } from '../../maps/types'
import { fieldMode, fieldUnits, tokenOfUnit, unitOfToken } from './units'

type Data = Parameters<typeof fieldUnits>[0]
const tok = (over: Partial<MapToken>) =>
  ({ id: 't', combatant_id: null, character_id: null, creature_id: null, hidden: false, side: null, ...over }) as MapToken
const lia = tok({ id: 't1', character_id: 'lia', combatant_id: 'c1' })
const map = { tokens: [lia, tok({ id: 't2', creature_id: 'gob', hidden: true }), tok({ id: 't3' })] } as BattleMap
const data = (over: object) =>
  ({ combat: null, activeMap: null, characters: [{ id: 'lia', name: 'Лианна' }], creatures: [{ id: 'gob' }], ...over }) as unknown as Data

describe('кто на поле', () => {
  it('бой важнее карты, конченый бой не в счёт', () => {
    expect(fieldMode(data({ combat: { status: 'active' }, activeMap: map }))).toBe('combat')
    expect(fieldMode(data({ combat: { status: 'ended' }, activeMap: map }))).toBe('map')
    expect(fieldMode(data({}))).toBe('table')
  })
  it('вне боя — жетоны с хозяином, пустые пропущены', () => {
    const u = fieldUnits(data({ activeMap: map }))
    expect(u.map((x) => [x.id, x.kind, x.side, x.hidden])).toEqual([
      ['t1', 'character', 'party', false],
      ['t2', 'creature', 'enemies', true],
    ])
  })
  it('без карты — отряд', () => expect(fieldUnits(data({})).map((x) => x.id)).toEqual(['lia']))
  it('жетон находится и по участнику, и по себе', () => {
    expect(tokenOfUnit(map, 'c1')).toBe(lia)
    expect(tokenOfUnit(map, 't1')).toBe(lia)
    expect(unitOfToken(lia, 'combat')).toBe('c1')
    expect(unitOfToken(lia, 'map')).toBe('t1')
  })
})
