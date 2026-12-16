/**
 * Пульт звука мастера: состояние раздела «Звуки» в колонке мастера.
 * Пресет = пакет музыки + атмосфера к нему; звуки библиотеки — фоном (петлёй) или разово всем.
 */
import { useEffect, useRef, useState } from 'react'
import { searchAssets, assetTitle, type Asset } from '../../maps/assets'
import { patchMap } from '../../maps/api'
import type { MusicPackSummary, MusicView, Pillar } from '../../types/music'
import type { AmbientLayer } from '../../types/rooms'
import { applyMix, duckPref, playPad, soundMixes, toLayerInput, toMixLayer } from '../audio/actions'
import { useMusic } from '../audio/musicStore'
import { useRoom } from '../RoomProvider'
import {
  audioControl,
  listMusicPacks,
  patchLayer,
  patchMusic,
  pauseMusic,
  playSfx,
  putAmbience,
  putPads,
  resumeMusic,
  startMusic,
  stopAmbience,
  stopMusic,
  type LayerInput,
  type SoundMix,
} from '../roomsApi'
import { errText } from '../table/parts'
import { presetOf } from './presets'
import { baseTitle, shortTitle, soundIconName, type SoundIconName } from './soundIcons'

const LIVE_MS = 150

/** звук библиотеки: варианты одного названия («Меч из ножен 1…3») — одна кнопка */
export type SoundGroup = { key: string; title: string; kind: 'ambience' | 'sfx'; category: string; icon: SoundIconName; assets: Asset[] }

let packsCache: Promise<MusicPackSummary[]> | null = null
const loadPacks = () =>
  (packsCache ??= listMusicPacks().then(
    (r) => r.items,
    () => {
      packsCache = null
      return []
    },
  ))

let soundsCache: Promise<SoundGroup[]> | null = null
const loadSounds = () =>
  (soundsCache ??= Promise.all([searchAssets({ kind: 'ambience', limit: 200 }), searchAssets({ kind: 'sfx', limit: 200 })]).then(
    ([amb, sfx]) => {
      const groups = new Map<string, SoundGroup>()
      for (const [kind, list] of [
        ['ambience', amb.items],
        ['sfx', sfx.items],
      ] as const) {
        for (const a of list) {
          const title = shortTitle(baseTitle(assetTitle(a)))
          const key = `${kind}:${title}`
          const g = groups.get(key)
          if (g) g.assets.push(a)
          else groups.set(key, { key, title, kind, category: a.category, icon: soundIconName(title, a.category), assets: [a] })
        }
      }
      return [...groups.values()]
    },
    () => {
      soundsCache = null
      return []
    },
  ))

function useLoaded<T>(load: () => Promise<T>, empty: T): T {
  const [v, setV] = useState<T>(empty)
  useEffect(() => {
    let on = true
    void load().then((x) => on && setV(x))
    return () => {
      on = false
    }
  }, [load])
  return v
}

const NO_PACKS: MusicPackSummary[] = []
const NO_SOUNDS: SoundGroup[] = []
const NO_MIXES: SoundMix[] = []
const loadMixes = () => soundMixes()

export function useSoundDeck() {
  const { data, roomId } = useRoom()
  const audio = data?.room.audio
  const map = data?.activeMap ?? null
  const { view, pack, live, store } = useMusic(roomId)
  const packs = useLoaded(loadPacks, NO_PACKS)
  const sounds = useLoaded(loadSounds, NO_SOUNDS)
  const mixes = useLoaded(loadMixes, NO_MIXES)
  const [drag, setDrag] = useState<number | null>(null)
  const [volume, setVolume] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const lastLive = useRef(0)

  // сбой запроса не молчит: строка ошибки видна в разделе
  const run = (fn: () => Promise<unknown>) => {
    setError(null)
    void fn().then(
      (v) => {
        if (v && typeof v === 'object' && 'timeline' in v) store.set(v as MusicView)
      },
      (e: unknown) => setError(errText(e)),
    )
  }

  const layers: AmbientLayer[] = audio?.layers ?? []
  const pads = audio?.pads ?? []
  const on = !!view?.pack_id && !!view.playing
  const paused = on && !!view!.paused_at
  const current = packs.find((p) => p.id === view?.pack_id) ?? null
  const zones = pack?.zones ?? current?.zones ?? [12, 38, 62, 88]
  const playlists = pack?.playlists ?? current?.playlists ?? []
  const intensity = drag ?? live?.intensity ?? view?.intensity ?? 50
  const hasVocals = !!pack?.segments.some((s) => s.tracks.some((t) => t.vocals || (t.variant_mode === 'switch' && t.variant_switch === 'vocals')))
  const sorted = [...packs].sort((a, b) => presetOf(a).order - presetOf(b).order)
  const bound = map?.audio?.soundtrack ?? null

  const withLayers = (next: LayerInput[], fade = 2) => run(() => putAmbience(roomId, { layers: next.slice(0, 12), fade_sec: fade, mix_id: null }))
  const keep = (drop: (l: AmbientLayer) => boolean = () => false) => layers.filter((l) => !drop(l)).map(toLayerInput)

  return {
    roomId,
    error,
    on,
    paused,
    view,
    current,
    packs: sorted,
    sounds,
    mixes,
    layers,
    pads,
    zones,
    intensity,
    hasVocals,
    vocals: view?.vocals ?? true,
    pillar: view?.pillar ?? 'explore',
    volume: volume ?? view?.volume ?? 1,
    canPillar: (p: Pillar) => p === 'explore' || playlists.includes(p),
    mapName: map?.name ?? null,
    bound: !!bound && bound.pack_id === view?.pack_id,

    /** выбрать пресет; тот же ещё раз — тишина */
    choose(p: MusicPackSummary) {
      if (on && p.id === view?.pack_id) {
        run(() => stopMusic(roomId, 3))
        if (layers.length) run(() => stopAmbience(roomId, 3))
        return
      }
      run(() => startMusic(roomId, { pack_id: p.id }))
      const mixTitle = presetOf(p).mix
      const mix = mixTitle ? mixes.find((m) => m.visibility === 'official' && m.title === mixTitle) : undefined
      if (mix) run(() => applyMix(roomId, mix))
      else if (layers.length) run(() => stopAmbience(roomId, 3))
    },
    togglePlay() {
      if (!view?.pack_id) return
      if (view.paused_at) run(() => resumeMusic(roomId))
      else if (view.playing) run(() => pauseMusic(roomId))
      else run(() => startMusic(roomId, { pack_id: view.pack_id! }))
    },
    setPillar: (p: Pillar) => run(() => patchMusic(roomId, { pillar: p })),
    setVocals: (v: boolean) => run(() => patchMusic(roomId, { vocals: v })),

    /** ползунок накала: нажали — held, тянут — live, отпустили — переход */
    intensityDown: () => void patchMusic(roomId, { held: true }).catch(() => undefined),
    intensityMove(v: number) {
      setDrag(v)
      const now = performance.now()
      if (now - lastLive.current < LIVE_MS) return
      lastLive.current = now
      void patchMusic(roomId, { intensity: v, live: true }).catch(() => undefined)
    },
    intensityUp() {
      if (drag === null) return
      const v = drag
      setDrag(null)
      run(() => patchMusic(roomId, { intensity: v, held: false }))
    },

    /** громкость для всех: музыка и фон вместе */
    volumeMove: (v: number) => setVolume(v),
    volumeUp() {
      if (volume === null) return
      const v = volume
      setVolume(null)
      run(() => patchMusic(roomId, { volume: v }))
      run(() => audioControl(roomId, { action: 'ambience_volume', volume: v }))
    },

    /** звук библиотеки: фон — включить/выключить петлёй, разовый — сыграть всем */
    isOn: (g: SoundGroup) => g.kind === 'ambience' && layers.some((l) => l.name === g.title),
    toggle(g: SoundGroup) {
      if (g.kind === 'sfx') {
        const a = g.assets[Math.floor(Math.random() * g.assets.length)]
        return run(() => playSfx(roomId, { asset_id: a.id, duck: duckPref() }))
      }
      if (layers.some((l) => l.name === g.title)) return withLayers(keep((l) => l.name === g.title))
      withLayers([...keep(), { name: g.title, asset_id: g.assets[0].id, mode: 'loop', volume: 0.6 }])
    },
    addMix: (m: SoundMix) =>
      withLayers([...keep((l) => m.layers.some((x) => x.name === l.name)), ...m.layers.map((l) => ({ ...toLayerInput(l), id: undefined }))]),
    removeLayer: (l: AmbientLayer) => withLayers(keep((x) => x.id === l.id)),
    layerVolume(l: AmbientLayer, v: number, commit: boolean) {
      if (commit) run(() => patchLayer(roomId, l.id, { volume: v }))
      else void patchLayer(roomId, l.id, { volume: v, live: true }).catch(() => undefined)
    },

    /** закреплённые звуки: под рукой в разделе и в палитре Ctrl+K */
    pinned: (g: SoundGroup) => pads.some((p) => p.label === g.title),
    pin(g: SoundGroup) {
      const rest = pads.map((p) => ({ id: p.id, label: p.label, url: p.url, icon: p.icon }))
      if (pads.some((p) => p.label === g.title))
        return run(() =>
          putPads(
            roomId,
            rest.filter((p) => p.label !== g.title),
          ),
        )
      run(() => putPads(roomId, [...rest, { label: g.title, asset_id: g.assets[0].id, icon: g.icon }]))
    },
    playPad: (id: string) => run(() => playPad(roomId, id)),

    /** привязать звучащее к карте на столе: «положить на стол» включит само */
    bind() {
      if (!map || !view?.pack_id) return
      const off = !!bound && bound.pack_id === view.pack_id
      run(() =>
        patchMap(roomId, map.id, {
          audio: {
            ...(map.audio ?? { soundtrack: null, ambience: [], soundboard: [], volume: 0.8 }),
            soundtrack: off ? null : { pack_id: view.pack_id!, title: view.title, pillar: view.pillar, intensity: Math.round(view.intensity), auto: true },
            atmosphere:
              off || !layers.length
                ? null
                : { mix_id: audio?.mix_id ?? null, title: presetOf({ title: view.title }).title, layers: layers.map(toMixLayer), auto: true },
          },
        }),
      )
    },
  }
}

export type SoundDeck = ReturnType<typeof useSoundDeck>
