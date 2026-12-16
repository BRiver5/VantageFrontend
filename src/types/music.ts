/** Адаптивная музыка (сервер: schemas/music.py, docs/MUSIC.md) */

export type Pillar = 'explore' | 'combat' | 'victory'
export type CurveShape = 'constant' | 'linear' | 'log' | 'log3' | 'exp' | 'exp3' | 'scurve' | 'sine'

export interface CurvePoint {
  x: number
  db: number
  shape: CurveShape
}

export interface MusicClip {
  url: string
  at: number
  start: number
  length: number | null
  fade_in: number
  fade_out: number
  fade_in_shape: CurveShape
  fade_out_shape: CurveShape
  variant: number
}

export interface MusicTrack {
  id: string
  name: string
  clips: MusicClip[]
  min_intensity: number
  max_intensity: number
  gain_db: number
  vocals: boolean
  held_only: boolean
  switch_sync: 'immediate' | 'beat' | 'bar'
  switch_fade: number
  intensity_curve: CurvePoint[] | null
  variant_mode: 'random' | 'shuffle' | 'sequence' | 'switch'
  variant_switch: 'zone' | 'vocals' | 'held'
  switch_variants: number[]
  silent_variants?: number
}

export interface MusicSegment {
  id: string
  name: string
  duration: number
  entry: number
  exit: number | null
  bpm: number | null
  beats_per_bar: number | null
  tracks: MusicTrack[]
  intensity_curve: CurvePoint[] | null
}

export interface MusicPackSummary {
  id: string
  title: string
  icon: string | null
  description: string
  credits: string
  visibility: 'private' | 'official'
  zones: number[]
  segments: number
  explore_playlists: number
  playlists: string[]
  mine: boolean
}

/** пакет целиком (GET /music-packs/{id}, /rooms/{id}/music/pack): у сводки segments — число, здесь — сегменты */
export type FullMusicPack = Omit<MusicPackSummary, 'segments'> & {
  bpm: number
  beats_per_bar: number
  default_intensity: number
  segments: MusicSegment[]
}

export interface MusicCue {
  segment: string
  playlist: string | null
  item: number
  step: number
  play: number
  variants: Record<string, number>
  at: string
  begin: string
  fade_in: number
  stop_at: string | null
  fade_out: number
  end: string
  audible_end: string
}

export interface MusicView {
  pack_id: string | null
  title: string
  playing: boolean
  pillar: Pillar
  intensity: number
  held: boolean
  vocals: boolean
  volume: number
  seed: number
  paused_at: string | null
  revision: number
  zone: number | null
  playlist: string | null
  server_time: string
  timeline: MusicCue[]
}
