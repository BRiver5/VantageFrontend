/**
 * Музыка комнаты на клиенте: последнее состояние с сервера (MusicView) и пакет, который в нём выбран.
 * Одно на комнату — его читают и плеер, и пульт мастера. Источники: GET /music, ответы на действия мастера,
 * события music.state (целиком) и music.intensity (ползунок тянут — только интенсивность).
 */
import { useEffect, useSyncExternalStore } from 'react'
import type { FullMusicPack, MusicView } from '../../types/music'
import { getMusic, getRoomMusicPack } from '../roomsApi'
import { parseServerTime } from './music'

export type LiveIntensity = { intensity: number; held?: boolean; at: number }

export class MusicStore {
  view: MusicView | null = null
  pack: FullMusicPack | null = null
  live: LiveIntensity | null = null
  /** серверное время − местное, мс */
  offset = 0
  private listeners = new Set<() => void>()
  private packLoading: string | null = null
  private fetching: Promise<void> | null = null

  readonly roomId: string

  constructor(roomId: string) {
    this.roomId = roomId
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private emit() {
    for (const fn of this.listeners) fn()
  }

  /** новое состояние: устаревшее (меньший revision того же пакета) не принимаем */
  set(view: MusicView | null | undefined, fresh = true) {
    if (!view || !('timeline' in view)) return
    const cur = this.view
    if (cur && cur.pack_id === view.pack_id && view.revision < cur.revision) return
    if (fresh && view.server_time) this.offset = parseServerTime(view.server_time) - Date.now()
    this.view = view
    this.live = null
    this.emit()
    this.loadPack()
  }

  setLive(intensity: number, held?: boolean) {
    this.live = { intensity, held, at: Date.now() }
    this.emit()
  }

  now = () => Date.now() + this.offset

  refresh(): Promise<void> {
    if (!this.fetching) {
      const t0 = Date.now()
      this.fetching = getMusic(this.roomId)
        .then((v) => {
          // часы — по середине запроса
          if (v.server_time) this.offset = parseServerTime(v.server_time) - (t0 + Date.now()) / 2
          this.set(v, false)
        })
        .catch(() => undefined)
        .finally(() => {
          this.fetching = null
        })
    }
    return this.fetching
  }

  private loadPack() {
    const id = this.view?.pack_id ?? null
    if (!id) {
      if (this.pack) {
        this.pack = null
        this.emit()
      }
      return
    }
    if (this.pack?.id === id || this.packLoading === id) return
    this.packLoading = id
    getRoomMusicPack(this.roomId).then(
      (p) => {
        if (this.packLoading !== id) return
        this.packLoading = null
        this.pack = { ...p, id }
        this.emit()
      },
      () => {
        if (this.packLoading === id) this.packLoading = null
      },
    )
  }
}

const stores = new Map<string, MusicStore>()

export function musicStore(roomId: string): MusicStore {
  let s = stores.get(roomId)
  if (!s) {
    s = new MusicStore(roomId)
    stores.set(roomId, s)
  }
  return s
}

/** состояние музыки комнаты; первый подписчик загружает его с сервера */
export function useMusic(roomId: string): { view: MusicView | null; pack: FullMusicPack | null; live: LiveIntensity | null; store: MusicStore } {
  const store = musicStore(roomId)
  const snap = useSyncExternalStore(store.subscribe, () => snapshot(store))
  useEffect(() => {
    if (!store.view) void store.refresh()
  }, [store])
  return { ...snap, store }
}

const snaps = new WeakMap<MusicStore, { view: MusicView | null; pack: FullMusicPack | null; live: LiveIntensity | null }>()
function snapshot(s: MusicStore) {
  const prev = snaps.get(s)
  if (prev && prev.view === s.view && prev.pack === s.pack && prev.live === s.live) return prev
  const next = { view: s.view, pack: s.pack, live: s.live }
  snaps.set(s, next)
  return next
}
