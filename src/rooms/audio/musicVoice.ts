/**
 * Голос сегмента для MusicEngine (music.ts): узлы дорожек и вариантов, огибающая клипа по формам
 * нарастания и затухания, плавная смена громкости.
 */
import type { MusicCue, MusicSegment, MusicTrack } from '../../types/music'
import { shaped } from './musicMath'

const FADE_STEPS = 12 // столько отрезков у затухания клипа по форме

export type TrackNode = {
  track: MusicTrack
  gain: GainNode
  /** громкость, к которой идём (без учёта уже запланированного) */
  level: number
  variants: Map<number, GainNode>
  variant: number
}

export type Voice = {
  key: string
  cue: MusicCue
  seg: MusicSegment
  at: number // с, часы сервера: маркер входа
  begin: number
  stopAt: number | null
  fadeOut: number
  end: number // когда замолкает совсем
  gain: GainNode
  tracks: Map<string, TrackNode>
  /** клипы, поставленные в очередь до конца */
  started: Set<string>
  /** клипы, которые играют по частям, пока файл качается: позиция сегмента, с которой продолжить, и время AudioContext */
  next: Map<string, { pos: number; when: number }>
  /** музыка уже сменилась, но новая ещё не готова: доигрывает до этого момента (с), не дольше */
  linger: { until: number; fade: number } | null
  sources: AudioBufferSourceNode[]
  dead: boolean
}

/**
 * Нарастание и затухание клипа по их формам (опоздавшему — с той же точки).
 * at — позиция в сегменте (с) → время AudioContext.
 */
export function clipEnvelope(g: GainNode, clip: MusicTrack['clips'][number], segFrom: number, clipEnd: number, at: (pos: number) => number) {
  const p = g.gain
  const inEnd = clip.at + clip.fade_in
  const outStart = clipEnd - clip.fade_out
  const level = (pos: number) => {
    let k = 1
    if (clip.fade_in > 0 && pos < inEnd) k *= shaped((pos - clip.at) / clip.fade_in, clip.fade_in_shape)
    if (clip.fade_out > 0 && pos > outStart) k *= 1 - shaped((pos - outStart) / clip.fade_out, clip.fade_out_shape)
    return Math.max(0, Math.min(1, k))
  }
  p.setValueAtTime(level(segFrom), at(segFrom))
  const steps = (a: number, b: number) => {
    for (let i = 1; i <= FADE_STEPS; i++) {
      const pos = a + ((b - a) * i) / FADE_STEPS
      p.linearRampToValueAtTime(level(pos), at(pos))
    }
  }
  if (clip.fade_in > 0 && segFrom < inEnd) steps(segFrom, Math.min(inEnd, clipEnd))
  if (clip.fade_out > 0) {
    const a = Math.max(segFrom, outStart, clip.fade_in > 0 ? Math.min(inEnd, clipEnd) : segFrom)
    if (a < clipEnd) {
      p.linearRampToValueAtTime(level(a), at(a))
      steps(a, clipEnd)
    }
  }
}

/** громкость от from к to, начиная с момента when (время AudioContext), за dur секунд */
export function ramp(p: AudioParam, from: number, to: number, when: number, dur: number) {
  p.cancelScheduledValues(when)
  p.setValueAtTime(from, when)
  p.linearRampToValueAtTime(to, when + dur)
}
