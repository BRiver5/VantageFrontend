import { afterEach, describe, expect, it, vi } from 'vitest'

import { loadPortrait, portraitUrl } from './portrait'

const LOOK = { people: 'эльф', eyes: 'серые' }

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('портрет с сервера', () => {
  it('один адрес при любом порядке тегов', () => {
    expect(portraitUrl(LOOK, 5, 'forest', 'face')).toBe(portraitUrl({ eyes: 'серые', people: 'эльф' }, 5, 'forest', 'face'))
    expect(portraitUrl(LOOK, 5, null, 'photo')).not.toContain('theme')
  })

  it('503 — спрашивает снова, 204 — рисовать нечего', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('window', globalThis)
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503, headers: { 'Retry-After': '1' } }))
      .mockResolvedValueOnce(new Response('img'))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetch)
    const got = loadPortrait(LOOK, 1, null, 'photo')
    await vi.advanceTimersByTimeAsync(1100)
    expect(await (await got)?.text()).toBe('img')
    expect(await loadPortrait(LOOK, 1, null, 'photo')).toBeNull()
  })

  it('лиц сразу запрашивается не больше трёх', async () => {
    const open: ((r: Response) => void)[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((ok) => open.push(ok))),
    )
    const all = Array.from({ length: 5 }, (_, i) => loadPortrait(LOOK, i, null, 'face'))
    await vi.waitFor(() => expect(open).toHaveLength(3))
    open[0](new Response('a'))
    await vi.waitFor(() => expect(open).toHaveLength(4))
    open[1](new Response('a'))
    await vi.waitFor(() => expect(open).toHaveLength(5))
    open.forEach((ok) => ok(new Response('a')))
    expect(await Promise.all(all)).toHaveLength(5)
  })
})
