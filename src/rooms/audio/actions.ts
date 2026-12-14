/**
 * Действия со звуком комнаты вне пульта: хотбар, палитра Ctrl+K, привязка к карте.
 * Всё — те же запросы, что делают кнопки пульта.
 */
import type { AmbientLayer } from '../../types/rooms'
import type { MapAtmosphere } from '../../maps/types'
import { listSoundMixes, playSfx, putAmbience, stopAmbience, type LayerInput, type SoundMix } from '../roomsApi'

type AnyLayer = AmbientLayer | SoundMix['layers'][number] | MapAtmosphere['layers'][number]

/** слой с ассетом уходит как asset_id: адрес файла сервер подставит сам (домен хранилища может смениться) */
export const toLayerInput = (l: AnyLayer): LayerInput => ({
  id: l.id,
  name: l.name,
  ...(l.asset_id ? { asset_id: l.asset_id } : { url: l.url }),
  mode: l.mode,
  volume: l.volume,
  every_min: l.every_min,
  every_max: l.every_max,
  muted: 'muted' in l ? l.muted : false,
})

export const toMixLayer = (l: AmbientLayer): SoundMix['layers'][number] => ({
  id: l.id,
  name: l.name,
  url: l.url,
  asset_id: l.asset_id ?? null,
  mode: l.mode,
  volume: l.volume,
  every_min: l.every_min,
  every_max: l.every_max,
})

/** Атмосферы мастера: один запрос на всех, пока страница открыта; reload — после правок */
let cache: Promise<SoundMix[]> | null = null
export function soundMixes(reload = false): Promise<SoundMix[]> {
  if (!cache || reload) {
    cache = listSoundMixes().then(
      (r) => r.items,
      () => {
        cache = null
        return []
      },
    )
  }
  return cache
}

export const applyMix = (roomId: string, m: Pick<SoundMix, 'id' | 'layers'>, fade = 4) => putAmbience(roomId, { layers: m.layers.map(toLayerInput), fade_sec: fade, mix_id: m.id })

export async function applyMixById(roomId: string, mixId: string): Promise<boolean> {
  const m = (await soundMixes()).find((x) => x.id === mixId) ?? (await soundMixes(true)).find((x) => x.id === mixId)
  if (!m) return false
  await applyMix(roomId, m)
  return true
}

export const silence = (roomId: string) => stopAmbience(roomId, 4)

/** «Приглушать фон на время эффекта» — выбор мастера на этом устройстве */
const DUCK_KEY = 'vantage.sfx.duck.v1'
export const duckPref = () => {
  try {
    return localStorage.getItem(DUCK_KEY) !== '0'
  } catch {
    return true
  }
}
export const setDuckPref = (v: boolean) => {
  try {
    localStorage.setItem(DUCK_KEY, v ? '1' : '0')
  } catch {
    /* без хранилища — по умолчанию */
  }
}

export const playPad = (roomId: string, padId: string) => playSfx(roomId, { pad_id: padId, duck: duckPref() })
