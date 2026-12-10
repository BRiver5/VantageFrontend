import { describe, expect, it } from 'vitest'
import { imageVariant, splitFrame, stripFrame, withFrame } from './media'

const U = 'https://x.test/media/abc.png'

describe('кадр картинки в ссылке', () => {
  it('без кадра ссылка не меняется', () => {
    expect(splitFrame(U)).toEqual({ src: U, frame: null })
    expect(splitFrame(null)).toEqual({ src: undefined, frame: null })
    expect(splitFrame(`${U}#chapter`)).toEqual({ src: `${U}#chapter`, frame: null })
  })
  it('кадр туда и обратно', () => {
    const v = withFrame(U, { x: 12.4, y: 80, whole: false })
    expect(v).toBe(`${U}#x=12&y=80`)
    expect(splitFrame(v)).toEqual({ src: U, frame: { x: 12, y: 80, whole: false } })
    expect(splitFrame(withFrame(v, { x: 50, y: 50, whole: true })).frame).toEqual({ x: 50, y: 50, whole: true })
    expect(withFrame(v, null)).toBe(U)
    expect(stripFrame(v)).toBe(U)
  })
  it('мусор в кадре зажимается в 0–100', () => {
    expect(splitFrame(`${U}#x=-5&y=abc`).frame).toEqual({ x: 0, y: 50, whole: false })
    expect(splitFrame(`${U}#fit=whole`).frame).toEqual({ x: 50, y: 50, whole: true })
  })
  it('уменьшенная копия сохраняет кадр', () => {
    expect(imageVariant(`${U}#x=10&y=20`, 'low')).toBe(`${U}.low.webp#x=10&y=20`)
  })
})
