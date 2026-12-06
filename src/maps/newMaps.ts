/** Новые карты: пустая сцена, карта из картинки, демо. */
import { defaultBiome, listBiomes, loadBiome } from '../scene/biome'
import { demoSceneMap } from '../scene/demo'
import { DEFAULT_WORLD, emptyScene } from '../scene/types'
import type { BattleMap } from './types'

/** Пустая карта — сразу живая сцена с биомом по умолчанию (лето); нет паков биомов — сцена без набора. */
export async function blankSceneMap(name: string): Promise<Partial<BattleMap>> {
  const info = defaultBiome(await listBiomes())
  return { ...blankMap(name), scene: { ...emptyScene(info?.id ?? 'summer'), world: { ...DEFAULT_WORLD, ...(info?.world ?? {}) } } }
}

/** Демо-карта: дорога с мостом, форт, дом, лес, сумерки со светом и туманом — на биоме по умолчанию. */
export async function demoMap(): Promise<Partial<BattleMap>> {
  const info = defaultBiome(await listBiomes())
  const set = info ? await loadBiome(info.id) : null
  return demoSceneMap(set, blankMap('Демо: поляна у форта'))
}

export function blankMap(name: string, image?: { url: string; w: number; h: number }): Partial<BattleMap> {
  const cell = 70
  const w = image?.w ?? cell * 24
  const h = image?.h ?? cell * 16
  return {
    name,
    description: '',
    revealed: false,
    grid: { kind: 'square', cell_px: cell, feet_per_cell: 5, cols: Math.ceil(w / cell), rows: Math.ceil(h / cell), offset_x: 0, offset_y: 0, area_rule: 'touch', diagonal: '5' },
    layers: image ? [{ id: 'bg', image_url: image.url, x: 0, y: 0, w, h, rotation: 0, z: 0, kind: 'background', opacity: 1 }] : [],
    terrain: { elevation: {}, difficult: [], water: [], climbable: [] },
    objects: [],
    walls: [],
    lights: [],
    ambient: { level: 'bright', color: null },
    tokens: [],
    items: [],
    zones: [],
    fog: { mode: 'off', honest: false, shared_party_vision: true },
  }
}
