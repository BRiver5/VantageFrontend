/**
 * Что заиграет, если мастер сейчас переключит режим (бой, победа, исследование) или возьмётся за ползунок.
 *
 * Сервер кладёт новый сегмент в таймлайн только в момент переключения (app/music/engine.py, change), а файлы
 * сегментов — это ogg на минуты звучания по несколько мегабайт. Если начинать загрузку только тогда, новый режим
 * молчит, пока файлы не скачались. Поэтому клиент заранее, в фоне, качает начало тех сегментов, с которых
 * начнётся каждый другой плейлист, — тем же выбором, что у сервера:
 *
 * - первый сегмент плейлиста: у дерева — первый лист прохода (у случайной группы — любой из детей с весом > 0);
 *   у простого плейлиста номер зависит от того, где мастер ушёл, — берём все, если их немного;
 * - правило перехода от текущего сегмента (find_rule): jump меняет цель, bridge звучит перед ней;
 * - двойник текущего сегмента (twins) — с той же позиции.
 *
 * Ничего не решает — только подсказывает, какие файлы держать наготове. Обычно хватает начала файла; whole —
 * войдут с середины (двойник, same_time), тогда нужен весь.
 */
import type { FullMusicPack, MusicCue, MusicPlaylist, MusicSegment, PlaylistNode, TransitionRule } from '../../types/music'
import { parseServerTime, zoneOf } from './musicMath'

/** у простого плейлиста больше стольких сегментов — первый не угадать, не качаем */
const FLAT_LIMIT = 4
/** от точки входа качаем клипы, которые начнутся в первые столько секунд; дальше догрузит обычная загрузка */
const HEAD = 30
/** больше стольких файлов наготове не держим */
const MAX_FILES = 24
/** в начало файла (musicFiles.ts, HEAD) заведомо попадают первые столько секунд */
const HEAD_SEC = 8

export type StandbyFile = { url: string; whole: boolean }

const DEFAULT_RULE: TransitionRule = {
  source: '*',
  target: '*',
  sync: 'bar',
  fade_out: 0.8,
  fade_out_offset: 0,
  fade_in: 0,
  fade_in_offset: 0,
  entry: 'entry',
  bridge: null,
  jump: null,
  twins: true,
  twin_fade: 0.8,
}

export function playlistOf(pack: FullMusicPack, key: string | null): MusicPlaylist | null {
  if (!key) return null
  if (key === 'held') return pack.explore_held ?? null
  if (key === 'combat') return pack.combat ?? null
  if (key === 'victory') return pack.victory ?? null
  const m = /^zone(\d+)$/.exec(key)
  if (!m || !pack.explore?.length) return null
  const i = Number(m[1])
  if (pack.explore.length === 1) return i === 0 ? pack.explore[0] : null
  return pack.explore[i] ?? null
}

/** плейлист исследования при такой интенсивности (zone_key сервера) */
export function zoneKey(pack: FullMusicPack, intensity: number): string | null {
  const n = pack.explore?.length ?? 0
  if (!n) return null
  if (n === 1) return 'zone0'
  return `zone${Math.min(zoneOf(pack.zones, intensity), n - 1)}`
}

/** сегменты, с которых может начаться проход по дереву */
export function firstLeaves(node: PlaylistNode): string[] {
  if (node.segment) return [node.segment]
  const children = node.children ?? []
  if (node.mode === 'sequence') {
    for (const c of children) {
      const out = firstLeaves(c)
      if (out.length) return out
    }
    return []
  }
  // случайная группа: шаговая берёт детей по весу, нешаговая перемешанная — всех
  const pool = node.mode === 'random' || node.step ? children.filter((c) => c.weight > 0) : children
  return [...new Set(pool.flatMap(firstLeaves))]
}

/** с чего может начаться плейлист */
export function openings(playlist: MusicPlaylist): string[] {
  if (playlist.tree) return firstLeaves(playlist.tree)
  if (playlist.segments.length <= FLAT_LIMIT) return [...playlist.segments]
  return playlist.mode === 'sequence' ? [playlist.segments[0]] : []
}

function match(selector: string, segment: string | null, key: string | null): number | null {
  if (selector === '*') return 0
  if (selector.startsWith('playlist:')) return key !== null && selector.slice(9) === key ? 1 : null
  if (selector.startsWith('segment:')) return segment !== null && selector.slice(8) === segment ? 2 : null
  return null
}

/** самое точное правило перехода (find_rule сервера) */
export function findRule(pack: FullMusicPack, srcSeg: string | null, srcKey: string | null, dstKey: string | null, dstSeg: string | null): TransitionRule {
  let best = DEFAULT_RULE
  let score = -1
  for (const rule of pack.transitions ?? []) {
    const s = match(rule.source, srcSeg, srcKey)
    const t = match(rule.target, dstSeg, dstKey)
    if (s === null || t === null) continue
    if (s * 3 + t > score) {
      best = rule
      score = s * 3 + t
    }
  }
  return best
}

/** сегмент, который «ведёт» музыку в момент t (current сервера) */
export function currentCue(cues: readonly MusicCue[], t: number): MusicCue | null {
  const sec = (s: string) => parseServerTime(s) / 1000
  const live = cues.filter((c) => c.stop_at === null || sec(c.stop_at) > t)
  let best: MusicCue | null = null
  for (const c of live) if (sec(c.at) <= t && t < sec(c.end) && (!best || sec(c.at) > sec(best.at))) best = c
  if (best) return best
  for (const c of live) if (sec(c.at) > t && (!best || sec(c.at) < sec(best.at))) best = c
  return best
}

/** файлы сегмента, клипы которых начнутся в окне [from, from + HEAD) от позиции from */
function headFiles(seg: MusicSegment, from: number): StandbyFile[] {
  const out: StandbyFile[] = []
  for (const t of seg.tracks) {
    for (const clip of t.clips) {
      const end = clip.length === null ? Infinity : clip.at + clip.length
      if (end > from && clip.at < from + HEAD) out.push({ url: clip.url, whole: clip.start + Math.max(0, from - clip.at) > HEAD_SEC })
    }
  }
  return out
}

export type StandbyInput = {
  pack: FullMusicPack
  timeline: readonly MusicCue[]
  /** с, часы сервера */
  now: number
  intensity: number
}

/**
 * Файлы наготове, по порядку важности: победа (короткая), бой, исследование своей зоны (куда вернуться),
 * потом удержание ползунка. Уже стоящее в таймлайне не входит — его грузит обычная загрузка.
 */
export function standbyFiles({ pack, timeline, now, intensity }: StandbyInput): StandbyFile[] {
  const segments = new Map(pack.segments.map((s) => [s.id, s]))
  const cur = currentCue(timeline, now)
  const curSeg = cur ? segments.get(cur.segment) : undefined
  const after = cur ? timeline.filter((c) => parseServerTime(c.at) > parseServerTime(cur.at)) : []
  const heading = cur ? (cur.playlist ?? after.find((c) => c.playlist !== null)?.playlist ?? null) : null
  const pos = cur ? now - parseServerTime(cur.at) / 1000 + (curSeg?.entry ?? 0) : 0
  const queued = new Set(timeline.map((c) => c.segment))

  const keys = ['victory', 'combat', zoneKey(pack, intensity), 'held']
  const out: StandbyFile[] = []
  const add = (seg: MusicSegment | undefined, from: number) => {
    if (seg && !queued.has(seg.id)) out.push(...headFiles(seg, from))
  }
  for (const key of keys) {
    if (!key || key === heading) continue
    const playlist = playlistOf(pack, key)
    if (!playlist) continue
    for (const cand of openings(playlist)) {
      const rule = findRule(pack, cur?.segment ?? null, cur?.playlist ?? null, key, cand)
      const twin = rule.twins && curSeg?.twin ? playlist.segments.find((id) => id !== curSeg.id && segments.get(id)?.twin === curSeg.twin) : undefined
      if (twin) {
        add(segments.get(twin), Math.max(0, pos))
        continue
      }
      if (rule.bridge) add(segments.get(rule.bridge), 0)
      const target = rule.jump && playlist.segments.includes(rule.jump) ? rule.jump : cand
      add(segments.get(target), rule.entry === 'same_time' && !rule.bridge ? Math.max(0, pos) : 0)
    }
  }
  const files = new Map<string, StandbyFile>()
  for (const f of out) if (!files.has(f.url) || f.whole) files.set(f.url, f)
  return [...files.values()].slice(0, MAX_FILES)
}
