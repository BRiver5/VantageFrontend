import { describe, expect, it, vi } from 'vitest'
import { cardUrl, foldPost, splitPost } from './postText'

describe('cardUrl', () => {
  it('takes a line that is only a link', () => {
    expect(cardUrl('https://example.com/a')).toBe('https://example.com/a')
    expect(cardUrl('  /bestiary/abc  ')).toBe('/bestiary/abc')
    expect(cardUrl('/homebrew/0b6c1a52-3c43-4f7e-9d2a-5d3f0d9b7a11.')).toBe('/homebrew/0b6c1a52-3c43-4f7e-9d2a-5d3f0d9b7a11')
  })
  it('turns a link to this site into a path', () => {
    vi.stubGlobal('window', { location: { origin: 'https://vantage.test' } })
    expect(cardUrl('https://vantage.test/spells/x?ed=2024')).toBe('/spells/x?ed=2024')
    vi.unstubAllGlobals()
  })
  it('leaves a link inside a sentence as text', () => {
    expect(cardUrl('смотрите https://example.com')).toBeNull()
    expect(cardUrl('/me')).toBeNull()
  })
})

describe('splitPost', () => {
  it('cuts the text around card lines', () => {
    expect(splitPost('Привет\n/bestiary/abc\n**пока**')).toEqual([
      { t: 'md', src: 'Привет' },
      { t: 'card', url: '/bestiary/abc' },
      { t: 'md', src: '**пока**' },
    ])
  })
  it('keeps links inside code blocks as text', () => {
    expect(splitPost('```\nhttps://example.com\n```')).toEqual([{ t: 'md', src: '```\nhttps://example.com\n```' }])
  })
})

describe('foldPost', () => {
  const para = (n: number) => 'а'.repeat(62 * n)
  it('leaves a short post whole', () => {
    expect(foldPost('Привет\n\nКак дела')).toBeNull()
    expect(foldPost(`${para(8)}\n\nхвост`)).toBeNull()
  })
  it('cuts between paragraphs and cards, never inside', () => {
    expect(foldPost(`раз\n\n/bestiary/a\n\nдва\n\n/bestiary/b\n\nтри\n\n/bestiary/c`)).toEqual({
      head: 'раз\n\n/bestiary/a\n\nдва\n\n/bestiary/b\n\nтри',
      clamp: false,
    })
  })
  it('keeps a code block in one piece', () => {
    const code = '```\nа\n\nб\n```'
    expect(foldPost(`${code}\n\n${para(9)}`)?.head).toBe(code)
  })
  it('clamps a single huge paragraph', () => {
    expect(foldPost(para(40))).toEqual({ head: para(40), clamp: true })
  })
})
