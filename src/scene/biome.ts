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
  // паки биомов с видимостью members: без токена сервер отдаёт пустой список
  list ??= request<{ items: BiomeInfo[] }>('/assets/biomes', { auth: 'optional' }).then(
    // пустой ответ не кешируем: после входа список запросится заново
    (r) => (r?.items?.length ? r.items : ((list = null), [])),
    // сервер без /assets/biomes (старая версия) — те же биомы из паков и поиска ассетов
    () => packBiomes().then((l) => l.map((b) => b.info)).catch(() => ((list = null), [])),
  )
  return list
}

const sets = new Map<string, Promise<BiomeSet | null>>()
export function loadBiome(id: string): Promise<BiomeSet | null> {
  let p = sets.get(id)
  if (!p) {
    p = request<BiomeSet>(`/assets/biomes/${encodeURIComponent(id)}`, { auth: 'optional' })
      .catch(() => setFromPack(id))
      .catch(() => null)
      .then((r) => {
        if (!r) sets.delete(id)
        return r
      })
    sets.set(id, p)
  }
  return p
}

/* ---------- запасной путь: биомы из /asset-packs и /assets (как app/assets/biomes.py) ---------- */

const BIOME_PACK = /\b(BIOMES?|Biome Test)\b/i
const SEASONS = ['summer', 'fall', 'winter', 'desert', 'jungle', 'lava', 'fey', 'waste']
const WORLD_PRESETS: [string, Partial<SceneWorld>][] = [
  ['lava', { light_color: '#ffb48a', light_intensity: 0.9, indirect: 0.6, sky_intensity: 0.7 }],
  ['winter', { light_color: '#dfe9ff', light_intensity: 1.05, indirect: 0.6, sky_intensity: 1.1 }],
  ['fall', { light_color: '#ffe2b8', light_intensity: 1.0, indirect: 0.5, sky_intensity: 0.95 }],
  ['desert', { light_color: '#fff0d0', light_intensity: 1.15, indirect: 0.5, sky_intensity: 1.2 }],
  ['waste', { light_color: '#ffd9b0', light_intensity: 1.05, indirect: 0.45, sky_intensity: 1.0 }],
  ['fey', { light_color: '#f2dcff', light_intensity: 0.95, indirect: 0.7, sky_intensity: 0.9 }],
  ['jungle', { light_color: '#f0ffe0', light_intensity: 0.95, indirect: 0.55, sky_intensity: 0.9 }],
  ['summer', { light_color: '#ffffff', light_intensity: 1.0, indirect: 0.5, sky_intensity: 1.0 }],
]
const GROUND_CANDIDATES = ['patterns/normal/ch_grass_base', 'terrain/ch_grass_base', 'patterns/normal/sand_base', 'terrain/sand_texture', 'patterns/normal/dirt_base', 'terrain/dirt_texture']

/** «CH - BIOMES Summer alt v1,1» → семейство, имя, сезон, свет. Не биом — null. */
export function biomeInfoOf(title: string): Pick<BiomeInfo, 'family' | 'label' | 'season' | 'world'> | null {
  if (!BIOME_PACK.test(title)) return null
  const name = title
    .replace(/^CH\s*-\s*/, '')
    .replace(/\s+v\d+([.,]\d+)*\s*$/, '')
    .trim()
  const family = /\bNew\b/.test(name) ? 'biomes2' : /Biome Test/i.test(name) ? 'test' : 'biomes'
  const label = name.replace(/^(BIOMES?|Biome)\s*/i, '').trim() || name
  const low = label.toLowerCase()
  return { family, label, season: SEASONS.find((x) => low.includes(x)) ?? null, world: (WORLD_PRESETS.find(([w]) => low.includes(w)) ?? WORLD_PRESETS[WORLD_PRESETS.length - 1])[1] }
}

export function defaultGround(keys: string[]): string | null {
  const set = new Set(keys)
  return GROUND_CANDIDATES.find((k) => set.has(k)) ?? keys.filter((k) => k.startsWith('terrain/') || k.startsWith('patterns/')).sort()[0] ?? null
}

type PackRow = { id: string; slug: string; title: string; assets_count?: number }
async function packBiomes(): Promise<{ info: BiomeInfo; packId: string }[]> {
  const r = await request<{ items: PackRow[] }>('/asset-packs', { auth: 'optional' })
  return (r?.items ?? [])
    .flatMap((p) => {
      const info = biomeInfoOf(p.title)
      return info ? [{ info: { id: p.slug, pack_id: p.id, title: p.title, ...info, assets_count: p.assets_count ?? 0 }, packId: p.id }] : []
    })
    .sort((a, b) => a.info.family.localeCompare(b.info.family) || a.info.label.localeCompare(b.info.label))
}

type AssetRow = { id: string; kind: string; category: string; title: BiomeAsset['title']; width_px?: number | null; height_px?: number | null; footprint: BiomeAsset['footprint']; data?: BiomeAsset['data']; urls: BiomeAsset['urls'] }
async function setFromPack(slug: string): Promise<BiomeSet | null> {
  const found = (await packBiomes()).find((b) => b.info.id === slug)
  if (!found) return null
  const assets: Record<string, BiomeAsset> = {}
  for (let offset = 0; ; offset += 200) {
    const page = await request<{ total: number; items: AssetRow[] }>(`/assets?pack=${found.packId}&limit=200&offset=${offset}`, { auth: 'optional' })
    for (const a of page?.items ?? []) {
      const key = biomeKeyOf(typeof a.data?.source === 'string' ? a.data.source : null)
      if (key) assets[key] = { id: a.id, kind: a.kind, category: a.category, title: a.title, w: a.width_px, h: a.height_px, footprint: a.footprint, data: a.data, urls: a.urls }
    }
    if (!page || page.items.length < 200 || offset + 200 >= page.total) break
  }
  const { pack_id: _p, assets_count: _n, ...info } = found.info
  return { ...info, ground: defaultGround(Object.keys(assets)), assets }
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
