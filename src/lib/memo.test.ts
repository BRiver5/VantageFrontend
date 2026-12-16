import { describe, expect, it } from 'vitest'
import { KeyedMemo } from './memo'

describe('KeyedMemo', () => {
  it('тот же ключ — то же значение, make не зовётся', () => {
    const m = new KeyedMemo<{ n: number }>()
    const a = [1, 'x']
    let made = 0
    const v1 = m.get([a, 2], () => ({ n: ++made }))
    const v2 = m.get([a, 2], () => ({ n: ++made }))
    expect(v2).toBe(v1)
    expect(made).toBe(1)
  })

  it('ключ сравнивается по ссылкам: новый список с тем же содержимым — новый ключ', () => {
    const freed: number[] = []
    const m = new KeyedMemo<number>((v) => freed.push(v))
    m.get([[1]], () => 1)
    expect(m.get([[1]], () => 2)).toBe(2)
    expect(freed).toEqual([1])
  })

  it('другая длина ключа — новое значение', () => {
    const m = new KeyedMemo<number>()
    m.get([1], () => 1)
    expect(m.get([1, 2], () => 2)).toBe(2)
  })

  it('drop освобождает, forget — нет', () => {
    const freed: number[] = []
    const m = new KeyedMemo<number>((v) => freed.push(v))
    m.get([1], () => 1)
    m.forget()
    expect(m.value).toBeNull()
    m.get([1], () => 2)
    m.drop()
    expect(freed).toEqual([2])
    expect(m.value).toBeNull()
  })
})
