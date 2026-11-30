import { describe, expect, it } from 'vitest'
import { cacheEntity, catalogParams, getCachedEntity, isPartial } from './catalog'

describe('облегчённые списки каталога (view=card)', () => {
  it('view попадает в параметры только когда задан', () => {
    expect(catalogParams('creatures', { view: 'card' }).get('view')).toBe('card')
    expect(catalogParams('creatures').has('view')).toBe(false)
  })

  it('isPartial узнаёт запись из облегчённого списка', () => {
    expect(isPartial({ id: '1', partial: true })).toBe(true)
    expect(isPartial({ id: '1' })).toBe(false)
    expect(isPartial(null)).toBe(false)
  })

  it('облегчённая запись не затирает полную, а полная заменяет облегчённую', () => {
    cacheEntity('classes', 'a', { id: 'a', description: 'полное' })
    cacheEntity('classes', 'a', { id: 'a', partial: true })
    expect(getCachedEntity<{ description?: string }>('classes', 'a')?.description).toBe('полное')

    cacheEntity('classes', 'b', { id: 'b', partial: true })
    expect(isPartial(getCachedEntity('classes', 'b'))).toBe(true)
    cacheEntity('classes', 'b', { id: 'b', description: 'полное' })
    expect(isPartial(getCachedEntity('classes', 'b'))).toBe(false)
  })
})
