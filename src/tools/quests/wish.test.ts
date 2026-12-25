import { describe, expect, it } from 'vitest'
import { wishCount, wishLabels, wishOf, wishQuery } from './wish'

const read = (q: string) => wishOf(new URLSearchParams(q))

describe('пожелания к заданию в адресе', () => {
  it('читает и пишет одно и то же', () => {
    const w = read('g=social,horror&f=strong&r=item')
    expect(w).toEqual({ tags: ['social', 'horror'], foes: 'strong', loot: 'item' })
    expect(read(new URLSearchParams(wishQuery(w)).toString())).toEqual(w)
    expect(wishCount(w)).toBe(4)
  })

  it('обычное в адрес не попадает', () => {
    expect(read('')).toEqual({ tags: [], foes: 'normal', loot: 'any' })
    expect(wishQuery(read(''))).toEqual({})
    expect(wishLabels(read(''))).toEqual([])
  })

  it('мусор из чужой ссылки отбрасывает', () => {
    expect(read('g=social,social,<b>,&f=huge&r=all')).toEqual({ tags: ['social'], foes: 'normal', loot: 'any' })
  })
})
