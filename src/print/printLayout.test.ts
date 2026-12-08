import { describe, expect, it } from 'vitest'
import { DEFAULT_LAYOUT, editedText, moveBlock, normalizeLayout, nudgeBlock, setHidden, withEdit } from './printLayout'

describe('раскладка печатного листа', () => {
  it('переносит блок в другую колонку перед указанным', () => {
    const l = moveBlock(DEFAULT_LAYOUT, 'equipment', 2, 'features')
    expect(l.cols[1]).toEqual(['combat', 'attacks'])
    expect(l.cols[2]).toEqual(['persona', 'equipment', 'features'])
  })

  it('в конец колонки и без потери блоков', () => {
    const l = moveBlock(DEFAULT_LAYOUT, 'abilities', 2, null)
    expect(l.cols[2].at(-1)).toBe('abilities')
    expect(l.cols.flat().sort()).toEqual(DEFAULT_LAYOUT.cols.flat().sort())
  })

  it('стрелки: вверх в колонке и вправо на ту же высоту', () => {
    expect(nudgeBlock(DEFAULT_LAYOUT, 'profs', 'up').cols[0]).toEqual(['abilities', 'profs', 'passive'])
    expect(nudgeBlock(DEFAULT_LAYOUT, 'abilities', 'up')).toBe(DEFAULT_LAYOUT)
    const r = nudgeBlock(DEFAULT_LAYOUT, 'passive', 'right')
    expect(r.cols[1]).toEqual(['combat', 'passive', 'attacks', 'equipment'])
    expect(nudgeBlock(DEFAULT_LAYOUT, 'persona', 'right')).toBe(DEFAULT_LAYOUT)
  })

  it('скрытие и возврат', () => {
    const h = setHidden(DEFAULT_LAYOUT, 'persona', true)
    expect(h.hidden).toEqual(['persona'])
    expect(setHidden(h, 'persona', false).hidden).toEqual([])
  })

  it('сохранённая раскладка чинится: дубли и мусор выкинуты, недостающие блоки на место', () => {
    const l = normalizeLayout({ cols: [['features', 'features', 'x'], [], ['abilities']], hidden: ['features', 'nope'] })
    expect(l.cols[0]).toEqual(['features', 'passive', 'profs'])
    expect(l.cols[2][0]).toBe('abilities')
    expect(l.cols.flat()).toHaveLength(8)
    expect(l.hidden).toEqual(['features'])
    expect(normalizeLayout(null)).toEqual(DEFAULT_LAYOUT)
  })
})

describe('правки текста', () => {
  it('применяются, пока исходный текст тот же', () => {
    const e = withEdit({}, 'ac', '15', '17')
    expect(editedText(e, 'ac', '15')).toBe('17')
    expect(editedText(e, 'ac', '16')).toBe('16') // герой поменялся — правка устарела
    expect(withEdit(e, 'ac', '15', '15')).toEqual({})
  })
})
