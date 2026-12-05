/**
 * Биомы сцены (GET /assets/biomes): ключ биома («objects/trees_14d») → ассет конкретного пака.
 * Ссылка на картинку в сцене — ключ биома или id ассета; resolveRef находит URL для обоих.
 */
import { request } from '../api'
import type { SceneWorld } from './types'

export interface BiomeAsset {
  id: string
  kind: string
  category: string
  title: { ru?: string; en?: string }
  w?: number | null
  h?: number | null
  footprint: { w_cells: number; h_cells: number }
  data?: { tile_px?: number; strip_h?: number; mode?: string; tileable?: boolean; ppc?: number; [k: string]: unknown } | null
  urls: { original: string; medium?: string | null; low?: string | null }
}

export interface BiomeInfo {
  id: string
  pack_id: string
  title: string
  family: string
  label: string
  season: string | null
  world: Partial<SceneWorld>
  assets_count: number
}

export interface BiomeSet extends Omit<BiomeInfo, 'pack_id' | 'assets_count'> {
  ground: string | null
  assets: Record<string, BiomeAsset>
}

let list: Promise<BiomeInfo[]> | null = null
export function listBiomes(): Promise<BiomeInfo[]> {
  list ??= request<{ items: BiomeInfo[] }>('/assets/biomes').then(
    (r) => r?.items ?? [],
    () => ((list = null), []),
  )
  return list
}

const sets = new Map<string, Promise<BiomeSet | null>>()
export function loadBiome(id: string): Promise<BiomeSet | null> {
  let p = sets.get(id)
  if (!p) {
    p = request<BiomeSet>(`/assets/biomes/${encodeURIComponent(id)}`).catch(() => {
      sets.delete(id)
      return null
    })
    sets.set(id, p)
  }
  return p
}

/** Биом по умолчанию: «Summer» первого семейства, иначе первый. */
export function defaultBiome(items: BiomeInfo[]): BiomeInfo | null {
  return items.find((b) => b.family === 'biomes' && b.label.toLowerCase() === 'summer') ?? items[0] ?? null
}

type AssetRef = { id: string; urls: { original: string; medium?: string | null }; data?: BiomeAsset['data']; width_px?: number | null; height_px?: number | null }
const byId = new Map<string, Promise<AssetRef | null>>()
function assetById(id: string): Promise<AssetRef | null> {
  let p = byId.get(id)
  if (!p) {
    p = request<AssetRef>(`/assets/${encodeURIComponent(id)}`, { auth: 'optional' }).catch(() => null)
    byId.set(id, p)
  }
  return p
}

export interface Resolved {
  url: string
  /** размер тайла (тайлящиеся текстуры) */
  tile_px?: number
  /** высота полосы пути */
  strip_h?: number
  w?: number | null
  h?: number | null
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Ключ биома или id ассета → URL и размеры. Нет — null. */
export async function resolveRef(ref: string | null | undefined, biome: BiomeSet | null): Promise<Resolved | null> {
  if (!ref) return null
  const b = biome?.assets[ref]
  if (b) return { url: b.urls.original, tile_px: b.data?.tile_px, strip_h: b.data?.strip_h, w: b.w, h: b.h }
  if (!UUID.test(ref)) return null
  const a = await assetById(ref)
  return a ? { url: a.urls.original, tile_px: a.data?.tile_px, strip_h: a.data?.strip_h, w: a.width_px, h: a.height_px } : null
}

/** Ключ биома ассета по его data.source («textures/objects/x.png» → «objects/x»). */
export function biomeKeyOf(source: string | undefined | null): string | null {
  if (!source) return null
  const parts = source.replace(/\.[a-z0-9]+$/i, '').split('/')
  return (parts[0] === 'textures' ? parts.slice(1) : parts).join('/') || null
}
