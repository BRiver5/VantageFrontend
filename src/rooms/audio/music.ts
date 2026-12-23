/**
 * Проигрыватель адаптивной музыки комнаты (docs/MUSIC.md, «Что делает клиент»).
 *
 * Что и когда звучит, решает сервер: таймлайн сегментов (MusicView.timeline) в его часах. Здесь — только
 * проигрывание по Web Audio с точностью до сэмпла:
 *
 *   клип → [вариант] → дорожка (громкость по интенсивности) → сегмент (нарастание/затухание) → шина → приглушение
 *
 * - сегмент: позиция в его файлах в момент t — t − at + entry; клипы ставятся в очередь AudioContext на
 *   LOOKAHEAD секунд вперёд; опоздавший начинает с текущей позиции;
 * - дорожки включаются и выключаются по интенсивности на ближайшей доле/такте (switch_sync) за switch_fade,
 *   дорожки с кривой — сразу и плавно; варианты-переключатели — так же; −1 — молчит;
 * - файлы грузятся для сегментов ближайших PRELOAD секунд и выбрасываются из памяти, когда больше не нужны
 *   (несжатый стерео-трек в 2,5 минуты — ~55 МБ); играть начинаем с первых секунд файла (musicFiles.ts), клип
 *   тогда звучит частями встык, и каждая следующая берётся из более длинного начала;
 * - наготове (musicStandby.ts): начало файлов, с которых заиграют другие режимы, качается в фоне заранее;
 * - прежняя музыка не обрывается: доигрывает, пока новая не зазвучит (не дольше LINGER секунд).
 */
import type { FullMusicPack, MusicCue, MusicSegment, MusicTrack, MusicView } from '../../types/music'
import { clipWindow, dbToGain, nextSync, parseServerTime, possibleVariants, trackGainDb, trackVariant, zoneOf } from './musicMath'
import { standbyFiles } from './musicStandby'
import { MusicFiles } from './musicFiles'
import { clipEnvelope, ramp, type Voice } from './musicVoice'

const LOOKAHEAD = 4 // с: столько вперёд ставим клипы в очередь
const PRELOAD = 25 // с: файлы сегментов, которые начнутся в это время, грузим заранее
const TICK_MS = 500
const KILL_FADE = 0.5
const LINGER = 20 // с: столько прежняя музыка ждёт новую
const SWAP_FADE = 1.5 // с: уход прежнего пакета, когда зазвучал новый
const LATE = 0.3 // с: клип начинаем с середины — плавно, за JOIN_FADE
const JOIN_FADE = 0.8
const TAIL = 0.1 // с: самый конец незавершённого файла не играем
const REFRESH_LEFT = 300 // с: осталось столько таймлайна — просим новый
const DRIFT = 0.05 // с: часы AudioContext и сервера разошлись больше — пересчитать

export { parseServerTime }

export const cueKey = (c: Pick<MusicCue, 'segment' | 'at' | 'playlist'>) => `${c.segment}|${c.at}|${c.playlist ?? ''}`

export class MusicEngine {
  private ctx: AudioContext | null = null
  private bus: GainNode | null = null
  private duckNode: GainNode | null = null
  private pack: FullMusicPack | null = null
  private segments = new Map<string, MusicSegment>()
  private view: MusicView | null = null
  private voices = new Map<string, Voice>()
  /** файлы: скачанные, наготове и распакованные */
  private files = new MusicFiles({
    context: () => this.context(),
    disposed: () => this.disposed,
    onDecoded: () => {
      if (this.voices.size && !this.disposed) queueMicrotask(() => this.tick())
    },
  })
  private timer: ReturnType<typeof setInterval> | null = null
  private intensity = 50
  private held = false
  private local = 1
  private lastRefresh = 0
  private disposed = false
  blocked = false
  onBlocked: (v: boolean) => void = () => undefined
  /** таймлайн кончается — попросить у сервера новый */
  onNeedRefresh: () => void = () => undefined

  /** серверное «сейчас», мс */
  private now: () => number

  constructor(now: () => number) {
    this.now = now
  }

  private nowS() {
    return this.now() / 1000
  }

  private context(): AudioContext | null {
    if (this.ctx) return this.ctx
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    this.ctx = new Ctor()
    this.bus = this.ctx.createGain()
    this.duckNode = this.ctx.createGain()
    this.bus.connect(this.duckNode)
    this.duckNode.connect(this.ctx.destination)
    this.bus.gain.value = this.busLevel()
    if (this.ctx.state === 'suspended') this.setBlocked(true)
    this.ctx.onstatechange = () => this.setBlocked(this.ctx?.state === 'suspended')
    return this.ctx
  }

  private setBlocked(v: boolean) {
    if (this.blocked === v) return
    this.blocked = v
    this.onBlocked(v)
  }

  /** после жеста пользователя */
  resume() {
    void this.ctx?.resume().then(
      () => this.setBlocked(false),
      () => undefined,
    )
  }

  /**
   * Серверное время (с) → время AudioContext. Разница часов фиксируется и сдвигается, только если
   * разошлась больше чем на DRIFT: иначе дорожки одного сегмента, поставленные на разных тиках,
   * расходились бы на миллисекунды дрожания Date.now().
   */
  private base: number | null = null
  private toCtx(s: number): number {
    if (!this.ctx) return 0
    const b = this.ctx.currentTime - this.nowS()
    if (this.base === null || Math.abs(b - this.base) > DRIFT) this.base = b
    return s + this.base
  }

  private busLevel() {
    return Math.max(0, Math.min(1, (this.view?.volume ?? 1) * this.local))
  }

  /** личная громкость музыки */
  setLocal(v: number) {
    this.local = v
    if (this.bus && this.ctx) this.bus.gain.setTargetAtTime(this.busLevel(), this.ctx.currentTime, 0.1)
  }

  /** приглушить на время эффекта: −6 дБ, держать holdSec, вернуть за 0,8 с */
  duck(holdSec: number) {
    if (!this.duckNode || !this.ctx) return
    const g = this.duckNode.gain
    const t = this.ctx.currentTime
    const hold = Math.max(0.3, Math.min(8, holdSec))
    g.cancelScheduledValues(t)
    g.setValueAtTime(g.value, t)
    g.linearRampToValueAtTime(0.5, t + 0.12)
    g.setValueAtTime(0.5, t + 0.12 + hold)
    g.linearRampToValueAtTime(1, t + 0.92 + hold)
  }

  /** пакет комнаты (null — музыки нет) */
  setPack(pack: FullMusicPack | null) {
    if (pack?.id === this.pack?.id) return
    for (const v of this.voices.values()) this.leave(v, pack ? SWAP_FADE : KILL_FADE, !!pack)
    this.pack = pack
    this.segments = new Map((pack?.segments ?? []).map((s) => [s.id, s]))
    this.sync()
  }

  /** новое состояние с сервера: таймлайн, интенсивность, вокал, громкость, пауза */
  setView(view: MusicView | null) {
    this.view = view
    if (view) {
      this.intensity = view.intensity
      this.held = view.held
    }
    if (this.bus && this.ctx) this.bus.gain.setTargetAtTime(this.busLevel(), this.ctx.currentTime, 0.1)
    this.sync()
    this.applyLayers(false)
  }

  /** ползунок ещё тянут (music.intensity): только слои */
  setLive(intensity: number, held?: boolean) {
    this.intensity = intensity
    if (held !== undefined) this.held = held
    this.applyLayers(false)
  }

  private wanted(): MusicCue[] {
    const v = this.view
    if (!v || !this.pack || v.pack_id !== this.pack.id || v.paused_at) return []
    return v.timeline.filter((c) => this.segments.has(c.segment))
  }

  private sync() {
    const cues = this.wanted()
    const keys = new Set(cues.map(cueKey))
    // выбран другой пакет, но его описание ещё не пришло — прежний пока играет
    const view = this.view
    const other = !!view?.pack_id && view.playing && !view.paused_at && view.pack_id !== this.pack?.id
    for (const v of this.voices.values()) {
      if (!keys.has(v.key)) this.leave(v, other ? SWAP_FADE : KILL_FADE, other || cues.length > 0)
      else v.linger = null
    }
    for (const c of cues) {
      const v = this.voices.get(cueKey(c))
      if (v) this.restop(v, c)
    }
    if (cues.length && !this.timer && !this.disposed) this.timer = setInterval(() => this.tick(), TICK_MS)
    this.tick()
  }

  /** голос больше не нужен: замолкает сразу или, если на смену что-то идёт, — когда оно зазвучит */
  private leave(v: Voice, fade: number, wait: boolean) {
    if (v.dead) return
    if (!wait || !v.sources.length) this.kill(v, fade)
    else v.linger ??= { until: this.nowS() + LINGER, fade }
  }

  /** новая музыка зазвучала (или не дождались) — прежняя уходит */
  private settle(now: number) {
    const live = [...this.voices.values()]
    const fresh = live.some((v) => !v.dead && !v.linger && v.sources.length > 0 && v.begin <= now + 0.1)
    for (const v of live) if (v.linger && (fresh || now > v.linger.until)) this.kill(v, v.linger.fade)
  }

  private tick() {
    if (this.disposed) return
    const now = this.nowS()
    const cues = this.wanted()
    if (!cues.length && !this.voices.size) {
      if (this.timer) clearInterval(this.timer)
      this.timer = null
      return
    }
    // новые сегменты: голос — когда до начала меньше LOOKAHEAD, файлы — заранее
    for (const c of cues) {
      const begin = parseServerTime(c.begin) / 1000
      if (begin - now > PRELOAD) continue
      const seg = this.segments.get(c.segment)!
      this.preload(seg, c, now)
      if (begin - now <= LOOKAHEAD && !this.voices.has(cueKey(c))) this.voice(c, seg, now)
    }
    for (const v of this.voices.values()) {
      if (v.dead || now > v.end + 1) {
        if (now > v.end + 1 || (v.dead && v.sources.length === 0)) this.drop(v)
        continue
      }
      this.schedule(v, now)
    }
    this.settle(now)
    this.evict(cues, now)
    this.planStandby(now)
    // таймлайн кончается — пора за новым
    const last = cues.reduce((m, c) => Math.max(m, parseServerTime(c.end) / 1000), 0)
    if (this.view?.playing && last && last - now < REFRESH_LEFT && Date.now() - this.lastRefresh > 30_000) {
      this.lastRefresh = Date.now()
      this.onNeedRefresh()
    }
  }

  /** что держать наготове: пересчитывается на каждом тике (текущий сегмент меняется сам) */
  private planStandby(now: number) {
    const v = this.view
    const list =
      this.pack && v && v.pack_id === this.pack.id && v.playing && !v.paused_at
        ? standbyFiles({ pack: this.pack, timeline: v.timeline.filter((c) => this.segments.has(c.segment)), now, intensity: this.intensity })
        : []
    this.files.setStandby(list)
  }

  /** файлы, которые ещё прозвучат в этом сегменте */
  private urls(seg: MusicSegment, c: MusicCue, now: number): string[] {
    const pos = now - parseServerTime(c.at) / 1000 + seg.entry
    const out: string[] = []
    for (const t of seg.tracks) {
      const vs = possibleVariants(t, c)
      for (const clip of t.clips) {
        if (!vs.includes(clip.variant)) continue
        if (clip.length !== null && clip.at + clip.length <= pos) continue
        out.push(clip.url)
      }
    }
    return out
  }

  private preload(seg: MusicSegment, c: MusicCue, now: number) {
    for (const u of this.urls(seg, c, now)) this.files.need(u)
  }

  /** выбросить из памяти файлы, которые не нужны ни звучащим, ни ближайшим сегментам */
  private evict(cues: MusicCue[], now: number) {
    const keep = new Set<string>()
    for (const c of cues) {
      if (parseServerTime(c.begin) / 1000 - now > PRELOAD + 10) continue
      for (const u of this.urls(this.segments.get(c.segment)!, c, now)) keep.add(u)
    }
    for (const v of this.voices.values()) if (!v.dead) for (const u of this.urls(v.seg, v.cue, now)) keep.add(u)
    this.files.evict(keep)
  }

  private voice(c: MusicCue, seg: MusicSegment, now: number) {
    const ctx = this.context()
    if (!ctx || !this.bus) return
    const at = parseServerTime(c.at) / 1000
    const begin = parseServerTime(c.begin) / 1000
    const gain = ctx.createGain()
    gain.connect(this.bus)
    const v: Voice = {
      key: cueKey(c),
      cue: c,
      seg,
      at,
      begin,
      stopAt: null,
      fadeOut: 0,
      end: parseServerTime(c.audible_end) / 1000,
      gain,
      tracks: new Map(),
      started: new Set(),
      next: new Map(),
      linger: null,
      sources: [],
      dead: false,
    }
    // нарастание сегмента: 0 до begin, к 1 за fade_in (опоздавшему — с той же точки кривой)
    const g = gain.gain
    if (c.fade_in > 0) {
      const k = Math.max(0, Math.min(1, (now - begin) / c.fade_in))
      g.setValueAtTime(k, ctx.currentTime)
      if (k < 1) g.linearRampToValueAtTime(1, this.toCtx(begin + c.fade_in))
    } else g.setValueAtTime(1, ctx.currentTime)
    const zone = zoneOf(this.pack?.zones ?? [], this.intensity)
    for (const t of seg.tracks) {
      const tg = ctx.createGain()
      tg.connect(gain)
      const level = this.level(seg, t)
      tg.gain.value = level
      const variant = trackVariant(t, c, zone, this.vocals(), this.held)
      const variants = new Map<number, GainNode>()
      for (const n of possibleVariants(t, c)) {
        const vg = ctx.createGain()
        vg.gain.value = n === variant ? 1 : 0
        vg.connect(tg)
        variants.set(n, vg)
      }
      v.tracks.set(t.id, { track: t, gain: tg, level, variants, variant })
    }
    this.voices.set(v.key, v)
    this.restop(v, c)
  }

  private vocals() {
    return this.view?.vocals ?? true
  }

  private level(seg: MusicSegment, t: MusicTrack) {
    return dbToGain(trackGainDb(seg, t, this.intensity, this.held, this.vocals()))
  }

  /** затухание сегмента по stop_at / fade_out из таймлайна (могли появиться или измениться) */
  private restop(v: Voice, c: MusicCue) {
    v.cue = c
    const stopAt = c.stop_at ? parseServerTime(c.stop_at) / 1000 : null
    if (stopAt === v.stopAt && c.fade_out === v.fadeOut) return
    v.stopAt = stopAt
    v.fadeOut = c.fade_out
    v.end = parseServerTime(c.audible_end) / 1000
    if (!this.ctx || stopAt === null) return
    const g = v.gain.gain
    const from = Math.max(this.ctx.currentTime, this.toCtx(stopAt))
    const k = Math.max(0, Math.min(1, 1 - (this.nowS() - stopAt) / Math.max(c.fade_out, 0.01)))
    g.cancelScheduledValues(from)
    g.setValueAtTime(this.nowS() > stopAt ? k : 1, from)
    g.linearRampToValueAtTime(0, from + Math.max(0.02, c.fade_out * k))
    const stopCtx = from + Math.max(0.02, c.fade_out * k) + 0.05
    for (const s of v.sources) {
      try {
        s.stop(stopCtx)
      } catch {
        /* уже остановлен */
      }
    }
  }

  /** поставить в очередь клипы, которые начнутся в ближайшие LOOKAHEAD секунд */
  private schedule(v: Voice, now: number) {
    const ctx = this.ctx
    if (!ctx) return
    const pos = now - v.at + v.seg.entry
    const startPos = Math.max(pos, v.begin - v.at + v.seg.entry)
    const horizon = pos + LOOKAHEAD
    let endPos = v.seg.duration
    if (v.stopAt !== null) endPos = Math.min(endPos, v.stopAt + v.fadeOut - v.at + v.seg.entry)
    for (const tn of v.tracks.values()) {
      tn.track.clips.forEach((clip, i) => {
        const id = `${tn.track.id}:${i}`
        if (v.started.has(id) || clip.at >= horizon) return
        const out = tn.variants.get(clip.variant)
        if (!out) return
        const file = this.files.ready(clip.url)
        if (file === undefined) return this.files.need(clip.url)
        if (file === null) {
          v.started.add(id) // не загрузился — пропускаем
          return
        }
        const { buf, whole } = file
        // продолжение уже звучащего клипа ставим незадолго до стыка: к тому времени обычно готов весь файл
        const cont = v.next.get(id)
        if (cont && cont.pos > horizon) return
        const from = cont && cont.pos > pos ? cont.pos : startPos
        const w = clipWindow(clip, buf.duration, from, endPos)
        if (!w) {
          if (whole && (clip.length ?? buf.duration - clip.start) + clip.at <= from) v.started.add(id)
          return
        }
        // пока файл не скачан, играем до конца того, что есть; остальное — следующей частью
        const have = whole ? Infinity : buf.duration - TAIL - w.offset
        const rest = have < w.duration
        const unsure = !whole && clip.length === null
        let duration = rest ? have : w.duration
        const joined = cont !== undefined && from === cont.pos
        // части клипа стыкуются сэмпл в сэмпл
        const q = (x: number) => (ctx.sampleRate ? Math.round(x * ctx.sampleRate) / ctx.sampleRate : x)
        let when = joined ? cont.when : q(this.toCtx(v.at - v.seg.entry + w.segFrom))
        let offset = w.offset
        let start = w.segFrom
        // если опоздали — сдвигаем и место в файле
        const late = ctx.currentTime - when
        if (late > 0) {
          when = ctx.currentTime
          offset += late
          start += late
          duration -= late
        }
        if (rest) duration = q(duration)
        if (duration <= 0.01) {
          if (!rest) v.started.add(id)
          return
        }
        const src = ctx.createBufferSource()
        src.buffer = buf
        let node: AudioNode = out
        const nodes: AudioNode[] = [src]
        // длина неизвестна (null) — затухание в конце поставит последняя часть
        const shape = unsure ? { ...clip, fade_out: 0 } : clip
        if (shape.fade_in > 0 || shape.fade_out > 0) {
          const cg = ctx.createGain()
          clipEnvelope(cg, shape, w.segFrom, w.clipEnd, (p) => Math.max(ctx.currentTime, this.toCtx(v.at - v.seg.entry + p)))
          cg.connect(node)
          node = cg
          nodes.push(cg)
        }
        // вступаем не с начала клипа — без щелчка
        if (!joined && w.segFrom - clip.at > LATE && w.segFrom - (v.begin - v.at + v.seg.entry) > LATE) {
          const jg = ctx.createGain()
          ramp(jg.gain, 0, 1, when, JOIN_FADE)
          jg.connect(node)
          node = jg
          nodes.push(jg)
        }
        src.connect(node)
        src.start(when, q(offset), duration)
        src.onended = () => {
          v.sources = v.sources.filter((s) => s !== src)
          for (const n of nodes) n.disconnect()
        }
        v.sources.push(src)
        if (rest || unsure) v.next.set(id, { pos: start + duration, when: when + duration })
        else v.started.add(id)
      })
    }
  }

  /** громкости дорожек и варианты-переключатели по интенсивности, ползунку и вокалу */
  private applyLayers(instant: boolean) {
    const ctx = this.ctx
    if (!ctx) return
    const now = this.nowS()
    const zone = zoneOf(this.pack?.zones ?? [], this.intensity)
    for (const v of this.voices.values()) {
      if (v.dead || v.linger) continue
      const bpm = v.seg.bpm ?? this.pack?.bpm ?? 120
      const bpb = v.seg.beats_per_bar ?? this.pack?.beats_per_bar ?? 4
      for (const tn of v.tracks.values()) {
        const t = tn.track
        const fade = Math.max(0.05, t.switch_fade)
        const when = instant || t.intensity_curve ? now : nextSync(t.switch_sync, v.at, now, bpm, bpb)
        const level = this.level(v.seg, t)
        if (Math.abs(level - tn.level) > 1e-4) {
          ramp(tn.gain.gain, tn.level, level, this.toCtx(when), instant ? 0.05 : fade)
          tn.level = level
        }
        const variant = trackVariant(t, v.cue, zone, this.vocals(), this.held)
        if (variant !== tn.variant) {
          for (const [n, vg] of tn.variants) {
            const to = n === variant ? 1 : 0
            const from = n === tn.variant ? 1 : 0
            if (to !== from) ramp(vg.gain, from, to, this.toCtx(when), fade)
          }
          tn.variant = variant
        }
      }
    }
  }

  private kill(v: Voice, fade: number) {
    if (v.dead) return
    v.dead = true
    if (this.ctx) {
      const t = this.ctx.currentTime
      const g = v.gain.gain
      g.cancelScheduledValues(t)
      g.setValueAtTime(g.value, t)
      g.linearRampToValueAtTime(0, t + fade)
      for (const s of v.sources) {
        try {
          s.stop(t + fade + 0.05)
        } catch {
          /* уже остановлен */
        }
      }
    }
    v.end = Math.min(v.end, this.nowS() + fade)
  }

  private drop(v: Voice) {
    for (const s of v.sources) {
      try {
        s.stop()
      } catch {
        /* уже остановлен */
      }
    }
    v.gain.disconnect()
    this.voices.delete(v.key)
  }

  dispose() {
    this.disposed = true
    if (this.timer) clearInterval(this.timer)
    for (const v of [...this.voices.values()]) this.drop(v)
    this.files.clear()
    void this.ctx?.close().catch(() => undefined)
    this.ctx = null
  }
}
