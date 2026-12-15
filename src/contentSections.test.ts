import { describe, expect, it } from 'vitest'
import type { Book, BookContents } from './api'
import { bookSectionEntries } from './contentSections'

const book = (p: Partial<Book> = {}) => ({ id: 'b', new_spells: [], new_feats: [], ...p }) as unknown as Book

describe('bookSectionEntries', () => {
  it('пустые new_* (импортированная книга): разделы берутся из /contents', () => {
    const contents: BookContents = { spells: [{ id: 's1' }, { id: 's2' }], feats: [{ id: 'f1' }], creatures: [{ id: 'c1' }] }
    expect(bookSectionEntries(book(), 'spells', contents)).toEqual({ ids: ['s1', 's2'], count: 2 })
    expect(bookSectionEntries(book(), 'feats', contents).count).toBe(1)
    expect(bookSectionEntries(book(), 'creatures', contents).count).toBe(1)
  })

  it('списки книги и /contents складываются без повторов', () => {
    const contents: BookContents = { spells: [{ id: 's1' }, { id: 's3' }] }
    expect(bookSectionEntries(book({ new_spells: ['s1', 's2'] }), 'spells', contents).ids).toEqual(['s1', 's2', 's3'])
  })

  it('пока /contents не загружен — только списки книги', () => {
    expect(bookSectionEntries(book({ new_spells: ['s1'] }), 'spells', null).count).toBe(1)
  })
})
