import { describe, expect, it } from 'vitest'
import type { FullMusicPack, MusicSegment, PlaylistNode } from '../types/music'
import { LocalTimeline, round, walk } from './localTimeline'

const seg = (id: string, extra: Partial<MusicSegment> = {}): MusicSegment => ({
  id,
  name: id,
  duration: 100,
  entry: 2,
  exit: 92,
  bpm: null,
  beats_per_bar: null,
  tracks: [],
  intensity_curve: null,
  ...extra,
})
const pack = (extra: Partial<FullMusicPack> = {}): FullMusicPack => ({
  id: 'p',
  title: '',
  icon: null,
  description: '',
  credits: '',
  visibility: 'official',
  zones: [],
  explore_playlists: 1,
  playlists: [],
  mine: false,
  bpm: 120,
  beats_per_bar: 4,
  default_intensity: 50,
  segments: [seg('a'), seg('b'), seg('c')],
  explore: [{ segments: ['a', 'b', 'c'], mode: 'sequence' }],
  ...extra,
})
const T = Date.UTC(2026, 0, 1)
const ms = (s: string) => Date.parse(s) - T
const leaf = (segment: string, weight = 1): PlaylistNode => ({ segment, children: [], mode: 'sequence', step: false, loop: 1, weight, avoid_repeat: 0 })

describe('LocalTimeline', () => {
  it('starts at once and joins segments at the exit marker', () => {
    const t = new LocalTimeline(pack(), () => 0)
    const cues = t.extend(T, 200_000)
    expect(cues.map((c) => c.segment)).toEqual(['a', 'b', 'c'])
    expect(ms(cues[0].begin)).toBe(0)
    expect(ms(cues[0].at)).toBe(2000)
    // следующий маркер входа — на маркере выхода прошлого, затакт — раньше
    expect(ms(cues[1].at)).toBe(92_000)
    expect(ms(cues[1].begin)).toBe(90_000)
    expect(ms(cues[0].audible_end)).toBe(100_000)
  })

  it('goes on past the end of the playlist and drops what has sounded', () => {
    const t = new LocalTimeline(pack(), () => 0)
    t.extend(T, 200_000)
    const cues = t.extend(T + 250_000, 200_000)
    expect(cues[0].segment).toBe('c')
    expect(cues.map((c) => c.segment)).toEqual(['c', 'a', 'b'])
  })

  it('pause moves everything, skip starts another one now', () => {
    const t = new LocalTimeline(pack(), () => 0)
    t.extend(T, 200_000)
    t.shift(5000)
    expect(ms(t.cues[0].at)).toBe(7000)
    t.skip(T + 30_000)
    const cues = t.extend(T + 30_000, 10_000)
    expect(ms(cues[0].begin)).toBe(30_000)
    expect(cues[0].segment).toBe('b')
  })

  it('no music for exploring — empty timeline', () => {
    expect(new LocalTimeline(pack({ explore: [] })).extend(T, 1000)).toEqual([])
  })
})

describe('walk', () => {
  it('random step takes one child, never one with zero weight', () => {
    const node: PlaylistNode = { ...leaf(''), segment: null, mode: 'random', step: true, children: [leaf('x', 0), leaf('y')] }
    expect(walk(node, () => 0)).toEqual(['y'])
  })

  it('a new round does not repeat the last segment', () => {
    expect(round({ segments: ['a', 'b'], mode: 'sequence' }, () => 0, 'a')).toEqual(['b', 'a'])
  })
})
