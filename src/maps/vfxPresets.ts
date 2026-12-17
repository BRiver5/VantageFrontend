/** Пресеты эффектов карты (GET /vfx/presets): типы, кэш, подгрузка по id и весь список для редактора. */
import { request } from '../api'

export interface VfxEmitter {
  sprite: string
  shape: 'point' | 'circle' | 'cone' | 'line' | 'ring' | 'area' | 'path'
  burst: number
  rate: number
  lifetime_ms: [number, number]
  speed: [number, number]
  scale: [number, number]
  spin: number
  gravity: number
  color_ramp: string[]
  alpha_ramp: number[]
  blend: 'add' | 'normal' | 'screen' | 'multiply'
  delay_ms: number
}
export interface VfxPreset {
  id: string
  name: string
  form: string
  element: string
  duration_ms: number
  travel_speed?: number | null
  emitters: VfxEmitter[]
  light?: { color: string; radius_ft: number; intensity: number; flicker: boolean } | null
  shake: number
  flash?: string | null
  decal?: string | null
  sound_tags?: string[]
}

/* ---------- каталог пресетов ---------- */

const cache = new Map<string, VfxPreset | null>()
const waiting = new Map<string, Promise<void>>()

export function presetOf(id: string | null | undefined): VfxPreset | null {
  return id ? (cache.get(id) ?? null) : null
}
/** Подгрузить пресеты пачкой; повторные id не просим */
export function loadPresets(ids: (string | null | undefined)[]): Promise<void> {
  const need = [...new Set(ids.filter((x): x is string => !!x && !cache.has(x) && !waiting.has(x)))]
  const pending = [...new Set(ids.filter((x): x is string => !!x && waiting.has(x)))].map((x) => waiting.get(x)!)
  if (need.length === 0) return Promise.all(pending).then(() => undefined)
  const q = new URLSearchParams()
  need.forEach((x) => q.append('ids', x))
  const p = request<{ items: VfxPreset[] }>(`/vfx/presets?${q}`)
    .then((res) => {
      for (const x of need) cache.set(x, null)
      for (const it of res?.items ?? []) cache.set(it.id, it)
    })
    .catch(() => {
      for (const x of need) cache.set(x, null)
    })
    .finally(() => need.forEach((x) => waiting.delete(x)))
  need.forEach((x) => waiting.set(x, p))
  return Promise.all([p, ...pending]).then(() => undefined)
}
/** Весь список — для выбора в конструкторе */
let all: Promise<VfxPreset[]> | null = null
export function allPresets(): Promise<VfxPreset[]> {
  all ??= request<{ items: VfxPreset[] }>('/vfx/presets').then(
    (r) => {
      for (const it of r?.items ?? []) cache.set(it.id, it)
      return r?.items ?? []
    },
    () => ((all = null), []),
  )
  return all
}
