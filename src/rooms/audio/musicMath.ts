/**
 * Расчёты адаптивной музыки на клиенте — те же, что у сервера (app/music/engine.py):
 * громкость дорожки по интенсивности (диапазон или кривая), вариант дорожки, зона, сетка долей и тактов.
 */
import type { CurvePoint, CurveShape, MusicCue, MusicSegment, MusicTrack } from '../../types/music'

export const SILENT_DB = -60

/** время с сервера: ISO, иногда без Z и с микросекундами */
export function parseServerTime(s: string | null | undefined): number {
  if (!s) return NaN
  const m = /^(.*?T\d\d:\d\d:\d\d)(\.\d+)?(Z|[+-]\d\d:\d\d)?$/.exec(s)
  if (!m) return Date.parse(s)
  const frac = m[2] ? m[2].slice(0, 4).padEnd(4, '0') : ''
  return Date.parse(`${m[1]}${frac}${m[3] ?? 'Z'}`)
}

/** доля пути 0…1 → доля значения (формы — как интерполяции Wwise) */
export function shaped(t: number, shape: CurveShape): number {
  t = Math.min(1, Math.max(0, t))
  switch (shape) {
    case 'constant':
      return t < 1 ? 0 : 1
    case 'log':
      return 1 - (1 - t) ** 2
    case 'log3':
      return 1 - (1 - t) ** 3
    case 'exp':
      return t * t
    case 'exp3':
      return t ** 3
    case 'scurve':
      return t * t * (3 - 2 * t)
    case 'sine':
      return Math.sin((t * Math.PI) / 2)
    default:
      return t
  }
}

/** значение кривой в точке x: до первой точки — её значение, после последней — последней */
export function curveDb(points: readonly CurvePoint[], x: number): number {
  if (x <= points[0].x) return points[0].db
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]
    const b = points[i + 1]
    if (x < b.x) return a.db + (b.db - a.db) * shaped((x - a.x) / (b.x - a.x), a.shape)
  }
  return points[points.length - 1].db
}

function layerDb(track: MusicTrack, intensity: number, held: boolean, vocals: boolean): number | null {
  if (track.vocals && !vocals) return null
  if (track.held_only && !held) return null
  if (track.intensity_curve) {
    const db = curveDb(track.intensity_curve, intensity)
    return db > SILENT_DB ? db : null
  }
  if (track.max_intensity >= 100 && intensity >= 100) return track.min_intensity <= intensity ? 0 : null
  return track.min_intensity <= intensity && intensity < track.max_intensity ? 0 : null
}

/** громкость дорожки, дБ: gain_db + кривая (или ступенька) дорожки + кривая сегмента; null — молчит */
export function trackGainDb(seg: MusicSegment, track: MusicTrack, intensity: number, held: boolean, vocals: boolean): number | null {
  const db = layerDb(track, intensity, held, vocals)
  if (db === null) return null
  const total = track.gain_db + db + (seg.intensity_curve ? curveDb(seg.intensity_curve, intensity) : 0)
  return total > SILENT_DB ? total : null
}

export const variantCount = (track: MusicTrack) => track.clips.reduce((m, c) => Math.max(m, c.variant), 0) + 1

/** вариант дорожки: из таймлайна сервера, у switch — по переключателю; −1 — молчит */
export function trackVariant(track: MusicTrack, cue: Pick<MusicCue, 'variants'>, zone: number, vocals: boolean, held: boolean): number {
  if (track.variant_mode !== 'switch') return cue.variants[track.id] ?? 0
  const value = track.variant_switch === 'zone' ? zone : Number(track.variant_switch === 'vocals' ? vocals : held)
  if (!track.switch_variants.length) return Math.min(value, variantCount(track) - 1)
  return track.switch_variants[Math.min(value, track.switch_variants.length - 1)]
}

/** варианты дорожки, которые могут прозвучать в этом сегменте (их файлы и грузим) */
export function possibleVariants(track: MusicTrack, cue: Pick<MusicCue, 'variants'>): number[] {
  if (track.variant_mode !== 'switch') {
    const v = cue.variants[track.id] ?? 0
    return v < 0 ? [] : [v]
  }
  const all = track.switch_variants.length ? track.switch_variants : Array.from({ length: variantCount(track) }, (_, i) => i)
  return [...new Set(all)].filter((v) => v >= 0)
}

/** номер зоны: пороги [12, 38, 62, 88] → 0–12 это 0, …, 88–100 это 4 */
export const zoneOf = (zones: readonly number[], intensity: number) => zones.filter((z) => intensity >= z).length

export const dbToGain = (db: number | null) => (db === null ? 0 : 10 ** (db / 20))

/**
 * Ближайшая доля/такт сегмента не раньше t (секунды; at — маркер входа сегмента на той же шкале).
 * immediate — сразу.
 */
export function nextSync(sync: 'immediate' | 'beat' | 'bar', at: number, t: number, bpm: number, beatsPerBar: number): number {
  if (sync === 'immediate' || t <= at) return Math.max(t, sync === 'immediate' ? t : at)
  const beat = 60 / bpm
  const g = sync === 'bar' ? beat * beatsPerBar : beat
  return at + Math.ceil((t - at) / g - 1e-9) * g
}

/** кусок клипа, который звучит в окне сегмента [from, to) (позиции сегмента, секунды) */
export function clipWindow(clip: { at: number; start: number; length: number | null }, fileDuration: number, from: number, to: number) {
  const length = clip.length ?? Math.max(0, fileDuration - clip.start)
  const s = Math.max(from, clip.at)
  const e = Math.min(to, clip.at + length)
  if (e <= s) return null
  return { segFrom: s, offset: clip.start + (s - clip.at), duration: e - s, clipEnd: clip.at + length }
}
