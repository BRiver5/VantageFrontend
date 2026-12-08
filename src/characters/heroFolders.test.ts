import { describe, expect, it } from 'vitest'
import { ALL_FOLDERS, NO_FOLDER, heroFolders, insertAfter, liveFilter, matchesFolder, normalizeFolder, reorderSubset, sanitizeFolderFilter } from './heroFolders'

describe('папки героев', () => {
  it('имя папки нормализуется как на сервере', () => {
    expect(normalizeFolder('  Тёмный   замок ')).toBe('Тёмный замок')
    expect(normalizeFolder('   ')).toBeNull()
    expect(normalizeFolder(null)).toBeNull()
    expect(normalizeFolder('x'.repeat(100))).toHaveLength(60)
  })

  it('папки по алфавиту с числом героев', () => {
    const items = [{ folder: 'Странд' }, { folder: 'Авернус' }, { folder: 'Странд' }, { folder: null }, {}]
    expect(heroFolders(items)).toEqual([
      { name: 'Авернус', count: 1 },
      { name: 'Странд', count: 2 },
    ])
  })

  it('фильтр: все, без папки, папка; пропавшая папка — «Все»', () => {
    const items = [{ folder: 'Странд' }, { folder: null }]
    expect(items.filter((c) => matchesFolder(c, ALL_FOLDERS))).toHaveLength(2)
    expect(items.filter((c) => matchesFolder(c, NO_FOLDER))).toEqual([{ folder: null }])
    expect(items.filter((c) => matchesFolder(c, 'Странд'))).toEqual([{ folder: 'Странд' }])
    expect(liveFilter('Авернус', items)).toBe(ALL_FOLDERS)
    expect(liveFilter('Странд', items)).toBe('Странд')
    expect(liveFilter(NO_FOLDER, [{ folder: 'x' }])).toBe(ALL_FOLDERS)
    expect(sanitizeFolderFilter(5)).toBe(ALL_FOLDERS)
    expect(sanitizeFolderFilter('')).toBe(NO_FOLDER)
  })

  it('свой порядок внутри папки не двигает остальных', () => {
    const all = ['a', 'x', 'b', 'y', 'c']
    // в папке a, b, c: c встаёт первым
    expect(reorderSubset(all, ['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'x', 'a', 'y', 'b'])
    // a на шаг правее
    expect(reorderSubset(all, ['a', 'b', 'c'], 'a', 1)).toEqual(['b', 'x', 'a', 'y', 'c'])
    // весь список — обычный сдвиг
    expect(reorderSubset(all, all, 'y', 0)).toEqual(['y', 'a', 'x', 'b', 'c'])
    expect(reorderSubset(all, ['a'], 'zzz', 0)).toBe(all)
  })

  it('копия встаёт за исходным', () => {
    expect(insertAfter(['a', 'b'], 'a', 'n')).toEqual(['a', 'n', 'b'])
    expect(insertAfter(['a', 'b'], 'q', 'n')).toEqual(['a', 'b', 'n'])
  })
})
