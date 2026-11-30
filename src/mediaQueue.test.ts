import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { queueUpgrade } from './media'

/** Картинка-заглушка: грузится, когда тест скажет */
class FakeImage {
  static started: FakeImage[] = []
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  url = ''
  set src(value: string) {
    this.url = value
    FakeImage.started.push(this)
  }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('очередь крупных копий картинок', () => {
  beforeEach(() => {
    FakeImage.started = []
    vi.stubGlobal('Image', FakeImage)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('качает не больше трёх сразу и по порядку', async () => {
    const done: string[] = []
    for (const n of [1, 2, 3, 4, 5]) queueUpgrade(`/media/${n}.png.medium.webp`, (ok) => ok && done.push(String(n)))
    expect(FakeImage.started.map((i) => i.url)).toEqual(['/media/1.png.medium.webp', '/media/2.png.medium.webp', '/media/3.png.medium.webp'])

    FakeImage.started[0].onload!()
    await flush()
    expect(done).toEqual(['1'])
    expect(FakeImage.started.map((i) => i.url).at(-1)).toBe('/media/4.png.medium.webp')

    // ошибка тоже освобождает место
    FakeImage.started[1].onerror!()
    await flush()
    expect(FakeImage.started.map((i) => i.url).at(-1)).toBe('/media/5.png.medium.webp')
    for (const img of FakeImage.started.slice(2)) img.onload!()
    await flush()
    expect(done).toEqual(['1', '3', '4', '5'])
  })

  it('отменённая картинка не качается и не сообщает о себе', async () => {
    const done: string[] = []
    const holders = [1, 2, 3].map((n) => queueUpgrade(`/media/h${n}.png.medium.webp`, () => done.push(`h${n}`)))
    const cancel = queueUpgrade('/media/gone.png.medium.webp', () => done.push('gone'))
    queueUpgrade('/media/next.png.medium.webp', () => done.push('next'))
    cancel()

    FakeImage.started[0].onload!()
    await flush()
    expect(FakeImage.started.map((i) => i.url)).not.toContain('/media/gone.png.medium.webp')
    expect(FakeImage.started.map((i) => i.url).at(-1)).toBe('/media/next.png.medium.webp')

    // отмена уже начатой: место освобождается, но done не зовётся
    holders[1]()
    FakeImage.started[1].onload!()
    await flush()
    expect(done).toEqual(['h1'])
    for (const img of FakeImage.started.slice(2)) img.onload!()
    await flush()
  })
})
