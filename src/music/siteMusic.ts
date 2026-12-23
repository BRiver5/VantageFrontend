/**
 * Музыка сайта: играет фоном на любой странице, пока человек её не выключит. За столом комнаты и там, где
 * музыку включила карта, замолкает (holdSiteMusic) и потом продолжается с того же места.
 * После перезагрузки сама не включается — только помнит, что играло.
 */
import { useSyncExternalStore } from 'react'
import { readString, writeString } from '../lib/storage'
import { getDeviceSettings, subscribeSettings } from '../settings/settings'
import type { PackPlayer } from './packPlayer'

const KEY = 'vantage.site-music'

export type SiteMusicState = {
  /** выбранный пакет */
  packId: string | null
  playing: boolean
  /** пакет ещё не загружен */
  loading: boolean
  failed: boolean
}

let state: SiteMusicState = { packId: readString(KEY), playing: false, loading: false, failed: false }
let player: PackPlayer | null = null
/** какой пакет сейчас в проигрывателе */
let loaded: string | null = null
let holds = 0
const listeners = new Set<() => void>()

function set(patch: Partial<SiteMusicState>) {
  state = { ...state, ...patch }
  for (const fn of listeners) fn()
}

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

export const useSiteMusic = () => useSyncExternalStore(subscribe, () => state)

async function open(): Promise<PackPlayer> {
  if (player) return player
  const { PackPlayer } = await import('./packPlayer')
  if (player) return player
  const p = new PackPlayer(getDeviceSettings().musicVolume)
  subscribeSettings(() => p.setVolume(getDeviceSettings().musicVolume))
  // браузер не дал звук — включит первый же щелчок
  p.onBlocked = (blocked) => blocked && window.addEventListener('pointerdown', () => p.unlock(), { once: true })
  player = p
  return p
}

export async function playSiteMusic(packId: string) {
  writeString(KEY, packId)
  if (loaded === packId && state.packId === packId && player) {
    set({ playing: true, failed: false })
    if (!holds) player.resume()
    return
  }
  loaded = null
  set({ packId, playing: true, loading: true, failed: false })
  try {
    const p = await open()
    await p.play(packId)
    if (state.packId !== packId) return
    loaded = packId
    set({ loading: false })
    if (holds || !state.playing) p.pause()
  } catch {
    if (state.packId === packId) set({ loading: false, playing: false, failed: true })
  }
}

export function pauseSiteMusic() {
  set({ playing: false })
  player?.pause()
}

export function skipSiteMusic() {
  if (loaded !== state.packId || holds) return
  set({ playing: true })
  player?.skip()
}

/** Здесь звучит своя музыка: общая молчит, пока не вызвана возвращённая функция */
export function holdSiteMusic(): () => void {
  if (!holds++) player?.pause()
  let released = false
  return () => {
    if (released) return
    released = true
    if (!--holds && state.playing) player?.resume()
  }
}
