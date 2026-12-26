import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bestPortrait, loadPortrait, portraitUrl } from './portrait'
import { drawHere } from './portraitGpu'

vi.mock('./portraitGpu', () => ({ drawHere: vi.fn() }))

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

describe('портрет генератора: видеокарта или сервер', () => {
  const HINT = { ready: false, engine: 'v1' }
  const gpu = (ms: number, blob: Blob | null, quick = true) => {
    const stop = vi.fn()
    vi.mocked(drawHere).mockReturnValue({ image: new Promise((ok) => setTimeout(() => ok(blob), ms)), quick, stop })
    return stop
  }
  const server = (ms: number, status = 200) => {
    const fetch = vi.fn(() => new Promise<Response>((ok) => setTimeout(() => ok(new Response(status === 200 ? 'server' : null, { status })), ms)))
    vi.stubGlobal('fetch', fetch)
    return fetch
  }
  const run = async (hint: typeof HINT) => {
    const got = bestPortrait(LOOK, 1, null, hint).then((b) => b?.text())
    got.catch(() => undefined)
    await vi.advanceTimersByTimeAsync(20_000)
    return got
  }
  beforeEach(() => {
    vi.mocked(drawHere).mockReset()
    vi.useFakeTimers()
    vi.stubGlobal('window', globalThis)
  })

  it('готовый берёт с сервера, видеокарту не трогает', async () => {
    server(10)
    expect(await run({ ...HINT, ready: true })).toBe('server')
    expect(drawHere).not.toHaveBeenCalled()
  })

  it('быстрая видеокарта — сервер не нужен', async () => {
    const stop = gpu(1000, new Blob(['gpu']))
    const fetch = server(10)
    expect(await run(HINT)).toBe('gpu')
    expect(fetch).not.toHaveBeenCalled()
    expect(stop).toHaveBeenCalled()
  })

  it('движок ещё качается — сервер зовём сразу', async () => {
    gpu(1000, new Blob(['gpu']), false)
    server(500)
    expect(await run(HINT)).toBe('server')
  })

  it('видеокарта медлит — рисует сервер, её больше не ждут', async () => {
    const stop = gpu(15_000, new Blob(['gpu']))
    server(3000)
    expect(await run(HINT)).toBe('server')
    expect(stop).toHaveBeenCalled()
  })

  it('3D не вышло или устройство слабое — рисует сервер', async () => {
    gpu(100, null)
    server(3000)
    expect(await run(HINT)).toBe('server')
    vi.mocked(drawHere).mockReturnValue(null)
    expect(await run(HINT)).toBe('server')
  })

  it('сервер упал — ждём видеокарту; упали оба — ошибка', async () => {
    gpu(6000, new Blob(['gpu']))
    server(100, 500)
    expect(await run(HINT)).toBe('gpu')
    gpu(6000, null)
    await expect(run(HINT)).rejects.toThrow('500')
  })
})
