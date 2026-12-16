import { describe, expect, it, vi } from 'vitest'
import { startLoad } from './useAsync'

const tick = () => new Promise((r) => setTimeout(r, 0))

describe('startLoad', () => {
  it('отдаёт ответ, пока не отменено', async () => {
    const done = vi.fn()
    startLoad(() => Promise.resolve(5), done)
    await tick()
    expect(done).toHaveBeenCalledWith(5)
  })

  it('после отмены молчит: и ответ, и ошибка', async () => {
    const done = vi.fn()
    const fail = vi.fn()
    startLoad(() => Promise.resolve(1), done, fail)()
    startLoad(() => Promise.reject(new Error('x')), done, fail)()
    await tick()
    expect(done).not.toHaveBeenCalled()
    expect(fail).not.toHaveBeenCalled()
  })

  it('ошибка уходит в fail, в том числе брошенная из done', async () => {
    const fail = vi.fn()
    startLoad(
      () => Promise.reject(new Error('net')),
      () => {},
      fail,
    )
    const boom = new Error('done')
    startLoad(
      () => Promise.resolve(1),
      () => {
        throw boom
      },
      fail,
    )
    await tick()
    expect(fail.mock.calls.map((c) => (c[0] as Error).message)).toEqual(['net', 'done'])
  })

  it('load синхронный и может ничего не вернуть', () => {
    const order: string[] = []
    const done = vi.fn()
    startLoad(() => {
      order.push('reset')
    }, done)
    order.push('after')
    expect(order).toEqual(['reset', 'after'])
    expect(done).not.toHaveBeenCalled()
  })
})
