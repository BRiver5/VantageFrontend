import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FullMusicPack, MusicCue, MusicSegment, MusicTrack, MusicView } from '../../types/music'
import { MusicEngine, parseServerTime } from './music'
import { curveDb, nextSync, possibleVariants, trackGainDb, trackVariant, zoneOf } from './musicMath'

/* ---------- расчёты: те же, что у сервера (app/music/engine.py) ---------- */

const track = (extra: Partial<MusicTrack> = {}): MusicTrack => ({
  id: 't',
  name: '',
  clips: [{ url: 'u', at: 0, start: 0, length: null, fade_in: 0, fade_out: 0, fade_in_shape: 'linear', fade_out_shape: 'linear', variant: 0 }],
  min_intensity: 0,
  max_intensity: 100,
  gain_db: 0,
  vocals: false,
  held_only: false,
  switch_sync: 'bar',
  switch_fade: 0.6,
  intensity_curve: null,
  variant_mode: 'random',
  variant_switch: 'zone',
  switch_variants: [],
  ...extra,
})
const seg = (tracks: MusicTrack[], extra: Partial<MusicSegment> = {}): MusicSegment => ({
  id: 's',
  name: '',
  duration: 8,
  entry: 0,
  exit: null,
  bpm: 120,
  beats_per_bar: 4,
  tracks,
  intensity_curve: null,
  ...extra,
})

describe('music math', () => {
  it('ranges, vocals, held and curves give the same dB as the server', () => {
    const s = seg([])
    expect(trackGainDb(s, track({ min_intensity: 38 }), 20, false, true)).toBeNull()
    expect(trackGainDb(s, track({ min_intensity: 38, gain_db: -4 }), 40, false, true)).toBe(-4)
    expect(trackGainDb(s, track({ min_intensity: 88 }), 100, false, true)).toBe(0)
    expect(trackGainDb(s, track({ vocals: true }), 50, false, false)).toBeNull()
    expect(trackGainDb(s, track({ held_only: true }), 50, false, true)).toBeNull()
    const curve = [
      { x: 0, db: -96, shape: 'linear' as const },
      { x: 75, db: -96, shape: 'linear' as const },
      { x: 100, db: 0, shape: 'constant' as const },
    ]
    expect(trackGainDb(s, track({ intensity_curve: curve }), 50, false, true)).toBeNull()
    expect(curveDb(curve, 95)).toBeCloseTo(-19.2)
    expect(
      trackGainDb(
        seg([], {
          intensity_curve: [
            { x: 0, db: -3, shape: 'linear' },
            { x: 100, db: -3, shape: 'linear' },
          ],
        }),
        track(),
        50,
        false,
        true,
      ),
    ).toBe(-3)
  })

  it('variants: server choice, switch by zone with −1 silent', () => {
    const t = track({ variant_mode: 'switch', switch_variants: [-1, -1, 0, 1, 1], clips: [{ ...track().clips[0] }, { ...track().clips[0], variant: 1 }] })
    expect([0, 1, 2, 3, 4].map((z) => trackVariant(t, { variants: {} }, z, true, false))).toEqual([-1, -1, 0, 1, 1])
    expect(possibleVariants(t, { variants: {} })).toEqual([0, 1])
    expect(trackVariant(track(), { variants: { t: 3 } }, 0, true, false)).toBe(3)
    expect(possibleVariants(track(), { variants: { t: -1 } })).toEqual([])
    expect(zoneOf([12, 38, 62, 88], 50)).toBe(2)
  })

  it('sync grid from the entry marker', () => {
    expect(nextSync('bar', 10, 10.5, 120, 4)).toBe(12)
    expect(nextSync('beat', 10, 10.6, 120, 4)).toBe(11)
    expect(nextSync('immediate', 10, 10.6, 120, 4)).toBe(10.6)
    expect(nextSync('bar', 10, 9, 120, 4)).toBe(10)
  })

  it('reads server times without Z and with microseconds', () => {
    expect(parseServerTime('2026-12-16T10:00:00.250000')).toBe(Date.UTC(2026, 11, 16, 10, 0, 0, 250))
    expect(parseServerTime('2026-12-16T10:00:00Z')).toBe(Date.UTC(2026, 11, 16, 10, 0, 0))
  })
})

/* ---------- проигрывание: поддельный Web Audio ---------- */

type Started = { url: string; when: number; offset: number; duration: number }
type Ramp = { to: number; at: number }

class FakeParam {
  value = 1
  ramps: Ramp[] = []
  cancelScheduledValues() {}
  setValueAtTime(v: number) {
    this.value = v
  }
  linearRampToValueAtTime(v: number, at: number) {
    this.ramps.push({ to: v, at })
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
  onended: (() => void) | null = null
  stops: number[] = []
  start(when: number, offset: number, duration: number) {
    started.push({ url: this.buffer!.url, when, offset, duration })
  }
  stop(at?: number) {
    this.stops.push(at ?? 0)
  }
}
class FakeCtx {
  currentTime = 100
  state = 'running'
  destination = new FakeNode()
  gains: FakeGain[] = []
  onstatechange: (() => void) | null = null
  createGain() {
    const g = new FakeGain()
    this.gains.push(g)
    return g
  }
  createBufferSource() {
    return new FakeSource()
  }
  decodeAudioData(b: ArrayBuffer) {
    return Promise.resolve({ duration: 8, url: new TextDecoder().decode(b) })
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

const T0 = Date.UTC(2026, 11, 16, 20, 0, 0)
let now = T0
const iso = (ms: number) => new Date(ms).toISOString().replace('Z', '')

const clip = (url: string, variant = 0) => ({
  url,
  at: 0,
  start: 0,
  length: null,
  fade_in: 0,
  fade_out: 0,
  fade_in_shape: 'linear' as const,
  fade_out_shape: 'linear' as const,
  variant,
})
const PACK: FullMusicPack = {
  id: 'p',
  title: 'Пакет',
  icon: null,
  description: '',
  credits: '',
  visibility: 'official',
  zones: [12, 38, 62, 88],
  explore_playlists: 1,
  playlists: [],
  mine: false,
  bpm: 120,
  beats_per_bar: 4,
  default_intensity: 50,
  segments: [
    seg(
      [
        track({ id: 'base', clips: [clip('base.ogg')] }),
        track({ id: 'drums', min_intensity: 62, clips: [clip('drums.ogg')] }),
        track({ id: 'melody', clips: [clip('m0.ogg'), clip('m1.ogg', 1)] }),
      ],
      { id: 'a' },
    ),
  ],
}
const cue = (atMs: number, extra: Partial<MusicCue> = {}): MusicCue => ({
  segment: 'a',
  playlist: 'zone0',
  item: 0,
  step: 0,
  play: 0,
  variants: { melody: 1 },
  at: iso(atMs),
  begin: iso(atMs),
  fade_in: 0,
  stop_at: null,
  fade_out: 0,
  end: iso(atMs + 8000),
  audible_end: iso(atMs + 8000),
  ...extra,
})
const view = (timeline: MusicCue[], extra: Partial<MusicView> = {}): MusicView => ({
  pack_id: 'p',
  title: 'Пакет',
  playing: true,
  pillar: 'explore',
  intensity: 50,
  held: false,
  vocals: true,
  volume: 1,
  seed: 1,
  paused_at: null,
  revision: 1,
  zone: 2,
  playlist: 'zone0',
  server_time: iso(now) + 'Z',
  timeline,
  ...extra,
})
const flush = async () => {
  for (let i = 0; i < 40; i++) await Promise.resolve()
}

beforeEach(() => {
  started = []
  now = T0
  vi.useFakeTimers()
  vi.stubGlobal('window', { AudioContext: FakeCtx })
  // в байтах файла — его адрес: движок отдаёт распаковке копию
  vi.stubGlobal('fetch', (url: string) => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new TextEncoder().encode(url).buffer) }))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function playing(timeline: MusicCue[], extra: Partial<MusicView> = {}) {
  const e = new MusicEngine(() => now)
  e.setPack(PACK)
  e.setView(view(timeline, extra))
  await flush()
  vi.advanceTimersByTime(500)
  await flush()
  return e
}

describe('MusicEngine', () => {
  it('plays the chosen variant of each track in time, late joiner from the current position', async () => {
    // сегмент начался 3 с назад: опоздавший слышит с 3-й секунды
    const e = await playing([cue(T0 - 3000), cue(T0 + 5000, { play: 1, variants: { melody: 0 } })])
    const first = started.filter((s) => s.when === 100)
    expect(first.map((s) => s.url).sort()).toEqual(['base.ogg', 'drums.ogg', 'm1.ogg'])
    expect(first.every((s) => Math.abs(s.offset - 3) < 1e-6 && Math.abs(s.duration - 5) < 1e-6)).toBe(true)
    // следующий сегмент — встык, с начала файлов, свой вариант мелодии (в очередь — за LOOKAHEAD до начала)
    now += 2000
    ctx.currentTime += 2
    vi.advanceTimersByTime(500)
    await flush()
    const next = started.filter((s) => s.when === 105)
    expect(next.map((s) => s.url).sort()).toEqual(['base.ogg', 'drums.ogg', 'm0.ogg'])
    expect(next.every((s) => s.offset === 0)).toBe(true)
    e.dispose()
  })

  it('layers switch on the next bar and follow live intensity', async () => {
    const e = await playing([cue(T0 - 500)])
    // ударные (от 62) при 50 молчат: громкость дорожки 0
    const trackGains = ctx.gains.filter((g) => g.gain.value === 0)
    expect(trackGains.length).toBe(1)
    const drums = trackGains[0]
    e.setLive(70)
    // такт 2 с от маркера входа: при 120 bpm ближайший — через 1,5 с
    expect(drums.gain.ramps.at(-1)).toEqual({ to: 1, at: 100 + 1.5 + 0.6 })
    e.dispose()
  })

  it('fades a cue out at stop_at and drops cues that left the timeline', async () => {
    const e = await playing([cue(T0 - 1000)])
    const segGain = ctx.gains[2] // шина, приглушение, сегмент
    e.setView(view([cue(T0 - 1000, { stop_at: iso(T0 + 2000), fade_out: 1 })], { revision: 2 }))
    expect(segGain.gain.ramps.at(-1)).toEqual({ to: 0, at: 103 })
    e.setView(view([], { revision: 3, playing: false }))
    expect(segGain.gain.ramps.at(-1)?.to).toBe(0)
    e.dispose()
  })

  it('pause silences everything', async () => {
    const e = await playing([cue(T0 - 1000)])
    const segGain = ctx.gains[2] // шина, приглушение, сегмент
    e.setView(view([cue(T0 - 1000)], { paused_at: iso(T0), revision: 2 }))
    expect(segGain.gain.ramps.at(-1)?.to).toBe(0)
    e.dispose()
  })

  it('downloads the opening of combat in the background and does not download it again on switch', async () => {
    const fetched: { url: string; priority?: string }[] = []
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
      fetched.push({ url, priority: init?.priority })
      return Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new TextEncoder().encode(url).buffer) })
    })
    const fight = seg([track({ id: 'f', clips: [clip('fight.ogg')] })], { id: 'b' })
    const pack: FullMusicPack = {
      ...PACK,
      id: 'p2',
      segments: [...PACK.segments, fight],
      explore: [{ segments: ['a'], mode: 'sequence' }],
      combat: { segments: ['b'], mode: 'sequence' },
    }
    const e = new MusicEngine(() => now)
    e.setPack(pack)
    e.setView(view([cue(T0 - 1000)], { pack_id: 'p2' }))
    await flush()
    vi.advanceTimersByTime(500)
    await flush()
    // сначала файлы таймлайна, потом — наготове, с низким приоритетом
    expect(fetched.at(-1)).toEqual({ url: 'fight.ogg', priority: 'low' })
    expect(fetched.filter((f) => f.priority === 'low').map((f) => f.url)).toEqual(['fight.ogg'])

    // мастер включил бой: сегмент b в таймлайне — файл уже есть, качать не надо
    now = T0 + 1000
    e.setView(
      view([cue(T0 - 1000, { stop_at: iso(T0 + 1500), fade_out: 0.5 }), cue(T0 + 1500, { segment: 'b', playlist: 'combat' })], {
        pack_id: 'p2',
        pillar: 'combat',
        revision: 2,
      }),
    )
    await flush()
    vi.advanceTimersByTime(500)
    await flush()
    expect(fetched.filter((f) => f.url === 'fight.ogg')).toHaveLength(1)
    expect(started.some((s) => s.url === 'fight.ogg')).toBe(true)
    e.dispose()
  })

  /** поток файла: байты приходят, когда скажет тест; секунда звука — 20 КБ */
  const SEC = 20 * 1024
  function streams() {
    const open = new Map<string, { push: (sec: number) => void; end: () => void; aborted: () => boolean; opened: number }>()
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
      let ctl!: ReadableStreamDefaultController<Uint8Array>
      const body = new ReadableStream<Uint8Array>({ start: (c) => void (ctl = c) })
      const name = new TextEncoder().encode(url.padEnd(16))
      let first = true
      open.set(url, {
        push: (sec) => {
          const b = new Uint8Array(sec * SEC)
          if (first) b.set(name)
          first = false
          ctl.enqueue(b)
        },
        end: () => ctl.close(),
        aborted: () => !!init?.signal?.aborted,
        opened: (open.get(url)?.opened ?? 0) + 1,
      })
      return Promise.resolve({ ok: true, body })
    })
    vi.spyOn(FakeCtx.prototype, 'decodeAudioData').mockImplementation((b: ArrayBuffer) =>
      Promise.resolve({ duration: b.byteLength / SEC, url: new TextDecoder().decode(b.slice(0, 16)).trim() }),
    )
    return open
  }
  const settle = async () => {
    for (let i = 0; i < 5; i++) await flush()
  }
  const step = async (sec: number) => {
    for (let t = 0; t < sec; t += 0.5) {
      now += 500
      ctx.currentTime += 0.5
      vi.advanceTimersByTime(500)
      await settle()
    }
  }
  const long = (id: string, url: string) => seg([track({ id: 't', clips: [clip(url)] })], { id, duration: 60 })
  const longCue = (atMs: number, segment: string, extra: Partial<MusicCue> = {}) =>
    cue(atMs, { segment, variants: {}, end: iso(atMs + 60_000), audible_end: iso(atMs + 60_000), ...extra })

  it('plays the beginning of a file while the rest is loading, parts joined exactly', async () => {
    const net = streams()
    const e = new MusicEngine(() => now)
    e.setPack({ ...PACK, segments: [long('a', 'long.ogg')] })
    e.setView(view([longCue(T0, 'a')]))
    await settle()
    net.get('long.ogg')!.push(15)
    await settle()
    expect(started).toHaveLength(1)
    expect(started[0].offset + started[0].duration).toBeCloseTo(14.9, 3)
    net.get('long.ogg')!.push(45)
    net.get('long.ogg')!.end()
    await step(12)
    expect(started).toHaveLength(2)
    expect(started[1].when).toBeCloseTo(started[0].when + started[0].duration, 6)
    expect(started[1].offset).toBeCloseTo(started[0].offset + started[0].duration, 6)
    expect(started[1].offset + started[1].duration).toBeCloseTo(60, 3)
    e.dispose()
    vi.restoreAllMocks()
  })

  it('keeps only the head of other modes ready and cuts the download', async () => {
    const net = streams()
    const e = new MusicEngine(() => now)
    e.setPack({
      ...PACK,
      segments: [long('a', 'long.ogg'), long('b', 'fight.ogg')],
      explore: [{ segments: ['a'], mode: 'sequence' }],
      combat: { segments: ['b'], mode: 'sequence' },
    })
    e.setView(view([longCue(T0, 'a')]))
    await settle()
    expect(net.has('fight.ogg')).toBe(false) // сначала то, что звучит
    net.get('long.ogg')!.push(15)
    await step(0.5)
    net.get('fight.ogg')!.push(21)
    await settle()
    expect(net.get('fight.ogg')!.aborted()).toBe(true)
    // бой: начало звучит сразу, не дожидаясь новой загрузки
    e.setView(view([longCue(T0, 'a', { stop_at: iso(now + 500), fade_out: 0.5 }), longCue(now + 500, 'b', { playlist: 'combat' })], { revision: 2 }))
    await settle()
    expect(started.some((s) => s.url === 'fight.ogg')).toBe(true)
    expect(net.get('fight.ogg')!.opened).toBe(2) // остальное докачивается
    e.dispose()
    vi.restoreAllMocks()
  })

  it('another pack: the old one plays until the new one sounds', async () => {
    const net = streams()
    const e = new MusicEngine(() => now)
    e.setPack({ ...PACK, segments: [long('a', 'old.ogg')] })
    e.setView(view([longCue(T0, 'a')]))
    await settle()
    net.get('old.ogg')!.push(15)
    await step(1)
    const old = ctx.gains[2].gain
    const before = old.ramps.length
    e.setView(view([longCue(now, 'n')], { pack_id: 'p2', revision: 1 }))
    e.setPack({ ...PACK, id: 'p2', segments: [long('n', 'new.ogg')] })
    await step(2)
    expect(old.ramps).toHaveLength(before)
    net.get('new.ogg')!.push(15)
    await settle()
    expect(started.some((s) => s.url === 'new.ogg')).toBe(true)
    expect(old.ramps.at(-1)?.to).toBe(0)
    e.dispose()
    vi.restoreAllMocks()
  })
})
