/** Музыка таверны на карте: звучит, пока слушатель внутри, и плавно уходит, когда он вышел. */
import type { PackPlayer } from '../../music/packPlayer'
import { tavernPack } from './library'

const REST_MS = 1500

export class TavernMusic {
  private player: PackPlayer | null = null
  private opening = false
  private disposed = false
  private level = 0
  private paused = false
  private quietSince: number | null = null
  private retryAt = 0
  onBlocked: (v: boolean) => void = () => undefined

  /** громкость сейчас, 0…1; ноль — не играет */
  set(level: number) {
    this.level = level
    if (level > 0.01) {
      this.quietSince = null
      if (!this.player) return void this.open()
      if (this.paused) {
        this.paused = false
        this.player.resume()
      }
      this.player.setVolume(level)
      return
    }
    if (!this.player || this.paused) return
    this.player.setVolume(0)
    this.quietSince ??= Date.now()
    if (Date.now() - this.quietSince > REST_MS) {
      this.paused = true
      this.player.pause()
    }
  }

  private async open() {
    if (this.opening || Date.now() < this.retryAt) return
    this.opening = true
    let p: PackPlayer | null = null
    try {
      const id = await tavernPack()
      if (!id) throw new Error('нет пакета')
      const { PackPlayer } = await import('../../music/packPlayer')
      if (this.disposed) return
      p = new PackPlayer(this.level)
      p.onBlocked = (v) => this.onBlocked(v)
      await p.play(id)
      if (this.disposed) return p.dispose()
      this.player = p
    } catch {
      p?.dispose()
      this.retryAt = Date.now() + 30_000
    } finally {
      this.opening = false
    }
  }

  unlock() {
    this.player?.unlock()
  }

  dispose() {
    this.disposed = true
    this.player?.dispose()
    this.player = null
  }
}
