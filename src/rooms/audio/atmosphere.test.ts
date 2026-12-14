import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AmbientLayer } from '../../types/rooms'
import { AtmosphereEngine } from './atmosphere'
import { hitsBetween } from './schedule'

/* ---------- поддельный Web Audio: только то, чем пользуется движок ---------- */

type Started = { kind: 'loop' | 'hit'; url: string; when: number; offset?: number; rate: number }

class FakeParam {
  value = 0
  cancelScheduledValues() {}
  setValueAtTime(v: number) {
    this.value = v
  }
  linearRampToValueAtTime(v: number) {
    this.value = v
  }
  setTargetAtTime(v: number) {
    this.value = v
  }
}

let started: Started[] = []
let ctx: FakeCtx

class FakeNode {
  connect() {}
  disconnect() {}
}
class FakeGain extends FakeNode {
  gain = new FakeParam()
}
class FakeSource extends FakeNode {
  buffer: { duration: number; url: string } | null = null
  loop = false
  playbackRate = new FakeParam()
  onended: (() => void) | null = null
  stopped = false
  start(when: number, offset?: number) {
    started.push({ kind: this.loop ? 'loop' : 'hit', url: this.buffer!.url, when, offset, rate: this.playbackRate.value })
  }
  stop() {
    this.stopped = true
  }
}
class FakeCtx {
  currentTime = 0
  state = 'running'
  destination = new FakeNode()
  createGain() {
    return new FakeGain()
  }
  createBufferSource() {
    const s = new FakeSource()
    s.playbackRate.value = 1
    return s
  }
  decodeAudioData(b: ArrayBuffer & { url?: string }) {
    return Promise.resolve({ duration: 60, url: b.url })
  }
  resume() {
    return Promise.resolve()
  }
  close() {
    return Promise.resolve()
  }
  constructor() {
    ctx = this
  }
}

const T0 = Date.UTC(2026, 11, 12, 20, 0, 0)
let now = T0 + 90_000

const layer = (id: string, url: string, extra: Partial<AmbientLayer> = {}): AmbientLayer => ({
  id,
  name: id,
  url,
  mode: 'loop',
  volume: 0.8,
  every_min: 20,
  every_max: 60,
  muted: false,
  started_at: new Date(T0).toISOString(),
  ...extra,
})

const flush = async () => {
  for (let i = 0; i < 30; i++) await Promise.resolve()
}

beforeEach(() => {
  started = []
  now = T0 + 90_000
  vi.useFakeTimers()
  vi.stubGlobal('window', { AudioContext: FakeCtx })
  vi.stubGlobal('fetch', (url: string) =>
    Promise.resolve({
      ok: true,
      headers: { get: (h: string) => (h === 'content-length' ? (url.includes('long') ? '14000000' : '900000') : null) },
      body: { cancel: () => Promise.resolve() },
      arrayBuffer: () => Promise.resolve(Object.assign(new ArrayBuffer(1), { url })),
    }),
  )
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('AtmosphereEngine', () => {
  it('starts a loop at the shared position', async () => {
    const e = new AtmosphereEngine(() => now)
    e.sync([layer('rain', 'https://x/rain.ogg')], 1, 0)
    await flush()
    // 90 с от started_at при длине 60 с → 30 с
    expect(started).toEqual([{ kind: 'loop', url: 'https://x/rain.ogg', when: 0, offset: 30, rate: 1 }])
    e.dispose()
  })

  it('keeps a shared layer when the atmosphere changes and drops the rest', async () => {
    const e = new AtmosphereEngine(() => now)
    e.sync([layer('rain', 'https://x/rain.ogg'), layer('crowd', 'https://x/crowd.ogg')], 1, 0)
    await flush()
    expect(started).toHaveLength(2)
    e.sync([layer('rain', 'https://x/rain.ogg', { volume: 0.3 }), layer('wind', 'https://x/wind.ogg')], 1, 2)
    await flush()
    // дождь не перезапущен, ветер добавлен
    expect(started.map((s) => s.url)).toEqual(['https://x/rain.ogg', 'https://x/crowd.ogg', 'https://x/wind.ogg'])
    e.dispose()
  })

  it('plays random hits exactly on the shared schedule', async () => {
    const e = new AtmosphereEngine(() => now)
    const thunder = layer('thunder', 'https://x/thunder.ogg', { mode: 'random' })
    e.sync([thunder], 42, 0)
    await flush()
    const from = now
    for (let i = 0; i < 300; i++) {
      now += 1000
      ctx.currentTime += 1
      vi.advanceTimersByTime(1000)
    }
    const hits = started.filter((s) => s.kind === 'hit')
    const expected = hitsBetween({ seed: 42, layerId: 'thunder', startedAt: T0, everyMin: 20, everyMax: 60 }, from, now + 2500)
    expect(hits.length).toBe(expected.length)
    expect(hits.length).toBeGreaterThan(3)
    // ctx.currentTime = 0 в момент from: время запуска по часам контекста = время удара
    hits.forEach((h, i) => {
      expect(h.when + (from - T0) / 1000).toBeCloseTo((expected[i].at - T0) / 1000, 0)
      expect(h.rate).toBeCloseTo(expected[i].rate)
    })
    e.dispose()
  })

  it('streams a long loop through <audio> instead of decoding it', async () => {
    const played: { src: string; loop: boolean }[] = []
    class FakeAudio {
      loop = false
      volume = 1
      preload = ''
      paused = true
      currentTime = 0
      src: string
      constructor(src: string) {
        this.src = src
      }
      addEventListener() {}
      play() {
        played.push({ src: this.src, loop: this.loop })
        this.paused = false
        return Promise.resolve()
      }
      pause() {
        this.paused = true
      }
    }
    vi.stubGlobal('Audio', FakeAudio)
    vi.stubGlobal('requestAnimationFrame', (fn: () => void) => setTimeout(fn, 16))
    const e = new AtmosphereEngine(() => now)
    e.sync([layer('inn', 'https://x/long-inn.mp3')], 1, 0)
    await flush()
    expect(started).toEqual([])
    expect(played).toEqual([{ src: 'https://x/long-inn.mp3', loop: true }])
    e.dispose()
  })

  it('ducks the bus during an effect and comes back', async () => {
    const ramps: number[] = []
    const orig = FakeParam.prototype.linearRampToValueAtTime
    FakeParam.prototype.linearRampToValueAtTime = function (v: number) {
      ramps.push(v)
      this.value = v
    }
    const e = new AtmosphereEngine(() => now)
    e.sync([layer('rain', 'https://x/rain.ogg')], 1, 0)
    await flush()
    ramps.length = 0
    e.duck(2)
    // вниз до половины, затем обратно к 1
    expect(ramps).toEqual([0.5, 1])
    FakeParam.prototype.linearRampToValueAtTime = orig
    e.dispose()
  })

  it('a muted random layer stays silent', async () => {
    const e = new AtmosphereEngine(() => now)
    e.sync([layer('thunder', 'https://x/thunder.ogg', { mode: 'random', muted: true })], 42, 0)
    await flush()
    for (let i = 0; i < 200; i++) {
      now += 1000
      vi.advanceTimersByTime(1000)
    }
    expect(started.filter((s) => s.kind === 'hit')).toEqual([])
    e.dispose()
  })
})
