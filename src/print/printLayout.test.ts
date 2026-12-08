import { describe, expect, it } from 'vitest'
import { addExtraRows, DEFAULT_LAYOUT, DEFAULT_PREFS, editedText, isDefaultPrefs, MAX_EXTRA_ROWS, moveBlock, normalizeLayout, nudgeBlock, setHidden, withEdit } from './printLayout'

describe('раскладка печатного листа', () => {
  it('переносит блок в другую колонку перед указанным', () => {
    const l = moveBlock(DEFAULT_LAYOUT, 'equipment', 2, 'features')
    expect(l.cols[1]).toEqual(['combat', 'attacks'])
    expect(l.cols[2]).toEqual(['persona', 'looks', 'equipment', 'features'])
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

  it('новый блок «Внешность» встаёт в старую раскладку после «Личности»', () => {
    const old = { cols: [['abilities', 'passive', 'profs'], ['combat', 'features', 'attacks', 'equipment'], ['persona']], hidden: [] }
    expect(normalizeLayout(old).cols[2]).toEqual(['persona', 'looks'])
  })

  it('скрытие и возврат', () => {
    const h = setHidden(DEFAULT_LAYOUT, 'persona', true)
    expect(h.hidden).toEqual(['persona'])
    expect(setHidden(h, 'persona', false).hidden).toEqual([])
  })

  it('сохранённая раскладка чинится: дубли и мусор выкинуты, недостающие блоки на место', () => {
    const l = normalizeLayout({ cols: [['features', 'features', 'x'], [], ['abilities']], hidden: ['features', 'nope'] })
    expect(l.cols[0]).toEqual(['passive', 'profs', 'features'])
    expect(l.cols[2]).toEqual(['persona', 'looks', 'abilities'])
    expect(l.cols.flat()).toHaveLength(9)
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

describe('дополнительные строки', () => {
  it('добавляются, убираются и ограничены', () => {
    let p = addExtraRows(DEFAULT_PREFS, 'equipment', 3)
    expect(p.extra.equipment).toBe(3)
    expect(isDefaultPrefs(p)).toBe(false)
    p = addExtraRows(p, 'equipment', -5)
    expect(p.extra).toEqual({})
    expect(isDefaultPrefs(p)).toBe(true)
    expect(addExtraRows(DEFAULT_PREFS, 'attacks', 999).extra.attacks).toBe(MAX_EXTRA_ROWS)
  })
})
