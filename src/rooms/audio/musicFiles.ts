/**
 * Файлы адаптивной музыки для MusicEngine. Трек — это ogg на 3–11 МБ, ждать его целиком нельзя, поэтому файл
 * читается потоком: первые FIRST байт сразу распаковываются (≈ 13 с звука) и уже играют, дальше по мере
 * загрузки распаковывается всё более длинное начало и под конец — файл целиком.
 *
 * Наготове (musicStandby.ts) лежат только первые HEAD байт: этого хватает, чтобы новый режим зазвучал в момент
 * переключения, а остальное докачается под музыку. Сервер не умеет отдавать кусок файла (Range), поэтому
 * загрузка обрывается сама, набрав своё, а докачка начинается с начала файла.
 *
 * Таймлайн важнее запаса: пока у нужного файла не готово начало, фоновая загрузка ждёт.
 */
import { mediaFetchUrl } from '../../api/devMedia'
import type { StandbyFile } from './musicStandby'

const KB = 1024
const FIRST = 256 * KB
const HEAD = 400 * KB
/** следующее начало распаковываем, когда скачано во столько раз больше прошлого */
const GROW = 2.5
/** столько сжатого держим наготове: файлы, в которые войдут с середины, лежат целиком */
const STANDBY_BYTES = 64 * KB * KB
const STANDBY_STREAMS = 3
const TRIES = 3

/** Что файлам нужно от проигрывателя */
export interface MusicFilesHost {
  /** AudioContext для распаковки (null — звука нет) */
  context: () => AudioContext | null
  disposed: () => boolean
  /** распаковано начало или весь файл: поставить в очередь то, что его ждало */
  onDecoded: () => void
}

/** готовое: whole — весь файл, иначе только начало */
export type ReadyFile = { buf: AudioBuffer; whole: boolean }

type Entry = {
  url: string
  parts: Uint8Array[]
  got: number
  /** столько байт качаем (Infinity — весь файл) */
  goal: number
  state: 'idle' | 'loading' | 'done' | 'failed'
  ctl: AbortController | null
  tries: number
  /** нужен таймлайну (иначе — запас) */
  needed: boolean
  used: number
  buf: AudioBuffer | null | undefined
  whole: boolean
  decoding: boolean
  /** сколько байт в последней распаковке */
  decoded: number
  /** начало этого файла не распаковывается — ждём целиком */
  stubborn: boolean
}

export class MusicFiles {
  private entries = new Map<string, Entry>()
  /** наготове, по порядку важности: url → сколько байт */
  private standby = new Map<string, number>()
  private host: MusicFilesHost

  constructor(host: MusicFilesHost) {
    this.host = host
  }

  private entry(url: string): Entry {
    let e = this.entries.get(url)
    if (!e) {
      e = {
        url,
        parts: [],
        got: 0,
        goal: 0,
        state: 'idle',
        ctl: null,
        tries: 0,
        needed: false,
        used: Date.now(),
        buf: undefined,
        whole: false,
        decoding: false,
        decoded: 0,
        stubborn: false,
      }
      this.entries.set(url, e)
    }
    return e
  }

  /** файл нужен таймлайну: качать целиком и распаковывать по мере загрузки */
  need(url: string) {
    const e = this.entry(url)
    e.used = Date.now()
    e.needed = true
    if (e.whole || e.buf === null) return
    e.goal = Infinity
    if (e.state === 'idle') void this.load(e)
    void this.grow(e)
  }

  private gone(e: Entry) {
    return this.host.disposed() || this.entries.get(e.url) !== e
  }

  private async load(e: Entry) {
    const ctl = new AbortController()
    e.ctl = ctl
    e.state = 'loading'
    // уже скачанное начало остаётся в деле, пока новая загрузка его не обгонит
    const parts: Uint8Array[] = []
    let got = 0
    const take = (b: Uint8Array) => {
      parts.push(b)
      got += b.byteLength
      if (got < e.got) return
      e.parts = parts
      e.got = got
    }
    let retry = true
    try {
      const r = await fetch(mediaFetchUrl(e.url), e.needed ? { signal: ctl.signal } : { signal: ctl.signal, priority: 'low' })
      if (!r.ok) {
        retry = r.status >= 500
        throw new Error(String(r.status))
      }
      const reader = r.body?.getReader()
      if (!reader) take(new Uint8Array(await r.arrayBuffer()))
      else
        for (;;) {
          const { done, value } = await reader.read()
          if (this.gone(e)) return ctl.abort()
          if (done) break
          take(value)
          if (e.got >= e.goal) {
            e.state = 'idle'
            ctl.abort()
            return this.pump()
          }
          void this.grow(e)
        }
      if (this.gone(e)) return
      e.state = 'done'
    } catch {
      if (this.gone(e)) return
      e.tries++
      if (retry && e.tries < TRIES) {
        setTimeout(() => {
          if (this.gone(e) || e.state !== 'loading') return
          void this.load(e)
        }, 1000 * e.tries)
        return
      }
      e.state = 'failed'
    }
    if (!e.got) e.buf = null
    void this.grow(e)
    this.pump()
  }

  /** распаковать более длинное начало, если набралось; одна распаковка за раз */
  private async grow(e: Entry) {
    if (!e.needed || e.decoding || e.whole || !e.got) return
    const final = e.state === 'done' || e.state === 'failed'
    if (!final && (e.stubborn || e.got < (e.decoded ? e.decoded * GROW : FIRST))) return
    const ctx = this.host.context()
    if (!ctx) return
    e.decoding = true
    const n = e.got
    try {
      const buf = await ctx.decodeAudioData(join(e.parts, n).buffer)
      if (this.gone(e)) return
      e.buf = buf
      e.whole = final
      e.decoded = n
    } catch {
      if (final) {
        e.buf ??= null
        e.whole = true
      } else e.stubborn = true
    }
    e.decoding = false
    if (this.gone(e)) return
    if (e.whole) this.trim(e)
    if (e.buf) this.host.onDecoded()
    void this.grow(e)
    this.pump()
  }

  /** распаковано целиком: сжатое больше не нужно, кроме того, что держим наготове */
  private trim(e: Entry) {
    const keep = this.standby.get(e.url) ?? 0
    if (e.got <= keep) return
    e.parts = keep ? [join(e.parts, keep)] : []
    e.got = keep
    e.state = 'idle'
  }

  /** что держать наготове (по порядку важности): пересчитывается на каждом тике проигрывателя */
  setStandby(list: StandbyFile[]) {
    this.standby = new Map(list.map((f) => [f.url, f.whole ? Infinity : HEAD]))
    for (const e of this.entries.values()) if (!e.needed && !this.standby.has(e.url)) this.drop(e)
    this.pump()
  }

  /** следующие файлы наготове — несколько сразу, но только когда таймлайн уже звучит и запас не полон */
  private pump() {
    if (this.host.disposed()) return
    let held = 0
    let streams = 0
    for (const e of this.entries.values()) {
      if (e.needed && e.state === 'loading' && !e.buf) return
      if (e.needed) continue
      held += e.got
      if (e.state === 'loading') streams++
    }
    for (const [url, goal] of this.standby) {
      if (streams >= STANDBY_STREAMS || held >= STANDBY_BYTES) return
      const e = this.entry(url)
      if (e.needed || e.state !== 'idle' || e.got >= goal) continue
      e.goal = goal
      streams++
      void this.load(e)
    }
  }

  ready(url: string): ReadyFile | null | undefined {
    const e = this.entries.get(url)
    if (!e) return undefined
    e.used = Date.now()
    return e.buf ? { buf: e.buf, whole: e.whole } : e.buf
  }

  /** отпустить файлы не из keep: загрузку — сразу, распакованное — если давно не обращались */
  evict(keep: Set<string>) {
    for (const e of this.entries.values()) {
      if (!e.needed || keep.has(e.url)) continue
      if (e.state !== 'loading' && Date.now() - e.used <= 20_000) continue
      const head = this.standby.get(e.url)
      if (!head || !e.got) {
        this.drop(e)
        continue
      }
      // остаётся в запасе: без распакованного и не длиннее нужного
      const parts = e.got > head ? [join(e.parts, head)] : e.parts
      const done = e.state === 'done' && e.got <= head
      this.drop(e)
      const next = this.entry(e.url)
      next.parts = parts
      next.got = Math.min(e.got, head)
      if (done) next.state = 'done'
    }
  }

  private drop(e: Entry) {
    this.entries.delete(e.url)
    e.ctl?.abort()
  }

  clear() {
    for (const e of [...this.entries.values()]) this.drop(e)
    this.standby.clear()
  }
}

/** первые n байт одним куском (всегда копия: decodeAudioData забирает буфер себе) */
function join(parts: Uint8Array[], n: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(n)
  let at = 0
  for (const p of parts) {
    if (at >= n) break
    const b = p.byteLength > n - at ? p.subarray(0, n - at) : p
    out.set(b, at)
    at += b.byteLength
  }
  return out
}
