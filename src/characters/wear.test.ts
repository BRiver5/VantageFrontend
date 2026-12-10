import { describe, expect, it } from 'vitest'
import type { InventoryItemInstance } from '../types/character'
import { toggleWorn, wearKind } from './wear'

const item = (id: string, over: Partial<InventoryItemInstance> & { armor?: string; weapon?: boolean } = {}): InventoryItemInstance => {
  const { armor, weapon, ...rest } = over
  return {
    instance_id: id,
    kind: 'equipment',
    equipment: {
      defense: armor ? { armor_kind: armor } : null,
      weapon: weapon ? { weapon_kind: 'простое' } : null,
    } as unknown as InventoryItemInstance['equipment'],
    magic_item: null,
    quantity: 1,
    notes: '',
    position: { col: 0, row: 0 },
    equipped: false,
    is_attuned: false,
    ...rest,
  }
}

describe('wearKind', () => {
  it('различает доспех, щит, оружие и прочее', () => {
    expect(wearKind(item('a', { armor: 'Средний доспех' }))).toBe('armor')
    expect(wearKind(item('s', { armor: 'Щит' }))).toBe('shield')
    expect(wearKind(item('w', { weapon: true }))).toBe('weapon')
    expect(wearKind(item('r'))).toBeNull()
  })
})

describe('toggleWorn', () => {
  it('новый доспех снимает прежний, щит и оружие остаются', () => {
    const items = [
      item('chain', { armor: 'Тяжёлый доспех', equipped: true }),
      item('leather', { armor: 'Лёгкий доспех' }),
      item('shield', { armor: 'Щит', equipped: true }),
      item('sword', { weapon: true, equipped: true }),
    ]
    const next = toggleWorn(items, 'leather')
    expect(next.map((i) => [i.instance_id, i.equipped])).toEqual([
      ['chain', false],
      ['leather', true],
      ['shield', true],
      ['sword', true],
    ])
  })

  it('оружия в руках может быть несколько; повторное нажатие снимает', () => {
    const items = [item('a', { weapon: true, equipped: true }), item('b', { weapon: true })]
    const both = toggleWorn(items, 'b')
    expect(both.every((i) => i.equipped)).toBe(true)
    expect(toggleWorn(both, 'a')[0].equipped).toBe(false)
  })
})
