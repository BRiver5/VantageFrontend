import { describe, expect, it } from 'vitest'
import { pageList } from './pageList'

describe('pageList', () => {
  it('мало страниц — все подряд', () => {
    expect(pageList(0, 3)).toEqual([0, 1, 2])
    expect(pageList(3, 7)).toEqual([0, 1, 2, 3, 4, 5, 6])
  })
  it('начало, середина и конец', () => {
    expect(pageList(0, 30)).toEqual([0, 1, 2, 3, 4, null, 29])
    expect(pageList(14, 30)).toEqual([0, null, 13, 14, 15, null, 29])
    expect(pageList(29, 30)).toEqual([0, null, 25, 26, 27, 28, 29])
  })
  it('ряд всегда из семи мест, текущая и соседи на месте, пропуск не прячет одну страницу', () => {
    for (let pages = 8; pages <= 40; pages++)
      for (let page = 0; page < pages; page++) {
        const list = pageList(page, pages)
        expect(list).toHaveLength(7)
        for (const p of [0, page - 1, page, page + 1, pages - 1]) if (p >= 0 && p < pages) expect(list).toContain(p)
        list.forEach((p, i) => {
          if (p === null) expect(list[i + 1]! - list[i - 1]!).toBeGreaterThan(2)
          else if (i > 0 && list[i - 1] !== null) expect(p - list[i - 1]!).toBe(1)
        })
      }
  })
})
