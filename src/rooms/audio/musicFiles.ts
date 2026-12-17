/**
 * Файлы адаптивной музыки для MusicEngine: сжатые (скачанные и наготове) и распакованные.
 * Таймлайн важнее запаса: пока качается нужное таймлайну, фоновая загрузка ждёт; наготове держим
 * не больше STANDBY_BYTES и по одному файлу за раз. Распакованные выбрасывает evict по списку нужных.
 */
import { mediaFetchUrl } from '../../api/devMedia'

// столько сжатых файлов держим наготове: у долгих пьес один сегмент боя — 4–5 дорожек по 3–11 МБ
const STANDBY_BYTES = 64 * 1024 * 1024

/** Что файлам нужно от проигрывателя */
export interface MusicFilesHost {
  /** AudioContext для распаковки (null — звука нет) */
  context: () => AudioContext | null
  disposed: () => boolean
  /** файл распакован: поставить в очередь то, что его ждало */
  onDecoded: () => void
}

export class MusicFiles {
  private buffers = new Map<string, { p: Promise<AudioBuffer | null>; buf?: AudioBuffer | null; used: number }>()
  /** сжатые файлы: то, что сейчас качается, и наготове */
  private raw = new Map<string, { p: Promise<ArrayBuffer | null>; done: boolean; size: number }>()
  /** файлы наготове, по порядку важности */
  private standby: string[] = []
  private standbySet = new Set<string>()
  private standbyLoading = false
  /** сколько файлов таймлайна сейчас качается: пока они есть, фоновая загрузка ждёт */
  private needed = 0
  private host: MusicFilesHost

  constructor(host: MusicFilesHost) {
    this.host = host
  }

  /** сжатый файл: из запаса наготове или скачать; standby — фоновая загрузка (низкий приоритет) */
  private bytes(url: string, standby = false): Promise<ArrayBuffer | null> {
    const have = this.raw.get(url)
    if (have) return have.p
    if (!standby) this.needed++
    const entry = { p: Promise.resolve<ArrayBuffer | null>(null), done: false, size: 0 }
    entry.p = fetch(mediaFetchUrl(url), standby ? { priority: 'low' } : undefined)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .catch(() => null)
      .then((b) => {
        entry.done = true
        entry.size = b?.byteLength ?? 0
        if (!standby) this.needed--
        if (!b) this.raw.delete(url) // не скачался — в следующий раз попробовать снова
        queueMicrotask(() => this.pumpStandby())
        return b
      })
    this.raw.set(url, entry)
    return entry.p
  }

  file(url: string): Promise<AudioBuffer | null> {
    let e = this.buffers.get(url)
    if (!e) {
      const ctx = this.host.context()
      const entry: { p: Promise<AudioBuffer | null>; buf?: AudioBuffer | null; used: number } = { p: Promise.resolve(null), used: Date.now() }
      entry.p = ctx
        ? this.bytes(url)
            // decodeAudioData забирает буфер себе — отдаём копию: сжатый файл может остаться наготове
            .then((b) => (b ? ctx.decodeAudioData(b.slice(0)) : null))
            .catch(() => null)
            .then((buf) => {
              entry.buf = buf
              if (!this.standbySet.has(url)) this.raw.delete(url)
              // файл пришёл — сразу поставить в очередь то, что его ждало (один раз, не на каждом тике)
              if (buf) this.host.onDecoded()
              return buf
            })
        : Promise.resolve(null)
      this.buffers.set(url, entry)
      e = entry
    }
    e.used = Date.now()
    return e.p
  }

  /** что держать наготове (по порядку важности): пересчитывается на каждом тике проигрывателя */
  setStandby(list: string[]) {
    this.standby = list
    this.standbySet = new Set(list)
    // скачанные сжатые файлы, которые больше не наготове, — из памяти (распаковка, если идёт, держит свою копию)
    for (const [u, r] of this.raw) if (r.done && !this.standbySet.has(u)) this.raw.delete(u)
    this.pumpStandby()
  }

  /** следующий файл наготове — по одному, только когда таймлайну ничего не нужно, и пока запас не полон */
  private pumpStandby() {
    if (this.host.disposed() || this.standbyLoading || this.needed > 0) return
    let held = 0
    for (const r of this.raw.values()) held += r.size
    if (held >= STANDBY_BYTES) return
    const url = this.standby.find((u) => !this.raw.has(u) && this.buffers.get(u)?.buf == null)
    if (!url) return
    this.standbyLoading = true
    void this.bytes(url, true).then(() => {
      this.standbyLoading = false
      this.pumpStandby()
    })
  }

  ready(url: string): AudioBuffer | null | undefined {
    const e = this.buffers.get(url)
    if (e) e.used = Date.now()
    return e?.buf
  }

  has(url: string) {
    return this.buffers.has(url)
  }

  /** выбросить распакованные файлы не из keep, к которым давно не обращались */
  evict(keep: Set<string>) {
    for (const [u, e] of this.buffers) if (!keep.has(u) && e.buf !== undefined && Date.now() - e.used > 20_000) this.buffers.delete(u)
  }

  clear() {
    this.buffers.clear()
    this.raw.clear()
    this.standby = []
  }
}
