/**
 * Микшер звуков местности. Каждый источник — свой голос с плавной
 * громкостью. Бесшовная петля — Web Audio (AudioBufferSourceNode.loop):
 * сначала играет начало файла (файлы по 1–5 МБ, ждать целиком долго), а когда скачан весь — плавно он;
 * если файл не отдаётся для fetch (CORS) — запасной <audio loop>.
 * Голос заводится, когда громкость стала больше нуля, и глушится через
 * пару секунд тишины. Браузер без жеста пользователя звук не даёт — тогда
 * blocked и resume() по нажатию.
 */
import { mediaFetchUrl } from '../../api/devMedia'

type Voice = {
  url: string
  target: number
  silentSince: number | null
  gain?: GainNode
  src?: AudioBufferSourceNode
  el?: HTMLAudioElement
  starting?: boolean
}

const STOP_AFTER_MS = 2500
/** столько первых байт хватает на десяток секунд звука */
const HEAD = 256 * 1024

export class AmbientMixer {
  private ctx: AudioContext | null = null
  private voices = new Map<string, Voice>()
  private buffers = new Map<string, Promise<AudioBuffer | null>>()
  private disposed = false
  blocked = false
  onBlocked: (v: boolean) => void = () => undefined

  private context(): AudioContext | null {
    if (this.ctx) return this.ctx
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    this.ctx = new Ctor()
    return this.ctx
  }

  private setBlocked(v: boolean) {
    if (this.blocked === v) return
    this.blocked = v
    this.onBlocked(v)
  }

  /** продолжить после жеста пользователя */
  resume() {
    void this.ctx?.resume().then(() => this.setBlocked(false), () => undefined)
    for (const v of this.voices.values()) if (v.el && v.el.paused && v.target > 0) void v.el.play().then(() => this.setBlocked(false), () => undefined)
  }

  private buffer(url: string): Promise<AudioBuffer | null> {
    let p = this.buffers.get(url)
    if (!p) {
      const ctx = this.context()
      p = ctx ? this.load(ctx, url).catch(() => null) : Promise.resolve(null)
      this.buffers.set(url, p)
    }
    return p
  }

  /** весь файл; по пути, как наберётся HEAD байт, — его начало тем, кто ждёт */
  private async load(ctx: AudioContext, url: string): Promise<AudioBuffer> {
    const r = await fetch(mediaFetchUrl(url))
    if (!r.ok) throw new Error(String(r.status))
    const parts: Uint8Array<ArrayBuffer>[] = []
    let got = 0
    let early = false
    const reader = r.body?.getReader()
    if (!reader) return ctx.decodeAudioData(await r.arrayBuffer())
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      parts.push(value)
      got += value.byteLength
      if (early || got < HEAD) continue
      early = true
      void new Blob(parts)
        .arrayBuffer()
        .then((b) => ctx.decodeAudioData(b))
        .then(
          (head) => {
            for (const v of this.voices.values()) if (v.url === url && !v.src) this.play(v, head, 0)
          },
          () => undefined,
        )
    }
    return ctx.decodeAudioData(await new Blob(parts).arrayBuffer())
  }

  /** петля в голос; прежняя (начало файла) тихо уходит */
  private play(v: Voice, buf: AudioBuffer, offset: number) {
    const ctx = this.ctx
    if (this.disposed || !ctx) return
    const { src: oldSrc, gain: oldGain } = v
    const gain = ctx.createGain()
    gain.gain.value = 0
    gain.connect(ctx.destination)
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    src.connect(gain)
    src.start(0, offset)
    v.gain = gain
    v.src = src
    if (oldSrc && oldGain) {
      oldGain.gain.setTargetAtTime(0, ctx.currentTime, 0.25)
      oldSrc.onended = () => oldGain.disconnect()
      oldSrc.stop(ctx.currentTime + 2)
    }
    if (ctx.state === 'suspended') {
      ctx.resume().then(
        () => this.setBlocked(false),
        () => this.setBlocked(true),
      )
      this.setBlocked(true)
    }
    this.apply(v)
  }

  private async start(id: string, v: Voice) {
    v.starting = true
    const buf = await this.buffer(v.url)
    v.starting = false
    if (this.disposed || this.voices.get(id) !== v) return
    if (buf && this.ctx) {
      // все петли с одной фазы: два клиента слышат одно и то же место дорожки примерно одинаково
      this.play(v, buf, (Date.now() / 1000) % buf.duration)
      return
    } else {
      const el = new Audio(v.url)
      el.loop = true
      el.volume = 0
      v.el = el
      el.play().then(
        () => this.setBlocked(false),
        () => this.setBlocked(true),
      )
    }
    this.apply(v)
  }

  private apply(v: Voice) {
    const t = Math.max(0, Math.min(1, v.target))
    if (v.gain && this.ctx) v.gain.gain.setTargetAtTime(t, this.ctx.currentTime, 0.25)
    if (v.el) v.el.volume = t
  }

  private stop(v: Voice) {
    try {
      v.src?.stop()
    } catch {
      /* уже остановлен */
    }
    v.src?.disconnect()
    v.gain?.disconnect()
    v.el?.pause()
  }

  /** громкости источников: id → {url, volume}; лишние голоса гаснут */
  sync(levels: ReadonlyMap<string, { url: string; volume: number }>) {
    const now = performance.now()
    for (const [id, v] of this.voices) {
      const want = levels.get(id)
      if (!want || want.url !== v.url) {
        v.target = 0
        this.apply(v)
        if (v.silentSince == null) v.silentSince = now
      }
    }
    for (const [id, want] of levels) {
      let v = this.voices.get(id)
      if (v && v.url !== want.url) {
        this.stop(v)
        this.voices.delete(id)
        v = undefined
      }
      if (!v) {
        if (want.volume <= 0) continue
        v = { url: want.url, target: want.volume, silentSince: null }
        this.voices.set(id, v)
        void this.start(id, v)
        continue
      }
      v.target = want.volume
      v.silentSince = want.volume > 0 ? null : (v.silentSince ?? now)
      this.apply(v)
    }
    for (const [id, v] of this.voices) {
      if (v.silentSince != null && now - v.silentSince > STOP_AFTER_MS && !v.starting) {
        this.stop(v)
        this.voices.delete(id)
      }
    }
  }

  dispose() {
    this.disposed = true
    for (const v of this.voices.values()) this.stop(v)
    this.voices.clear()
    void this.ctx?.close().catch(() => undefined)
    this.ctx = null
  }
}
