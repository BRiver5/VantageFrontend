import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const LOOK = { people: 'эльф' }
class FakeWorker {
  static made: FakeWorker[] = []
  onmessage: ((e: { data: unknown }) => void) | null = null
  onerror: (() => void) | null = null
  postMessage = vi.fn()
  terminate = vi.fn()
  constructor() {
    FakeWorker.made.push(this)
  }
}
const say = (i: number, data: unknown) => FakeWorker.made[i].onmessage!({ data })
let drawHere: typeof import('./portraitGpu').drawHere
const store = new Map<string, string>()

beforeEach(async () => {
  vi.useFakeTimers()
  FakeWorker.made = []
  store.clear()
  vi.stubGlobal('window', globalThis)
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) })
  vi.stubGlobal('navigator', { hardwareConcurrency: 8 })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal('OffscreenCanvas', class {})
  vi.stubGlobal('Worker', FakeWorker)
  vi.resetModules()
  drawHere = (await import('./portraitGpu')).drawHere
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('брошенный кадр дорисовывается, а новый портрет пока рисует сервер', async () => {
  const first = drawHere('v', LOOK, 1, null)!
  first.stop()
  expect(await first.image).toBeNull()
  expect(FakeWorker.made[0].terminate).not.toHaveBeenCalled()
  expect(drawHere('v', LOOK, 2, null)).toBeNull()
  FakeWorker.made[0].onmessage!({ data: { blob: new Blob(['a']) } })
  expect(drawHere('v', LOOK, 3, null)).not.toBeNull()
  expect(FakeWorker.made).toHaveLength(1)
})

it('дольше 9 секунд — поток закрыт; три раза подряд — сутки рисует сервер', async () => {
  for (let i = 0; i < 3; i++) {
    const d = drawHere('v', LOOK, i, null)!
    say(i, { loading: false })
    vi.advanceTimersByTime(9000)
    expect(await d.image).toBeNull()
    expect(FakeWorker.made[i].terminate).toHaveBeenCalled()
  }
  expect(drawHere('v', LOOK, 9, null)).toBeNull()
  vi.advanceTimersByTime(86_400_001)
  expect(drawHere('v', LOOK, 9, null)).not.toBeNull()
})

it('загрузка движка видеокарте не засчитывается', async () => {
  const d = drawHere('v', LOOK, 1, null)!
  vi.advanceTimersByTime(20_000)
  say(0, { loading: false })
  say(0, { loading: true })
  vi.advanceTimersByTime(20_000)
  say(0, { loading: false })
  say(0, { blob: new Blob(['a']) })
  expect(await d.image).not.toBeNull()
  // первый кадр ждал загрузки, второй вышел сразу — третий можно подождать
  expect(drawHere('v', LOOK, 2, null)!.quick).toBe(false)
  say(0, { blob: new Blob(['a']) })
  expect(drawHere('v', LOOK, 3, null)!.quick).toBe(true)
})

it('связь совсем плохая — через минуту бросаем, но видеокарту не выключаем', async () => {
  for (let i = 0; i < 4; i++) {
    const d = drawHere('v', LOOK, i, null)!
    vi.advanceTimersByTime(60_000)
    expect(await d.image).toBeNull()
  }
})

it('ошибка 3D — сразу на сервер; без потока память держится не дольше минуты', () => {
  drawHere('v', LOOK, 1, null)
  FakeWorker.made[0].onmessage!({ data: { blob: new Blob(['a']) } })
  vi.advanceTimersByTime(60_000)
  expect(FakeWorker.made[0].terminate).toHaveBeenCalled()
  drawHere('v', LOOK, 2, null)
  FakeWorker.made[1].onmessage!({ data: { error: 'WebGL' } })
  expect(drawHere('v', LOOK, 3, null)).toBeNull()
})
