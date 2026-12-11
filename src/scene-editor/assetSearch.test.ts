import { describe, expect, it } from 'vitest'
import { matches, parseQuery, serverTerms, stem } from './assetSearch'

describe('поиск ассетов', () => {
  it('основы слов', () => {
    expect(stem('Деревья')).toBe('дерев')
    expect(stem('дерево')).toBe('дерев')
    expect(stem('бочки')).toBe('бочк')
    expect(stem('столы')).toBe('стол')
    expect(stem('дуб')).toBe('дуб')
    expect(stem('ёлка')).toBe('елк')
    expect(stem('trees')).toBe('tree')
    expect(stem('benches')).toBe('bench')
    expect(stem('moss')).toBe('moss')
  })

  it('слова в любом порядке, форма слова и перевод не мешают', () => {
    expect(matches('Большой дуб · Растения / Деревья', parseQuery('деревья дуб'))).toBe(true)
    expect(matches('Oak tree', parseQuery('дерево'))).toBe(true)
    expect(matches('Деревянная бочка', parseQuery('бочки'))).toBe(true)
    expect(matches('Wooden barrel', parseQuery('бочка'))).toBe(true)
    expect(matches('Бочка', parseQuery('бочка стол'))).toBe(false)
  })

  it('серверу — самое длинное слово с переводами', () => {
    expect(serverTerms(parseQuery('дуб деревья'))).toEqual(['дерев', 'tree'])
    expect(serverTerms(parseQuery(''))).toEqual([])
  })
})
