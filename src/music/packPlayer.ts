/**
 * Музыкальный пакет без комнаты: тот же MusicEngine, что за столом, но таймлайн строит клиент (localTimeline.ts).
 * Режимы боя и победы здесь не включить, поэтому наготове их не держим.
 */
import { request } from '../api'
import { MusicEngine } from '../rooms/audio/music'
import type { FullMusicPack, MusicView } from '../types/music'
import { LocalTimeline } from './localTimeline'

const AHEAD = 15 * 60_000

const packs = new Map<string, Promise<FullMusicPack>>()

/** описание пакета (открыто и гостю); неудачу не запоминаем */
function loadPack(id: string): Promise<FullMusicPack> {
  let p = packs.get(id)
  if (!p) {
    p = request<FullMusicPack>(`/music-packs/${encodeURIComponent(id)}`, { auth: 'optional' }).then((x) => ({
      ...x,
      id,
      combat: null,
      victory: null,
      explore_held: null,
    }))
    p.catch(() => packs.delete(id))
    packs.set(id, p)
  }
  return p
}

export class PackPlayer {
  private engine = new MusicEngine(Date.now)
  private pack: FullMusicPack | null = null
  private line: LocalTimeline | null = null
  private revision = 0
  private paused: number | null = null
  private wanted: string | null = null
  onBlocked: (v: boolean) => void = () => undefined

  constructor(volume: number) {
    this.engine.setLocal(volume)
    this.engine.onBlocked = (v) => this.onBlocked(v)
    this.engine.onNeedRefresh = () => this.push()
  }

  /** включить пакет: прежняя музыка играет, пока новая не зазвучит */
  async play(id: string): Promise<void> {
    this.wanted = id
    const pack = await loadPack(id)
    if (this.wanted !== id) return
    this.pack = pack
    this.line = new LocalTimeline(pack)
    this.paused = null
    this.push()
    this.engine.setPack(pack)
  }

  private push() {
    if (!this.pack || !this.line) return
    const now = Date.now()
    if (this.paused === null) this.line.extend(now, AHEAD)
    const view: MusicView = {
      pack_id: this.pack.id,
      title: this.pack.title,
      playing: true,
      pillar: 'explore',
      intensity: this.pack.default_intensity,
      held: false,
      vocals: true,
      volume: 1,
      seed: 0,
      paused_at: this.paused === null ? null : new Date(this.paused).toISOString(),
      revision: ++this.revision,
      zone: null,
      playlist: null,
      server_time: new Date(now).toISOString(),
      timeline: this.line.cues,
    }
    this.engine.setView(view)
  }

  pause() {
    if (this.paused !== null || !this.pack) return
    this.paused = Date.now()
    this.push()
  }

  resume() {
    this.engine.resume()
    if (this.paused === null) return
    this.line?.shift(Date.now() - this.paused)
    this.paused = null
    this.push()
  }

  /** следующая пьеса пакета */
  skip() {
    if (!this.line) return
    if (this.paused !== null) this.resume()
    this.line.skip(Date.now())
    this.push()
  }

  setVolume(v: number) {
    this.engine.setLocal(v)
  }

  /** после жеста: браузер разрешил звук */
  unlock() {
    this.engine.resume()
  }

  dispose() {
    this.wanted = null
    this.engine.dispose()
  }
}
