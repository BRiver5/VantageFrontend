import { describe, expect, it } from 'vitest'
import { pickImage } from './pickImage'

const ops = { save: 1, restore: 2, setGState: 3, beginGroup: 4, endGroup: 5, paintImageXObject: 6 }
const pick = (list: [number, unknown[]][], w: number, h: number, nth = 1) =>
  pickImage(
    ops,
    list.map((x) => x[0]),
    list.map((x) => x[1]),
    w,
    h,
    nth,
  )
const img = (id: string, w: number, h: number): [number, unknown[]] => [6, [id, w, h]]
const maskOf = (id: string, w: number, h: number): [number, unknown[]][] => [
  [4, [{ smask: { subtype: 'Luminosity' } }]],
  img(id, w, h),
  [5, [{}]],
  [3, [[['SMask', true]]]],
]

describe('рисунок на странице книги', () => {
  it('без маски берётся первый подходящий по размеру', () => {
    expect(pick([img('фон', 10, 10), img('a', 5, 7), img('b', 5, 7)], 5, 7)).toEqual({ id: 'a' })
    expect(pick([img('фон', 10, 10)], 5, 7)).toBeNull()
  })
  it('второй такой же по размеру берётся по просьбе', () => {
    expect(pick([img('a', 5, 7), img('a', 5, 7), img('b', 5, 7)], 5, 7, 2)).toEqual({ id: 'b' })
    expect(pick([img('a', 5, 7)], 5, 7, 2)).toBeNull()
  })
  it('силуэт того же размера не принимается за рисунок', () => {
    expect(pick([...maskOf('m', 5, 7), img('a', 5, 7)], 5, 7)).toEqual({ id: 'a', mask: 'm' })
  })
  it('если прозрачность уже внутри рисунка, маска второй раз не нужна', () => {
    expect(pick([...maskOf('m', 5, 7), [1, []], [3, [[['SMask', false]]]], img('a', 5, 7), [2, []]], 5, 7)).toEqual({ id: 'a' })
  })
  it('рисунок другого размера находится по своей маске', () => {
    expect(pick([...maskOf('m', 5, 7), img('a', 50, 70)], 5, 7)).toEqual({ id: 'a', mask: 'm' })
  })
  it('второй рисунок того же размера находится по силуэту, даже если прозрачность внутри', () => {
    const page: [number, unknown[]][] = [img('a', 4, 5), ...maskOf('m', 5, 7), [3, [[['SMask', false]]]], img('b', 4, 5)]
    expect(pick(page, 4, 5)).toEqual({ id: 'a' })
    expect(pick(page, 5, 7)).toEqual({ id: 'b' })
  })
  it('маска не действует дальше своего блока', () => {
    expect(pick([[1, []], ...maskOf('m', 5, 7), [2, []], img('a', 9, 9)], 9, 9)).toEqual({ id: 'a' })
  })
})
