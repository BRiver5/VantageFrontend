/** Что ставит инструмент «Объекты»: ассет биома (с ключом) или ассет библиотеки; перетаскивание на холст */
import type { Asset } from '../maps/assets'
import type { BiomeAsset } from '../scene/biome'

export const SCENE_ASSET_MIME = 'application/x-vantage-scene-asset'

export type Pick = { from: 'biome'; key: string; asset: BiomeAsset } | { from: 'library'; asset: Asset }

export const pickId = (p: Pick) => (p.from === 'biome' ? `b:${p.key}` : `l:${p.asset.id}`)
