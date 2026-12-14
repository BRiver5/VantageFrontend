/**
 * Движок атмосферы: слои фона комнаты (дождь, ветер, гул таверны, гром).
 *
 * Шина «Атмосфера» = громкость мастера для всех × личная громкость. У каждого
 * слоя свой GainNode. Петли — AudioBufferSourceNode.loop с позиции
 * (сейчас − started_at), так что опоздавший слышит то же место дорожки.
 * Случайные слои — по общему расписанию (schedule.ts), планируются на пару
 * секунд вперёд по часам AudioContext. Смена атмосферы: общие слои меняют
 * громкость, новые нарастают, убранные затухают за fade.
 *
 * Длинные петли (10-минутные эмбиенты) не декодируются в память — это сотни
 * мегабайт на слой: они играют потоком через <audio>. Так же, если файл не
 * отдаётся для fetch (CORS): без Web Audio, но звучит.
 */
import type { AmbientLayer } from '../../types/rooms'
import { crossfadeLoop, hitsBetween, loopOffset } from './schedule'

type Voice = {
  layer: AmbientLayer
  startedAt: number
  /** громкость слоя без шины */
  level: number
  gain?: GainNode
  loopSrc?: AudioBufferSourceNode
  buffer?: AudioBuffer | null
  /** запасной путь без Web Audio */
  el?: HTMLAudioElement
  /** до какого момента (серверные мс) случайные удары уже запланированы */
  plannedUntil: number
  dead?: boolean
}

const LOOKAHEAD_MS = 2500
const TICK_MS = 1000
/** опоздали к удару больше чем на столько — пропускаем, а не играем с запозданием */
const LATE_MS = 250

/** петля больше (по размеру файла) играет потоком: ~5 мин mp3 128 кбит/с */
export const LOOP_BUFFER_MAX_BYTES = 5_000_000
/** из декодированной петли держим в памяти не больше (~40 МБ стерео) */
const LOOP_KEEP_SEC = 120

const parseTs = (s: string | null | undefined) => (s ? Date.parse(s.endsWith('Z') || /[+-]\d\d:\d\d$/.test(s) ? s : `${s}Z`) : NaN)

export class AtmosphereEngine {
  private ctx: AudioContext | null = null
  private bus: GainNode | null = null
  /** приглушение на время эффекта мастера: после шины, чтобы не спорить с её громкостью */
  private duckNode: GainNode | null = null
  private duckLevel = 1
  private voices = new Map<string, Voice>()
  private buffers = new Map<string, Promise<AudioBuffer | null>>()
  private timer: ReturnType<typeof setInterval> | null = null
  private busLevel = 1
  private seed = 0
  private disposed = false
  blocked = false
  onBlocked: (v: boolean) => void = () => undefined

  /** серверное «сейчас», мс */
  private now: () => number

  constructor(now: () => number) {
    this.now = now
  }

  private context(): AudioContext | null {
    if (this.ctx) return this.ctx
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    this.ctx = new Ctor()
    this.bus = this.ctx.createGain()
    this.bus.gain.value = this.busLevel
    this.duckNode = this.ctx.createGain()
    this.duckNode.gain.value = 1
    this.bus.connect(this.duckNode)
    this.duckNode.connect(this.ctx.destination)
    if (this.ctx.state === 'suspended') this.setBlocked(true)
    return this.ctx
  }

  private setBlocked(v: boolean) {
    if (this.blocked === v) return
    this.blocked = v
    this.onBlocked(v)
  }

  /** после жеста пользователя */
  resume() {
    void this.ctx?.resume().then(() => this.setBlocked(false), () => undefined)
    for (const v of this.voices.values())
      if (v.el && v.el.paused && v.layer.mode === 'loop') void v.el.play().then(() => this.setBlocked(false), () => undefined)
  }

  /** null — играть потоком через <audio>: файл велик для памяти или не отдаётся для fetch */
  private buffer(url: string, maxBytes = Infinity): Promise<AudioBuffer | null> {
    const key = `${url}|${maxBytes}`
    let p = this.buffers.get(key)
    if (!p) {
      const ctx = this.context()
      p = ctx
        ? fetch(url)
            .then((r) => {
              if (!r.ok) return Promise.reject(new Error(String(r.status)))
              const size = Number(r.headers?.get?.('content-length') ?? NaN)
              if (size > maxBytes) {
                void r.body?.cancel().catch(() => undefined)
                return null
              }
              return r.arrayBuffer()
            })
            .then((b) => (b ? ctx.decodeAudioData(b) : null))
            .then((buf) => (buf && maxBytes !== Infinity ? seamless(ctx, buf) : buf))
            .catch(() => null)
        : Promise.resolve(null)
      this.buffers.set(key, p)
    }
    return p
  }

  /** громкость шины: громкость мастера для всех × личная */
  setBus(level: number) {
    this.busLevel = Math.max(0, Math.min(1, level))
    if (this.bus && this.ctx) this.bus.gain.setTargetAtTime(this.busLevel, this.ctx.currentTime, 0.15)
    for (const v of this.voices.values()) if (v.el) v.el.volume = this.elVolume(v)
  }

  private elVolume(v: Voice) {
    return Math.max(0, Math.min(1, v.level * this.busLevel * this.duckLevel))
  }

  /**
   * Приглушить фон на время эффекта: −6 дБ за 0,12 с, держать holdSec, вернуть за 0,8 с.
   * Новый эффект во время приглушения продлевает его, а не складывается.
   */
  duck(holdSec: number, depth = 0.5) {
    const hold = Math.max(0.3, Math.min(8, holdSec))
    if (this.duckNode && this.ctx) {
      const g = this.duckNode.gain
      const t = this.ctx.currentTime
      g.cancelScheduledValues(t)
      g.setValueAtTime(g.value, t)
      g.linearRampToValueAtTime(depth, t + 0.12)
      g.setValueAtTime(depth, t + 0.12 + hold)
      g.linearRampToValueAtTime(1, t + 0.12 + hold + 0.8)
    }
    // слои через <audio> (длинные и без CORS) — громкостью элементов
    const els = [...this.voices.values()].filter((v) => v.el)
    if (!els.length) return
    this.duckLevel = depth
    for (const v of els) fadeEl(v.el!, this.elVolume(v), 120)
    if (this.duckTimer) clearTimeout(this.duckTimer)
    this.duckTimer = setTimeout(() => {
      this.duckLevel = 1
      for (const v of this.voices.values()) if (v.el) fadeEl(v.el, this.elVolume(v), 800)
    }, (0.12 + hold) * 1000)
  }
  private duckTimer: ReturnType<typeof setTimeout> | null = null

  private target(layer: AmbientLayer) {
    return layer.muted ? 0 : Math.max(0, Math.min(1, layer.volume))
  }

  private ramp(v: Voice, to: number, sec: number) {
    v.level = to
    if (v.gain && this.ctx) {
      const t = this.ctx.currentTime
      const g = v.gain.gain
      g.cancelScheduledValues(t)
      g.setValueAtTime(g.value, t)
      g.linearRampToValueAtTime(to, t + Math.max(0.05, sec))
    }
    if (v.el) fadeEl(v.el, this.elVolume(v), sec * 1000)
  }

  /** Привести к состоянию комнаты. fadeSec — за сколько сводить громкости. */
  sync(layers: readonly AmbientLayer[], seed: number, fadeSec: number) {
    if (this.disposed) return
    this.seed = seed
    const want = new Map(layers.map((l) => [l.id, l]))
    for (const [id, v] of this.voices) {
      const next = want.get(id)
      if (!next || next.url !== v.layer.url || next.mode !== v.layer.mode || parseTs(next.started_at) !== v.startedAt) {
        this.kill(id, v, fadeSec)
      }
    }
    for (const layer of layers) {
      const v = this.voices.get(layer.id)
      if (v) {
        const intervalChanged = v.layer.every_min !== layer.every_min || v.layer.every_max !== layer.every_max
        v.layer = layer
        if (intervalChanged) v.plannedUntil = this.now()
        this.ramp(v, this.target(layer), Math.max(0.3, fadeSec))
      } else {
        void this.start(layer, fadeSec)
      }
    }
    this.ensureTimer()
  }

  /** ползунок мастера ещё тянут: громкость без сохранения */
  live(layerId: string, volume: number) {
    const v = this.voices.get(layerId)
    if (!v) return
    v.layer = { ...v.layer, volume }
    this.ramp(v, this.target(v.layer), 0.15)
  }

  private async start(layer: AmbientLayer, fadeSec: number) {
    const startedAt = parseTs(layer.started_at)
    const v: Voice = { layer, startedAt: Number.isFinite(startedAt) ? startedAt : this.now(), level: 0, plannedUntil: this.now() }
    this.voices.set(layer.id, v)
    const ctx = this.context()
    const buf = ctx ? await this.buffer(layer.url, layer.mode === 'loop' ? LOOP_BUFFER_MAX_BYTES : Infinity) : null
    if (v.dead || this.disposed) return
    v.buffer = buf
    if (buf && ctx && this.bus) {
      const gain = ctx.createGain()
      gain.gain.value = 0
      gain.connect(this.bus)
      v.gain = gain
      if (layer.mode === 'loop') {
        const src = ctx.createBufferSource()
        src.buffer = buf
        src.loop = true
        src.connect(gain)
        src.start(0, loopOffset(v.startedAt, this.now(), buf.duration))
        v.loopSrc = src
      }
      if (ctx.state === 'suspended') {
        this.setBlocked(true)
        ctx.resume().then(() => this.setBlocked(false), () => undefined)
      }
    } else if (layer.mode === 'loop') {
      const el = new Audio(layer.url)
      el.loop = true
      el.volume = 0
      el.preload = 'auto'
      el.addEventListener('loadedmetadata', () => {
        el.currentTime = loopOffset(v.startedAt, this.now(), el.duration || 0)
      })
      v.el = el
      el.play().then(
        () => this.setBlocked(false),
        () => this.setBlocked(true),
      )
    }
    // новый слой с нуля плавно, а случайный — сразу на свою громкость (удары короткие)
    this.ramp(v, this.target(v.layer), layer.mode === 'loop' ? Math.max(0.3, fadeSec) : 0.05)
    // планировать удары с текущего момента, прошедшие не догоняем
    v.plannedUntil = this.now()
    this.plan(v)
  }

  private kill(id: string, v: Voice, fadeSec: number) {
    v.dead = true
    this.voices.delete(id)
    this.ramp(v, 0, Math.max(0.2, fadeSec))
    const ms = Math.max(200, fadeSec * 1000) + 100
    setTimeout(() => {
      try {
        v.loopSrc?.stop()
      } catch {
        /* уже остановлен */
      }
      v.loopSrc?.disconnect()
      v.gain?.disconnect()
      v.el?.pause()
    }, ms)
  }

  private ensureTimer() {
    if (this.timer || this.disposed) return
    this.timer = setInterval(() => {
      for (const v of this.voices.values()) this.plan(v)
    }, TICK_MS)
  }

  /** запланировать удары случайного слоя на LOOKAHEAD вперёд */
  private plan(v: Voice) {
    if (v.layer.mode !== 'random' || v.dead) return
    const now = this.now()
    const until = now + LOOKAHEAD_MS
    if (until <= v.plannedUntil) return
    const hits = hitsBetween(
      { seed: this.seed, layerId: v.layer.id, startedAt: v.startedAt, everyMin: v.layer.every_min, everyMax: v.layer.every_max },
      v.plannedUntil,
      until,
    )
    v.plannedUntil = until
    if (v.layer.muted || v.level <= 0) return
    for (const h of hits) {
      const delay = h.at - now
      if (delay < -LATE_MS) continue
      this.hit(v, Math.max(0, delay), h.rate)
    }
  }

  private hit(v: Voice, delayMs: number, rate: number) {
    const ctx = this.ctx
    if (v.buffer && ctx && v.gain) {
      const src = ctx.createBufferSource()
      src.buffer = v.buffer
      src.playbackRate.value = rate
      src.connect(v.gain)
      src.start(ctx.currentTime + delayMs / 1000)
      src.onended = () => src.disconnect()
      return
    }
    setTimeout(() => {
      if (v.dead) return
      const el = new Audio(v.layer.url)
      el.playbackRate = rate
      el.volume = this.elVolume(v)
      el.play().catch(() => this.setBlocked(true))
    }, delayMs)
  }

  dispose() {
    this.disposed = true
    if (this.timer) clearInterval(this.timer)
    if (this.duckTimer) clearTimeout(this.duckTimer)
    for (const [id, v] of this.voices) this.kill(id, v, 0)
    this.voices.clear()
    const ctx = this.ctx
    this.ctx = null
    setTimeout(() => void ctx?.close().catch(() => undefined), 400)
  }
}

/** петля из обычной записи: не длиннее LOOP_KEEP_SEC, хвост до 2 с наложен на начало (см. crossfadeLoop) */
function seamless(ctx: AudioContext, buf: AudioBuffer): AudioBuffer {
  if (typeof ctx.createBuffer !== 'function' || typeof buf.getChannelData !== 'function') return buf
  const keep = Math.min(buf.length, Math.floor(LOOP_KEEP_SEC * buf.sampleRate))
  const fade = Math.min(2 * buf.sampleRate, keep / 4)
  const channels = Array.from({ length: buf.numberOfChannels }, (_, c) => crossfadeLoop(buf.getChannelData(c).subarray(0, keep), fade))
  const out = ctx.createBuffer(buf.numberOfChannels, channels[0].length, buf.sampleRate)
  channels.forEach((data, c) => out.getChannelData(c).set(data))
  return out
}

function fadeEl(el: HTMLAudioElement, to: number, ms: number) {
  const from = el.volume
  const t0 = performance.now()
  const step = () => {
    const k = ms <= 0 ? 1 : Math.min(1, (performance.now() - t0) / ms)
    el.volume = Math.max(0, Math.min(1, from + (to - from) * k))
    if (k < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}
