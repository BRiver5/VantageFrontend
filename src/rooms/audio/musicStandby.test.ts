import { describe, expect, it } from 'vitest'
import type { FullMusicPack, MusicCue, MusicSegment, PlaylistNode, TransitionRule } from '../../types/music'
import { findRule, firstLeaves, openings, standbyFiles, type StandbyInput } from './musicStandby'

const standbyUrls = (x: StandbyInput) => standbyFiles(x).map((f) => f.url)

const seg = (
  id: string,
  clips: { url: string; at?: number; length?: number | null }[] = [{ url: `${id}.ogg` }],
  extra: Partial<MusicSegment> = {},
): MusicSegment => ({
  id,
  name: '',
  duration: 120,
  entry: 0,
  exit: null,
  bpm: 120,
  beats_per_bar: 4,
  intensity_curve: null,
  tracks: [
    {
      id: 't',
      name: '',
      clips: clips.map((c) => ({
        url: c.url,
        at: c.at ?? 0,
        start: 0,
        length: c.length ?? null,
        fade_in: 0,
        fade_out: 0,
        fade_in_shape: 'linear',
        fade_out_shape: 'linear',
        variant: 0,
      })),
      min_intensity: 0,
      max_intensity: 100,
      gain_db: 0,
      vocals: false,
      held_only: false,
      switch_sync: 'bar',
      switch_fade: 0.5,
      intensity_curve: null,
      variant_mode: 'random',
      variant_switch: 'zone',
      switch_variants: [],
    },
  ],
  ...extra,
})

const node = (extra: Partial<PlaylistNode>): PlaylistNode => ({ mode: 'sequence', step: false, loop: 1, weight: 1, avoid_repeat: 0, ...extra })
const leaf = (segment: string, extra: Partial<PlaylistNode> = {}) => node({ segment, ...extra })
const rule = (extra: Partial<TransitionRule>): TransitionRule => ({
  source: '*',
  target: '*',
  sync: 'bar',
  fade_out: 0.8,
  fade_out_offset: 0,
  fade_in: 0,
  fade_in_offset: 0,
  entry: 'entry',
  twins: false,
  twin_fade: 0.8,
  ...extra,
})

const iso = (s: number) => new Date(s * 1000).toISOString()
const cue = (segment: string, playlist: string | null, at: number, len = 120): MusicCue => ({
  segment,
  playlist,
  item: 0,
  step: 0,
  play: 0,
  variants: {},
  at: iso(at),
  begin: iso(at),
  fade_in: 0,
  stop_at: null,
  fade_out: 0,
  end: iso(at + len),
  audible_end: iso(at + len),
})

const pack = (extra: Partial<FullMusicPack> = {}): FullMusicPack => ({
  id: 'p',
  title: 'P',
  icon: null,
  description: '',
  credits: '',
  visibility: 'official',
  zones: [50],
  explore_playlists: 2,
  playlists: [],
  mine: false,
  bpm: 120,
  beats_per_bar: 4,
  default_intensity: 50,
  segments: [seg('calm'), seg('busy'), seg('fight-intro'), seg('fight-loop'), seg('win1'), seg('win2'), seg('bridge')],
  explore: [
    { segments: ['calm'], mode: 'sequence' },
    { segments: ['busy'], mode: 'sequence' },
  ],
  combat: {
    segments: ['fight-intro', 'fight-loop'],
    mode: 'sequence',
    tree: node({ children: [leaf('fight-intro'), node({ loop: 0, mode: 'random', step: true, children: [leaf('fight-loop')] })] }),
  },
  victory: { segments: ['win1', 'win2'], mode: 'random', tree: node({ mode: 'random', step: true, children: [leaf('win1'), leaf('win2')] }) },
  transitions: [],
  ...extra,
})

describe('first segment of a playlist', () => {
  it('sequence tree starts with its first leaf, random group with any weighted child', () => {
    expect(firstLeaves(node({ children: [leaf('a'), leaf('b')] }))).toEqual(['a'])
    expect(firstLeaves(node({ mode: 'random', step: true, children: [leaf('a'), leaf('b', { weight: 0 }), leaf('c')] }))).toEqual(['a', 'c'])
    expect(firstLeaves(node({ children: [node({ mode: 'shuffle', children: [leaf('x'), leaf('y')] }), leaf('z')] }))).toEqual(['x', 'y'])
  })

  it('flat playlist: all if few, else only a sequence start', () => {
    expect(openings({ segments: ['a', 'b'], mode: 'random' })).toEqual(['a', 'b'])
    expect(openings({ segments: ['a', 'b', 'c', 'd', 'e'], mode: 'sequence' })).toEqual(['a'])
    expect(openings({ segments: ['a', 'b', 'c', 'd', 'e'], mode: 'shuffle' })).toEqual([])
  })
})

describe('transition rule', () => {
  it('segment beats playlist beats any; source beats target', () => {
    const p = pack({
      transitions: [
        rule({ source: '*', target: 'playlist:combat', bridge: 'any' }),
        rule({ source: 'playlist:zone0', target: '*', bridge: 'pl' }),
        rule({ source: 'segment:calm', target: '*', bridge: 'seg' }),
      ],
    })
    expect(findRule(p, 'calm', 'zone0', 'combat', null).bridge).toBe('seg')
    expect(findRule(p, 'other', 'zone0', 'combat', null).bridge).toBe('pl')
    expect(findRule(p, 'other', 'zone1', 'combat', null).bridge).toBe('any')
  })
})

describe('files on standby', () => {
  const now = 1000
  it('exploring: the openings of victory and combat, not what is already queued', () => {
    const urls = standbyUrls({ pack: pack(), timeline: [cue('calm', 'zone0', now - 10), cue('calm', 'zone0', now + 110)], now, intensity: 10 })
    expect(urls).toEqual(['win1.ogg', 'win2.ogg', 'fight-intro.ogg'])
  })

  it('in combat: victory and the explore playlist of the current zone', () => {
    const urls = standbyUrls({ pack: pack(), timeline: [cue('fight-intro', 'combat', now - 10)], now, intensity: 80 })
    expect(urls).toEqual(['win1.ogg', 'win2.ogg', 'busy.ogg'])
  })

  it('rule from the current segment: bridge first, jump instead of the opening', () => {
    const p = pack({ transitions: [rule({ source: 'segment:calm', target: 'playlist:combat', bridge: 'bridge', jump: 'fight-loop' })] })
    const urls = standbyUrls({ pack: p, timeline: [cue('calm', 'zone0', now - 10)], now, intensity: 10 })
    expect(urls).toEqual(['win1.ogg', 'win2.ogg', 'bridge.ogg', 'fight-loop.ogg'])
  })

  it('twin: the same composition from the current position, only clips about to start', () => {
    const p = pack({
      segments: [
        seg('calm', [{ url: 'calm.ogg' }], { twin: 'song' }),
        seg(
          'busy',
          [
            { url: 'busy-a.ogg', at: 0, length: 40 },
            { url: 'busy-b.ogg', at: 40, length: 40 },
            { url: 'busy-c.ogg', at: 80 },
          ],
          { twin: 'song' },
        ),
      ],
      combat: null,
      victory: null,
      transitions: [rule({ twins: true })],
    })
    const urls = standbyUrls({ pack: p, timeline: [cue('calm', 'zone0', now - 50)], now, intensity: 80 })
    expect(urls).toEqual(['busy-b.ogg'])
  })

  it('nothing playing: nothing to hold', () => {
    expect(standbyUrls({ pack: pack({ combat: null, victory: null, explore: [] }), timeline: [], now, intensity: 50 })).toEqual([])
  })
})
