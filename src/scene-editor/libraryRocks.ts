/**
 * Камни из библиотеки для кистей россыпи.
 *
 * В наборах биомов нет по-настоящему крупных камней, а в библиотеке есть пак
 * в той же манере, что трава биома («Rock stone 1–42», «Rock dirt 1–42»).
 * Номера 36+ — валуны: их след приводится к BOULDER_CELLS по большему боку.
 * Ключи «lib/boulder_stone_36», «lib/rock_dirt_12» подмешиваются к ассетам биома,
 * смена биома их не трогает (swapBiome меняет только известные ему ключи).
 */
import { searchAssets, type Asset } from '../maps/assets'
import type { BiomeAsset, BiomeSet } from '../scene/biome'

export const ROCK_STYLE = 'dd-jeeh3kgP'
/** больший бок валуна до масштаба кисти, клетки */
export const BOULDER_CELLS = 2.4
const BIG_FROM = 36

export type LibraryRocks = Record<string, BiomeAsset>

/** Ассет библиотеки → ассет биома с ключом; null — не камень пака */
export function rockEntry(a: Asset): [string, BiomeAsset] | null {
  const m = /rock\s+(stone|dirt)\s*(\d+)/i.exec(a.title.en || a.title.ru || '')
  if (!m) return null
  const n = Number(m[2])
  const big = n >= BIG_FROM
  const fw = a.footprint?.w_cells || 1
  const fh = a.footprint?.h_cells || 1
  const k = big ? BOULDER_CELLS / Math.max(fw, fh) : 1
  const key = `lib/${big ? 'boulder' : 'rock'}_${m[1].toLowerCase()}_${String(n).padStart(2, '0')}`
  return [
    key,
    {
      id: a.id,
      kind: a.kind,
      category: a.category,
      title: a.title,
      w: a.width_px,
      h: a.height_px,
      footprint: { w_cells: Math.round(fw * k * 100) / 100, h_cells: Math.round(fh * k * 100) / 100 },
      urls: a.urls,
    },
  ]
}

let cache: Promise<LibraryRocks> | null = null

/** Камни пака: один запрос на сессию, при ошибке — пусто (повтор при следующем вызове) */
export function loadLibraryRocks(): Promise<LibraryRocks> {
  cache ??= Promise.all(['Rock stone', 'Rock dirt'].map((q) => searchAssets({ kind: 'decor', category: 'Камни', style: ROCK_STYLE, q, limit: 120 })))
    .then((rs) => Object.fromEntries(rs.flatMap((r) => r.items.map(rockEntry)).filter((e): e is [string, BiomeAsset] => !!e)))
    .catch(() => ((cache = null), {}))
  return cache
}

/** Набор биома с подмешанными камнями библиотеки */
export function withLibraryRocks(biome: BiomeSet | null, rocks: LibraryRocks | null): BiomeSet | null {
  if (!biome || !rocks || !Object.keys(rocks).length) return biome
  return { ...biome, assets: { ...biome.assets, ...rocks } }
}
