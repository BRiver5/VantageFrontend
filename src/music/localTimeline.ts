/**
 * Таймлайн музыки без сервера: вне комнаты (музыка сайта, музыка карты в редакторе) порядок сегментов
 * выбирает сам клиент. Правила стыков — как у сервера (app/music/engine.py): следующий маркер входа там, где
 * у прошлого сегмента маркер выхода; затакт звучит до маркера, хвост — после.
 */
import type { FullMusicPack, MusicCue, MusicPlaylist, MusicSegment, PlaylistNode } from '../types/music'
import { variantCount } from '../rooms/audio/musicMath'
import { playlistOf, zoneKey } from '../rooms/audio/musicStandby'

export type Random = () => number

const iso = (ms: number) => new Date(ms).toISOString()
/** повторов группы за один проход не больше стольких (0 у пакета — «без конца») */
const MAX_LOOP = 4

function weighted<T extends { weight: number }>(items: T[], random: Random): T | undefined {
  const pool = items.filter((x) => x.weight > 0)
  let at = random() * pool.reduce((s, x) => s + x.weight, 0)
  return pool.find((x) => (at -= x.weight) < 0) ?? pool.at(-1)
}

function shuffled<T>(items: readonly T[], random: Random): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** один проход по дереву плейлиста */
export function walk(node: PlaylistNode, random: Random): string[] {
  const once = (): string[] => {
    if (node.segment) return [node.segment]
    const kids = node.children ?? []
    if (node.mode === 'sequence') return kids.flatMap((k) => walk(k, random))
    if (node.step) {
      const k = weighted(kids, random)
      return k ? walk(k, random) : []
    }
    return shuffled(
      kids.filter((k) => k.weight > 0),
      random,
    ).flatMap((k) => walk(k, random))
  }
  const n = Math.max(1, Math.min(MAX_LOOP, node.loop || 1))
  return Array.from({ length: n }, once).flat()
}

/** порядок сегментов на один круг; prev — чем кончился прошлый: подряд не повторяем */
export function round(playlist: MusicPlaylist, random: Random, prev: string | null): string[] {
  const list = playlist.tree ? walk(playlist.tree, random) : playlist.mode === 'sequence' ? [...playlist.segments] : shuffled(playlist.segments, random)
  if (list.length > 1 && list[0] === prev) list.push(list.shift()!)
  return list
}

function variants(seg: MusicSegment, play: number, random: Random): Record<string, number> {
  const out: Record<string, number> = {}
  for (const t of seg.tracks) {
    const have = variantCount(t)
    const n = have + (t.silent_variants ?? 0)
    if (n < 2 || t.variant_mode === 'switch') continue
    const v = t.variant_mode === 'sequence' ? play % n : Math.floor(random() * n)
    out[t.id] = v < have ? v : -1
  }
  return out
}

const length = (s: MusicSegment) => Math.max(1, (s.exit ?? s.duration) - s.entry)

/** Исследование пакета при его обычной интенсивности — круг за кругом, без конца */
export class LocalTimeline {
  cues: MusicCue[] = []
  private readonly segments: Map<string, MusicSegment>
  private readonly playlist: MusicPlaylist | null
  private readonly key: string | null
  private queue: string[] = []
  private last: string | null = null
  private plays = new Map<string, number>()
  /** маркер входа следующего сегмента, мс (null — ещё ничего не звучало) */
  private at: number | null = null
  private random: Random

  constructor(pack: FullMusicPack, random: Random = Math.random) {
    this.segments = new Map(pack.segments.map((s) => [s.id, s]))
    this.key = zoneKey(pack, pack.default_intensity)
    this.playlist = playlistOf(pack, this.key)
    this.random = random
  }

  private nextSegment(): MusicSegment | null {
    for (let i = 0; i < 64; i++) {
      if (!this.queue.length && this.playlist) {
        this.queue = round(this.playlist, this.random, this.last)
        // круг начинается с любого места: иначе пакет всегда включался бы с одной и той же пьесы
        if (!this.last && this.playlist.mode !== 'sequence') this.queue = shuffled(this.queue, this.random)
        else if (!this.last && this.queue.length > 1) {
          const from = Math.floor(this.random() * this.queue.length)
          this.queue = [...this.queue.slice(from), ...this.queue.slice(0, from)]
        }
      }
      const id = this.queue.shift()
      if (!id) return null
      const seg = this.segments.get(id)
      if (seg) return seg
    }
    return null
  }

  /** достроить до now + ahead мс и убрать отзвучавшее */
  extend(now: number, ahead: number): MusicCue[] {
    this.cues = this.cues.filter((c) => Date.parse(c.audible_end) > now)
    for (let i = 0; i < 200 && (this.at === null || this.at < now + ahead); i++) {
      const seg = this.nextSegment()
      if (!seg) break
      const at = this.at === null || this.at < now ? now + seg.entry * 1000 : this.at
      const play = (this.plays.get(seg.id) ?? -1) + 1
      this.plays.set(seg.id, play)
      this.last = seg.id
      this.at = at + length(seg) * 1000
      this.cues.push({
        segment: seg.id,
        playlist: this.key,
        item: 0,
        step: i,
        play,
        variants: variants(seg, play, this.random),
        at: iso(at),
        begin: iso(Math.max(now, at - seg.entry * 1000)),
        fade_in: 0,
        stop_at: null,
        fade_out: 0,
        end: iso(this.at),
        audible_end: iso(at + (seg.duration - seg.entry) * 1000),
      })
    }
    return this.cues
  }

  /** после паузы: всё сдвигается на её длину */
  shift(ms: number) {
    if (this.at !== null) this.at += ms
    const move = (s: string) => iso(Date.parse(s) + ms)
    this.cues = this.cues.map((c) => ({
      ...c,
      at: move(c.at),
      begin: move(c.begin),
      end: move(c.end),
      audible_end: move(c.audible_end),
      stop_at: c.stop_at && move(c.stop_at),
    }))
  }

  /** следующая пьеса — сразу; прежняя уходит из таймлайна, и движок гасит её, когда новая зазвучит */
  skip(now: number) {
    this.queue = [...this.cues.filter((c) => Date.parse(c.begin) > now).map((c) => c.segment), ...this.queue]
    this.cues = []
    this.at = null
  }
}
